// Turns a scanned-filing PDF into a best-effort OcrDraftRow for a clerk to correct. Runs entirely
// in-process: pdfToImages renders pages locally, Tesseract (tesseract.js, self-hosted, see
// .dev/DECISIONS.md) reads them locally, and only OcrDraftRow's five allowlisted fields plus their
// confidence ever leave this module. The raw OCR text, the rendered page images and the PDF bytes never
// do — per Data rule 3, nothing here is saved; a human confirms before anything reaches storage (T-04).

import "server-only";
import { appendFileSync } from "node:fs"; // TEMP-DEBUG
const dbg = (m: string) => appendFileSync("/private/tmp/claude-501/s/478200033418/scratchpad/stages.txt", `${new Date().toISOString()} ${m}\n`); // TEMP-DEBUG
import { join } from "node:path";
import { createWorker, type Worker } from "tesseract.js";
import { CASE_TYPES, COUNTIES, FORMS, REASON_MAX } from "@/lib/domain";
import { OcrDraftRow } from "@/lib/schemas";
import { pdfToImages } from "./pdfToImages";

/**
 * Where the English language model (eng.traineddata, gzipped) lives on disk. Tesseract.js downloads this
 * from a CDN at first use unless a local langPath is given — doing that would send the filing's rendered
 * page out to fetch a model file, which Data rule "leaves the machine: no" forbids even though the page
 * itself never leaves. The deployed environment must place eng.traineddata.gz here before this route is
 * used; see the ticket hand-off for why this could not be bundled by this ticket.
 */
const OCR_LANG_PATH = process.env.OCR_LANG_PATH ?? ".cache/tesseract";

/** What extractOcrDraft needs from an OCR engine. Lets the unit test substitute a stub. */
export interface OcrEngine {
  recognize(image: Buffer): Promise<{ text: string; confidence: number }>;
}

// Turbopack bundles tesseract.js into the route and replaces its __dirname with a made-up "/ROOT/..." path, so
// its default worker script path points at nothing and the worker thread never starts (the upload then hangs
// with no error). Naming the real file avoids that. Built from the working directory, like pdfToImages.ts.
const WORKER_SCRIPT = join(/* turbopackIgnore: true */ process.cwd(), "node_modules", "tesseract.js", "src", "worker-script", "node", "index.js");

let workerPromise: Promise<Worker> | null = null;

function tesseractWorker(): Promise<Worker> {
  // One worker for the process's lifetime: starting one loads the wasm core and the language model, and
  // doing that per request would make every upload pay for it (Efficiency principle).
  workerPromise ??= createWorker("eng", 1, { langPath: OCR_LANG_PATH, cachePath: OCR_LANG_PATH, gzip: true, workerPath: WORKER_SCRIPT });
  return workerPromise;
}

/** The real engine: local Tesseract, no network. */
const tesseractEngine: OcrEngine = {
  async recognize(image) {
    dbg("creating tesseract worker"); // TEMP-DEBUG
    const worker = await tesseractWorker();
    dbg("worker ready"); // TEMP-DEBUG
    const { data } = await worker.recognize(image);
    // Tesseract reports 0-100; the rest of this module works in 0-1 like OcrDraftRow's confidence.
    return { text: data.text, confidence: Math.max(0, Math.min(100, data.confidence)) / 100 };
  },
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A candidate found as part of a "Label: candidate" line is trusted more than one found loose in the text. */
function findListMatch(text: string, candidates: readonly string[], label: string): { value: string; confidence: number } {
  const labelled = new RegExp(`${label}\\s*[:\\-]?\\s*(${candidates.map(escapeRegExp).join("|")})`, "i");
  const labelledMatch = labelled.exec(text);
  if (labelledMatch) {
    const hit = candidates.find((c) => c.toLowerCase() === labelledMatch[1].toLowerCase());
    if (hit) return { value: hit, confidence: 0.85 };
  }
  const loose = candidates.find((c) => text.toLowerCase().includes(c.toLowerCase()));
  if (loose) return { value: loose, confidence: 0.5 };
  return { value: "", confidence: 0 };
}

const MONTH_DAY_YEAR = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/;
const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/;

function findDate(text: string): { value: string; confidence: number } {
  const labelled = /date\s*[:\-]?\s*/i.exec(text);
  const near = labelled ? text.slice(labelled.index, labelled.index + 60) : text;
  const iso = ISO_DATE.exec(near) ?? ISO_DATE.exec(text);
  if (iso) return { value: iso[0], confidence: labelled ? 0.85 : 0.5 };
  const mdy = MONTH_DAY_YEAR.exec(near) ?? MONTH_DAY_YEAR.exec(text);
  if (mdy) {
    const [, month, day, year] = mdy;
    return { value: `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`, confidence: labelled ? 0.8 : 0.45 };
  }
  return { value: "", confidence: 0 };
}

function findReason(text: string): { value: string; confidence: number } {
  const labelled = /reason\s*[:\-]\s*(.+)/i.exec(text);
  if (labelled) {
    const value = labelled[1].replace(/\s+/g, " ").trim().slice(0, REASON_MAX);
    return { value, confidence: value ? 0.6 : 0 };
  }
  return { value: "", confidence: 0 };
}

/**
 * Pure field-guessing from already-recognized text. Kept separate from the OCR/PDF rendering pipeline so
 * it can be unit tested without a real OCR run. Every field's confidence is capped by `ocrConfidence`
 * (0-1), so garbled recognition cannot produce a falsely confident guess.
 */
export function draftFromText(text: string, ocrConfidence: number): OcrDraftRow {
  const scale = (c: number) => Math.round(c * ocrConfidence * 100) / 100;
  const date = findDate(text);
  const county = findListMatch(text, COUNTIES, "county");
  const caseType = findListMatch(text, CASE_TYPES, "case type");
  const form = findListMatch(text, FORMS, "form");
  const reason = findReason(text);

  return OcrDraftRow.parse({
    date: date.value,
    county: county.value,
    caseType: caseType.value,
    form: form.value,
    reason: reason.value,
    confidence: {
      date: scale(date.confidence),
      county: scale(county.confidence),
      caseType: scale(caseType.confidence),
      form: scale(form.confidence),
      reason: scale(reason.confidence),
    },
  });
}

/**
 * Renders `pdfBytes` locally and runs local OCR on each page, then guesses the five OcrDraftRow fields
 * from the recognized text. Nothing but that row leaves this function: no raw OCR text, no page images,
 * no file path. `engine` defaults to the real local Tesseract worker; tests pass a stub.
 */
export async function extractOcrDraft(pdfBytes: Uint8Array, engine: OcrEngine = tesseractEngine): Promise<OcrDraftRow> {
  dbg("start render"); // TEMP-DEBUG
  const pages = await pdfToImages(pdfBytes);
  dbg(`rendered ${pages.length}`); // TEMP-DEBUG
  if (pages.length === 0) return draftFromText("", 0);

  const recognized = await Promise.all(pages.map((page) => engine.recognize(page.png)));
  dbg("recognized"); // TEMP-DEBUG
  const text = recognized.map((r) => r.text).join("\n");
  const ocrConfidence = recognized.reduce((sum, r) => sum + r.confidence, 0) / recognized.length;
  return draftFromText(text, ocrConfidence);
}
