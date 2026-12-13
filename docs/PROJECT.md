# SPL Education & Training — Product & Business Logic Reference

The functional source of truth for **what the platform does**, **how users interact with it**, and
**which business rules must be preserved**. For the technical/implementation view (layers, data
model, request lifecycle, conventions), see [ARCHITECTURE.md](./ARCHITECTURE.md).

> Read §1–§4 for the mental model,
> §6 for the workflows, and §7 (Business Rules) before changing anything — those rules are the
> invariants that keep the product correct.

---

## 1. Project Overview & Purpose

SPL Education & Training is an **online English-language education platform**. It combines a public
marketing/catalogue site with a learning platform where learners book and attend **live tutoring
sessions** (1-on-1 and group), pay for programmes, take **CEFR level assessments**, and where admins
manage the catalogue, tutors, scheduling, payments, and refunds.

The platform's commercial core is: **a learner pays for a programme (or a one-off consultation),
which entitles them to a number of live-session hours; they book sessions into available slots; a
tutor delivers them over Google Meet.** Payments can be taken either by **manual bank transfer with
proof upload** or by **online card payment (Stripe)** — switchable per environment.

Primary value flows:
- **Catalogue & discovery** — browse programmes by category, see regional pricing, take a free CEFR assessment.
- **Booking & scheduling** — reserve a time slot, pay, get tutor confirmation, attend with reminders.
- **Operations** — admins manage programmes, tutors, slots, payments, refunds, and runtime config.

---

## 2. User Roles

Three database roles exist (`UserRole`): **LEARNER**, **TUTOR**, **ADMIN**. They form a strict
hierarchy where each higher role inherits all lower-role permissions:

```
LEARNER  ⊂  TUTOR  ⊂  ADMIN
```

| Role | Who they are | Primary surface |
|---|---|---|
| **Learner** | A paying student (default role on registration) | `/dashboard`, programmes, sessions, payments, profile |
| **Tutor** | Delivers sessions; manages their own availability | `/tutor/dashboard`, `/tutor/sessions`, `/tutor/availability` |
| **Admin** | Full operational control of the platform | `/admin/*` |

**Identity facts**
- Auth is **Supabase email/password** with **mandatory email verification**.
- A learner self-registers; **tutors and admins are provisioned by an admin** (role change).
- An account can be **deactivated** (soft-deleted). Deactivated users are blocked at sign-in and on
  every authenticated request (`/api/v1/users/me` returns 401 → client signs them out).
- The public (unauthenticated) audience can browse programmes, read policies, and take assessments.

---

## 3. Feature Matrix by Role

### Public / unauthenticated
- Browse programmes & categories (only **active, priced** programmes **with an assigned active tutor** appear).
- View programme detail pages, policies, FAQ, marketing pages.
- Take a **CEFR assessment** (results captured by email; no login required).
- Submit a contact-us inquiry; request a consultation.

### Learner (all public features, plus)
- Dashboard: enrollment progress, upcoming sessions, recent payments.
- **Book a programme session** (`/sessions/book`, `/sessions/request`).
- **Request a consultation** (general, non-programme session).
- **Pay** for a session/programme (manual proof upload OR Stripe checkout).
- View payment history & statuses; upload/re-upload proof for bank transfers.
- View "My Sessions" (upcoming/past); see Google Meet links once approved.
- Manage profile (name, phone, avatar).
- Receive in-app notifications (realtime) and transactional emails.

### Tutor (all learner features, plus)
- Tutor dashboard: assigned + pending-review sessions.
- **Manage own availability** (recurring weekly windows or specific dates).
- **Review sessions** assigned to them: approve (provide video link), reject (with reason), or
  mark complete.
- See learner context for a session (notes, completed-session count, latest assessment level).

