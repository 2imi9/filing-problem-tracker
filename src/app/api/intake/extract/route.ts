import { OcrDraftRow } from "@/lib/schemas";
import { extractOcrDraft } from "@/server/ocr/extract";
import { requireSession } from "@/server/auth/session";
import { HttpError, handle } from "@/server/http";
import { enforceRateLimit } from "@/server/ratelimit";

// A scanned filing is read page by page locally, which is slower than a JSON request.
export const maxDuration = 60;

// Scanned filings run a few pages at normal scan resolution; this is generous but still well short of a
// multi-hundred-page document someone might mistakenly (or abusively) upload.
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

// Reads an uploaded scanned-filing PDF, runs local OCR, and returns a best-effort draft for a clerk to
// review and correct. Nothing is saved here: mirrors /api/import/preview's "preview only" contract. The
// human confirm step that saves a reviewed draft is T-04, not this route.
export const POST = handle(async ({ request }): Promise<OcrDraftRow> => {
  const session = await requireSession(["clerk", "admin"]);
  await enforceRateLimit(session.id, "mutation");

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/pdf")) {
    throw new HttpError(415, "Send the file as application/pdf.");
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_PDF_BYTES) {
    throw new HttpError(413, "This file is larger than 20 MB. Scan at a lower resolution or split it.");
  }

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) throw new HttpError(400, "No file was sent.");
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new HttpError(413, "This file is larger than 20 MB. Scan at a lower resolution or split it.");
  }

  try {
    return await extractOcrDraft(bytes);
  } catch (e) {
    require("node:fs").writeFileSync("/private/tmp/claude-501/s/478200033418/scratchpad/route-err.txt", String((e as Error)?.stack ?? e)); // TEMP-DEBUG
    // A page that fails to render or recognize is not the caller's fault to diagnose; the confirm screen
    // (T-04) lets a clerk fill in the draft by hand instead.
    throw new HttpError(422, "This file could not be read. It may not be a valid PDF, or a page could not be processed.");
  }
});
