import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";

// Load the app's env (.env / .env.local) so the auth setup can reach Supabase
// and the dev server boots with the same config the app uses.
dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: false });

// Two E2E layers:
//  • smoke      — boots the real app, checks it serves and gates auth (no login).
//  • slot-flow  — VISIBLE, authenticated booking journeys through the real UI.
//                 Every `*.flow.spec.ts` runs here, so new flows are picked up
//                 automatically (e.g. booking-slot-hold). Needs E2E_*
//                 credentials; auto-skips without them. Run headed:
//                   pnpm test:e2e --headed   (or --ui)
const PORT = Number(process.env.PORT ?? 3000);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "smoke",
      testMatch: /.*\.smoke\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "slot-flow",
      testMatch: /.*\.flow\.spec\.ts/,
      dependencies: ["setup"],
      // The flow walks many steps across two browsers, slowed down for viewing —
      // give it room beyond the 30s default.
      timeout: 150_000,
      use: {
        ...devices["Desktop Chrome"],
        // Slow the actions down so the headed run is actually watchable.
        // Override with E2E_SLOWMO=0 for a fast run.
        launchOptions: { slowMo: Number(process.env.E2E_SLOWMO ?? 400) },
      },
    },
  ],
  webServer: {
    command: "pnpm dev",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000, // first `next dev` compile can be slow
  },
});