### Admin (everything, plus)
- **Users**: list/search, change role, activate/deactivate.
- **Programmes**: create/update/soft-delete, pricing, delivery types, featured/order, banners.
- **Categories**: manage the category tree.
- **Tutor assignments**: assign/unassign tutors to programmes, toggle active.
- **Sessions**: review/approve/assign-tutor/reject/cancel; calendar view; create sessions directly.
- **Slots**: create one-off and recurring availability slots; activate/deactivate/delete.
- **Payments**: review submitted proofs, approve/reject; view all payments; revenue stats.
- **Refunds**: issue (manual or gateway), full or partial; optionally cancel sessions.
- **Bank details**: configure per-country bank transfer instructions.
- **Regional pricing**: per-programme country prices (e.g. LKR); consultation/session rates.
- **CEFR assessments**: generate (AI), publish, archive, view results.
- **System config**: session rates, maintenance/restriction mode + IP whitelist.
- **Data ops**: view/restore soft-deleted records; DB snapshots; email templates preview.

> Permissions are enforced in three layers (edge redirect, API permission check, UI gating). The
> authoritative list lives in `lib/constants/permissions.ts`. See §5.

---

## 4. Core Domain Concepts (glossary)

| Concept | Meaning |
|---|---|
| **Programme** | A purchasable course. Has delivery types, pricing, an optional category, and a fixed `price` (= the cheapest delivery type). Only bookable if it has an active assigned tutor. |
| **Delivery type** | One of `self-paced`, `live`, `download`, `group-live`. Each has its own price in `deliveryPricing`. |
| **Category** | A tree (parent/children) used for navigation. Cannot be deleted while it has subcategories or programmes. |
| **Payment** | A money record for a programme or consultation. Has a status lifecycle and a method (manual/gateway). |
| **Refund** | A (full or partial) reversal of an approved payment. Manual (bank transfer + proof) or gateway (Stripe). |
| **Session** | A booked live session (1-on-1 or group; programme or consultation) with a status lifecycle. |
| **Slot** | An admin-published bookable time window (`SessionSlot`), optionally generated from a recurring template. |
| **Temporary hold** | A short-lived (15-minute) reservation of a slot/tutor-time while the learner pays. Auto-expires. |
| **Enrollment** | `LiveSessionEnrollment` — the hours ledger for a learner+programme+sessionType (totalHours / hoursBooked / hoursRemaining). |
| **Consultation** | A `GENERAL` (non-programme) session, priced by configurable hourly rates. |
| **Tutor availability** | A tutor's bookable windows (recurring or specific-date). |
| **Tutor assignment** | Links a tutor to a programme; gates who can teach and whether a programme is publicly visible. |
| **CEFR assessment** | A 20-question English-level test per programme; maps a weighted score to a CEFR level (A1–C2). |
| **SystemConfig** | Key/value runtime settings (rates, maintenance mode) editable by admins without redeploy. |

---

## 5. Permissions & Access Control

### Model
- Permissions are `resource:action` strings (e.g. `payment:manage`, `session:request`).
- Each role maps to a **static** permission set; **ADMIN has all permissions**. There is no
  per-user permission customization.
- The same check (`roleHasPermission`) is used by the API (`withAuth({ permission })`) and the UI
  (`hasPermission`, `<WithPermission>`).

### Enforcement layers (defence in depth)
1. **Edge middleware** redirects unauthenticated users off protected paths, and wrong-role users
   off `/admin` and `/tutor`.
2. **API route guard** validates the session, resolves the DB user, and checks the required
   permission/role — returns 401 (no session / deactivated) or 403 (insufficient permission).
3. **UI** hides actions the role can't perform (cosmetic only; the API is the real gate).

### Representative permission ownership
- **Learner**: `session:request`, `booking:create`, `payment:view`, `enrollment:view_own`, `course:enroll`, `profile:*`, `notification:view`.
- **Tutor** (adds): `session:tutor_manage`, `tutor:availability_manage`, `tutor:dashboard_access`, `content:*`.
- **Admin** (adds): `*:manage`, `user:*`, `programme:*`, `payment:manage`, `tutor_assignment:manage`, `system_config:manage`, `soft_delete:*`, and everything else.

---

## 6. User Journeys & Workflows

### 6.1 Registration & verification
1. Learner submits the registration form (name, email, phone, country, password).
2. Supabase creates the auth user; a **verification email** is sent (Supabase custom SMTP).
3. A DB `User` row is created (role `LEARNER`).
4. Learner clicks the verification link → email confirmed.
5. On first verified sign-in, a **welcome email** is sent (`user.verified` event).
6. Sign-in is blocked if: email not verified, or the account is deactivated.

