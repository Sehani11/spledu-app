# E2E Flows — catalogue

The flows we have today. Each runs headed, single‑worker, against the real app. When you add
a new `*.flow.spec.ts`, add a row here. For conventions and how to write one, see
[GUIDE.md](./GUIDE.md).

**Run one:** `pnpm test:e2e:flow:<name>`  ·  **Run all flows:** `pnpm test:e2e:flow`
**Clean up data afterwards (and before programme flows):** `pnpm test:e2e:flow:cleanup`

Most flows skip themselves unless the `E2E_*` credentials are present; paid flows also need
the Stripe test keys (`stripeTestReady()`).

---

## Smoke (`*.smoke.spec.ts`, no login)

Runs in the `smoke` project via `pnpm test:e2e`.

| File | Checks |
|------|--------|
| [`slot-booking.smoke.spec.ts`](../../e2e/slot-booking.smoke.spec.ts) | Landing page renders · login page shows the sign‑in form · the booking page is auth‑gated (unauthenticated → `/login`). |

---

## Slot‑hold (the `PAYMENT_PENDING` slot guarantee)

A `PAYMENT_PENDING` session holds the slot/hours for the payment's lifetime; an expired/failed
checkout frees it with **no auto‑refund**, and the learner re‑books.

| Script | File | Covers |
|--------|------|--------|
| `test:e2e:flow:slot-hold-consultation` | [`booking-slot-hold-consultation.flow.spec.ts`](../../e2e/booking-slot-hold-consultation.flow.spec.ts) | 1‑on‑1: held slot blocks a rival; an **expired** checkout frees it and the learner re‑books. Group: same via a **declined** card. |
| `test:e2e:flow:slot-hold-programme`    | [`booking-slot-hold-programme.flow.spec.ts`](../../e2e/booking-slot-hold-programme.flow.spec.ts) | 1‑on‑1: held tutor slot blocks others + **no remaining hours until paid**; expired checkout frees it. Group: same via a declined card. |

---

## Approve / reject lifecycle

Pay → tutor review → approve, tutor‑reject, admin‑reject, cancel — the full post‑payment
session lifecycle. (Refund coverage was moved out into the dedicated refund flows below.)

| Script | File | Covers |
|--------|------|--------|
| `test:e2e:flow:consultation`       | [`consultation-booking-approve-reject.flow.spec.ts`](../../e2e/consultation-booking-approve-reject.flow.spec.ts) | Consultation 1‑on‑1 — approve, tutor‑reject, admin‑reject, cancel. |
| `test:e2e:flow:consultation-group` | [`consultation-group-approve-reject.flow.spec.ts`](../../e2e/consultation-group-approve-reject.flow.spec.ts) | Consultation **group** — approve, tutor‑reject, admin‑reject, cancel. |
| `test:e2e:flow:programme`          | [`programme-booking-approve-reject.flow.spec.ts`](../../e2e/programme-booking-approve-reject.flow.spec.ts) | Course 1‑on‑1 — pay, approve, then book remaining hours and reject. |
| `test:e2e:flow:programme-group`    | [`programme-group-approve-reject.flow.spec.ts`](../../e2e/programme-group-approve-reject.flow.spec.ts) | Course **group** — pay, approve, then book remaining hours and reject. |

---

## Refunds (gateway / Stripe test refunds)

Driven entirely through the real admin UI: `RefundDialog` for the refund, and the
**Cancel Sessions** button (Refunds tab) for cancelling sessions after a refund.

| Script | File | Covers |
|--------|------|--------|
| `test:e2e:flow:consultation-refunds` | [`consultation-refunds.flow.spec.ts`](../../e2e/consultation-refunds.flow.spec.ts) | Full refund (session kept) · partial refund · refund **+ cancel immediately** · refund **then cancel afterwards**. |
| `test:e2e:flow:programme-refunds`    | [`programme-refunds.flow.spec.ts`](../../e2e/programme-refunds.flow.spec.ts) | Full refund (session kept) · refund + cancel immediately · refund then cancel afterwards. Proves the cancel **cascades to remaining‑hours follow‑up sessions** (no `paymentId`). |

> Run `pnpm test:e2e:flow:cleanup` before the programme refund flow — it needs a free tutor
> window inside the `/sessions/book` horizon.

---

## Region / currency pricing

The learner's geo resolves the configured region price (LKR for LK, GBP fallback elsewhere),
with the group participant cap enforced.

| Script | File | Covers |
|--------|------|--------|
| `test:e2e:flow:consultation-region-pricing`       | [`consultation-region-pricing.flow.spec.ts`](../../e2e/consultation-region-pricing.flow.spec.ts) | Consultation 1‑on‑1 resolves the region price (LKR for LK, else GBP). |
| `test:e2e:flow:consultation-group-region-pricing` | [`consultation-group-region-pricing.flow.spec.ts`](../../e2e/consultation-group-region-pricing.flow.spec.ts) | Consultation group resolves the region price + enforces the participant cap. |
| `test:e2e:flow:programme-region-pricing`          | [`programme-region-pricing.flow.spec.ts`](../../e2e/programme-region-pricing.flow.spec.ts) | Course 1‑on‑1: LKR+GBP course resolves the learner's geo currency; GBP‑only always GBP. |
| `test:e2e:flow:programme-group-region-pricing`    | [`programme-group-region-pricing.flow.spec.ts`](../../e2e/programme-group-region-pricing.flow.spec.ts) | Course group: same, for group pricing. |

---

## Manual setup (seed data, no assertions)

Seed availability/courses/slots and leave them in place for manual exploration — not
assertion flows.

| Script | File | Does |
|--------|------|------|
| `test:e2e:flow:consultation-setup` | [`consultation-setup-manual.flow.spec.ts`](../../e2e/consultation-setup-manual.flow.spec.ts) | Seeds tutor availability + 1‑on‑1 and group consultation slots. |
| `test:e2e:flow:programme-setup`    | [`programme-setup-manual.flow.spec.ts`](../../e2e/programme-setup-manual.flow.spec.ts) | Seeds availability, a course, and the tutor assignment. |
