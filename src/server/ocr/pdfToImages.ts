// Renders a PDF's pages to raster images, in-process, so extract.ts can run OCR on them.
//
// Both libraries run locally: pdfjs-dist decodes and lays out the PDF, @napi-rs/canvas provides a
// <canvas>-compatible surface to render onto in Node (a prebuilt native binary fetched by `npm install`,
// no system package or build step — see .dev/DECISIONS.md). Nothing here writes to disk or calls out.

import "server-only";
import { createRequire } from "node:module";
import type { createCanvas as CreateCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs";

const require = createRequire(import.meta.url);

// @napi-rs/canvas ships a prebuilt native binary per platform (no system package or build step — see
// .dev/DECISIONS.md), but that also means it is not JavaScript the bundler can place in an ESM chunk.
// `turbopackIgnore` tells Next.js's bundler to leave this import for Node's own module resolution at
// request time, exactly as it already does for tesseract.js-core's and pdfjs-dist's own files.
let createCanvasFn: typeof CreateCanvas | null = null;
async function canvasModule(): Promise<typeof CreateCanvas> {
  createCanvasFn ??= (await import(/* turbopackIgnore: true */ "@napi-rs/canvas")).createCanvas;
  return createCanvasFn;
}

/** A scanned filing is a handful of pages at most; this bounds OCR time and memory on a hostile upload. */
export const MAX_PDF_PAGES = 5;

/** Upscale from a typical 72dpi PDF page before OCR; Tesseract reads clearer at higher resolution. */
const RENDER_SCALE = 2;

export interface RenderedPage {
  /** One page, as PNG bytes, in memory only. */
  png: Buffer;
  pageNumber: number;
}

// pdfjs-dist needs this for any page that draws text with a standard (non-embedded) font, such as a
// fillable PDF form filled in digitally rather than scanned. Resolved from node_modules at runtime, not
// bundled as a static import, because these are font data files, not JS.
function standardFontDataUrl(): string | undefined {
  try {
    return `${require.resolve("pdfjs-dist/package.json").replace(/package\.json$/, "")}standard_fonts/`;
  } catch {
    return undefined;
  }
}

async function renderPage(page: PDFPageProxy, pageNumber: number): Promise<RenderedPage> {
  const viewport = page.getViewport({ scale: RENDER_SCALE });
  // @napi-rs/canvas's Canvas draws the same way an HTMLCanvasElement does; pdfjs-dist only needs that,
  // not a real DOM, so no canvas factory or DOM shim is required in Node.
  const createCanvas = await canvasModule();
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport }).promise;
  return { png: canvas.toBuffer("image/png"), pageNumber };
}

/**
 * Renders up to MAX_PDF_PAGES pages of `bytes` to PNG images, entirely in memory. Throws when the bytes
 * are not a readable PDF.
 */
export async function pdfToImages(bytes: Uint8Array): Promise<RenderedPage[]> {
  const doc = await getDocument({
    data: bytes,
    standardFontDataUrl: standardFontDataUrl(),
    useSystemFonts: false,
  }).promise;
  try {
    const pageCount = Math.min(doc.numPages, MAX_PDF_PAGES);
    const pages: RenderedPage[] = [];
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      try {
        pages.push(await renderPage(page, pageNumber));
      } finally {
        page.cleanup();
      }
    }
    return pages;
  } finally {
    await doc.cleanup();
  }
}