### 6.2 Discover & assess (public)
1. Visitor browses programmes (filtered to active, priced, tutor-assigned ones) or categories.
2. Visitor optionally takes a **CEFR assessment** for a programme: answers 20 questions → receives a
   CEFR level (A1–C2) and IELTS band estimate; the result is stored against their email.

### 6.3 Book a programme session — the central flow

**Step 1 — Choose programme, tutor, and slot.**
- The learner selects a programme and **must select a tutor** (one actively assigned to the
  programme) before continuing — a course session **cannot** be booked without a tutor. The only
  exception is a returning learner who is already **locked to a tutor** via an existing enrollment
  (that tutor is used automatically). Then the learner picks a time slot from either
  **admin-published slots** or the **tutor's availability**.
- Selecting a slot creates a **15-minute temporary hold** so no one else can take it while the
  learner pays. The hold auto-expires via a scheduled job if payment isn't completed.

**Step 2 — Pay.** The payment method is set by the environment (`NEXT_PUBLIC_PAYMENT_METHOD`):

- **Manual (bank transfer):** a `Payment` is created (`PENDING`); the learner is shown bank details
  (country-specific) and uploads **proof** → status `SUBMITTED`. An admin later approves/rejects.
- **Gateway (Stripe):** the server derives the amount/currency **and captures the booking intent**
  (which slot/tutor/sessions the learner chose) onto the payment record, creates a Stripe Checkout
  Session (`SUBMITTED`), and redirects to Stripe. After payment, the **webhook** verifies, marks the
  payment `APPROVED`, **and creates the session/booking** from the stored intent — in the same
  request. The success page only **displays** status; it never creates the booking.

**Step 3 — Session created.**
- For **gateway-approved** payments (and for **returning learners with remaining enrollment hours**),
  the session is created directly in **`TUTOR_REVIEW`** — admin review is skipped. For the gateway,
  the **webhook** is what creates it (server-side, from the stored booking intent), so it happens even
  if the learner closes the tab during the Stripe redirect.
- For **manual** first-time payments, the session is created `PENDING` and waits for **admin** to
  confirm the payment and assign a tutor.

**Step 4 — Admin review (manual / unassigned only).**
- Admin verifies the payment is `APPROVED`, assigns a tutor (or accepts the learner's preferred
  tutor), optionally sets a video link, and moves the session `PENDING → TUTOR_REVIEW`.

**Step 5 — Tutor confirmation.**
- The assigned tutor approves the session (`TUTOR_REVIEW → APPROVED`), providing a **Google Meet
  link** (auto-generated if Google is configured). On approval:
  - **24-hour and 1-hour reminders** are scheduled.
  - A confirmation email goes to the learner; **group participants** are emailed invites.
- Or the tutor **rejects** it (`→ REJECTED`) with a reason → enrollment hours are **refunded** so the
  learner can rebook.

**Step 6 — Attend & complete.**
- Learner (and group participants) join via the Meet link; reminders fire at 24h and 1h.
- After the session, the tutor marks it **COMPLETED**.

### 6.4 Consultation (general) session
Same shape as above but **non-programme** (`GENERAL`). Pricing comes from configurable consultation
rates (hourly × hours; group has its own rate and participant cap). If the configured rate is **0**,
the consultation is **free** and auto-approved. A consultation payment can be used for **only one**
session.

### 6.5 Subsequent bookings with remaining hours
A programme's first payment funds `totalHours`. Once enrolled with hours remaining, the learner books
further sessions **without paying again** — those go straight to `TUTOR_REVIEW` and decrement
`hoursRemaining`. Booking is blocked once hours are exhausted.

### 6.6 Manual payment approval (admin)
1. Admin sees submitted proofs in `/admin/payments`.
2. Admin opens the payment, views the proof image/PDF (via a signed URL), and **approves** or
   **rejects** (with a reason).
3. Approval → `APPROVED`, learner emailed; rejection → `REJECTED`, learner emailed and may re-upload.

### 6.7 Refund (admin)
1. Admin opens an **APPROVED** payment and chooses **Process Refund** (full or partial amount).
2. **Gateway refund:** Stripe is charged first; only on success is the payment marked `REFUNDED`
   (and sessions optionally cancelled). On Stripe failure, nothing changes and the admin is told.
