import { useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pageText } from "./hooks/usePdfPage";

const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").trim();

/** Search on demand. Read one page at a time and retain only its text in the
 * currently open reader. A different query cancels the current scan. */
export function PdfSearch({ pdf, page, jump }: {
  pdf: PDFDocumentProxy; page: number; jump: (value: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [match, setMatch] = useState<number>();
  const [busy, setBusy] = useState(false);
  const cache = useRef(new Map<number, string>());
  const scan = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  async function search(step: number) {
    const term = normalize(query);
    if (!term || busy) return;
    const id = ++scan.current;
    setBusy(true);
    setStatus("Searching…");
    try {
      for (let i = 0; i < pdf.numPages; i++) {
        const offset = page - 1 + step * (i + Number(page === match));
        const number = (offset + pdf.numPages) % pdf.numPages + 1;
        let body = cache.current.get(number);
        if (body === undefined) {
          const item = await pdf.getPage(number);
          body = normalize(await pageText(item));
          if (number !== page) item.cleanup();
          if (!form.current || scan.current !== id) return;
          cache.current.set(number, body);
        }
        if (body.includes(term)) {
          setMatch(number);
          setStatus(number === match && match === page ? "One matching page" : "Found on page " + number);
          jump(number);
          return;
        }
      }
      setStatus([...cache.current.values()].some(Boolean) ? "No matching text" : "No searchable text in this PDF");
    } catch {
      if (form.current && scan.current === id) setStatus("Couldn’t search this PDF");
    } finally {
      if (form.current && scan.current === id) setBusy(false);
    }
  }
  return (
    <form ref={form} className="pdf-search" role="search" aria-label="Find in PDF"
      onSubmit={event => { event.preventDefault(); void search(1); }}>
      <input type="search" className="input" aria-label="Find in PDF" placeholder="Find in PDF" value={query}
        autoComplete="off" maxLength={160} onChange={event => {
          scan.current++;
          setBusy(false);
          setMatch(undefined);
          setStatus("");
          setQuery(event.currentTarget.value);
        }} />
      <button className="game-text-button" type="button" aria-label="Previous matching page" disabled={busy || !query.trim()}
        onClick={() => void search(-1)}>Previous</button>
      <button className="game-text-button" type="submit" aria-label="Next matching page" disabled={busy || !query.trim()}>
        {match ? "Next" : "Find"}
      </button>
      <span role="status">{status}</span>
    </form>
  );
}
