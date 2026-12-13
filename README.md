# education-platform-nextjs

## Local setup

### Prereqs

- **Node.js**: `>= 20.19` (recommended: **22.12** via `.nvmrc`)
- **pnpm**: `>= 9` (e.g. `corepack enable pnpm`)

### Install

If you use nvm:

```bash
nvm install
nvm use
```

Then install deps:

```bash
pnpm install
```

### Environment

Create a local env file (or update your existing one):

```bash
cp .env.example .env
```

If this repo does not include `.env.example`, keep using your existing `.env` and ensure it contains the required keys for Prisma + any external services you use.

### Database (Prisma)

Generate Prisma client:

```bash
pnpm run prisma:generate
```

Run migrations (dev):

```bash
pnpm run prisma:migrate
```

### Run locally

```bash
pnpm dev
```

## Testing

| Command | What it runs |
| --- | --- |
| `pnpm test` / `pnpm run test:watch` | **Unit** — fast, fully mocked, no DB or network (`__tests__/**`). |
| `pnpm run test:e2e` | **E2E (Playwright)** — boots the real app. Smoke specs check it serves and gates auth (no credentials needed). Add `--headed` to watch the browser. |
| `pnpm run test:e2e:flow` | **Visible slot flow** — headed, watchable walk through admin-creates-slot → learner-holds-slot → lock proven → a rival pays first → learner auto-refunded, against the real dev app + DB (real Stripe test mode). See below. |
| `pnpm run type-check` | `tsc --noEmit`. |

First time only, install the Playwright browsers: `pnpm exec playwright install`.

### Visible slot flow (`test:e2e:flow`)

A headed, slowed-down browser walk through the slot lifecycle so you don't have to
repeat it by hand. It logs in an admin + learner by injecting a Supabase session,
so set `E2E_*` credentials for two existing dev accounts (see `.env.example`); it
**auto-skips** if they're unset. Tune the pace with `E2E_SLOWMO` (ms/action,
`0` = full speed).

After proving the hold it runs the **paid tail for real**: a rival books and pays
the same slot first (a signature-valid Stripe webhook delivers their success),
then the learner's delayed payment lands — backed by a genuine Stripe test-mode
charge — so the app issues a real refund via Stripe and notifies the learner,
who sees the payment turn "Refunded". This needs the Stripe test keys
(`STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`); the tail **auto-skips** if
they're absent.

Everything the run writes to the dev DB (the slot, temp hold, payments, the
rival's session, the refund and notifications) is hard-deleted on teardown, so
back-to-back runs don't litter — the Stripe test-mode charge/refund live only in
Stripe's test data. The dev API rate-limits to 60 req/min per IP, so wait a
minute between back-to-back runs.

# splet-app
# spledu-app
