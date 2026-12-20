import { useMemo, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { CODEX_GROUPS, CODEX_SOURCE_BY_ID, CODEX_TOPICS } from "@/data/codex";
import { searchEntries } from "@/lib/search";
import { CodexTopicRow } from "./CodexEntry";
import { CodexBook } from "./CodexBook";
import { useCodexDesktop } from "../hooks/useCodexDesktop";
import { CodexHome } from "./CodexHome";
import { SourceLibrary } from "./CodexSourceLibrary";
import "../codex.css";

const MAX_RESULTS = 100;

export function CodexDocumentsPage() {
  return (
    <div className="codex-page codex-documents">
      <header className="codex-heading codex-documents-heading">
        <p className="eyebrow">Documents</p>
        <h1>Source library</h1>
        <p>The five current player documents. Each source remains separate so its origin is clear.</p>
      </header>
      <SourceLibrary />
    </div>
  );
}

export function CodexPage() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const desktop = useCodexDesktop();
  const search = useRef<HTMLInputElement>(null);
  const query = params.get("q") ?? "";
  const sourceId = CODEX_SOURCE_BY_ID.has(params.get("source") ?? "") ? params.get("source") ?? "" : "";
  const group = CODEX_GROUPS.includes(params.get("group") ?? "") ? params.get("group") ?? "" : "";

  const candidates = useMemo(() => CODEX_TOPICS.flatMap((topic) => {
      const versions = topic.versions.filter((version) =>
        (!sourceId || version.sourceId === sourceId) && (!group || version.group === group),
      );
      if (versions.length === 0) return [];
      return [{
        ...topic,
        aliases: [...new Set(versions.flatMap((version) => version.aliases))],
        body: versions.flatMap((version) => version.body),
        groups: [...new Set(versions.map((version) => version.group))],
        versions,
      }];
    }), [group, sourceId]);

  const results = useMemo(() => {
    if (!query.trim() && !sourceId && !group) return [];
    return searchEntries(candidates, query);
  }, [candidates, group, query, sourceId]);

  function setParam(name: "q" | "source" | "group", value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("topic");
      next.delete("version");
      next.delete("at");
      if (value) next.set(name, value);
      else next.delete(name);
      if (name === "source" && value) next.delete("group");
      if (name === "group" && value) next.delete("source");
      return next;
    }, { replace: true, state });
    if (desktop && name === "group") search.current?.focus();
  }

  const active = Boolean(query.trim() || sourceId || group);
  const resultsTitle = query
    ? `Results for “${query}”`
    : sourceId
      ? CODEX_SOURCE_BY_ID.get(sourceId)?.shortLabel ?? "Browse entries"
      : group || "Browse entries";

  return (
    <div className={active ? "codex-page codex-reading" : "codex-page codex-home"}>
      <header className="codex-heading">
        <p className="eyebrow">One searchable library</p>
        <h1>Codex</h1>
        <p>Search the Core Rulebook, Deepcaller Rites, Whispers, the Players Card and the printable character sheet.</p>
      </header>

      <div className="codex-search" role="search">
        <label htmlFor="codex-query">Search every rule and reference</label>
        <div className="codex-search-row">
          <input
            ref={search}
            id="codex-query"
            className="input"
            type="search"
            placeholder={desktop ? "Try Eldritch Rebuke, Mindcrack, armor, or sanity…" : "Try Mindcrack, armor, sanity…"}
            value={query}
            onChange={(event) => setParam("q", event.target.value)}
            autoComplete="off"
          />
          {active && (
            <button type="button" className="codex-clear" onClick={() => {
              setParams({}, { replace: true });
              if (desktop) search.current?.focus();
            }}>
              Clear
            </button>
          )}
        </div>
      </div>

      {!active ? (
        <CodexHome onBrowse={(nextGroup) => setParam("group", nextGroup)} />
      ) : (
        <section className="codex-results" aria-labelledby="codex-results-title">
          <div className="codex-results-heading">
            <h2 id="codex-results-title" title={resultsTitle} aria-label={resultsTitle}>
              {desktop && query.length > 46 ? "Search results" : resultsTitle}
            </h2>
            <span aria-live="polite">{!desktop && results.length > MAX_RESULTS ? `${MAX_RESULTS}+` : results.length} {results.length === 1 ? "topic" : "topics"}</span>
          </div>
          {results.length === 0 ? (
            <p className="codex-empty" data-testid="codex-empty">
              <strong>No Codex entries match this search.</strong>
              <span>Check the spelling, try a shorter word, or clear the search to browse every topic.</span>
            </p>
          ) : desktop ? (
            <CodexBook results={results} query={query} />
          ) : (
            <div className="codex-topic-list">
              {results.filter((topic, index) => index < MAX_RESULTS || topic.topicKey === params.get("topic")).map((topic) => (
                <CodexTopicRow key={topic.topicKey} topic={topic} query={query} selected={params.get("topic") === topic.topicKey} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
