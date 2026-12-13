# SPL Education & Training — Project Architecture

A reference for understanding, navigating, and **extending** this codebase. It documents the
layers, the request lifecycle, the core domain flows, the conventions every file follows, and
step‑by‑step recipes for adding new functionality without breaking the existing patterns.

> Audience: developers joining or extending the project. Read §1–§5 for the mental model, then
> jump to §13 (“How to extend”) when building something new.

---

## 1. Overview & Tech Stack

A full‑stack education platform: marketing site, learner/tutor/admin dashboards, programme
catalogue, live‑session booking, payments (manual bank transfer **and** Stripe), refunds, CEFR
assessments, and transactional email — all in a single Next.js App Router application.

| Concern | Technology |
|---|---|
| Framework | **Next.js 16** (App Router, RSC) + **React 19** |
| Language | **TypeScript** (strict) |
| Database | **PostgreSQL** (Supabase‑hosted) via **Prisma 7** (`@prisma/adapter-pg`) |
| Auth | **Supabase Auth** (email/password, email verification) |
| Server state / data fetching | **TanStack Query v5** (client) + service functions (server) |
| Client state | React Context (`AuthProvider`) + **Zustand** (transient flows) |
| Validation | **Zod** |
| Styling / UI | **Tailwind CSS v4** + **shadcn/ui** (Radix primitives) + lucide icons |
| Forms | **react-hook-form** + `@hookform/resolvers` (zod) |
| Async jobs / scheduling | **Upstash QStash** (event queue + delayed jobs) |
| Payments | **Stripe** (Checkout + webhooks) |
| File storage | **Google Cloud Storage** (private bucket, signed URLs) |
| Email | **Mailgun** (via `mailgun.js`) with DB audit log |
| Video | **Google Meet** (Google Calendar API) |
| Bot protection | **reCAPTCHA v3** |
| Realtime | **Supabase Realtime** (notifications) |
| Charts | Recharts · **Tests**: Vitest + Testing Library |

### Scripts (`package.json`)
- `dev` / `build` (`prisma generate && next build`) / `start`
- `type-check` (`tsc --noEmit`) · `lint` · `format`
- `test` (`vitest run`) · `test:watch`
- `prisma:migrate` · `prisma:migrate:deploy` · `prisma:generate` · `prisma:seed`

---

## 2. High‑Level Architecture

```
                ┌─────────────────────────── Browser (React 19) ───────────────────────────┐
                │  Pages (RSC + client comps) → TanStack Query hooks (hooks/api/*)          │
                │  AuthProvider (Supabase session) · Zustand stores · Server Actions        │
                └───────────────┬───────────────────────────────────────────────┬──────────┘
                                │ fetch /api/v1/*                                 │ server action
                                ▼                                                 ▼
        ┌──────────── proxy.ts (Edge middleware) ────────────┐         actions/*.ts (use server)
        │ refresh Supabase session · route guards · maint.   │
        └───────────────┬────────────────────────────────────┘
                        ▼
        ┌──────────── API Route Handlers (app/api/v1/**/route.ts) ────────────┐
        │  withErrorHandler( withRateLimit( withAuth( handler ) ) )            │
        │  Zod parse → call service(s) → successResponse / errorResponse       │
        └───────────────┬─────────────────────────────────────────────────────┘
                        ▼
        ┌──────────── Services (services/*.ts) — business logic ──────────────┐
        │  Prisma queries · cross‑entity rules · integration calls            │
        │  publishEvent()/scheduleDelayedEvent() for async side‑effects       │
        └───────┬───────────────────────────┬────────────────────┬───────────┘
                ▼                           ▼                    ▼
          Prisma → PostgreSQL        External APIs          QStash (event queue)
                                  (Stripe, GCS, Google,            │
                                   Mailgun, Supabase)              ▼
                                                   /api/v1/webhooks/qstash  → email.service
                                                   /api/v1/webhooks/stripe  → payment/refund.service
```

**Golden rule:** _Route handlers are thin; services hold the logic; Prisma is only touched inside
services._ Components never call Prisma or services directly — they go through `/api/v1` (client) or
server actions/RSC data loaders (server).

---

## 3. Directory Layout

