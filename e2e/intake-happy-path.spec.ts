import { expect, test } from "@playwright/test";
import { resetDemoData, signInAs, visibleFlagCount } from "./helpers";

test.beforeEach(resetDemoData);

/**
 * A minimal, hand-built single-page PDF with a short block of plain text (same technique as
 * tests/unit/ocr-extract.test.ts's syntheticPdf, duplicated here since this file runs under Playwright,
 * not Vitest, and cannot import from tests/unit).
 */
function syntheticPdf(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  let y = 700;
  const content = lines
    .map((line) => {
      const op = `BT /F1 18 Tf 50 ${y} Td (${esc(line)}) Tj ET`;
      y -= 30;
      return op;
    })
    .join("\n");
  const contentBytes = Buffer.from(content, "latin1");

  const objects = [
    "",
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let i = 1; i <= 5; i++) {
    offsets[i] = Buffer.byteLength(pdf, "latin1");
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, "latin1");
  pdf += "xref\n0 6\n0000000000 65535 f \n";
  for (let i = 1; i <= 5; i++) pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf, "latin1");
}

test("a clerk uploads a scanned filing, corrects the draft, and confirms it into the tracker", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");
  await page.goto("/intake");
  const before = await visibleFlagCount(page);

  await expect(page.getByRole("button", { name: "Upload a PDF" })).toBeVisible();
  const pdf = syntheticPdf([
    "Date: 2026-09-15",
    "County: Marion",
    "Case Type: Small claims",
    "Form: Small claims notice of claim",
    "Reason: Missing signature on page 2",
  ]);
  await page.getByTestId("intake-file").setInputFiles({ name: "filing.pdf", mimeType: "application/pdf", buffer: pdf });

  // Nothing is saved by the upload itself, whichever way extraction goes: the draft form that comes next
  // is always unsaved until Confirm is clicked (Data rule 3). This environment has no Tesseract language
  // model provisioned yet (see .dev/DECISIONS.md's open OCR-model item), so extraction on this synthetic
  // page is expected to fail here; the page's own fallback ("Fill in by hand instead") is what this test
  // exercises. Wherever the language model IS provisioned, draftFromText's own behavior on recognized
  // text is covered by tests/unit/ocr-extract.test.ts, not this file.
  const draftCard = page.getByRole("heading", { name: "Check the draft before saving" });
  const extractFailed = page.getByText("This file could not be read.", { exact: true });
  await expect(draftCard.or(extractFailed)).toBeVisible({ timeout: 15_000 });
  if (await extractFailed.isVisible()) {
    await page.getByRole("button", { name: "Fill in by hand instead" }).click();
  }
  await expect(draftCard).toBeVisible();
  expect(await visibleFlagCount(page)).toBe(before);

  // Marion is locked in by the clerk's own account; fill in the rest by hand.
  await page.getByLabel("Filing date").fill("2026-09-15");
  await page.getByLabel("Case type").selectOption("Small claims");
  await page.getByLabel("Form").selectOption("Small claims notice of claim");
  await page.getByRole("button", { name: "Missing signature" }).click();
  await page.getByLabel("Clerk's reason").fill("missing signature on page 2");

  // Still nothing saved before Confirm is pressed.
  expect(await visibleFlagCount(page)).toBe(before);

  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByText("Saved. The filing was added to the tracker.")).toBeVisible();
  expect(await visibleFlagCount(page)).toBe(before + 1);

  // The form is reset and ready for the next scan.
  await expect(page.getByRole("button", { name: "Upload a PDF" })).toBeVisible();
  await expect(draftCard).toHaveCount(0);
});
