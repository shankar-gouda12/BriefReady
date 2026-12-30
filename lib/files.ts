import type { Source } from "./engine";
export type Attachment = { name: string; size: number; pages: Source[] };
export async function extract(file: File): Promise<Attachment> {
  if (file.size > 10 * 1024 * 1024)
    throw Error("Each file must be 10 MB or less.");
  if (!file.size) throw Error("This file is empty.");
  const pages: Source[] = [];
  const name = file.name;
  if (/\.txt$/i.test(name)) pages.push({ name, text: await file.text() });
  else if (/\.docx$/i.test(name)) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({
      arrayBuffer: await file.arrayBuffer(),
    });
    pages.push({ name, text: result.value });
  } else if (/\.pdf$/i.test(name)) {
    const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdf.GlobalWorkerOptions.workerSrc =
      (globalThis as typeof globalThis & { offlineWorker?: string })
        .offlineWorker || "/pdf.worker.min.mjs";
    const job = pdf.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      useSystemFonts: true,
    });
    try {
      const doc = await job.promise;
      if (doc.numPages > 50)
        throw Error("Please select a PDF with up to 50 pages.");
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const data = await page.getTextContent();
        const text = data.items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
          )
          .join("")
          .trim();
        if (text) pages.push({ name: name + " · p. " + i, text });
        page.cleanup();
      }
    } finally {
      await job.destroy();
    }
  } else throw Error("Choose a PDF, DOCX or TXT file.");
  if (!pages.some((p) => p.text.trim()))
    throw Error(
      "No readable text found. For scans, run OCR first or paste the text.",
    );
  return { name, size: file.size, pages };
}