```
app/                       # Next.js App Router
  (auth)/                  #   login, register, forgot/reset password, verify-email
  (public)/                #   marketing site, programmes, policies, assessment, library
  (protected)/             #   learner + tutor dashboards (sessions, payments, profile…)
  admin/                   #   admin panel (users, programmes, payments, sessions, config…)
  api/v1/**/route.ts       #   REST-ish API (93 route files), grouped by resource
    webhooks/{stripe,qstash}#  inbound integration callbacks
  layout.tsx               #   root shell: fonts, Providers, maintenance gate
  marketing/, maintenance/ #   marketing landing + maintenance screen

actions/                   # Server Actions ("use server"): auth, contact, system-config
services/                  # Business logic layer (one file per domain) — see §6
hooks/
  api/                     # TanStack Query hooks (one file per resource) — the client API SDK
  *.ts                     # UI/util hooks (useDebounce, usePagination, realtime, recaptcha…)
components/
  ui/                      # shadcn/ui primitives (57 components)
  shared/                  # cross-cutting (PageHeader, TablePagination, WithPermission…)
  admin/, payments/, sessions/, programmes/, dashboard/, … # feature components
providers/                 # AuthProvider, Providers (QueryClient + Theme + Toaster), Recaptcha
stores/                    # Zustand stores (session-payment.store)
lib/
  api/                     # api-response, error-codes, with-error-handler
  middleware/              # withAuth, withRateLimit
  constants/               # permissions, payment, storage, scheduling, pagination, country…
  validations/             # Zod schemas (auth, payment, session, checkout)
  supabase/                # server/client/admin/middleware Supabase clients
  gcs/, stripe.ts, geo.ts, soft-delete.ts, prisma.ts, query-client.ts, utils/
  generated/prisma/        # Prisma client output (gitignored, run `prisma generate`)
prisma/
  schema.prisma            # data model (see §5)
  migrations/              # SQL migrations
  seed.ts                  # `prisma db seed`
types/                     # shared TS types/DTOs (UI-facing)
__tests__/                 # Vitest (services, lib, app)
docs/                      # this file + integration reviews
proxy.ts                   # Edge middleware (auth refresh + route guards)
```

---

## 4. Request Lifecycle

### 4.1 Client read (e.g. admin payments list)
1. Component calls a hook: `useAllPayments(filters, page, pageSize)` (`hooks/api/use-payments.ts`).
2. Hook issues `fetch("/api/v1/admin/payments?…")`; TanStack Query caches by query key.
3. `proxy.ts` refreshes the Supabase session cookie and lets the request through.
4. Route handler runs the wrapper stack → `withAuth` resolves the DB user + checks permission.
5. Handler calls `getAllPayments(...)` in `payment.service.ts` (Prisma query).
6. Handler returns `successResponse({ items, pagination })` → `{ data: … }` envelope.
7. Hook reads `json.data`, returns typed data; component renders.

### 4.2 Client write (e.g. approve a payment)
1. Component calls a mutation hook (`useApprovePayment().mutate(id)`).
2. `PATCH /api/v1/payments/[id]/approve` → wrappers → service `approvePayment(id)` (Prisma update).
3. Service (or route) fires `publishEvent("payment.approved", { paymentId })` — **best‑effort**.
4. Route returns success; hook `onSuccess` calls `queryClient.invalidateQueries(...)` to refetch.
5. QStash later POSTs `/api/v1/webhooks/qstash`, which dispatches the email (`payment.approved`).

### 4.3 Server render / action
- **RSC pages** read data directly via `actions/*` or services (e.g. `layout.tsx` →
  `getRestrictionConfig()` for the maintenance gate).
- **Server Actions** (`actions/auth.ts`, `contact.ts`, `system-config.ts`) run with `"use server"`
  for form posts and privileged server‑only work (e.g. Supabase admin client).

---

## 5. Data Layer

### 5.1 Prisma
- Client is generated to `lib/generated/prisma` and instantiated once in
  [lib/prisma.ts](../lib/prisma.ts) (singleton, cached on `globalThis` in dev, `PrismaPg` adapter).
- **Always import `{ prisma }` from `@/lib/prisma`** inside services. Never instantiate elsewhere.
- Migrations live in `prisma/migrations`; create with `pnpm prisma:migrate`, deploy with
  `prisma:migrate:deploy`. Seed via `prisma:seed`.

### 5.2 Soft delete ([lib/soft-delete.ts](../lib/soft-delete.ts))
- Most tables have `deletedAt DateTime?`. **Policy: never hard‑delete**; set `deletedAt = now()`.
- Every read query must exclude soft‑deleted rows by spreading `...notDeleted`
  (`{ deletedAt: null }`) into the `where`.
