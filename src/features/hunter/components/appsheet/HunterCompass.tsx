import { useRef, type KeyboardEvent } from "react";

const allChapters = [
  {
    page: "Hunter",
    engraving: "M7 14C7 9 10 5 16 2c6 3 9 7 9 12l4 10-8 2-5 4-5-4-8-2z M6 18l4-5 6-4 6 4 4 5M10 14q0 9 6 11 6-2 6-11M12 16l2 1m6-1-2 1M7 21l3 1m15-1-3 1",
  },
  {
    page: "Skills",
    engraving: "M16 2 28 9v14l-12 7-12-7V9zM4 9l6 11h12l6-11-12 2z M10 20l6-9 6 9-6 10zM4 23l6-3m12 0 6 3M16 2v9",
  },
  {
    page: "Talents",
    engraving: "M16 1l3 11 11 4-11 4-3 11-3-11-11-4 11-4z M16 11l2 5-2 5-2-5z M11 7 5 5l2 6m14-4 6-2-2 6M11 25l-6 2 2-6m14 4 6 2-2-6",
  },
  {
    page: "Armor",
    engraving: "M5 6Q11 6 16 2q5 4 11 4v8q0 10-11 16Q5 24 5 14z M8 9l8-3 8 3v5q0 7-8 12-8-5-8-12z M16 7v18m-7-9 7-4 7 4M10 20l6-4 6 4",
  },
  {
    page: "Pack",
    engraving: "M7 15V9q0-3 3-3h12q3 0 3 3v6l2 2v9l-3 2H8l-3-2v-9zM12 6V4q4-3 8 0v2M7 12l9 5 9-5M9 17v8m14-8v8M11 21h10M16 15l2 2-2 3-2-3zM10 10h12",
  },
  {
    page: "Journal",
    engraving: "M16 9Q10 5 3 6v19q7-1 13 3 6-4 13-3V6q-7-1-13 3v19M7 11l5 1m-5 3 5 1m-5 3 5 1m8-8 5-1m-5 5 5-1m-5 5 5-1 M6 3q6 0 10 3 4-3 10-3",
  },
  {
    page: "Origin",
    engraving: "M16 4v24m-6 2 6-6 6 6M6 27l10-7 10 7M5 8l11 11L27 8M3 14l7-1 1-7m18 8-7-1-1-7M16 2l3 4-3 5-3-5zM2 18l7 1m21-1-7 1",
  },
  {
    page: "Rules",
    engraving: "M16 9Q10 4 2 6v19q8-2 14 3 6-5 14-3V6q-8-2-14 3v19M6 11l6 2m-6 3 6 2m8-5 6-2m-6 7 6-2",
  },
] as const;

export type Chapter = typeof allChapters[number]["page"];

export function HunterCompass({ active, change, id, without }: {
  active: Chapter;
  change: (chapter: Chapter, index: number) => void;
  id: string;
  /** A chapter shown elsewhere on this screen, e.g. Rules in a campaign's session panel. */
  without?: Chapter;
}) {
  const nav = useRef<HTMLElement>(null);
  const chapters = allChapters.filter(item => item.page !== without);
  function open(page: Chapter) {
    const bar = nav.current;
    change(page, chapters.findIndex((item) => item.page === page));
    bar?.closest(".character-editor-modal")?.scrollTo(0, 0);
    bar?.querySelector<HTMLButtonElement>(`[data-page="${page}"]`)?.focus({ preventScroll: true });
  }

  function move(event: KeyboardEvent, index: number) {
    const count = chapters.length;
    const next = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    open(chapters[next].page);
  }

  return (
    <nav className="hunter-compass" aria-label="Hunter sheet" ref={nav}>
      {chapters.map(({ page, engraving }, index) => (
        <button
          type="button"
          key={page}
          data-page={page}
          aria-controls={`${id}-${page}`}
          aria-pressed={active === page}
          title={page}
          onClick={() => open(page)}
          onKeyDown={(event) => move(event, index)}
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d={engraving} />
          </svg>
          <span className="hunter-compass-label">{page}</span>
        </button>
      ))}
    </nav>
  );
}
