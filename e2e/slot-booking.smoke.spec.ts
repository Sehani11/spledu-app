import { expect, test } from "@playwright/test";

// Happy-path UI smoke for the booking journey's entry points. Intentionally thin:
// it confirms the real app serves and gates the booking page behind auth. The
// slot conflict / 20-min lock / release / availability rules are proven against
// the real dev app + DB by the headed flow specs (e2e/*.flow.spec.ts).

test("public landing page renders", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("body")).toBeVisible();
});

test("login page shows the sign-in form", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("textbox", { name: /email/i })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test("the booking page is auth-gated — an unauthenticated visit lands on /login", async ({
  page,
}) => {
  await page.goto("/sessions/book");
  // The protected layout client-redirects unauthenticated users to /login.
  await page.waitForURL(/\/login/, { timeout: 15_000 });
  await expect(page).toHaveURL(/\/login/);
});