- Helpers: `softDeleteUser/Programme`, `restoreUser/Programme`, `hardDeleteUser/Programme`
  (hard delete only allowed on already soft‑deleted rows; gated by `SOFT_DELETE_*` permissions).

### 5.3 Domain model (key entities & relations)
- **User** — `role` (LEARNER/TUTOR/ADMIN), `authId` links to Supabase Auth (≠ `id`). Owns payments,
  sessions, notifications, enrollments, availability.
- **ProgrammeCategory** (self‑referential tree) → **Programme** (pricing in `deliveryPricing` JSON +
  `liveHourlyRate`/`price`; `ProgrammeCountryPrice` for regional/LKR pricing).
- **Payment** — status `PENDING→SUBMITTED→APPROVED→REJECTED→REFUNDED`; `method` MANUAL/PAYMENT_GATEWAY;
  Stripe ids (`gatewaySessionId`, `gatewayPaymentIntentId`, `gatewayTransactionId`); `pendingBooking`
  (JSON) holds the gateway booking intent the webhook fulfils on approval. Has **Refund[]**.
- **Refund** — `status` PENDING/COMPLETED/FAILED, `method` MANUAL/PAYMENT_GATEWAY.
- **Session** — a booked live session. `status` PENDING/TUTOR_REVIEW/APPROVED/REJECTED/COMPLETED/
  CANCELLED; links learner, tutor, preferredTutor, slot, payment, programme, enrollment;
  `participantEmails`, `reminderMessageIds` (QStash ids), `googleEventId`, `videoLink`.
- **SessionSlot** ← **RecurringSlotTemplate**; **SlotTemporaryBooking** & **TutorAvailabilityHold**
  are short‑lived holds (auto‑expire via QStash delayed jobs).
- **TutorAvailability** (recurring/specific), **TutorProgrammeAssignment** (which tutors teach what).
- **LiveSessionEnrollment** — tracks `totalHours/hoursBooked/hoursRemaining` per learner+programme+type
  (the “one‑time payment funds N hours” model).
- **Notification** (in‑app, realtime), **EmailLog** (audit of every email), **CefrAssessmentQuestion**
  / **UserAssessmentResult**, **SystemConfig** (key/value runtime config), **BankDetails**,
  **ContactInquiry**.

Enums and exact columns: [prisma/schema.prisma](../prisma/schema.prisma).

---

## 6. Services Layer (`services/*.ts`)

Each file owns one domain. Route handlers and server actions call these; nothing else holds business
rules. Catalogue:

| Service | Responsibility (representative functions) |
|---|---|
| `user.service` | `getUserByAuthId` (used by `withAuth`), CRUD, profile, admin updates |
| `payment.service` | `createPayment` (dedup), `openStripeCheckout` (opens a Stripe session for an already-created payment, with an expiry), `handleStripePaymentSuccess/Failure`, approve/reject, `getAllPayments`/`getPaymentById`/`getPaymentsByUserId` (add `hasSession` + a display-safe `bookingAttempt` summary derived from the linked session) |
| `checkout-pricing.service` | `resolveCheckoutPrice` — **server-side** amount/currency (GBP/LKR) from programme/config |
| `checkout-fulfillment.service` | `createPendingSessions` — creates the booking up front as **PAYMENT_PENDING** at checkout (reserving the slot before any charge); `confirmPaidSession` — on payment success transitions it to TUTOR_REVIEW (PROGRAM) / PENDING (GENERAL) and creates the programme enrollment; `cancelPendingSessions` — on expiry/failure soft-deletes it, freeing the slot. Because the slot is held from checkout, a rival is blocked at *their* checkout — no paid-but-unbookable race, no auto-refund |
| `booking.service` | `createProgrammeBooking` — shared by `POST /api/v1/bookings` (manual) and the gateway webhook; validates programme/tutor/enrollment/hours and creates PROGRAM sessions. Throws `BookingError` (carries `httpStatus` for the route) |
| `refund.service` | `createRefund`, `processGatewayRefund` (Stripe-first), `syncExternalStripeRefund`, `markGatewayRefundFailed`, `cancelRefundSessions` |
| `session.service` | `createSessionRequest`, tutor/admin approve & reject, `completeSession`, `cancelSession`, `scheduleSessionReminders` |
| `session-slot.service` | slot CRUD, `getPaginatedSlots`, availability checks, temporary booking holds |
| `recurring-slot.service` | recurring slot templates + affected-session lookups |
| `tutor-availability.service` | tutor availability windows + holds + booking conflict checks |
| `tutor-assignment.service` | assign/unassign tutors to programmes |
| `enrollment.service` | `getOrCreateEnrollment`, `addBookedHours`, `refundBookedHours` (hours ledger) |
| `programme.service` / `category.service` / `country-price.service` | catalogue + regional pricing |
| `notification.service` | in-app notifications (+ `createAdminNotifications` fan-out) |
| `email.service` | all transactional emails (Mailgun) with `EmailLog` audit; `email-template.service` previews |
| `queue.service` | `publishEvent` / `scheduleDelayedEvent` / `cancelScheduledEvent` (QStash) — best-effort |
| `storage.service` | GCS upload/validate (profile photos, payment/refund proofs, banners) + signed URLs |
| `google-meet.service` | create/delete Google Meet links via Calendar API |
| `cefr-assessment-*` | AI-generated CEFR assessments (generator, scoring, admin, db, prompt-builder) |
| `assessment.service`, `content.service`, `subscription.service`, `db-snapshot.service` | misc domains |

