import { expect, test } from "@playwright/test";
import { resetDemoData, signInAs, visibleFlagCount } from "./helpers";

test.beforeEach(resetDemoData);

// Content does not matter here: when the language model is missing or the page is blank, the page's own
// "Fill in by hand instead" fallback is what gets exercised, same as intake-happy-path.spec.ts.
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF", "latin1");
const pdfFile = (name: string) => ({ name, mimeType: "application/pdf", buffer: PDF });

const draftCard = (page: import("@playwright/test").Page) => page.getByRole("heading", { name: "Check the draft before saving" });

/** Waits for the current file's draft, filling it in by hand when reading it failed. */
async function openDraft(page: import("@playwright/test").Page, name: string) {
  const failed = page.getByText(`${name} could not be read.`, { exact: true });
  await expect(draftCard(page).or(failed)).toBeVisible({ timeout: 20_000 });
  if (await failed.isVisible()) await page.getByRole("button", { name: "Fill in by hand instead" }).click();
  await expect(draftCard(page)).toBeVisible();
}

test("a clerk works through several PDFs: confirms one, skips one, and sees the summary", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");
  await page.goto("/intake");
  const before = await visibleFlagCount(page);

  await page.getByTestId("intake-file").setInputFiles([pdfFile("first.pdf"), pdfFile("second.pdf")]);
  await expect(page.getByRole("heading", { name: "Filing 1 of 2" })).toBeVisible();
  // The batch cannot be changed halfway through.
  await expect(page.getByRole("button", { name: "Upload PDFs" })).toBeDisabled();

  await openDraft(page, "first.pdf");
  expect(await visibleFlagCount(page)).toBe(before);
  await page.getByLabel("Filing date").fill("2026-09-15");
  await page.getByLabel("Case type").selectOption("Small claims");
  await page.getByLabel("Form").selectOption("Small claims notice of claim");
  await page.getByRole("button", { name: "Missing signature" }).click();
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByText("Saved. The filing was added to the tracker.")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Filing 2 of 2" })).toBeVisible();
  await openDraft(page, "second.pdf");
  await page.getByRole("button", { name: "Skip this file" }).click();

  await expect(page.getByText("Done. 1 saved, 1 skipped.")).toBeVisible();
  expect(await visibleFlagCount(page)).toBe(before + 1);

  await page.getByRole("button", { name: "Scan more filings" }).click();
  await expect(page.getByRole("button", { name: "Upload PDFs" })).toBeEnabled();
});

test("more than 10 files, or a file that is not a PDF, is refused before anything is read", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");
  await page.goto("/intake");

  await page.getByTestId("intake-file").setInputFiles(Array.from({ length: 11 }, (_, i) => pdfFile(`f${i}.pdf`)));
  await expect(page.getByText("Choose up to 10 files at a time. You chose 11.")).toBeVisible();

  await page.getByTestId("intake-file").setInputFiles([pdfFile("ok.pdf"), { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") }]);
  await expect(page.getByText("notes.txt is not a PDF.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Filing 1 of 2" })).toHaveCount(0);
});
