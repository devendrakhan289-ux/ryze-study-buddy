const MAX_PAGES = 30;
const MAX_CHARS = 60_000;

export interface PdfExtractionResult {
  text: string;
  totalPages: number;
  extractedPages: number;
  truncatedNote?: string;
}

export async function extractPdfText(file: File): Promise<PdfExtractionResult> {
  if (typeof window === "undefined") {
    throw new Error("PDF extraction must run in the browser.");
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer),
    cMapUrl: "/cmaps/",
    cMapPacked: true,
  });

  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const pagesToRead = Math.min(totalPages, MAX_PAGES);

  const pageChunks: string[] = [];
  let accumulatedChars = 0;
  let extractedPages = 0;
  let charTruncated = false;

  for (let i = 1; i <= pagesToRead; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lineText = content.items
      .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    extractedPages = i;

    if (lineText) {
      if (accumulatedChars + lineText.length > MAX_CHARS) {
        const remaining = Math.max(0, MAX_CHARS - accumulatedChars);
        if (remaining > 0) {
          pageChunks.push(lineText.slice(0, remaining));
          accumulatedChars += remaining;
        }
        charTruncated = true;
        break;
      }
      pageChunks.push(lineText);
      accumulatedChars += lineText.length;
    }
  }

  const fullText = pageChunks.join("\n\n").normalize("NFKC").trim();

  if (fullText.replace(/\s+/g, "").length < 15) {
    throw new Error(
      "This PDF has no selectable text (it may be a scanned image) — paste the text instead."
    );
  }

  const notes: string[] = [];
  if (totalPages > MAX_PAGES) {
    notes.push(`Truncated to the first ${MAX_PAGES} of ${totalPages} pages.`);
  }
  if (charTruncated) {
    notes.push(`Truncated to ${MAX_CHARS.toLocaleString()} characters to fit model context.`);
  }

  return {
    text: fullText,
    totalPages,
    extractedPages,
    truncatedNote: notes.length > 0 ? notes.join(" ") : undefined,
  };
}