Note: `user.service.legacy.ts` is being phased out — prefer `user.service.ts`.

---

## 7. Authentication & Authorization

### 7.1 Identity (Supabase Auth)
- Sessions are cookie‑based. [proxy.ts](../proxy.ts) calls `updateSession()` on every request to
  refresh the cookie (fail‑open if Supabase is down).
- **`authId` (Supabase UUID) ≠ `users.id` (DB PK).** `withAuth` looks up the DB user via
  `getUserByAuthId` so handlers receive the DB id (needed for FKs).

### 7.2 Authorization layers (defence in depth)
1. **Edge guards** (`proxy.ts`): redirect unauthenticated users off `/dashboard|/admin|/tutor|…`,
   redirect wrong‑role users off `/admin` and `/tutor`, redirect logged‑in users off auth pages.
2. **API guards** ([lib/middleware/auth.ts](../lib/middleware/auth.ts)): `withAuth(handler, { permission })`
   validates the session, resolves the DB user, and checks role/permission.
3. **UI guards**: `useRequireAuth(roles)` (page-level redirect) and `<WithPermission>` /
   `useSession().hasPermission(...)` (conditional rendering).

### 7.3 RBAC ([lib/constants/permissions.ts](../lib/constants/permissions.ts))
- Permissions are `resource:action` strings; roles map to a **static** permission array (no DB join).
- `LEARNER ⊂ TUTOR ⊂ ADMIN` (ADMIN = all). `roleHasPermission(role, perm)` is the single check used
  by both API and UI.
- `DB_ROLES` (ADMIN/TUTOR/LEARNER) ↔ `UI_ROLES` (admin/tutor/learner) via `DB_ROLE_TO_UI_ROLE`.

---

## 8. API Route Conventions

Every handler is composed of three wrappers (outermost first):

```ts
export const POST = withErrorHandler(      // → maps Prisma/Zod/unknown errors to error envelopes
  withRateLimit(                            //   → 60 req/min/IP in-memory (tune per route)
    withAuth(                               //     → session + DB user + permission check
      async (request, context, user) => {
        const body = await request.json();
        const parsed = schema.safeParse(body);          // Zod validation
        if (!parsed.success) return errorResponse(VALIDATION_ERROR, …, 400);
        const result = await someService(...);          // business logic
        return successResponse(result, 201);
      },
      { permission: PERMISSIONS.X }
    )
  )
);
```

- **Response envelope** ([lib/api/api-response.ts](../lib/api/api-response.ts)):
  success = `{ data }`, error = `{ error: { code, message, userMessage, status } }`.
  `userMessage` is safe to show users; `message` is for logs/devs.
- **Error codes** ([lib/api/error-codes.ts](../lib/api/error-codes.ts)): `UNAUTHORIZED`, `FORBIDDEN`,
  `NOT_FOUND`, `CONFLICT`, `VALIDATION_ERROR`, `RATE_LIMITED`, `INTERNAL_ERROR`.
- `withErrorHandler` auto‑maps Prisma `P2025`→404, `P2002`→409, Zod issues→400, else→500.
- Dynamic params: `context.params` is a **Promise** (`const { id } = await context.params`).
- Rate limiter is in‑memory per instance (fine for single region; swap for Redis if multi‑region).