3. **Manual refund:** the admin uploads proof of the bank transfer; the refund completes immediately.
4. Refunds issued directly in the Stripe Dashboard are **synced back** automatically; an
   asynchronous Stripe refund failure restores the payment to `APPROVED`.
5. The learner is notified (in-app + email). **A refunded course is permanently blocked from
   re-booking** (see §7).

### 6.8 Tutor availability & assignment
- Admin **assigns tutors to programmes**; only assigned tutors can be chosen for that programme, and
  a programme without an active assigned tutor is hidden from the public catalogue.
- Tutors set **availability**: recurring weekly windows (days-of-week, repeat-until, excluded dates)
  or specific dates. Availability is checked for full coverage and conflicts when a learner books.

### 6.9 Admin scheduling (slots)
- Admin creates **one-off slots** or **recurring templates**. A template generates one slot per
  matching weekday from **tomorrow** up to its `repeatUntil` date.
- Deleting a template soft-deletes its **future, unbooked** slots but **preserves** slots that have
  active sessions (the admin must cancel those sessions first).

---

## 7. Core Business Rules (the invariants to preserve)

These are the rules that keep the product correct. **Do not break these when adding features.**

### Payments
1. **Payment status lifecycle:** `PENDING → SUBMITTED → APPROVED → REJECTED → REFUNDED`. There is
   **no `FAILED` status** — gateway failures map to `REJECTED`.
2. **Zero-amount payments are auto-approved** as **Free** — no proof, no admin review, no Stripe call.
3. **The webhook is the source of truth** for gateway capture/refund — not the browser redirect. It
   verifies the Stripe `amount_total`/`currency` against the payment record before approving; a
   mismatch leaves the payment **unapproved** and flags admins.
4. **Checkout amount/currency are derived server-side** from the programme/consultation config —
   never trusted from the client.
5. **Payment de-duplication:** a non-terminal payment for the same user+programme+amount+method+
   currency is reused rather than duplicated. Method and currency must match (a manual record is
   never reused by the gateway flow, nor a GBP record for an LKR purchase).
6. A **consultation payment is single-use** — once a session exists for it, it can't fund another.

