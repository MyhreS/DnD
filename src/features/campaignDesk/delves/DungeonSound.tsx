import { useState, useSyncExternalStore, useLayoutEffect, useRef } from "react";
import type { Plan } from "./model";
import type { Edit } from "./Track";
import type { SessionScreenController } from "../display/lib/session";
import { useShelf } from "../reference/model";
import { SoundDeck } from "./soundDeck";
import {
  objectLoops,
  targets,
  quiet,
  looping,
  ambienceFor,
  events,
  type SoundPlan,
} from "./soundCues";
import { primeAudio } from "@/lib/audio/context";

function Level({
  name,
  value,
  set,
}: {
  name: string;
  value: number;
  set: (n: number) => void;
}) {
  return (
    <label>
      {name}{" "}
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />{" "}
      {value}%
    </label>
  );
}
function Music({ session }: { session: SessionScreenController }) {
  const music = session.players.music;
  const state = useSyncExternalStore(music.subscribe, music.snapshot);
  return (
    <Level name="Music" value={state.volume} set={(n) => music.volume(n)} />
  );
}
export function DungeonSound({
  p,
  edit,
  session,
}: {
  p: Plan;
  edit: Edit;
  session: SessionScreenController;
}) {
  const { scope, files } = useShelf();
  const [deck] = useState(() => new SoundDeck());
  const { notice, bed, playing } = useSyncExternalStore(
    deck.subscribe,
    deck.snapshot,
  );
  const [armed, arm] = useState(false),
    [choice, choose] = useState("dungeon"),
    [hunter, follow] = useState("");
  const film = useSyncExternalStore(
    session.players.screen.subscribe,
    session.players.screen.snapshot,
  );
  const locked = film.kind === "video" && film.sound === true;
  const plan = p.sounds ?? quiet;
  const options = targets(p);
  const id = options.some((t) => t.id === choice) ? choice : "dungeon";
  const cue = plan.cues[id];
  const tracks = [...files.values()]
    .filter((f) => f.kind === "audio")
    .sort((a, b) => a.title.localeCompare(b.title));
  const party = p.pieces.filter((t) => t.kind === "hunter" && !t.hidden);
  const lead = hunter || party[0]?.id || "";
  const prior = useRef({ p, armed: false, lead: "" });
  function stop() {
    arm(false);
    deck.stop();
  }
  useLayoutEffect(() => () => deck.stop(), [deck]);
  useLayoutEffect(() => {
    deck.mix(plan);
  }, [deck, plan]);
  useLayoutEffect(() => {
    const old = prior.current;
    prior.current = { p, armed: armed && !locked, lead };
    if (locked) {
      deck.stop();
      return;
    }
    if (!armed) return;
    if (old.p === p && old.armed && old.lead === lead) return;
    const loops = objectLoops(p);
    deck.keepObjects(loops);
    for (const k of loops) void deck.play(scope, files, k);
    const next = ambienceFor(p, lead);
    if (
      !old.armed ||
      old.lead !== lead ||
      old.p.sounds !== p.sounds ||
      old.p.pieces !== p.pieces ||
      old.p.concealed !== p.concealed ||
      old.p.roomBook !== p.roomBook
    ) {
      if (next) void deck.play(scope, files, next);
      else deck.silence();
    }
    if (old.armed && old.p !== p && old.p.sounds === p.sounds) {
      for (const event of events(old.p, p)) void deck.play(scope, files, event);
    }
  }, [p, lead, armed, deck, locked, scope, files]);
  function assign(file: string, level = 80) {
    const cues = { ...plan.cues };
    if (file) cues[id] = { file, level };
    else delete cues[id];
    edit({ sounds: { ...plan, cues } });
  }
  function change(k: keyof Pick<SoundPlan, "effects" | "ambience">, n: number) {
    edit({ sounds: { ...plan, [k]: n } });
  }
  return (
    <details>
      <summary>
        Dungeon sound ·{" "}
        {armed ? "Automatic" : bed || playing.length ? "Playing" : "Manual"}
        {notice ? " · Check audio" : ""}
      </summary>
      <p>
        Choose audio from Media. Room loops replace dungeon ambience as the lead
        Hunter moves. Objects sound on activation, search or destruction. While
        visible loops follow object visibility. Encounters sound on first sight
        and again when they return to view.
      </p>
      <div className="delve-row">
        <select
          style={{ maxWidth: "100%" }}
          aria-label="Sound trigger"
          value={id}
          onChange={(e) => choose(e.target.value)}
        >
          {options.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
              {plan.cues[t.id] ? " · assigned" : ""}
            </option>
          ))}
        </select>
        <select
          style={{ maxWidth: "100%" }}
          aria-label="Sound file"
          value={cue?.file ?? ""}
          onChange={(e) => assign(e.target.value)}
        >
          <option value="">
            {tracks.length ? "No sound" : "Add audio in Media"}
          </option>
          {cue && !tracks.some((t) => t.id === cue.file) && (
            <option value={cue.file}>Unavailable</option>
          )}
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.folder ? t.folder + " / " : ""}
              {t.title}
            </option>
          ))}
        </select>
        {cue && (
          <Level
            name="Source"
            value={cue.level}
            set={(n) => assign(cue.file, n)}
          />
        )}
        <button
          disabled={locked || !cue}
          onClick={() => {
            if (looping(id)) {
              arm(false);
              deck.keepObjects([]);
            }
            void deck.play(scope, files, id);
          }}
        >
          {looping(id) ? "Play loop" : "Play once"}
        </button>
        <button onClick={stop}>Stop dungeon sound</button>
      </div>
      <div className="delve-row">
        <Music session={session} />
        <Level
          name="Ambience"
          value={plan.ambience}
          set={(n) => change("ambience", n)}
        />
        <Level
          name="Effects"
          value={plan.effects}
          set={(n) => change("effects", n)}
        />
      </div>
      <div className="delve-row">
        <label>
          <input
            type="checkbox"
            checked={armed}
            disabled={locked}
            onChange={(e) => {
              if (e.target.checked) {
                primeAudio();
                arm(true);
              } else stop();
            }}
          />{" "}
          Automatic cues
        </label>
        <label>
          Follow{" "}
          <select value={hunter} onChange={(e) => follow(e.target.value)}>
            <option value="">First visible Hunter</option>
            {hunter && !party.some((t) => t.id === hunter) && (
              <option value={hunter}>Away</option>
            )}
            {party.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <small>
          Stops when leaving this map’s Play view. Music stays separate.
        </small>
      </div>
      <div role="status">
        {locked
          ? "Video sound has priority."
          : notice ||
            [bed, ...playing]
              .filter(Boolean)
              .map((k) => files.get(plan.cues[k]?.file)?.title)
              .filter(Boolean)
              .join(" · ")}
      </div>
    </details>
  );
}