---

## 9. Async Processing & Scheduling

The platform never blocks a user request on email/side‑effects. Two QStash patterns:

- **Fire‑and‑forget events** — `publishEvent("payment.approved", { paymentId })` enqueues a job that
  QStash POSTs to `/api/v1/webhooks/qstash`.
- **Delayed jobs** — `scheduleDelayedEvent("session.reminder", payload, notBeforeUnix)` returns a
  message id (stored on the entity, e.g. `Session.reminderMessageIds`, slot/hold `qstashMessageId`)
  so it can be cancelled with `cancelScheduledEvent(id)` on reschedule/cancel.

`queue.service` is **best‑effort**: it catches and logs QStash failures and returns `null` instead of
throwing, so a queue outage can never 500 the core operation. The client base URL respects
`QSTASH_URL` (local dev server) and the callback URL respects `QSTASH_CALLBACK_BASE_URL` /
`NEXT_PUBLIC_SITE_URL` (must be publicly reachable for cloud QStash).

**Event dispatcher** ([webhooks/qstash/route.ts](../app/api/v1/webhooks/qstash/route.ts)) is signed
(`verifySignatureAppRouter`) and switch‑dispatches `eventType` → the right email/cleanup:
`user.verified`, `payment.{submitted,approved,rejected}`, `session.{requested,approved,rejected,
rescheduled,cancelled,reminder}`, `slot.temporary-booking.expired`, `tutor-availability.hold.expired`.

---

## 10. Integrations

| Integration | Entry point | Notes |
|---|---|---|
| **Stripe** | `lib/stripe.ts` (lazy singleton), `payment.service`, `refund.service` | Checkout Sessions; inbound `webhooks/stripe` (signature‑verified) is the **source of truth** for capture/refund status; amount/currency verified server-side |
| **QStash** | `queue.service`, `webhooks/qstash` | events + delayed jobs (§9) |
| **Google Cloud Storage** | `lib/gcs/client.ts`, `storage.service` | private bucket; uploads return GCS paths; reads via 1‑hour **signed URLs** (`generateProofSignedUrl`) |
| **Mailgun** | `email.service` (+ `lib/email-layout.ts`, `email-logger.ts`) | every send is recorded in `EmailLog` (status/provider id/error) |
| **Google Meet** | `google-meet.service` | created on session approval; `googleEventId` stored for later deletion |
| **Supabase Realtime** | `hooks/use-realtime-notifications.ts` | subscribes to `notifications` INSERTs → invalidates notification queries |
| **reCAPTCHA v3** | `RecaptchaProvider`, `lib/recaptcha.ts`, `use-recaptcha.ts` | gated by `NEXT_PUBLIC_ENABLE_RECAPTCHA` |
| **Geo** | `lib/geo.ts`, `api/v1/geo` | country detection (`x-vercel-ip-country`/`cf-ipcountry`/`NEXT_PUBLIC_DEV_COUNTRY`) for regional pricing |

---

## 11. Frontend Architecture

### 11.1 Providers ([providers/Providers.tsx](../providers/Providers.tsx))
`ThemeProvider → AuthProvider → QueryClientProvider` (+ Toaster + Devtools). Wrapped around the app
in `layout.tsx` (unless maintenance mode is on).

### 11.2 Auth context ([providers/AuthProvider.tsx](../providers/AuthProvider.tsx))
- `useSession()` → `{ session, status, signIn, signOut, hasPermission }`.
- `useRequireAuth(roles)` → `{ isAuthorized, roleDashboard, … }` for page‑level guards.
- On sign‑in/out it `queryClient.clear()`s to avoid cross‑user cache bleed, and re‑checks
  `/api/v1/users/me` to catch deactivated accounts.

### 11.3 Data fetching — TanStack Query hooks (`hooks/api/*`)
This folder is the **client‑side API SDK**. One file per resource (`use-payments`, `use-sessions`,
`use-session-slots`, `use-enrollments`, `use-notifications`, …). Conventions:
- Each file exports a `xKeys` **query‑key factory** (e.g. `paymentKeys`, `slotKeys`) — always build
  keys through it so invalidation is consistent. Hierarchical keys (`["session-slots","admin",…]`)
  let a broad `invalidateQueries({ queryKey: ["session-slots"] })` refresh everything under it.
