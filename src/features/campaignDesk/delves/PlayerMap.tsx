import { Sources } from "../board/Find";
import { characterVitals } from "@/features/hunter/lib/papersheet";
import { useContext, useMemo, useRef, useLayoutEffect } from "react";
import type { Game } from "@/types";
import { useSessionCombatants } from "@/features/play/store/combatStore";
import { Chart, type Camera } from "./Chart";
import { projection } from "./visible";
import type { Plan } from "./model";
import {
  healthBand,
  audienceDetails,
  visibleRuler,
  type Ruler,
  audienceOrder,
  playerPieces,
  type PlayerLayers,
} from "./audience";

export function PlayerMap({
  p,
  cam,
  id,
  game,
  enabled,
  layers,
  line,
}: {
  p: Plan;
  cam: Camera;
  id: string;
  game: Game | null;
  line?: Ruler;
  enabled: boolean;
  layers: PlayerLayers;
}) {
  const rows = useSessionCombatants(
    enabled || layers.health || layers.conditions ? (game?.id ?? null) : null,
  );
  const cells = useMemo(() => projection(p), [p]);
  const display = useMemo(
    () => ({ ...p, pieces: playerPieces(p, layers) }),
    [p, layers],
  );
  const turns = enabled
    ? audienceOrder(p, id, cam, cells, game, rows).map((row) => {
        const token = display.pieces.find((t) => t.id === row.piece);
        return {
          ...row,
          label: token?.name || (token?.kind === "hunter" ? "Hunter" : "Foe"),
        };
      })
    : [];
  const source = useContext(Sources);
  const vitals = useMemo(() => {
    const bands = new Map<string, string>();
    if (layers.health) {
      for (const { hunter } of source?.party ?? []) {
        const sheet = characterVitals(hunter);
        bands.set(hunter.id, healthBand(sheet.hpCur, sheet.hpMax));
      }
      for (const enemy of source?.enemies ?? []) {
        if (enemy.hideHp || enemy.hideStats) bands.set("enemy:" + enemy.id, "");
      }
    }
    return bands;
  }, [source, layers.health]);
  const details =
    layers.health || layers.conditions || layers.march
      ? audienceDetails(p, id, cam, cells, game, rows, layers, vitals)
      : [];
  const order = [...turns];
  for (const d of details) {
    if (!order.some((r) => r.piece === d.piece)) {
      order.push({
        piece: d.piece,
        label: d.label,
        active: false,
        number: order.length + 1,
      });
    }
  }
  const march = details
    .filter((d) => d.march)
    .map((d) => order.find((r) => r.piece === d.piece)?.number)
    .join(" → ");
  const active = useRef<HTMLDivElement>(null);
  const index = order.findIndex((r) => r.active);
  const layoutKey =
    order.map((r) => r.label).join("|") +
    march +
    details.map((d) => d.status).join("|");
  useLayoutEffect(() => {
    const el = active.current,
      box = el?.parentElement;
    if (!el || !box) return;
    const center = () => {
      box.scrollTop = el.offsetTop - (box.clientHeight - el.clientHeight) / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(box);
    return () => observer.disconnect();
  }, [index, order.length, layoutKey]);
  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        alignItems: "stretch",
        containerType: "inline-size",
        background: "#070908",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <Chart
          p={display}
          cam={cam}
          publicView
          line={
            layers.measurements && line && visibleRuler(line, cells)
              ? line
              : undefined
          }
          audience={order}
          publicCells={cells}
        />
      </div>
      {!!order.length && (
        <aside
          aria-label="Visible party and combat"
          style={{
            width: order.length > 10 ? "25%" : "21%",
            display: "flex",
            flexDirection: "column",
            height: 0,
            minHeight: order.length > 10 ? "45cqw" : "47.4cqw",
            position: "relative",
            color: "#eee4ce",
            background: "#101619",
            borderLeft: "1px solid #826443",
            font:
              order.length > 10
                ? "1.22cqw Georgia,serif"
                : "1.55cqw Georgia,serif",
          }}
        >
          <div
            style={{
              padding: "1cqw",
              fontSize: "1.35cqw",
              color: "#e6bf82",
              letterSpacing: ".1em",
            }}
          >
            {turns.length ? "ROUND " + game?.combat?.round : "IN VIEW"}
          </div>
          {march && (
            <div
              style={{
                padding: "0.6cqw",
                color: "#e6bf82",
                fontSize: "1.2cqw",
              }}
            >
              Front to rear · {march}
            </div>
          )}
          <div
            style={{
              position: "relative",
              flex: 1,
              minHeight: 0,
              overflow: "auto",
            }}
          >
            {order.map((r) => (
              <div
                key={r.number}
                ref={r.active ? active : null}
                aria-current={r.active ? "step" : undefined}
                style={{
                  padding: order.length > 10 ? ".34cqw" : ".72cqw",
                  display: "flex",
                  alignItems: "center",
                  gap: ".7cqw",
                  background: r.active ? "#21514c" : "transparent",
                  borderTop:
                    turns.length && r.number === turns.length + 1
                      ? "2px solid #ae864f"
                      : undefined,
                  borderBottom: "1px solid #ffffff18",
                }}
              >
                <b
                  style={{
                    color: r.active ? "#a1fff0" : "#e6bf82",
                    minWidth: "2cqw",
                    textAlign: "center",
                  }}
                >
                  {r.number}
                </b>
                <span style={{ overflowWrap: "anywhere" }}>
                  {r.label}
                  <small style={{ display: "block", color: "#fde1ae" }}>
                    {details.find((d) => d.piece === r.piece)?.status}
                  </small>
                </span>
                {r.active && <span style={{ marginLeft: "auto" }}>◀</span>}
              </div>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
