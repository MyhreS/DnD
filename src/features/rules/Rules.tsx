import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CampaignScope } from "../campaignDesk/types";
import "./rules.css";

const Reader = lazy(async () => ({ default: (await import("../campaignDesk/media/PdfReader")).PdfReader }));
const books = [
  { id: "card", title: "Players Card", pages: 4 },
  { id: "core", title: "Core Rulebook", pages: 128 },
  { id: "deepcaller", title: "Book of the Deepcaller", pages: 15 },
  { id: "whispers", title: "Whispers Sheet", pages: 2 },
  { id: "cost", title: "Item Cost", pages: 2 },
  { id: "character", title: "Character Sheet", pages: 11 },
];
type Choice = { id: string; title: string; page?: number; scope?: CampaignScope };
type Index = Record<string, string[]>;

function DocumentView({ book, close }: { book: Choice; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    let disposed = false;
    let objectUrl: string | undefined;
    import("../../api/ruleBooks").then(({ ruleFile }) =>
      ruleFile(book.scope ? book.id : book.id + ".pdf", book.scope)
    ).then(blob => {
      if (disposed) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      node.close();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [book]);
  const loading = <p role="status">Opening PDF…</p>;
  return createPortal(
    <dialog ref={dialog} className="pdf-dialog rule-document" aria-label={book.title}
      onCancel={close} onKeyDown={e => e.stopPropagation()}>
      <header><strong>{book.title}</strong>
        <button type="button" className="game-text-button" onClick={close}>Close</button>
      </header>
      {failed ? <p role="alert">Couldn’t open this PDF. Check your connection and sign-in, then reopen it.</p>
        : url ? <Suspense fallback={loading}><Reader url={url} title={book.title} startPage={book.page ?? 1} /></Suspense>
          : loading}
    </dialog>, document.body);
}

/** The Players Card PDF, as a quiet link for a section heading. */
export function PlayersCardPdf() {
  const [open, setOpen] = useState(false);
  return <>
    <button className="rule-pdf-link" type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
      aria-label="Open the Players Card PDF" title="Open the Players Card PDF">PDF <span aria-hidden="true">↗</span></button>
    {open && <DocumentView book={books[0]} close={() => setOpen(false)} />}
  </>;
}

/** The rules library: a search across the shared books, then the books
 * themselves. `card={false}` leaves out the Players Card cover, for screens
 * that already show the card on its own. */
export function Rules({ scope, extras, card = true }: { scope?: CampaignScope; extras?: Choice[]; card?: boolean }) {
  const [book, open] = useState<Choice>();
  const [query, search] = useState("");
  const [index, setIndex] = useState<Index>();
  const [failed, setFailed] = useState(false);
  const term = query.trim().toLowerCase();
  const load = !!term && !index && !failed;
  useEffect(() => {
    if (!load) return;
    let active = true;
    import("../../api/ruleBooks").then(({ ruleFile }) => ruleFile("index.json"))
      .then(blob => blob.text()).then(text => { if (active) setIndex(JSON.parse(text)); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [load]);
  const matches = term && index ? books.flatMap(b => (index[b.id] ?? []).flatMap((line, i) => {
    const pos = line.toLowerCase().indexOf(term);
    if (pos < 0) return [];
    return [<button key={b.id + i} type="button" onClick={() => open({ ...b, page: i + 1 })}>
      <strong>{b.title} · p. {i + 1}</strong>
      <span>{pos > 44 && "…"}{line.slice(Math.max(0, pos - 44), pos)}<mark>{line.slice(pos, pos + term.length)}</mark>
        {line.slice(pos + term.length, pos + term.length + 74)}{line.length > pos + term.length + 74 && "…"}</span>
    </button>];
  })) : [];
  return <section className="rule-shelf" aria-label="Rules library">
    <div>
      {card && <button className="rule-cover" type="button" onClick={() => open(books[0])}>
        <small>Quick reference · 4 pages</small><strong>Players Card</strong><span>Open PDF ↗</span>
      </button>}
      <input type="search" aria-label="Search shared rules" placeholder="Search all six player PDFs…" value={query}
        onChange={e => search(e.target.value)} />
      {term ? <>
        <p role="status">{failed ? "Search unavailable." : load ? "Searching…" : matches.length + " matching pages"}</p>
        {failed && <button type="button" onClick={() => setFailed(false)}>Retry</button>}
        {matches}
      </> : <div className="rule-grid">
        {books.slice(1).map(b => <button key={b.id} type="button" onClick={() => open(b)}>
          <strong>{b.title}</strong><small>PDF · {b.pages} pages</small>
        </button>)}
        {scope && extras?.map(b => <button key={b.id} type="button" onClick={() => open({ ...b, scope })}>
          <strong>{b.title}</strong><small>GM only · Search inside PDF</small>
        </button>)}
      </div>}
    </div>
    {book && <DocumentView book={book} close={() => open(undefined)} />}
  </section>;
}
