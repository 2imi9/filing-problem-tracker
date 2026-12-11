// T-05: edge cases for PDF intake beyond e2e/intake-happy-path.spec.ts's single small-claims run.
//
// This environment has no Tesseract language model provisioned (see .dev/DECISIONS.md), so a real upload
// always fails extraction here (see intake-happy-path.spec.ts's own comment on this) — these tests use the
// same "Fill in by hand instead" fallback for the other three in-focus case types. To exercise the
// low-confidence "Needs review" UI itself (which needs an actual OcrDraftRow with mixed confidence, not an
// extraction failure), one test below intercepts the browser's own request to /api/intake/extract and
// fulfills it directly with a synthetic draft — a client-side mock, not a server change, so it works
// whether or not a language model is ever provisioned here.
import { expect, test } from "@playwright/test";
import { BASE_URL, resetDemoData, signInAs, visibleFlagCount } from "./helpers";

test.beforeEach(resetDemoData);

/**
 * A minimal, hand-built single-page PDF with a short block of plain text (same technique as
 * tests/unit/ocr-extract.test.ts's syntheticPdf and intake-happy-path.spec.ts's own copy of it).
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

const PDF = syntheticPdf(["A synthetic scanned filing, for upload tests only."]);

// The other three in-focus case types (small claims is intake-happy-path.spec.ts's own case). Each one
// runs the same "upload, extraction fails here, fill in by hand, confirm" path, so coverage matches T-05's
// Done-when: all four case types exercised end to end.
const OTHER_CASE_TYPES = [
  { caseType: "Protective order", form: "Petition for order of protection" },
  { caseType: "Eviction", form: "Tenant answer or request for hearing" },
  { caseType: "Debt collection", form: "Answer to debt collection complaint" },
] as const;

for (const { caseType, form } of OTHER_CASE_TYPES) {
  test(`a clerk fills in a ${caseType} filing by hand after extraction fails, and it saves`, async ({ page }) => {
    await signInAs(page, "demo-clerk-marion");
    await page.goto("/intake");
    const before = await visibleFlagCount(page);

    await page.getByTestId("intake-file").setInputFiles({ name: "filing.pdf", mimeType: "application/pdf", buffer: PDF });

    const draftCard = page.getByRole("heading", { name: "Check the draft before saving" });
    const extractFailed = page.getByText("filing.pdf could not be read.", { exact: true });
    await expect(draftCard.or(extractFailed)).toBeVisible({ timeout: 15_000 });
    if (await extractFailed.isVisible()) {
      await page.getByRole("button", { name: "Fill in by hand instead" }).click();
    }
    await expect(draftCard).toBeVisible();
    // Nothing is saved while the draft is only open, whichever way extraction went.
    expect(await visibleFlagCount(page)).toBe(before);

    await page.getByLabel("Filing date").fill("2026-09-20");
    await page.getByLabel("Case type").selectOption(caseType);
    await page.getByLabel("Form").selectOption(form);
    await page.getByRole("button", { name: "Missing signature" }).click();
    await page.getByLabel("Clerk's reason").fill(`${caseType} filing, filled in by hand`);

    await page.getByRole("button", { name: "Confirm and save" }).click();
    await expect(page.getByText("Saved. The filing was added to the tracker.")).toBeVisible();
    expect(await visibleFlagCount(page)).toBe(before + 1);
  });
}

test("Start over discards an open draft: nothing is saved until Confirm is pressed", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");
  await page.goto("/intake");
  const before = await visibleFlagCount(page);

  await page.getByTestId("intake-file").setInputFiles({ name: "filing.pdf", mimeType: "application/pdf", buffer: PDF });
  const draftCard = page.getByRole("heading", { name: "Check the draft before saving" });
  const extractFailed = page.getByText("filing.pdf could not be read.", { exact: true });
  await expect(draftCard.or(extractFailed)).toBeVisible({ timeout: 15_000 });
  if (await extractFailed.isVisible()) {
    await page.getByRole("button", { name: "Fill in by hand instead" }).click();
  }
  await expect(draftCard).toBeVisible();

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(draftCard).toHaveCount(0);
  expect(await visibleFlagCount(page)).toBe(before);
  await expect(page.getByRole("button", { name: "Upload PDFs" })).toBeVisible();
});

test("a file over 20 MB is refused before any upload, and nothing is saved", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");
  await page.goto("/intake");
  const before = await visibleFlagCount(page);

  const oversized = Buffer.alloc(20 * 1024 * 1024 + 1, 0x25); // '%', so it at least starts like a PDF
  await page.getByTestId("intake-file").setInputFiles({ name: "too-big.pdf", mimeType: "application/pdf", buffer: oversized });

  await expect(page.getByText("too-big.pdf is larger than 20 MB. Scan at a lower resolution or split it.")).toBeVisible();
  expect(await visibleFlagCount(page)).toBe(before);
  await expect(page.getByRole("heading", { name: "Check the draft before saving" })).toHaveCount(0);
});

test("the extract API refuses a non-PDF content type, and nothing is saved", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");
  const before = await visibleFlagCount(page);

  const response = await page.request.post("/api/intake/extract", {
    data: Buffer.from("not a pdf"),
    headers: { "content-type": "text/plain", origin: BASE_URL, accept: "application/json" },
  });
  expect(response.status()).toBe(415);
  expect(await visibleFlagCount(page)).toBe(before);
});

test("low-confidence fields show Needs review, county is never flagged when locked, and confirming an un-edited low-confidence draft still saves", async ({ page }) => {
  await signInAs(page, "demo-clerk-marion");

  // A synthetic OcrDraftRow with mixed confidence: date and form below CONFIDENCE_THRESHOLD (0.7, see
  // src/app/intake/IntakeTool.tsx), case type above it, county also below it but irrelevant here since
  // this clerk's county is locked to Marion (lowConfidenceFields never flags a locked county). Mocked at
  // the browser's own fetch to /api/intake/extract, standing in for what a real OCR pass with a
  // provisioned language model would return (see this file's header comment).
  await page.route("**/api/intake/extract", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        date: "2026-09-10",
        county: "Marion",
        caseType: "Small claims",
        form: "Small claims notice of claim",
        reason: "Missing signature on page 2",
        confidence: { date: 0.3, county: 0.2, caseType: 0.9, form: 0.2, reason: 0.5 },
      }),
    });
  });

  await page.goto("/intake");
  const before = await visibleFlagCount(page);
  await page.getByTestId("intake-file").setInputFiles({ name: "filing.pdf", mimeType: "application/pdf", buffer: PDF });

  await expect(page.getByRole("heading", { name: "Check the draft before saving" })).toBeVisible();
  // date, form and reason are below threshold; case type is not; county would be, but is locked and
  // never flagged (see lowConfidenceFields's own doc comment in IntakeTool.tsx).
  await expect(page.getByText("3 of 5 fields need review.")).toBeVisible();
  await expect(page.getByText("Filing date, Form, Clerk's reason")).toBeVisible();

  // Nothing saved yet.
  expect(await visibleFlagCount(page)).toBe(before);

  // The clerk agrees with the draft as-is (no edits, despite the low-confidence flags) and confirms. The
  // confirm route has no server-side "needs review" gate (see src/app/api/intake/confirm/route.ts and this
  // ticket's hand-off): a low-confidence value that a clerk chooses not to correct still saves.
  await page.getByRole("button", { name: "Missing signature" }).click();
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByText("Saved. The filing was added to the tracker.")).toBeVisible();
  expect(await visibleFlagCount(page)).toBe(before + 1);
});
