import { useEffect, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

const root = new URL(import.meta.env.DEV ? "/node_modules/pdfjs-dist/" : "/pdf-reader/", window.location.origin).href;

type Unlock = { enter: (value: string) => void; retry: boolean };

// The parent creates a local object URL from the authenticated, checked bytes.
// No document URL, text or password is passed to an external viewer.
export function usePdfDocument(url: string) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [error, setError] = useState(false);
  const [unlock, setUnlock] = useState<Unlock>();
  useEffect(() => {
    let task: PDFDocumentLoadingTask | undefined;
    const controller = new AbortController();
    const { signal } = controller;
    async function open() {
      if (!url.startsWith("blob:")) throw new Error("Expected a local file.");
      const [reader, data] = await Promise.all([
        import("pdfjs-dist/legacy/build/pdf.mjs"),
        fetch(url, { signal }).then(response => response.arrayBuffer()),
      ]);
      if (signal.aborted) return;
      reader.GlobalWorkerOptions.workerSrc = workerUrl;
      task = reader.getDocument({
        data, cMapUrl: root + "cmaps/", standardFontDataUrl: root + "standard_fonts/",
        wasmUrl: root + "wasm/", iccUrl: root + "iccs/", verbosity: 0,
      });
      task.onPassword = (submit: (value: string) => void, reason: number) => {
        if (signal.aborted) return;
        setUnlock({
          retry: reason === reader.PasswordResponses.INCORRECT_PASSWORD,
          enter(value) { setUnlock(undefined); submit(value); },
        });
      };
      const result = await task.promise;
      if (!signal.aborted) setPdf(result);
    }
    open().catch(() => { if (!signal.aborted) setError(true); });
    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [url]);
  return { pdf, error, unlock };
}
