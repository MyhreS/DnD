import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { CodexTopic } from "@/data/codex";
import { normalizeText } from "@/lib/search";
import { TopicSummary } from "./CodexEntry";
import { CodexReader } from "./CodexReader";

export function CodexBook({ results, query }: { results: CodexTopic[]; query: string }) {
  const { state } = useLocation();
  const [params] = useSearchParams();
  const index = useRef<HTMLElement>(null);
  const selected = params.get("topic");
  const term = normalizeText(query);
  const topic = results.find((item) => item.topicKey === selected)
    ?? results.find((item) => normalizeText(item.term) === term)
    ?? results.find((item) => term && item.aliases.some((alias) => normalizeText(alias) === term))
    ?? results[0];

  // A bookmarked result may be several screens down. Only move the index, and
  // leave the cursor in the search field while the user types.
  useLayoutEffect(() => {
    const list = index.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !active) return;
    const row = active.getBoundingClientRect();
    const frame = list.getBoundingClientRect();
    if (row.top < frame.top) list.scrollTop += row.top - frame.top;
    else if (row.bottom > frame.bottom) list.scrollTop += row.bottom - frame.bottom;
    if (list.contains(document.activeElement)) active.focus({ preventScroll: true });
  }, [topic, query]);

  function move(event: KeyboardEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.key === "Enter" || event.key === "ArrowRight") {
      event.preventDefault();
      document.getElementById("codex-reader")?.focus();
      return;
    }
    const current = results.indexOf(topic);
    const position = {
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      Home: 0,
      End: results.length - 1,
    }[event.key];
    if (position === undefined) return;
    event.preventDefault();
    const link = index.current?.children[position] as HTMLAnchorElement | undefined;
    link?.click();
  }

  return (
    <>
      <nav
        ref={index}
        className="codex-topic-list desktop-list"
        aria-labelledby="codex-results-title"
        aria-description="Use the up and down arrows to select a topic. Press Enter to read it."
        onKeyDown={move}
      >
        {results.map((item) => {
          const next = new URLSearchParams(params);
          next.set("topic", item.topicKey);
          next.delete("version");
          next.delete("at");
          const current = topic === item;
          return (
            <Link
              key={item.topicKey}
              to={{ search: next.toString() }}
              state={state}
              replace={current}
              className="codex-topic"
              data-testid="codex-topic"
              aria-current={current ? "page" : undefined}
              aria-controls="codex-reader"
              tabIndex={current ? 0 : -1}
              onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
            >
              <TopicSummary topic={item} query={query} inIndex />
            </Link>
          );
        })}
      </nav>
      <CodexReader
        topic={topic}
        query={query}
        returnToIndex={() => index.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus()}
      />
    </>
  );
}