- Queries return `json.data`; mutations `invalidateQueries(...)` in `onSuccess`.
- Server pagination shape: `{ items, pagination: { total, page, pageSize, pageCount } }` (mirror
  `/admin/payments`). Render with the shared `<TablePagination>` (`components/shared`).
- `query-client.ts` defaults: `staleTime 60s`, `retry 1`, no refetch‑on‑focus.

### 11.4 Components
- `components/ui/*` — shadcn/Radix primitives (don’t hand‑roll; compose these).
- `components/shared/*` — `PageHeader`, `TablePagination`, `WithPermission`, `EmptyState`,
  `ConfirmDialog`, `LoadingSpinner`, etc.
- Feature folders (`admin/`, `payments/`, `sessions/`, `programmes/`, `dashboard/`…) hold
  domain components and their small co‑located helpers (e.g. `payment-utils.ts`,
  `payment-status-utils.ts`).

### 11.5 Client state
- **Server state** lives in TanStack Query (don’t duplicate it in React state).
- **Transient flow state** (multi‑step wizards) uses Zustand — see
  `stores/session-payment.store.ts`. The Stripe checkout round‑trip does **not** rely on
  `sessionStorage`: the booking intent is sent with the checkout request and persisted on the
  `Payment.pendingBooking` JSON column, so the webhook can create the booking server‑side even if the
  browser tab never returns (see §16.3).

---

## 12. Cross‑Cutting Conventions

- **Naming**: DB columns `snake_case` (`@map`), Prisma/TS `camelCase`, permissions `resource:action`,
  query keys via the per‑resource factory, services `verbNoun` (`createX`, `getX`, `approveX`).
- **Validation**: Zod in `lib/validations/*` for shared schemas, inline Zod for one‑off routes.
- **Money**: integer‑safe `Math.round(amount * 100)` for Stripe minor units (GBP & LKR both
  two‑decimal). Display via `formatCurrency(amount, currency)` (`lib/utils/currency.ts`) — never
  hard‑code a `£`.
- **Time/zones**: format with `lib/utils/tz.ts` helpers (`formatSessionDateLong`, `formatSessionTime`),
  driven by `SYSTEM_TIMEZONE`. Slots/holds store `HH:mm` strings; sessions store `DateTime`.
- **Pagination**: default `PAGE_SIZE = 10` (`lib/constants/pagination.ts`); prefer server‑side
  pagination for unbounded lists.
- **Soft delete**: spread `...notDeleted` into every read `where`.
- **Best‑effort side‑effects**: email/notification/queue calls are wrapped so failures log but don’t
  fail the request (`.catch(...)` or the service swallows internally).
- **Idempotency**: external mutations use idempotency keys (`checkout-{paymentId}-…`, `refund-{id}`);
  webhook handlers are written to be safely re‑deliverable.

---

## 13. How to Extend (recipes)

### 13.1 Add a new API endpoint
1. Create `app/api/v1/<resource>/route.ts` (or `[id]/route.ts`).
2. Wrap: `withErrorHandler(withRateLimit(withAuth(handler, { permission: PERMISSIONS.X })))`.
3. Validate input with a Zod schema (add to `lib/validations` if reused).
4. Put logic in a **service** function (create/extend a `services/*.ts` file) — not in the route.
5. Return `successResponse(data, status)`; use `errorResponse(code, msg, userMsg, status)` for failures.
6. Add a `hooks/api/use-<resource>.ts` query/mutation + key factory for the client.

### 13.2 Add a new database model / field
1. Edit `prisma/schema.prisma` (use `@map` for snake_case columns; add `deletedAt` if soft‑deletable;
   add indexes for FKs and filters).
2. `pnpm prisma:migrate` (creates SQL migration + regenerates client).
3. Add/extend the owning **service**; spread `...notDeleted` in reads.
4. Surface via API route + query hook; add a UI type/DTO in `types/` if client‑facing.

### 13.3 Add a permission / change role access
1. Add the constant to `PERMISSIONS` in `lib/constants/permissions.ts`.
2. Add it to the relevant role arrays (`LEARNER/TUTOR_PERMISSIONS`; ADMIN auto‑gets all).
3. Enforce in the API via `withAuth(handler, { permission: PERMISSIONS.NEW })`.
4. Gate UI with `<WithPermission permission={…}>` or `useSession().hasPermission(…)`.

### 13.4 Add an async event (email/side‑effect)
1. From a service/route, call `publishEvent("namespace.action", { …ids })` (best‑effort — don’t await
   as a hard dependency).
