// Pure logic only: which draft fields get flagged "Needs review" before a clerk can confirm. No DOM
// rendering (this repo's Vitest config runs in a plain "node" environment, with no React
// component-rendering test infrastructure) — just the decision function, called directly.
import { describe, expect, it } from "vitest";
import { lowConfidenceFields } from "@/app/intake/IntakeTool";
import type { OcrDraftRow } from "@/lib/schemas";

/** A draft where every field sits right at the boundary: below-threshold fields listed here, the rest high. */
function draftWith(lowFields: Array<keyof OcrDraftRow["confidence"]>): OcrDraftRow {
  const fields = ["date", "county", "caseType", "form", "reason"] as const;
  const confidence = Object.fromEntries(fields.map((field) => [field, lowFields.includes(field) ? 0.3 : 0.9])) as OcrDraftRow["confidence"];
  return { date: "2026-01-01", county: "Marion", caseType: "Small claims", form: "", reason: "", confidence };
}

describe("lowConfidenceFields", () => {
  it("flags only the fields below the confidence threshold", () => {
    expect(lowConfidenceFields(draftWith(["date", "form"]), null)).toEqual(["date", "form"]);
  });

  it("flags nothing when every field is high-confidence", () => {
    expect(lowConfidenceFields(draftWith([]), null)).toEqual([]);
  });

  it("flags every field when every field is low-confidence", () => {
    expect(lowConfidenceFields(draftWith(["date", "county", "caseType", "form", "reason"]), null)).toEqual(["date", "county", "caseType", "form", "reason"]);
  });

  // Finding 1: a clerk with a locked county never sees a "Needs review" pill on county, because
  // startingState always overrides the OCR guess with the clerk's own locked county — the low-confidence
  // OCR value for county is never actually used, so flagging it would point at a review the clerk cannot
  // act on.
  it("never flags county when the clerk's county is locked, even at zero confidence", () => {
    const draft = draftWith(["county"]);
    expect(lowConfidenceFields(draft, "Marion")).toEqual([]);
  });

  it("still flags other low-confidence fields when county is locked", () => {
    const draft = draftWith(["county", "date"]);
    expect(lowConfidenceFields(draft, "Marion")).toEqual(["date"]);
  });

  it("flags low-confidence county when no county is locked", () => {
    const draft = draftWith(["county"]);
    expect(lowConfidenceFields(draft, null)).toEqual(["county"]);
  });
});
