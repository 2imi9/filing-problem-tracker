// Smoke-level check: extraction runs end to end (PDF bytes in, OcrDraftRow out) on one synthetic
// fixture, and field-guessing behaves sensibly on recognized text. A stub OcrEngine stands in for real
// Tesseract so this test needs no network and no local language model file. Deeper accuracy evals across
// case types are T-05's file, not this one.
import { describe, expect, it } from "vitest";
import { draftFromText, extractOcrDraft } from "@/server/ocr/extract";
import type { OcrEngine } from "@/server/ocr/extract";

/** A minimal, hand-built single-page PDF with a short block of plain text, for rendering + OCR to read. */
function syntheticPdf(lines: string[]): Uint8Array {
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
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}

/** Always returns the same recognized text, regardless of the page image it is given. */
function stubEngine(text: string, confidence = 0.9): OcrEngine {
  return { recognize: async () => ({ text, confidence }) };
}

describe("extractOcrDraft", () => {
  it("renders a synthetic PDF and returns the OcrDraftRow shape", async () => {
    const pdf = syntheticPdf([
      "Date: 2024-05-01",
      "County: Marion",
      "Case Type: Small claims",
      "Form: Small claims notice of claim",
      "Reason: Missing signature on page 2",
    ]);
    const draft = await extractOcrDraft(
      pdf,
      stubEngine(
        "Date: 2024-05-01\nCounty: Marion\nCase Type: Small claims\nForm: Small claims notice of claim\nReason: Missing signature on page 2",
      ),
    );

    expect(draft.date).toBe("2024-05-01");
    expect(draft.county).toBe("Marion");
    expect(draft.caseType).toBe("Small claims");
    expect(draft.form).toBe("Small claims notice of claim");
    expect(draft.reason).toBe("Missing signature on page 2");
    for (const value of Object.values(draft.confidence)) {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("returns empty, zero-confidence fields rather than a guess when nothing recognizable is found", async () => {
    const pdf = syntheticPdf(["an unrelated line of text"]);
    const draft = await extractOcrDraft(pdf, stubEngine("an unrelated line of text"));

    expect(draft).toEqual({
      date: "",
      county: "",
      caseType: "",
      form: "",
      reason: "",
      confidence: { date: 0, county: 0, caseType: 0, form: 0, reason: 0 },
    });
  });

  it("never returns anything beyond OcrDraftRow's own fields", async () => {
    const pdf = syntheticPdf(["County: Lake"]);
    const draft = await extractOcrDraft(pdf, stubEngine("County: Lake"));
    expect(Object.keys(draft).sort()).toEqual(["caseType", "confidence", "county", "date", "form", "reason"]);
  });
});

describe("draftFromText", () => {
  it("accepts a slash-form date and normalizes it to YYYY-MM-DD", () => {
    const draft = draftFromText("Date: 05/01/2024\nCounty: Hamilton", 1);
    expect(draft.date).toBe("2024-05-01");
    expect(draft.county).toBe("Hamilton");
  });

  it("scales every field's confidence down when the OCR pass itself was unsure", () => {
    const confident = draftFromText("County: Allen", 1);
    const unsure = draftFromText("County: Allen", 0.2);
    expect(unsure.confidence.county).toBeLessThan(confident.confidence.county);
  });

  it("truncates a long reason to the shared REASON_MAX limit", () => {
    const draft = draftFromText(`Reason: ${"x".repeat(1000)}`, 1);
    expect(draft.reason.length).toBeLessThanOrEqual(500);
  });
});
