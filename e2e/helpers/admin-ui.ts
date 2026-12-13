import { expect, type Page } from "@playwright/test";

// Small shared admin-UI steps used across the programme flow specs.

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Admin: create a fresh top-level course category through the UI and return its
 * id + title. The admin Courses page renders a category tree and only shows
 * courses nested under a category — there's no "uncategorised" bucket — so every
 * programme flow seeds a category and assigns its course to it. Without this the
 * created course is invisible in the admin tree (though still bookable, since the
 * learner side lists courses flat). Recorded for cleanup via the flow artifact's
 * `categoryId`.
 */
export async function createAdminCategory(admin: Page): Promise<{ id: string; title: string }> {
  const title = `E2E Category ${Date.now()}`;
  await admin.goto("/admin/programmes");
  await admin.getByRole("button", { name: /add category/i }).click();
  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByRole("heading", { name: "New Category" })).toBeVisible({ timeout: 10_000 });
  await dlg.locator("#cat-title").fill(title);

  const respP = admin.waitForResponse(
    (r) =>
      r.url().includes("/api/v1/admin/programme-categories") && r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /^create category$/i }).click();
  const resp = await respP;
  expect(resp.ok(), `category create should succeed: ${await resp.text()}`).toBeTruthy();
  const id = (await resp.json())?.data?.id as string;
  expect(id, "category id captured").toBeTruthy();
  await expect(dlg).toBeHidden({ timeout: 10_000 });
  return { id, title };
}

/**
 * In an OPEN Create/Edit Course dialog, assign the course to a category by title.
 * Category is the FIRST combobox in the dialog (Level is the second). Its trigger
 * shows "None" by default — not a placeholder — so target it by position, not text.
 * Options render in a page-level portal.
 */
export async function selectCourseCategory(admin: Page, categoryTitle: string): Promise<void> {
  const courseDialog = admin.getByRole("dialog");
  await courseDialog.getByRole("combobox").first().click();
  await admin
    .getByRole("option", { name: new RegExp(escapeRegex(categoryTitle)) })
    .first()
    .click();
}
