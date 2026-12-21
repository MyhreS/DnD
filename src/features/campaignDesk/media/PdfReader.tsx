import { useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { usePdfDocument } from "./hooks/usePdfDocument";
import { usePdfPage } from "./hooks/usePdfPage";
import { PdfSearch } from "./PdfSearch";
import "./pdf-reader.css";

type PageProps = { pdf: PDFDocumentProxy; number: number; zoom: number };

function Page({ pdf, number, zoom }: PageProps) {
  const { frame, text, ready, error } = usePdfPage(pdf, number, zoom);
  return (
    <div className="pdf-paper">
      <div ref={frame} className="pdf-scroll" role="region" tabIndex={0} aria-label={`Page ${number} of ${pdf.numPages}`} />
      {error ? <p role="alert">This page couldn’t be displayed. Try the original PDF.</p>
        : !ready && <p role="status">Opening page {number}…</p>}
      {text && <span className="pdf-page-text">{text}</span>}
    </div>
  );
}

function Book({ pdf, title, startPage }: { pdf: PDFDocumentProxy; title: string; startPage?: number }) {
  const [page, setPage] = useState(Math.min(startPage ?? 1, pdf.numPages));
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const total = pdf.numPages;
  function jump(n: number) {
    if (Number.isInteger(n)) setPage(Math.max(1, Math.min(total, n)));
  }
  const reader = (
    <div className="pdf-reader" onKeyDown={event => {
      if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        if (zoom > 1 && event.target instanceof HTMLDivElement) return;
        event.preventDefault();
        jump(page + (event.key === "ArrowRight" ? 1 : -1));
      }
    }}>
      <Page key={page} pdf={pdf} number={page} zoom={zoom} />
      <div role="group" aria-label="PDF controls" className="pdf-controls">
        <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => jump(page - 1)}>‹</button>
        <form onSubmit={event => {
          event.preventDefault();
          event.currentTarget.querySelector("input")?.blur();
        }}>
          <input type="text" inputMode="numeric" aria-label="Go to page" key={page} defaultValue={page}
            maxLength={String(total).length} autoComplete="off" enterKeyHint="go" onFocus={event => event.currentTarget.select()}
            onBlur={event => {
              const input = event.currentTarget;
              if (/^[0-9]+$/.test(input.value)) jump(Number(input.value));
              input.value = String(page);
            }} />
          <span aria-live="polite">/ {total}</span>
        </form>
        <button type="button" aria-label="Next page" disabled={page === total} onClick={() => jump(page + 1)}>›</button>
        <span className="pdf-divider" />
        <button type="button" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)}>−</button>
        <button type="button" className="pdf-zoom" aria-label="Fit width" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)}>+</button>
        {!expanded && startPage === undefined && (
          <button type="button" ref={expand} className="pdf-expand" aria-label="Expand PDF"
            title="Expand PDF and search" onClick={() => {
            setExpanded(true);
            dialog.current?.showModal();
          }}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5" />
            </svg>
            <span>Expand &amp; search</span>
          </button>
        )}
      </div>
    </div>
  );
  if (startPage !== undefined) return <><PdfSearch pdf={pdf} page={page} jump={jump} />{reader}</>;
  return (
    <>
      {!expanded && reader}
      <dialog className="pdf-dialog" ref={dialog} aria-label={title}
        onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
        onClose={() => {
          setExpanded(false);
          requestAnimationFrame(() => expand.current?.focus({ preventScroll: true }));
        }}>
        {expanded && <>
          <header>
            <strong dir="auto">{title}</strong>
            <button type="button" className="game-text-button" onClick={() => dialog.current?.close()}>Close</button>
          </header>
          <PdfSearch pdf={pdf} page={page} jump={jump} />
          {reader}
        </>}
      </dialog>
    </>
  );
}

export function PdfReader({ url, title, startPage }: { url: string; title: string; startPage?: number }) {
  const { pdf, error, unlock } = usePdfDocument(url);
  if (error) return <p role="alert">Couldn’t read this PDF. Try the original file or upload another copy.</p>;
  if (unlock) return (
    <form className="pdf-unlock" onSubmit={event => {
      event.preventDefault();
      const input = event.currentTarget.querySelector("input")!;
      const password = input.value;
      input.value = "";
      unlock.enter(password);
    }}>
      {unlock.retry && <p role="alert">Incorrect password.</p>}
      <label>PDF password<input type="password" className="input" autoComplete="off" required /></label>
      <button type="submit" className="btn btn-primary">Unlock PDF</button>
    </form>
  );
  return pdf ? <Book startPage={startPage} pdf={pdf} title={title} /> : <p role="status">Opening PDF…</p>;
}
