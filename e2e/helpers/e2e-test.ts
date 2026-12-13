import { test as base, expect, chromium, devices } from "@playwright/test";

export { expect, chromium, devices };
export type {
  APIRequestContext,
  Browser,
  BrowserContext,
  Locator,
  Page,
  Response,
} from "@playwright/test";

let patched = false;

/**
 * A shared `test` for every E2E flow that, during a --headed run, makes the ACTIVE
 * actor's browser window jump to the FRONT as the flow moves between actors — so you
 * can clearly follow the process (admin → tutor → learner → …).
 *
 * It works by patching `Page.prototype.goto` once per worker to call `bringToFront()`
 * first. Actor switches always start with a navigation, so the navigating page's window
 * is raised. The patch is on the shared prototype, so it covers fixture-created pages
 * AND any browser a flow launches itself (e.g. the slot-hold cycles). Harmless when
 * headless (bringToFront is a no-op there).
 *
 * Use it like the normal Playwright test: `import { test, expect } from "./helpers/e2e-test";`
 */
export const test = base.extend<object, { _activeWindowFocus: void }>({
  _activeWindowFocus: [
    async ({ browser }, use) => {
      if (!patched) {
        patched = true;
        const ctx = await browser.newContext();
        const page = await ctx.newPage();
        const proto = Object.getPrototypeOf(page) as {
          goto: (...args: unknown[]) => Promise<unknown>;
          bringToFront: () => Promise<void>;
        };
        const origGoto = proto.goto;
        proto.goto = async function (this: { bringToFront: () => Promise<void> }, ...args: unknown[]) {
          await this.bringToFront().catch(() => {});
          return origGoto.apply(this, args);
        };
        await ctx.close().catch(() => {});
      }
      await use();
    },
    { scope: "worker", auto: true },
  ],
});
