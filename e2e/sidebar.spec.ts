import { expect, test } from "@playwright/test";
import { resetDemoData, signInAs } from "./helpers";

test.beforeEach(resetDemoData);

test("the sidebar collapses to an icon rail and opens again, and the links keep working", async ({ page }) => {
  await signInAs(page, "demo-leader");
  await page.goto("/dashboard");
  const sidebar = page.locator("aside");
  const toggle = sidebar.getByRole("button", { name: "Collapse sidebar" });
  const wide = (await sidebar.boundingBox())!.width;

  await toggle.click();
  await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
  expect((await sidebar.boundingBox())!.width).toBeLessThan(wide / 2);
  // Text is hidden by sight only: the link still has its name.
  await expect(sidebar.getByRole("link", { name: "Dashboard" })).toBeVisible();

  // Moving to another page through the sidebar keeps it collapsed.
  await sidebar.getByRole("link", { name: "Workspace" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  await sidebar.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(sidebar.getByRole("button", { name: "Collapse sidebar" })).toHaveAttribute("aria-expanded", "true");
  expect((await sidebar.boundingBox())!.width).toBeCloseTo(wide, 0);
});
