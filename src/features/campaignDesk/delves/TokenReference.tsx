import { useRef, useState } from "react";
import { Scores } from "../bestiary/components/Scores";
import { CombatLine } from "../bestiary/components/CombatLine";
import { heading, legendRule } from "../bestiary/lib/layout";
import type { profile } from "../bestiary/lib/profile";
import { BoardButton } from "../board/Board";

export function TokenReference({
  name,
  id,
  sheet,
  pictures,
}: {
  name: string;
  id: string;
  sheet: ReturnType<typeof profile>;
  pictures?: string[];
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [brief, setBrief] = useState(false);
  const tactics = sheet.references.find(([key]) => key === "TACTICS")?.[1];
  function show(short: boolean) {
    setBrief(short);
    if (!modal.current?.open) modal.current?.showModal();
    if (modal.current) modal.current.scrollTop = 0;
  }
  const pin = (
    <BoardButton
      label="Statblock · GM screen"
      tile={{ id: "enemy:" + id, title: name, pictures, sheet }}
    />
  );
  return (
    <>
      <button onClick={() => show(false)}>Statblock</button>
      {tactics?.length ? (
        <button onClick={() => show(true)}>Tactics</button>
      ) : null}
      {pin}
      <dialog
        aria-label={name + " · GM reference"}
        className="delve-reference"
        ref={modal}
      >
        <header>
          <strong>{name}</strong>
          {tactics?.length ? (
            <button onClick={() => show(!brief)}>
              {brief ? "Statblock" : "Tactics"}
            </button>
          ) : null}
          <button onClick={() => modal.current?.close()}>Close</button>
        </header>
        {brief && tactics ? (
          <>
            <h3>Tactics</h3>
            {tactics.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
            <BoardButton
              label="Tactics · GM screen"
              tile={{
                id: "tactics:enemy:" + id,
                title: name + " · Tactics",
                text: tactics.join("\n\n"),
              }}
            />
          </>
        ) : (
          <>
            <p>{sheet.group}</p>
            <strong>
              HP {sheet.hp || "—"} · AC {sheet.ac || "—"} · Initiative{" "}
              {sheet.initiative} · Speed {sheet.speed || "—"}
            </strong>
            <p>{sheet.metrics.map(([k, v]) => k + " " + v).join(" · ")}</p>
            <Scores sheet={sheet} />
            {sheet.stats.map(([k, v], i) => (
              <p key={i}>
                <b>{k}</b> {v}
              </p>
            ))}
            {sheet.sections.map(([k, lines]) => (
              <section key={k}>
                <h3>{heading(k, sheet)}</h3>
                {k === "LEGENDARY ACTIONS" && <p>{legendRule}</p>}
                {lines.map((line, i) => (
                  <p key={i}>
                    <CombatLine kind={k} line={line} />
                  </p>
                ))}
              </section>
            ))}
            {sheet.references.map(([k, lines]) => (
              <details key={k}>
                <summary>{heading(k, sheet)}</summary>
                {lines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </details>
            ))}
            {pin}
          </>
        )}
      </dialog>
    </>
  );
}
