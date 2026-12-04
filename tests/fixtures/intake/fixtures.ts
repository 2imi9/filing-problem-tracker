// Synthetic scanned-filing fixtures for T-05's OCR accuracy eval (tests/unit/ocr-accuracy.test.ts).
// Every PDF in this folder is invented for this ticket: no real name, case number, address, date of
// birth or contact detail, and no scan of a real document (Data rule 1 in AGENTS.md).
//
// Tesseract's English language model is not provisioned in this environment (open item in
// .dev/DECISIONS.md since T-02), so real OCR recognition cannot run here. `recognizedText` and
// `ocrConfidence` below are what a real OCR pass is stubbed to have produced for each PDF — see
// extractOcrDraft's `engine` parameter in src/server/ocr/extract.ts. The PDF files themselves are real,
// renderable PDFs (the same minimal structure tests/unit/ocr-extract.test.ts's syntheticPdf() builds), so
// pdfToImages() still does real rendering work on them; only the recognition step is stubbed.
//
// `expected` is the filing's true field values, read by a person off the page. `low-quality.pdf`'s
// recognizedText is deliberately garbled compared to its own `expected`, the way a hard-to-read scan
// garbles real OCR output: this is what lets the eval show a field actually failing to extract correctly,
// instead of every fixture trivially passing.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DraftField } from "@/app/intake/IntakeTool";

export interface IntakeFixture {
  /** File under this folder. */
  file: string;
  /** Human label for test output. */
  label: string;
  /** What the stubbed OcrEngine returns for every page of this fixture. */
  recognizedText: string;
  /** What the stubbed OcrEngine reports as its own confidence, 0-1. */
  ocrConfidence: number;
  /** The filing's true values, as a person reading the page would record them. */
  expected: {
    date: string;
    county: string;
    caseType: string;
    form: string;
    reason: string;
  };
  /**
   * Which fields this fixture is expected to land below CONFIDENCE_THRESHOLD on (worked out by hand from
   * draftFromText's own confidence formula in src/server/ocr/extract.ts, not by calling
   * lowConfidenceFields itself — the test calls that function and checks it against this independent
   * expectation, so a change to either side's math is caught).
   */
  expectedLowConfidence: readonly DraftField[];
  /**
   * Which fields draftFromText is expected to extract correctly (match `expected` exactly) for this
   * fixture — worked out by hand from `recognizedText`, not by running the extractor and recording
   * whatever it happens to produce. The eval asserts against this, so a regression that makes a field
   * newly wrong (or newly, coincidentally right) is caught instead of silently redefining "correct".
   */
  expectedCorrect: readonly DraftField[];
}

function pdfBytes(file: string): Uint8Array {
  return new Uint8Array(readFileSync(join(__dirname, file)));
}

/** Loads one fixture's PDF bytes from disk. Kept separate from the metadata so the metadata stays plain data. */
export function loadFixturePdf(fixture: IntakeFixture): Uint8Array {
  return pdfBytes(fixture.file);
}

export const INTAKE_FIXTURES: readonly IntakeFixture[] = [
  {
    file: "small-claims.pdf",
    label: "small claims, clean scan",
    recognizedText:
      "NOTICE OF CLAIM\nDate: 2026-04-02\nCounty: Marion\nCase Type: Small claims\nForm: Small claims notice of claim\nReason: Missing signature on verification page",
    ocrConfidence: 0.95,
    expected: {
      date: "2026-04-02",
      county: "Marion",
      caseType: "Small claims",
      form: "Small claims notice of claim",
      reason: "Missing signature on verification page",
    },
    // "reason" has no label-strength bonus in draftFromText (unlike date/county/caseType/form, which get
    // 0.85 when found next to a label): it always scores a flat 0.6 base confidence when found at all,
    // which times any ocrConfidence <= 1 stays under CONFIDENCE_THRESHOLD (0.7). So a clean scan still
    // flags "reason" for review — by design, free text is always worth a clerk's second look.
    expectedLowConfidence: ["reason"],
    expectedCorrect: ["date", "county", "caseType", "form", "reason"],
  },
  {
    file: "protective-order.pdf",
    label: "protective order, clean scan, slash-form date",
    recognizedText:
      "PETITION FOR ORDER OF PROTECTION\nDate: 05/12/2026\nCounty: Lake\nCase Type: Protective order\nForm: Petition for order of protection\nReason: Missing required details about respondent address for service",
    ocrConfidence: 0.95,
    expected: {
      date: "2026-05-12",
      county: "Lake",
      caseType: "Protective order",
      form: "Petition for order of protection",
      reason: "Missing required details about respondent address for service",
    },
    expectedLowConfidence: ["reason"],
    expectedCorrect: ["date", "county", "caseType", "form", "reason"],
  },
  {
    file: "eviction.pdf",
    label: "eviction, clean scan",
    recognizedText:
      "TENANT ANSWER OR REQUEST FOR HEARING\nDate: 2026-07-20\nCounty: Allen\nCase Type: Eviction\nForm: Tenant answer or request for hearing\nReason: Wrong form filed for case type",
    ocrConfidence: 0.95,
    expected: {
      date: "2026-07-20",
      county: "Allen",
      caseType: "Eviction",
      form: "Tenant answer or request for hearing",
      reason: "Wrong form filed for case type",
    },
    expectedLowConfidence: ["reason"],
    expectedCorrect: ["date", "county", "caseType", "form", "reason"],
  },
  {
    file: "debt-collection.pdf",
    label: "debt collection, clean scan",
    recognizedText:
      "ANSWER TO DEBT COLLECTION COMPLAINT\nDate: 2026-08-01\nCounty: Hamilton\nCase Type: Debt collection\nForm: Answer to debt collection complaint\nReason: Missing fee or fee waiver",
    ocrConfidence: 0.95,
    expected: {
      date: "2026-08-01",
      county: "Hamilton",
      caseType: "Debt collection",
      form: "Answer to debt collection complaint",
      reason: "Missing fee or fee waiver",
    },
    expectedLowConfidence: ["reason"],
    expectedCorrect: ["date", "county", "caseType", "form", "reason"],
  },
  {
    // A low-quality scan: no reliable labels survive recognition, the date is unreadable (letters where
    // digits should be), and the form name is garbled past matching any entry in FORMS. County and case
    // type only turn up as loose, unlabelled mentions. This is the fixture draftFromText is expected to
    // get partly wrong, and the one every field is expected to need review on.
    file: "low-quality.pdf",
    label: "protective order, low-quality scan (hard to read)",
    recognizedText:
      "PET1T10N F0R 0RDER\nDEtE: 2026-Ol-15\nfiled in county of Marion\na Protective order matter\nreason - Missing signature, pages torn",
    ocrConfidence: 0.4,
    expected: {
      date: "2026-01-15",
      county: "Marion",
      caseType: "Protective order",
      form: "Petition for order of protection",
      reason: "Missing signature, pages torn",
    },
    // Every field scores below threshold on this fixture: date and form at zero confidence (nothing
    // recognizable), county and case type only as loose unlabelled matches, and reason at its usual flat
    // 0.6 base — all scaled further down by this fixture's low ocrConfidence (0.4).
    expectedLowConfidence: ["date", "county", "caseType", "form", "reason"],
    // Only county, case type and reason survive this scan correctly (loose matches / a labelled-enough
    // reason line); date and form genuinely come back wrong (empty), per draftFromText's own
    // "return nothing rather than a false guess" contract.
    expectedCorrect: ["county", "caseType", "reason"],
  },
];
