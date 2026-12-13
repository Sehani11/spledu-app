import { test as setup, expect } from "@playwright/test";
import fs from "node:fs";

import { getSessionCookies } from "./helpers/supabase-auth";
import { AUTH_DIR, ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./helpers/paths";

// Runs once before the slot-flow project. Logs the admin + learner + tutor in
// programmatically (Supabase session injection — no UI form) and saves a
// Playwright storage state for each, so the real tests can open several
// authenticated browser contexts side by side.
//
// Credentials come from the environment so no secrets live in the repo:
//   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD     — an ADMIN account
//   E2E_LEARNER_EMAIL / E2E_LEARNER_PASSWORD — a LEARNER account
//   E2E_TUTOR_EMAIL / E2E_TUTOR_PASSWORD     — a TUTOR account
// All accounts must already exist in the target Supabase project + app DB.

const creds = {
  admin: { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD },
  learner: { email: process.env.E2E_LEARNER_EMAIL, password: process.env.E2E_LEARNER_PASSWORD },
  tutor: { email: process.env.E2E_TUTOR_EMAIL, password: process.env.E2E_TUTOR_PASSWORD },
};

const haveCreds = Object.values(creds).every((c) => c.email && c.password);

setup("authenticate admin + learner + tutor", async ({ browser, baseURL }) => {
  setup.skip(
    !haveCreds,
    "Set E2E_ADMIN_EMAIL/PASSWORD, E2E_LEARNER_EMAIL/PASSWORD and E2E_TUTOR_EMAIL/PASSWORD to run the visible flows."
  );

  fs.mkdirSync(AUTH_DIR, { recursive: true });

  for (const [role, statePath] of [
    ["admin", ADMIN_STATE] as const,
    ["learner", LEARNER_STATE] as const,
    ["tutor", TUTOR_STATE] as const,
  ]) {
    const { email, password } = creds[role];
    const cookies = await getSessionCookies(email!, password!);

    const context = await browser.newContext();
    await context.addCookies(cookies.map((c) => ({ ...c, url: baseURL! })));

    // Sanity-check the session actually authenticates before saving it.
    const page = await context.newPage();
    await page.goto("/dashboard");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });

    await context.storageState({ path: statePath });
    await context.close();
  }
});
