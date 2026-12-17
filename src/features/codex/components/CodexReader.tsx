import type { KeyboardEvent } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { CODEX_SOURCE_BY_ID, type CodexEntry, type CodexTopic } from "@/data/codex";
import { bodySnippet, normalizeText } from "@/lib/search";
import { useCodexPages } from "../hooks/useCodexPages";
import type { ReadingPage } from "../lib/paginate";
import { Highlighted } from "./CodexHighlighted";
import { ComparisonNote, ReferenceTable, SourceHeader } from "./CodexEntry";

function pageNumber(pages: ReadingPage[], at: string | null, match: string) {
  if (at !== null) {
    let index = 0;
    while (index + 1 < pages.length && pages[index + 1].start <= Number(at)) index++;
    return index;
  }
  if (!match) return 0;
  const hit = pages.findIndex((page) =>
    page.paragraphs.some((text) => normalizeText(text).includes(match)) ||
    page.table?.rows.some((row) => normalizeText(row.join(" ")).includes(match)),
  );
  return Math.max(0, hit);
}

type ReaderProps = { topic: CodexTopic; query: string; returnToIndex: () => void };

export function CodexReader({ topic, query, returnToIndex }: ReaderProps) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const { versions, topicKey } = topic;
  const needle = normalizeText(query);
  const match = normalizeText(topic.term).includes(needle) ? "" : normalizeText(bodySnippet(topic, query)?.match ?? query);
  const entry = versions.find((item) => item.id === params.get("version"))
    ?? versions.find((item) => match && item.body.some((text) => normalizeText(text).includes(match)))
    ?? versions[0];
  const source = CODEX_SOURCE_BY_ID.get(entry.sourceId)!;
  const { leaf, pages } = useCodexPages(entry);
  const index = pageNumber(pages, params.get("at"), match);
  const page = pages[index];

  function read(version: CodexEntry, start?: number) {
    const next = new URLSearchParams(params);
    next.set("topic", topicKey);
    if (versions.length > 1) next.set("version", version.id);
    if (start === undefined) next.delete("at");
    else next.set("at", String(start));
    setParams(next, { replace: true, state });
  }

  function turn(to: number) {
    if (index !== to && pages[to]) read(entry, pages[to].start);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.key === "Escape") returnToIndex();
    else if (event.key === "ArrowLeft" || event.key === "PageUp") turn(index - 1);
    else if (event.key === "ArrowRight" || event.key === "PageDown") turn(index + 1);
    else if (event.key === "Home") turn(0);
    else if (event.key === "End") turn(pages.length - 1);
    else return;
    event.preventDefault();
  }

  return (
    <article
      id="codex-reader"
      className="codex-reader codex-version"
      data-testid="codex-reader"
      aria-labelledby="codex-topic-title"
      aria-description="Use the left and right arrows to turn pages. Press Escape to return to the topic index."
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClickCapture={(event) => {
        // Safari leaves focus outside the reader after a button click.
        if (event.target instanceof HTMLButtonElement) event.target.focus({ preventScroll: true });
      }}
    >
      <div className={pages.length === 1 ? "codex-reader-title is-single" : "codex-reader-title"}>
        <h2 id="codex-topic-title"><Highlighted text={topic.term} query={query} /></h2>
        {pages.length > 1 && (
          <nav aria-label="Article pages" className="codex-pager">
            <button type="button" aria-label="Previous page" aria-disabled={index === 0} onClick={() => turn(index - 1)}>‹ Previous</button>
            <span aria-live="polite" aria-atomic="true">Page {index + 1} of {pages.length}</span>
            <button type="button" aria-label="Next page" aria-disabled={index === pages.length - 1} onClick={() => turn(index + 1)}>Next ›</button>
          </nav>
        )}
      </div>
      <ComparisonNote topic={topic} />
      <SourceHeader entry={entry}>
        {versions.length > 1 ? (
          <div className="codex-versions" role="group" aria-label="Source versions">
            {versions.map((item, position) => {
              const label = CODEX_SOURCE_BY_ID.get(item.sourceId)?.shortLabel;
              const repeated = versions.some((other) => other !== item && other.sourceId === item.sourceId);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item === entry}
                  title={item.locator}
                  onClick={() => { if (item !== entry) read(item); }}
                >
                  {label}{repeated && ` · ${position + 1}`}
                </button>
              );
            })}
          </div>
        ) : null}
      </SourceHeader>
      {entry.warning && <p className="codex-warning">{entry.warning}</p>}
      <div className="codex-leaf" ref={leaf}>
        {page?.paragraphs.map((text, position) => <p key={position}><Highlighted text={text} query={query} /></p>)}
        {page?.table && <ReferenceTable item={page.table} widths={page.widths} query={query} />}
      </div>
      <footer>Source file: {source.fileLabels.join(" · ")}</footer>
    </article>
  );
}
