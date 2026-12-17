import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";

export async function pageText(page: PDFPageProxy) {
  const content = await page.getTextContent();
  return content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join("");
}

// Paint just one page. Bound the backing surface on high-density phones and
// let CSS handle extra magnification instead of allocating a giant bitmap.
export function usePdfPage(pdf: PDFDocumentProxy, number: number, zoom: number) {
  const frame = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [text, setText] = useState("");
  useEffect(() => {
    const host = frame.current!;
    let task: RenderTask | undefined;
    let width = 0;
    let revision = 0;
    let pending = 0;
    async function draw(size: number, request: number) {
      const page = await pdf.getPage(number);
      if (request !== revision) return;
      const base = page.getViewport({ scale: 1 });
      const scale = size * zoom / base.width;
      const pixels = Math.min(scale * Math.min(window.devicePixelRatio || 1, 2),
        Math.sqrt(8_000_000 / (base.width * base.height)), 8192 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale: pixels });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      canvas.style.width = Math.round(size * zoom) + "px";
      canvas.setAttribute("aria-hidden", "true");
      task = page.render({ canvas, viewport });
      await task.promise;
      if (request !== revision) return;
      host.replaceChildren(canvas);
      setReady(true);
      setError(false);
      const words = await pageText(page).catch(() => "");
      if (request === revision) {
        setText(words);
        page.cleanup();
      }
    }
    const resize = () => {
      const size = host.clientWidth;
      if (!size || size === width) return;
      width = size;
      const request = ++revision;
      task?.cancel();
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        void draw(size, request).catch(() => { if (request === revision) setError(true); });
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    return () => {
      revision++;
      observer.disconnect();
      cancelAnimationFrame(pending);
      task?.cancel();
    };
  }, [pdf, number, zoom]);
  return { frame, text, ready, error };
}
