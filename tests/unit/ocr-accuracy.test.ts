// T-05: the OCR intake eval. Proves, against synthetic fixtures covering all four in-focus case types
// plus a low-quality scan, that extraction is accurate enough to be useful, and that nothing a clerk
// hasn't confirmed ever reaches storage.
//
// Tesseract's English language model is not provisioned in this environment (open item in
// .dev/DECISIONS.md since T-02), so this file never attempts real OCR recognition. Every fixture goes
// through extractOcrDraft(pdfBytes, engine) with an injectable stub OcrEngine (same technique
// tests/unit/ocr-extract.test.ts already uses), returning the realistic (and, for one fixture,
// deliberately garbled) recognized text in tests/fixtures/intake/fixtures.ts. The real pdfToImages
// rendering step and the real draftFromText field-guessing logic both run end to end; only the OCR
// recognition step itself is stubbed. See that file's header comment for what each fixture represents.
import { beforeEach, describe, expect, it } from "vitest";
import { lowConfidenceFields } from "@/app/intake/IntakeTool";
import type { DraftField } from "@/app/intake/IntakeTool";
import type { Form } from "@/lib/domain";
import { demoUserById } from "@/lib/sample";
import type { OcrDraftRow } from "@/lib/schemas";
import { createMemoryRepository, createMemoryStore } from "@/server/repo/memory";
import type { MemoryStore } from "@/server/repo/memory";
import type { OcrEditedFields, Repository } from "@/server/repo/types";
import { extractOcrDraft } from "@/server/ocr/extract";
import type { OcrEngine } from "@/server/ocr/extract";
import { INTAKE_FIXTURES, loadFixturePdf } from "../fixtures/intake/fixtures";
import type { IntakeFixture } from "../fixtures/intake/fixtures";

const FIELDS: readonly DraftField[] = ["date", "county", "caseType", "form", "reason"];

/** Always returns the same recognized text and confidence, regardless of which page it is given. */
function stubEngine(text: string, confidence: number): OcrEngine {
  return { recognize: async () => ({ text, confidence }) };
}

/** Runs the real extraction pipeline (real PDF render, real field guessing) with a stubbed OCR pass. */
async function draftFor(fixture: IntakeFixture): Promise<OcrDraftRow> {
  return extractOcrDraft(loadFixturePdf(fixture), stubEngine(fixture.recognizedText, fixture.ocrConfidence));
}

describe("extraction accuracy across fixtures", () => {
  // One draft per fixture, computed once and shared by every assertion below.
  let drafts: Map<string, OcrDraftRow>;

  beforeEach(async () => {
    drafts = new Map();
    for (const fixture of INTAKE_FIXTURES) {
      drafts.set(fixture.file, await draftFor(fixture));
    }
  });

  it("covers all four in-focus case types plus a low-quality scan", () => {
    const caseTypes = new Set(INTAKE_FIXTURES.map((f) => f.expected.caseType));
    expect(caseTypes).toEqual(new Set(["Small claims", "Protective order", "Eviction", "Debt collection"]));
    expect(INTAKE_FIXTURES.some((f) => f.label.includes("low-quality"))).toBe(true);
  });

  // Rates are shown only with their total visible (AGENTS.md's Data rule 5): every assertion below is
  // "N correct out of INTAKE_FIXTURES.length", never a bare percentage.
  const total = INTAKE_FIXTURES.length;

  /** Fixtures whose extracted value for `field` matches that fixture's own expectation. */
  function fixturesThatPassed(field: DraftField, drafts: Map<string, OcrDraftRow>): IntakeFixture[] {
    return INTAKE_FIXTURES.filter((fixture) => drafts.get(fixture.file)?.[field] === fixture.expected[field]);
  }

  it.each(FIELDS)("reports a per-field pass rate out of %s fixtures, not just one overall number", (field) => {
    const passed = fixturesThatPassed(field, drafts);
    // expectedCorrect (tests/fixtures/intake/fixtures.ts) names, per fixture, which fields are expected to
    // extract correctly — worked out by hand from each fixture's own recognizedText, not read off a run of
    // this extractor. The pass rate below is a real, falsifiable count against that independent
    // expectation, not just "no more than every fixture" (which every filter result satisfies trivially).
    const expectedToPass = INTAKE_FIXTURES.filter((fixture) => fixture.expectedCorrect.includes(field));
    // Printed so the rate is visible in CI output, not just a pass/fail checkmark (AGENTS.md's Data rule 5).
    console.log(`[ocr-accuracy] ${field}: ${passed.length}/${total} fixtures extracted correctly`);
    expect(passed.map((f) => f.file).sort()).toEqual(expectedToPass.map((f) => f.file).sort());
  });

  it("the four clean fixtures always extract every field correctly; only the low-quality one may miss a field", () => {
    const cleanFixtures = INTAKE_FIXTURES.filter((f) => !f.label.includes("low-quality"));
    for (const field of FIELDS) {
      const cleanPassed = cleanFixtures.filter((fixture) => drafts.get(fixture.file)?.[field] === fixture.expected[field]);
      expect(cleanPassed).toHaveLength(cleanFixtures.length);
    }
  });

  it("prints the full per-field pass-rate table and matches it against the fixtures' own expectations", () => {
    const table = Object.fromEntries(
      FIELDS.map((field) => {
        const passed = fixturesThatPassed(field, drafts);
        return [field, { passed: passed.length, total, rate: `${passed.length}/${total}` }];
      }),
    );
    console.table(table);

    const expected = Object.fromEntries(
      FIELDS.map((field) => {
        const expectedToPass = INTAKE_FIXTURES.filter((fixture) => fixture.expectedCorrect.includes(field));
        return [field, { passed: expectedToPass.length, total, rate: `${expectedToPass.length}/${total}` }];
      }),
    );
    expect(table).toEqual(expected);
  });

  it("extracts every field correctly on a clean scan (small claims)", async () => {
    const fixture = INTAKE_FIXTURES.find((f) => f.file === "small-claims.pdf");
    if (!fixture) throw new Error("fixture not found");
    const draft = drafts.get(fixture.file);
    expect(draft).toMatchObject(fixture.expected);
  });

  it("accepts a slash-form date on a clean scan (protective order)", () => {
    const fixture = INTAKE_FIXTURES.find((f) => f.file === "protective-order.pdf");
    if (!fixture) throw new Error("fixture not found");
    expect(drafts.get(fixture.file)?.date).toBe("2026-05-12");
  });

  it("still gets county, case type and reason right on a low-quality scan, even though it misses date and form", () => {
    const fixture = INTAKE_FIXTURES.find((f) => f.label.includes("low-quality"));
    if (!fixture) throw new Error("fixture not found");
    const draft = drafts.get(fixture.file);
    expect(draft?.county).toBe(fixture.expected.county);
    expect(draft?.caseType).toBe(fixture.expected.caseType);
    expect(draft?.reason).toBe(fixture.expected.reason);
    // The point of this fixture: a hard-to-read scan can still legitimately fail a field rather than
    // guess wrong. draftFromText returns an empty, zero-confidence value instead of a false guess (same
    // contract tests/unit/ocr-extract.test.ts's own "nothing recognizable" case checks).
    expect(draft?.date).toBe("");
    expect(draft?.form).toBe("");
  });

  it("matches each fixture's hand-worked expectation for which fields need review", () => {
    for (const fixture of INTAKE_FIXTURES) {
      const draft = drafts.get(fixture.file);
      if (!draft) throw new Error(`no draft for ${fixture.file}`);
      expect(lowConfidenceFields(draft, null)).toEqual(fixture.expectedLowConfidence);
    }
  });

  it("flags every field on the low-quality scan, exercising the low-confidence path end to end", () => {
    const fixture = INTAKE_FIXTURES.find((f) => f.label.includes("low-quality"));
    if (!fixture) throw new Error("fixture not found");
    const draft = drafts.get(fixture.file);
    if (!draft) throw new Error("no draft");
    expect(lowConfidenceFields(draft, null)).toEqual(FIELDS);
    for (const field of FIELDS) expect(draft.confidence[field]).toBeLessThan(0.7);
  });
});