2. Add a `case "namespace.action":` to [webhooks/qstash/route.ts](../app/api/v1/webhooks/qstash/route.ts)
   that re‑loads the entity and performs the side‑effect (e.g. an `email.service` send).
3. For scheduled work use `scheduleDelayedEvent(...)`, persist the returned id, and call
   `cancelScheduledEvent(id)` on reschedule/cancel.

### 13.5 Add a transactional email
1. Add `sendXEmail(...)` to `email.service.ts` (compose with `lib/email-layout.ts`; it auto‑writes an
   `EmailLog`).
2. Trigger it from the qstash dispatcher case (§13.4), not inline in the request path.

### 13.6 Add a paginated admin table
1. Service: add `getPaginatedX({ page, pageSize })` returning `{ items, pagination }` (skip/take + count).
2. Route: accept `?page&pageSize`, return that shape.
3. Hook: `useXPaginated(page, pageSize)` under a hierarchical key; render with `<TablePagination>`.
   (Reference implementation: `AdminPaymentsList` / `getAllPayments` and the admin slots table.)

### 13.7 Add an external integration
- Put the client/SDK init in `lib/<integration>.ts` (lazy singleton; read secrets from `process.env`).
- Wrap calls in a `services/<integration>.service.ts`; keep them best‑effort where they’re side‑effects.
- Inbound callbacks go under `app/api/v1/webhooks/<integration>/route.ts` and **must verify signatures**
  and be idempotent.

---

## 14. Configuration & Environment

Config comes from two places:
- **Build/secret env** (`.env`, see `.env.example`): Supabase keys, `DATABASE_URL`/`DIRECT_URL`,
  Mailgun, QStash (`QSTASH_TOKEN`, signing keys, optional `QSTASH_URL`/`QSTASH_CALLBACK_BASE_URL`),
  Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, publishable), GCS, Google, reCAPTCHA,
  `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_PAYMENT_METHOD` (`manual`|`payment_gateway`),
  `NEXT_PUBLIC_REGIONAL_PRICING`, `SYSTEM_TIMEZONE`, `NEXT_PUBLIC_DEV_COUNTRY`.
- **Runtime DB config** (`SystemConfig` table, via `actions/system-config.ts` & `api/v1/system-config`):
  session rates, maintenance/restriction mode + IP whitelist, group participant limits — editable in
  the admin panel without a redeploy.

**Maintenance mode**: `layout.tsx` reads `getRestrictionConfig()` and renders `<MaintenanceScreen>`
for non‑whitelisted IPs, bypassing `/admin`, `/api/`, `/login`, assets.

---

## 15. Testing

- **Vitest** (`vitest.config.ts`, jsdom env, `@` alias, setup in `__tests__/setup.ts`).
- Layout: `__tests__/services` (business logic with `vi.mock("@/lib/prisma")` + mocked integrations),
  `__tests__/lib` (pure utils + shared Zod schemas, e.g. `checkout-validation` and `booking-intent-summary`), `__tests__/app`
  (component/integration, e.g. the display‑only payment‑success page).
- Pattern: services are unit‑tested by mocking `@/lib/prisma` and external clients (`@/lib/stripe`,
  `@/services/queue.service`) so no DB/network is touched. `$transaction` is mocked to support both the
  callback form `(fn) => fn(tx)` and the array form `(arr) => Promise.all(arr)`. Gateway retry is
  covered by `__tests__/services/payment-retry-checkout` (guards + happy path, `@/lib/stripe` mocked).
- Run: `pnpm test` (CI) / `pnpm test:watch`. Keep `pnpm type-check` green — it’s the primary guardrail.

---

## 16. Core Domain Flows (reference)

### 16.1 Authentication
Register (Supabase + custom SMTP verification) → verify email → `user.verified` event →
`sendWelcomeEmail`. Sign‑in checks email‑verified **and** that the DB account is active (not
soft‑deleted) before establishing the app session.

### 16.2 Payment — manual (bank transfer)
`createPayment` (PENDING) → learner uploads proof to GCS (`submitPaymentProof`, → SUBMITTED) → admin
reviews → `approvePayment` (APPROVED) / `rejectPayment` (REJECTED) → `payment.approved|rejected` event
→ email. Zero‑amount payments auto‑approve and display as **“Free”**.

