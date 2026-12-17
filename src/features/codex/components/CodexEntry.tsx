import type { ReactNode } from "react";
import { CODEX_SOURCE_BY_ID, type CodexEntry, type CodexTable, type CodexTopic } from "@/data/codex";
import { bodySnippet, normalizeText } from "@/lib/search";

import { Highlighted } from "./CodexHighlighted";

export function TopicSummary({ topic, query, inIndex }: { topic: CodexTopic; query: string; inIndex?: boolean }) {
  const snippet = bodySnippet(topic, query);
  const labels = new Set(topic.versions.map((version) => CODEX_SOURCE_BY_ID.get(version.sourceId)?.shortLabel ?? version.sourceId));
  const detail = labels.size > 1 ? `${labels.size} sources` : topic.groups[0];
  return (
    <>
      <span className="codex-topic-copy">
        <strong><Highlighted text={topic.term} query={query} /></strong>
        <small>{[...labels].join(" · ")}{inIndex && !labels.has(detail) && ` · ${detail}`}</small>
        {snippet && <span>{snippet.before}<mark>{snippet.match}</mark>{snippet.after}</span>}
      </span>
      {!inIndex && <span className="codex-version-count">{detail}</span>}
    </>
  );
}

export function ComparisonNote({ topic }: { topic: CodexTopic }) {
  if (new Set(topic.versions.map((entry) => entry.sourceId)).size < 2) return null;
  return <p className="codex-comparison-note">This topic appears in multiple sources. Each version is shown separately so differences remain visible.</p>;
}

export function SourceHeader({ entry, children }: { entry: CodexEntry; children?: ReactNode }) {
  const source = CODEX_SOURCE_BY_ID.get(entry.sourceId);
  if (!source) return null;
  const sourcePath = source.publicPath ?? source.downloads[0]?.publicPath;
  const pages = entry.sourcePages?.length ? ` · PDF ${entry.sourcePages.length === 1 ? "p." : "pp."} ${entry.sourcePages.join("–")}` : "";
  return (
    <header>
      <div>
        {children ?? <p>{source.shortLabel}</p>}
        <small>{entry.locator}{pages}</small>
      </div>
      {sourcePath && (
        <a href={`${sourcePath}${entry.sourcePages?.[0] ? `#page=${entry.sourcePages[0]}` : ""}`} target="_blank" rel="noreferrer">
          View source
        </a>
      )}
    </header>
  );
}

export function ReferenceTable({ item, query, widths }: { item: CodexTable; query: string; widths?: number[] }) {
  return (
    <div className="codex-table-wrap">
      <table className="codex-table">
        {item.title && <caption>{item.title}</caption>}
        {widths && <colgroup>{widths.map((width, index) => <col key={index} style={{ width }} />)}</colgroup>}
        <thead><tr>{item.columns.map((column, index) => <th key={index} scope="col"><Highlighted text={column} query={query} /></th>)}</tr></thead>
        <tbody>{item.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}><Highlighted text={cell} query={query} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function CodexVersion({ entry, query }: { entry: CodexEntry; query: string }) {
  const source = CODEX_SOURCE_BY_ID.get(entry.sourceId);
  if (!source) return null;
  return (
    <section className="codex-version" aria-label={`${source.shortLabel}: ${entry.locator}`}>
      <SourceHeader entry={entry} />
      {entry.warning && <p className="codex-warning">{entry.warning}</p>}
      {entry.paragraphs.map((paragraph, index) => <p key={index}><Highlighted text={paragraph} query={query} /></p>)}
      {entry.tables.map((item, index) => <ReferenceTable key={index} item={item} query={query} />)}
      <footer>Source file: {source.fileLabels.join(" · ")}</footer>
    </section>
  );
}

export function CodexTopicRow({ topic, query, selected }: { topic: CodexTopic; query: string; selected: boolean }) {
  const exact = query.trim() && normalizeText(topic.term) === normalizeText(query);
  return (
    <details className="codex-topic" open={selected || exact || undefined} data-testid="codex-topic">
      <summary><TopicSummary topic={topic} query={query} /></summary>
      <div className="codex-topic-body">
        <ComparisonNote topic={topic} />
        {topic.versions.map((entry) => <CodexVersion key={entry.id} entry={entry} query={query} />)}
      </div>
    </details>
  );
}