// ---------- Confirm gates persistence, not extraction ----------

function demoUser(id: string) {
  const user = demoUserById(id);
  if (!user) throw new Error(`no demo user ${id}`);
  return user;
}

const MARION = demoUser("demo-clerk-marion");
const ADMIN = demoUser("demo-admin");

function repoFor(store: MemoryStore): Repository {
  return createMemoryRepository(MARION, { store, now: () => new Date("2026-10-30T15:00:00.000Z") });
}

describe("extraction alone never saves anything", () => {
  let store: MemoryStore;

  beforeEach(() => {
    store = createMemoryStore();
  });

  it("running extractOcrDraft on every fixture leaves listFlags and listNeedsReview unchanged", async () => {
    const repo = repoFor(store);
    const before = { flags: await repo.listFlags(), review: await repo.listNeedsReview() };

    for (const fixture of INTAKE_FIXTURES) {
      await draftFor(fixture);
    }

    expect(await repo.listFlags()).toEqual(before.flags);
    expect(await repo.listNeedsReview()).toEqual(before.review);
  });
});

// ---------- The low-confidence signal survives into the audit trail ----------

describe("a low-confidence field left un-edited still records edited:false, not lost or flipped", () => {
  it("confirming a clean-scan draft's un-edited reason (always below threshold) audits reasonEdited:false", async () => {
    const store = createMemoryStore();
    const repo = repoFor(store);
    const fixture = INTAKE_FIXTURES.find((f) => f.file === "small-claims.pdf");
    if (!fixture) throw new Error("fixture not found");
    const draft = await draftFor(fixture);

    // This fixture's own expectation (fixtures.ts) already says "reason" is below CONFIDENCE_THRESHOLD
    // even on a clean scan. Confirm as a clerk who read the draft, agreed with it, and changed nothing.
    expect(lowConfidenceFields(draft, null)).toContain("reason");
    const edited: OcrEditedFields = { date: false, county: false, caseType: false, form: false, reason: false };
    const flag = await repo.confirmOcrFlag(
      { date: draft.date, county: "Marion", caseType: "Small claims", form: draft.form as Form, tags: ["Missing signature"], outcome: "Rejected", note: draft.reason },
      edited,
    );

    expect(flag.source).toBe("ocr_intake");
    expect(flag.note).toBe(fixture.expected.reason);

    const [entry] = await createMemoryRepository(ADMIN, { store }).listAudit(1);
    expect(entry).toMatchObject({ action: "flag.confirm_ocr", entityId: flag.id, detail: { reasonEdited: false } });
  });
});
