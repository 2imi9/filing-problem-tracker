import { z } from "zod";
import { describePersonalData, findPersonalData } from "@/lib/pii";
import { parseNewFlagInput } from "@/lib/schemas";
import { requireSession } from "@/server/auth/session";
import { appToday } from "@/server/clock";
import { HttpError, handle } from "@/server/http";
import { enforceRateLimit } from "@/server/ratelimit";
import { getRepository } from "@/server/repo";

// Shape-checked before anything is handed to parseNewFlagInput: a strictObject so a field not named here
// is refused, not silently dropped or passed through (Data rule 2). `edited` says which of the OCR
// draft's five raw fields (date, county, caseType, form, reason — see OcrDraftRow in src/lib/schemas.ts)
// the clerk changed before confirming. Booleans only, audit metadata, never the raw OCR text.
const OcrConfirmInput = z.strictObject({
  date: z.string(),
  county: z.string(),
  caseType: z.string(),
  form: z.string(),
  tags: z.array(z.string()),
  outcome: z.string(),
  note: z.string().optional(),
  edited: z.strictObject({
    date: z.boolean(),
    county: z.boolean(),
    caseType: z.boolean(),
    form: z.boolean(),
    reason: z.boolean(),
  }),
});

// Saves a flag confirmed from an OCR draft (T-02's /api/intake/extract — that route never saves
// anything). Nothing the client sends is trusted: the row is re-validated against the reference lists
// (parseNewFlagInput, the same check /api/flags's POST runs for a hand-typed entry) and the note is
// checked again for personal data, mirroring /api/import/commit/route.ts's re-validate/PII-check/save
// pattern.
//
// Unlike that import route, this one must NOT call audit() itself: Repository.confirmOcrFlag already
// writes the "flag.confirm_ocr" audit entry internally (see its JSDoc in src/server/repo/types.ts).
// Calling audit() again here would record the same confirmation twice.
export const POST = handle(async ({ json }) => {
  const session = await requireSession(["clerk", "admin"]);
  await enforceRateLimit(session.id, "mutation");
  const body = OcrConfirmInput.parse(await json());

  const input = parseNewFlagInput(
    { date: body.date, county: body.county, caseType: body.caseType, form: body.form, tags: body.tags, outcome: body.outcome, note: body.note },
    appToday(),
  );
  if (input.note) {
    const findings = findPersonalData(input.note);
    if (findings.length > 0) {
      throw new HttpError(422, describePersonalData(findings), { code: "personal_data", details: { findings } });
    }
  }

  const repo = await getRepository(session);
  const flag = await repo.confirmOcrFlag(input, body.edited);
  return Response.json(flag, { status: 201 });
});
