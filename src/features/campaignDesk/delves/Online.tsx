import { crossings, crossingLabel, walkingCost } from "./terrain";
import { useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  delveSeat,
  offset,
  permissions,
  type Grant,
  type Intent,
} from "@/features/game/lib/delveSeat";
import { Grid } from "@/features/game/components/DelveSeat";
import { useSessionCombatants } from "@/features/play/store/combatStore";
import { DungeonViews } from "./dungeonContext";
import { MarchContext } from "./Track";
import { useShelf } from "../reference/model";
import { seatView } from "./seatView";
import { budget } from "./movement";
type Movement = {
  round: string;
  move: (id: string, dx: number, dy: number) => boolean;
};

export function Online(movement: Movement) {
  const { scope } = useShelf();
  const current = useContext(DungeonViews);
  const game = current?.game;
  const [open, toggle] = useState(true);
  if (
    !game ||
    game.status !== "active" ||
    (!scope.preview &&
      (game.dmUid !== scope.uid || game.worldId !== scope.worldId))
  )
    return <p>Start a session to share a hunter’s view.</p>;
  return (
    <details open onToggle={(e) => e.currentTarget.open && toggle(true)}>
      <summary>Online players · permissions</summary>
      {open && (
        <>
          <p>
            Share one hunter’s view for five minutes. Each share allows one
            request. Share again after moving.
          </p>
          {scope.preview && <p>Preview only · online sharing disabled.</p>}
          {(game.participantRoster ?? [])
            .filter((v) => v.role === "player" && v.characterId)
            .map((v) => (
              <details
                name="delve-seat"
                key={JSON.stringify([
                  current.id,
                  game.id,
                  v.uid,
                  v.characterId,
                  v.joinedAt,
                ])}
              >
                <summary>{v.name}</summary>
                <SeatControl
                  {...movement}
                  target={v.uid}
                  characterId={v.characterId!}
                  gameId={game.id}
                  preview={scope.preview}
                />
              </details>
            ))}
        </>
      )}
    </details>
  );
}

function SeatControl({
  round,
  move,
  target,
  characterId,
  gameId,
  preview,
}: {
  target: string;
  characterId: string;
  gameId: string;
  preview: boolean;
} & Movement) {
  const { p, edit } = useContext(MarchContext)!;
  const { game } = useContext(DungeonViews)!;
  const rows = useSessionCombatants(gameId);
  const conditions = game?.combat?.active
    ? rows?.find(
        (r) =>
          r.characterId === characterId &&
          r.kind === "pc" &&
          (r.encounterId ?? 0) === game.combat?.encounterId,
      )?.conditions
    : undefined;
  const [grants, allow] = useState<Grant[]>([]),
    [note, write] = useState(""),
    [busy, wait] = useState(false),
    [message, tell] = useState(""),
    [intent, show] = useState<Intent>(),
    [share, save] = useState<{
      version: string;
      plan: typeof p;
      token: string;
    }>();
  const snapshot = useMemo(
    () => seatView(p, characterId, grants, note, conditions),
    [p, characterId, grants, note, conditions],
  );
  const latest = useRef<{ plan: typeof p; round: string } | null>(null);
  useLayoutEffect(() => {
    latest.current = { plan: p, round };
    return () => {
      latest.current = null;
    };
  }, [p, round]);
  async function call(op: "share" | "check" | "finish" | "revoke") {
    if (preview || busy) return;
    wait(true);
    try {
      const { data } = await delveSeat({
        op,
        gameId,
        target,
        characterId,
        version: share?.version ?? "",
        ...(op === "share" ? { view: snapshot?.view } : {}),
      });
      if (op === "share" && snapshot) {
        save({ version: data.version, plan: p, token: snapshot.t.id });
        show(undefined);
        tell(
          "Shared for five minutes. Check requests to review a move, aim or ping.",
        );
      } else if (op === "check") {
        show(data.request ?? undefined);
        tell(
          data.request ? "Review the request below." : "No pending request.",
        );
      } else {
        save(undefined);
        show(undefined);
        tell("Access ended.");
        if (
          op === "finish" &&
          snapshot &&
          share &&
          intent &&
          intent.kind === data.request?.kind &&
          intent.cell === data.request.cell
        ) {
          if (
            latest.current?.plan !== share.plan ||
            (intent.kind === "move" && latest.current.round !== round) ||
            snapshot.t.id !== share.token ||
            !snapshot.view.cells.includes(intent.cell)
          ) {
            tell("Map changed. Share a new view.");
            return;
          }
          const { x, y } = offset(intent.cell);
          const t = snapshot.t;
          if (intent.kind === "ping") {
            tell("Ping at " + (t.x + x) + ", " + (t.y + y));
            return;
          }
          if (intent.kind === "move") {
            if (!move(t.id, x, y)) {
              tell("Move blocked. Share a new view.");
              return;
            }
          } else {
            const angle = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
            edit({
              pieces: p.pieces.map((v) =>
                v.id === t.id ? { ...v, angle } : v,
              ),
            });
          }
          tell("Applied. Share again for another request.");
        }
      }
    } catch {
      tell(
        "Could not confirm access. Check the active session and share again.",
      );
    } finally {
      wait(false);
    }
  }
  const aim = intent && offset(intent.cell);
  const distance =
    aim && snapshot && intent?.kind === "move"
      ? walkingCost(p, snapshot.t, aim.x, aim.y)
      : 0;
  return (
    <div>
      {snapshot ? (
        <>
          <div className="delve-row">
            {(Object.keys(permissions) as Grant[]).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={grants.includes(k)}
                  disabled={
                    busy ||
                    (k === "rotate" &&
                      (snapshot.t.light !== "Bullseye" || snapshot.t.fuel <= 0))
                  }
                  onChange={() =>
                    allow(
                      grants.includes(k)
                        ? grants.filter((g) => g !== k)
                        : [...grants, k],
                    )
                  }
                />
                {permissions[k]}
              </label>
            ))}
          </div>
          {grants.includes("inspect") && (
            <textarea
              aria-label="Player note"
              maxLength={1200}
              value={note}
              onChange={(e) => write(e.target.value)}
            />
          )}
          <p>Next share · {snapshot.view.conditions.join(" · ")}</p>
          <div style={{ maxWidth: 310 }}>
            <Grid view={snapshot.view} selected={intent?.cell} />
          </div>
          <button disabled={preview || busy} onClick={() => void call("share")}>
            Share or replace view
          </button>
        </>
      ) : (
        <p>Place one visible token linked to this hunter.</p>
      )}
      <button disabled={preview || busy} onClick={() => void call("revoke")}>
        Revoke access
      </button>
      {share && (
        <button disabled={busy} onClick={() => void call("check")}>
          Check requests
        </button>
      )}
      {intent && aim && (
        <p>
          {permissions[intent.kind]} · {aim.x} east, {aim.y} south{" "}
          {distance > 0 && snapshot && share?.plan === p && (
            <strong>
              {snapshot.t.travelMode ?? "Walk"} · {Number(distance.toFixed(1))}{" "}
              ft. cost · {budget(snapshot.t, round, distance).text} · advisory{" "}
              {crossingLabel(crossings(p, snapshot.t, aim.x, aim.y))}{" "}
            </strong>
          )}
          {share?.plan !== p ? (
            " · Map changed, share again"
          ) : (
            <button disabled={busy} onClick={() => void call("finish")}>
              {intent.kind === "ping" ? "Acknowledge" : "Approve"} and close
              share
            </button>
          )}
        </p>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