### Refunds
7. **Gateway refunds call Stripe first**; the payment only becomes `REFUNDED` after Stripe succeeds.
   On failure, the payment stays `APPROVED`. (No money state is changed for money that didn't move.)
8. **Partial refunds still set the payment to `REFUNDED`**; the admin UI shows "Partially Refunded —
   £X of £Y" using the summed completed-refund amount.
9. **A refunded programme permanently blocks new bookings for that programme** for that learner —
   even if they pay again. (Enforced in the session-request guard.)
10. Refunding can **optionally cancel** the related sessions (and, for programme payments, follow-up
    sessions using remaining hours).

### Enrollment hours
11. **One-time payment funds `totalHours`.** Bookings decrement `hoursBooked`/`hoursRemaining`;
    `hoursRemaining` is **clamped at 0** (never negative).
12. **Rejecting or cancelling a session refunds its hours** back to the enrollment so the learner can
    rebook (clamped at 0 on the low end).
13. Enrollment is unique per **learner + programme + sessionType** (1-on-1 and group are tracked
    separately).
13a. **Group enrollments work like 1-on-1** — pay once, then book multiple sessions until the hours
    run out. The group enrollment's total comes from the programme's **`group-live-hours`** (the
    configured group-programme hours). A course must have group-live configured (`group-live-rate` +
    `group-live-hours`) to be bookable as group; the catalogue only offers group booking for such
    courses. If a group booking is attempted on a course **without** group-live configured, the hours
    total can't be resolved and the enrollment is effectively single-session — that's a
    **misconfiguration**, not the intended flow.

### Sessions
14. **Session status lifecycle:** `PENDING → TUTOR_REVIEW → APPROVED → COMPLETED`, with `REJECTED`
    and `CANCELLED` as terminal off-ramps. Allowed transitions:
    - Admin approve: `PENDING → TUTOR_REVIEW` (requires payment `APPROVED`; a tutor must be assigned).
    - Tutor approve: `TUTOR_REVIEW → APPROVED` (only the assigned tutor; provides the video link).
    - Tutor/admin reject: `… → REJECTED` (admin rejects `PENDING`; tutor rejects `TUTOR_REVIEW`).
    - Tutor complete: `APPROVED → COMPLETED` (only the assigned tutor).
    - Cancel: `PENDING | TUTOR_REVIEW | APPROVED → CANCELLED`.
15. **Gateway-approved payments and paid enrollments skip admin review** — their sessions start in
    `TUTOR_REVIEW`. Manual first-time payments start `PENDING`.
16. **Reminders** (24h + 1h) are scheduled **only on tutor approval**, and **cancelled** when an
    approved session is cancelled/rescheduled. A reminder is skipped at fire-time if the session is
    no longer `APPROVED` or has no video link.
17. **Slot exclusivity:** a slot can have only one active (`PENDING/TUTOR_REVIEW/APPROVED`) session;
    a second attempt fails with `SLOT_TAKEN`. Slots are also excluded while temporarily held.
18. **Temporary holds last TEMP_HOLD_DURATION_MINUTES** and auto-expire (belt-and-suspenders: inline cleanup +
    scheduled job). Creating a session releases its slot's holds.
18a. **A course (`PROGRAM`) session requires a selected tutor (`preferredTutorId`).** The learner
    must choose a tutor at booking time; the request is rejected (400) otherwise. The only exception
    is a returning learner already **locked to a tutor** via an enrollment (that tutor is used
    automatically). Consultations (`GENERAL`) need no tutor — an admin assigns one. Enforced
    server-side in `/api/v1/sessions` **and** `/api/v1/bookings` (which requires `tutorId`).

### Catalogue & pricing
19. A programme is **publicly visible/bookable only if** it is active, priced (> 0), not deleted, and
    has **at least one active assigned tutor**.
20. A programme's `price` is computed as the **minimum** of its delivery-type prices.
21. **Regional pricing:** country is geo-detected server-side. **Sri Lanka (`LK`)** users get **LKR**
    pricing when configured (`ProgrammeCountryPrice` per delivery type, or LKR consultation rates);
    everyone else gets **GBP**. Bank details are also country-specific (LK vs default/UK). Both GBP
    and LKR are two-decimal currencies (Stripe minor-unit math is `round(amount × 100)`).
22. Slugs (programme & category) are **auto-generated and made unique** (numeric suffix on clash).

### Access & data
23. **Soft delete everywhere:** records set `deletedAt` instead of being removed; all standard reads
    exclude soft-deleted rows. Hard delete is restricted to already-soft-deleted records (admin only).
24. **Side-effects are best-effort:** email/notification/queue failures are logged but never fail the
    core operation (e.g. approving a session still succeeds if the email queue is down).

---

## 8. Validation Rules & Constraints

| Area | Rule |
|---|---|
| Registration | Name ≥ 2 chars; valid email; phone 7–20 chars matching `[+\d\s\-()]`; password ≥ 8; password == confirm. |
| Password reset | New password ≥ 8 and matches confirm. |
| Bank details | Sort code must be `XX-XX-XX`; country code exactly 2 letters (auto-uppercased); account/bank names required. |
| Payment rejection | Reason 10–500 chars. |
| Session request | `preferredDate` must be **in the future**; `preferredTime` is `HH:mm` (00:00–23:59); ids must be UUIDs; `hoursBooked` > 0; participant emails must be valid. **Course (`PROGRAM`) sessions require `preferredTutorId`** (consultations don't). |
| Recurring slot | `dayOfWeek` 0–6; `repeatUntil` must be a future date. |
| Refund amount | Positive; for partial, ≤ original payment amount. |
| File uploads | Images: JPEG/PNG/GIF/WebP; payment proofs: JPEG/PNG/PDF; **max 10 MB**; magic-byte check rejects content that contradicts the declared type. |
| Delivery types | Must be one of `self-paced`/`live`/`download`/`group-live`; each must have a price ≥ 0; at least one required. |
| Rate limiting | 60 requests/minute/IP by default (per route tunable). |

---

## 9. Notifications & Emails

### In-app notifications (realtime via Supabase)
Created for: payment approved/rejected, session tutor-review/approved/rejected/cancelled/completed/
rescheduled, new session request (to admins), new payment proof (to admins), refund issued. Admin
notifications **fan out to every admin**.

### Transactional emails (Mailgun, queued via QStash, audited in `EmailLog`)
- **Account:** verification (Supabase SMTP), welcome.
- **Payments:** submitted (to admin), approved, rejected.
- **Sessions:** requested (to admin), approved (+ group invites), rejected, rescheduled, cancelled,
  reminders (24h, 1h to learner **and** tutor).
- **Refunds:** refund issued.

All emails are **best-effort** — a queue/provider failure is logged, not fatal. The QStash callback
must be publicly reachable (a cloud QStash limitation in local dev).

---

## 10. Feature Interactions & Dependencies

- **Tutor assignment ↔ catalogue:** removing all active tutors from a programme **hides it** from the
  public catalogue and prevents new bookings.
- **Payment ↔ session:** an admin cannot move a session to `TUTOR_REVIEW` until its payment is
  `APPROVED`. Refunding can cascade to cancel sessions.
- **Enrollment ↔ sessions:** session reject/cancel **returns hours**; new bookings consume them.
- **Slots ↔ holds ↔ sessions:** a slot is unavailable if temporarily held **or** owned by an active
  session; creating a session clears its holds; deleting a recurring template preserves booked slots.
- **Reminders ↔ session status:** reminders are bound to `APPROVED`; cancellation cancels them and
  fire-time re-checks status.
- **Regional pricing ↔ geo ↔ bank details:** the detected country drives both the displayed price
  (currency) and which bank details/instructions are shown.
- **Google Meet ↔ approval:** a Meet link is created on tutor approval (if Google is configured);
  approval emails require a video link.
- **Maintenance mode ↔ everyone:** when enabled, non-whitelisted, non-admin traffic sees a
  maintenance screen (admin, API, auth, and assets bypass it).

---

## 11. Edge Cases & Special Scenarios

- **Zero-amount / free:** auto-approved, no Stripe, shown as **"Free"** (not "Bank Transfer").
- **Hold expiry mid-payment (gateway):** the slot hold may expire during the Stripe round-trip; the
  session can still be created afterward **as long as no other session has claimed the slot** (the
  hold isn't required, only slot exclusivity).
- **Webhook arrives before/after redirect:** the webhook is the **single writer** — it approves the
  payment **and** creates the booking from the stored intent. The success page only **polls and
  displays** status; if the webhook is delayed (e.g. the tunnel was down at pay-time), the page keeps
  showing "Confirming…" and flips to success once Stripe retries the webhook (retries up to 3 days).
  Closing the tab no longer loses the booking.
- **Amount/currency tampering:** a paid Stripe session whose amount/currency doesn't match the record
  is **not** auto-approved; admins are notified to review.
- **Duplicate webhook delivery / double-submit:** approval is idempotent; checkout-session and refund
  creation use idempotency keys.
- **Refund then re-purchase:** currently **blocked** — a prior refunded payment for the programme
  prevents new bookings even with a fresh payment (see §7.9 and §12).
- **Group sessions:** priced by group rates with a participant cap; on approval each participant email
  receives a Meet invite. Participant emails are captured **before** payment in both flows (so they
  ride along in the gateway booking intent); free-text **notes** are still gateway-omitted — see §12.
- **Self-healing enrollment:** a legacy enrollment created with `totalHours = 0` is corrected on next
  access and `hoursRemaining` recomputed.
- **Deactivated account with active sessions:** the account is blocked from signing in; existing
  session/payment records persist (soft-delete policy).

---

## 12. Current Limitations & Known Behaviors

These are intentional or known trade-offs in the current build. Preserve or fix deliberately.

1. **Payment method is environment-global**, not per-transaction: `NEXT_PUBLIC_PAYMENT_METHOD` selects
   manual **or** gateway for the whole deployment.
2. **Refund permanently blocks rebooking** that programme for the learner (even after a new payment).
   This may be stricter than desired; changing it is a deliberate product decision.
3. **Gateway booking creation is webhook-driven** (resolved). The booking intent is captured at
   checkout onto `Payment.pendingBooking`; the Stripe webhook creates the session/booking server-side
   when it approves the payment, so it no longer depends on the browser returning to the success page.
   The success page is display-only. (A pure programme purchase with no pre-chosen slot still shows a
   "Schedule My Session" link — that has no booking to create.) A payment that **fails or is abandoned**
   creates no session, but the intent stays on the row: admin and learner payment views surface a
   `bookingAttempt` summary of what was attempted, and the learner gets a **Try Payment Again** button
   that re-opens checkout from the stored intent (`POST /api/v1/payments/[paymentId]/retry`). This is
   gateway-only; manual payments carry no intent.
4. **Group participant emails are collected before payment** in both the manual and gateway flows
   (so gateway group bookings capture them and the participants receive invites on approval). Free-text
   **notes** are still only collected in the manual confirm step (after payment); gateway-created
   sessions have no notes.
5. **QStash callbacks require a public URL** — in local dev, cloud QStash can't reach `localhost`;
   emails are silently skipped (best-effort) unless a tunnel or the local QStash dev server is used.
6. **Partial refunds flip the whole payment to `REFUNDED`** (with the partial amount shown), rather
   than introducing a distinct "partially refunded" payment status.
7. **Blocked/unfinished areas** are redirected to 404 in middleware: `/admin/subscriptions`,
   `/admin/content`, and **`/my-courses`** (self-paced content delivery is not implemented yet).
8. **Rate limiting is in-memory per instance** — fine for a single region; a multi-region/serverless
   deployment would need a shared store.
9. **CEFR assessment** is keyed by **email** (no login), so results aren't tied to a user account.
10. **Consultation payments are single-use** — booking a second consultation requires a new payment.

---

## 13. Configuration Reference (what changes behavior)

### Environment toggles (deploy-time)
- `NEXT_PUBLIC_PAYMENT_METHOD` — `manual` | `payment_gateway`.
- `NEXT_PUBLIC_REGIONAL_PRICING` — enable country-based pricing.
- `NEXT_PUBLIC_DEV_COUNTRY` — force a country in local dev (e.g. `LK`).
- `SYSTEM_TIMEZONE` — interprets session local times (e.g. `Europe/London`, `Asia/Colombo`).
- `NEXT_PUBLIC_GENERAL_SESSION_HOURLY_RATE` / `…_LK_HOURLY_RATE` — fallback consultation rates.
- Integration keys: Supabase, Stripe (+ webhook secret), QStash (+ signing keys, optional local URL),
  GCS, Mailgun, Google (Meet), reCAPTCHA.

### Runtime config (admin-editable, `SystemConfig`)
- Consultation/session rates (1-on-1 & group, GBP & LKR) and group participant caps.
- Maintenance/restriction mode + IP whitelist.

### Per-record config
- **Programme**: pricing, delivery types, hours, group caps, featured/order, active.
- **ProgrammeCountryPrice**: LKR (or other) prices per delivery type.
- **BankDetails**: per-country transfer instructions.
- **Tutor availability** & **tutor assignments**: who can teach and when.

---

## 14. Quick reference — "if I change X, remember Y"

| Changing… | Preserve… |
|---|---|
| Payment/checkout logic | Server-derived amounts (§7.4), webhook-as-truth (§7.3), free auto-approval (§7.2), method/currency dedup (§7.5). |
| Refund logic | Stripe-first (§7.7), partial → REFUNDED display (§7.8), rebooking block (§7.9), hour refunds (§7.12). |
| Session lifecycle | The allowed transitions and guards (§7.14), payment-approved gate (§7.14), reminder bind/cancel (§7.16). |
| Booking/slots | Slot exclusivity & holds (§7.17–18), enrollment hours ledger (§7.11–13). |
| Catalogue/pricing | Tutor-assignment visibility gate (§7.19), price = min delivery price (§7.20), regional pricing (§7.21). |
| Anything with reads | Soft-delete filtering (§7.23). |
| Anything with side-effects | Best-effort emails/queue (§7.24). |
| Roles/permissions | The LEARNER ⊂ TUTOR ⊂ ADMIN hierarchy and three-layer enforcement (§5). |

---

_For implementation details (file locations, request lifecycle, how to add an endpoint/model/event,
testing), see [ARCHITECTURE.md](./ARCHITECTURE.md)._
