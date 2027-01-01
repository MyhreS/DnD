import { BoardButton } from "../board/Board";
import { useContext } from "react";
import { changeDoor, doorNames, doorStates, doorInk } from "./doors";
import type { Door } from "./model";
import { Sources } from "../board/Find";
export function DoorBar({
  entry,
  index,
  update,
}: {
  entry: Door;
  index: number;
  update: (d: Door) => void;
}) {
  const src = useContext(Sources)!;
  const state = entry[3],
    info = entry[4] ?? {};
  const page = info.journal && src.saved.get(info.journal);
  function patch(fields: NonNullable<Door[4]>) {
    const next: Door = [...entry];
    next[4] = { ...info, ...fields };
    update(next);
  }
  function set(s: Door[3]) {
    update(changeDoor(entry, s));
  }
  return (
    <div className="delve-row">
      <strong style={{ color: doorInk[state] }}>
        Door {index + 1} · {doorNames[state]}
      </strong>
      {info.secret && state !== "secret" && <span>Discovered</span>}
      {info.trap && (
        <details key={index} open={info.trap.state === "armed"}>
          <summary
            style={{
              color: info.trap.state === "armed" ? "#ffa38b" : undefined,
            }}
          >
            ⚠ {info.trap.name} · {info.trap.state}
          </summary>
          <p style={{ maxWidth: "65ch", whiteSpace: "pre-wrap" }}>
            {info.trap.notes}
          </p>
          {(["armed", "triggered", "disarmed"] as const).map((status) => (
            <button
              key={status}
              disabled={status === info.trap?.state}
              onClick={() => patch({ trap: { ...info.trap!, state: status } })}
            >
              {status === "armed"
                ? "Rearm"
                : status === "triggered"
                  ? "Mark triggered"
                  : "Disarm"}
            </button>
          ))}
        </details>
      )}
      {state === "secret" ? (
        <button onClick={() => set(info.underlying ?? "closed")}>
          Discover
        </button>
      ) : state === "destroyed" ? (
        <button onClick={() => set("closed")}>Restore</button>
      ) : state === "open" ? (
        <button onClick={() => set("closed")}>Close</button>
      ) : state === "closed" ? (
        <button onClick={() => set("open")}>Open</button>
      ) : (
        <button onClick={() => set("closed")}>
          {state === "barricaded"
            ? "Clear barricade"
            : state === "locked"
              ? "Unlock special lock"
              : "Unlock"}
        </button>
      )}
      <select
        aria-label="Door state"
        value={state}
        onChange={(e) => set(e.target.value as Door[3])}
      >
        {doorStates.map((s) => (
          <option key={s} value={s}>
            {doorNames[s]}
          </option>
        ))}
      </select>
      {info.key && <span>Key · {info.key}</span>}
      {info.requirement && <span>{info.requirement}</span>}
      {state !== "locked" && info.pick && <span>Pick DC {info.pick}</span>}
      {info.breaking && <span>Break DC {info.breaking}</span>}
      {page && (
        <BoardButton
          label={page.title}
          tile={{
            id: "journal:" + page.id,
            journal: true,
            title: page.title,
            text: page.notes,
          }}
        />
      )}
      <details>
        <summary>Properties</summary>
        {info.trap ? (
          <div className="delve-row">
            <input
              aria-label="Trap name"
              maxLength={80}
              value={info.trap.name}
              onChange={(e) =>
                patch({ trap: { ...info.trap!, name: e.target.value } })
              }
            />
            <textarea
              aria-label="Trap rules"
              maxLength={2000}
              value={info.trap.notes}
              onChange={(e) =>
                patch({ trap: { ...info.trap!, notes: e.target.value } })
              }
            />
            <button
              onClick={() => {
                const { trap, ...rest } = info;
                if (trap && window.confirm("Remove this trap and its rules?"))
                  update([entry[0], entry[1], entry[2], state, rest]);
              }}
            >
              Remove trap
            </button>
          </div>
        ) : (
          <button
            onClick={() =>
              patch({ trap: { name: "Door trap", notes: "", state: "armed" } })
            }
          >
            Add trap
          </button>
        )}
        <div className="delve-row">
          {(["pick", "breaking"] as const).map((k) => (
            <label key={k}>
              {k === "pick" ? "Pick DC" : "Break DC"}{" "}
              <input
                type="number"
                min="1"
                max="99"
                style={{ width: 65 }}
                value={info[k] ?? ""}
                onChange={(e) =>
                  patch({
                    [k]: e.target.value
                      ? Math.min(99, Math.max(1, +e.target.value))
                      : undefined,
                  })
                }
              />
            </label>
          ))}
          <input
            aria-label="Key or item"
            placeholder="Key or item"
            maxLength={100}
            value={info.key ?? ""}
            onChange={(e) => patch({ key: e.target.value })}
          />
          <input
            aria-label="Opening requirement"
            placeholder="Opening requirement"
            maxLength={300}
            value={info.requirement ?? ""}
            onChange={(e) => patch({ requirement: e.target.value })}
          />
          <select
            aria-label="Door journal entry"
            value={info.journal ?? ""}
            onChange={(e) => patch({ journal: e.target.value })}
          >
            <option value="">Journal entry</option>
            {[...src.saved.values()].map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
      </details>
    </div>
  );
}