### 16.3 Payment — gateway (Stripe)
The booking is created server‑side by the **webhook**, not the browser. The client sends both the
pricing context **and** the booking intent (`booking`, validated by
[lib/validations/checkout.ts](../lib/validations/checkout.ts)) to `POST /api/v1/payments/checkout`;
the checkout route resolves the amount/currency **server‑side** (`checkout-pricing.service`, incl. LKR
for LK), then **`createPendingSessions`** creates the booking up front as **`PAYMENT_PENDING`** —
reserving the slot — before `openStripeCheckout` opens an expiring Stripe session and redirects. A taken
slot fails here (409) before any charge, so a rival is blocked at *their* checkout.

After the user pays, **`webhooks/stripe`** (`checkout.session.completed`) verifies the signature +
amount/currency → `handleStripePaymentSuccess` sets APPROVED → **`confirmPaidSession`** transitions the
existing PAYMENT_PENDING session to TUTOR_REVIEW (PROGRAM) / PENDING (GENERAL) and creates the programme
enrollment → `payment.approved` event fires the email. It is **idempotent** and runs before the email so
a Stripe retry can't double‑send. On expiry/failure (`checkout.session.expired` /
`payment_intent.payment_failed`) → payment REJECTED and **`cancelPendingSessions`** soft-deletes the
session, freeing the slot. Because the slot was held from checkout, the old paid-but-unbookable race (and
its auto-refund) can no longer happen.

The **success page is display‑only**: it polls `getPaymentById` and shows status — "Confirming…"
while SUBMITTED, "Payment Complete" once APPROVED (+ "View My Sessions" when `hasSession`, else a
"Schedule My Session" fallback for booking‑less programme purchases). It never creates the booking
itself. If the webhook is delayed (e.g. the tunnel was down at pay‑time), the page keeps polling and
flips to success once Stripe retries the webhook (retries up to 3 days).

**Failed/abandoned attempts stay visible.** Because the intent lives on the payment row (not as a
draft session), a payment that never completes has no session — but `getPaymentById`/list reads expose
a compact `bookingAttempt` summary (derived by [lib/booking-intent-summary.ts](../lib/booking-intent-summary.ts),
raw JSON stripped from the wire) whenever a gateway payment has an intent and no session. The **admin
payments table** shows an "Attempted booking: …" note and the **learner payment history** shows
"Booking not completed: …" with a **Try Payment Again** button. That button calls
`POST /api/v1/payments/[paymentId]/retry` → `retryGatewayCheckout`, which re-validates the stored
intent, re-applies the refunded-programme guard, and re-opens Stripe checkout reusing the original
amount/currency/intent (a REJECTED attempt creates a fresh payment row; an abandoned SUBMITTED one is
reused via `createPayment` dedup). This is **gateway-only** — manual payments never carry a
`pendingBooking`, so `bookingAttempt` is always null for them and the retry path rejects them
(`INVALID_METHOD`).

### 16.4 Refund
Admin initiates (full/partial). **Gateway**: `createRefund` (PENDING) → `processGatewayRefund` calls
Stripe **first**; only on success → refund COMPLETED + payment REFUNDED (+ optional session
cancellation). **Manual**: proof‑backed, completed in one transaction. Dashboard‑initiated Stripe
refunds sync back via `charge.refunded`; async failures via `refund.failed`. Admin list shows
“Partially Refunded — £X of £Y”.

### 16.5 Session booking / request
Learner picks a slot (creating a short‑lived `SlotTemporaryBooking`/`TutorAvailabilityHold` that
auto‑expires via a QStash delayed job) → pays (manual or gateway) → `createSessionRequest`
(TUTOR_REVIEW for gateway‑approved/enrolled, else PENDING) → admin/tutor approves → Google Meet link
created, `scheduleSessionReminders` enqueues 24h/1h reminders → `session.approved` event emails the
learner (+ group participant invites). Reschedule/cancel cancels the scheduled reminders and Meet
event. Hours are tracked in `LiveSessionEnrollment` (book/refund hours).

---

### Quick file map for the impatient
- New endpoint → `app/api/v1/**/route.ts` (+ `hooks/api/use-*.ts`)
- New logic → `services/*.ts`
- New table → `prisma/schema.prisma` (+ migration)
- New permission → `lib/constants/permissions.ts`
- New async email → `services/email.service.ts` + `webhooks/qstash/route.ts` case
- New UI primitive → compose from `components/ui/*`; cross‑cutting → `components/shared/*`
