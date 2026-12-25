import {Scores} from "./Scores";
import { BoardButton } from "../../board/Board";
import { useState } from "react";
import type { EnemyTemplate } from "@/types";
import { visibleStats } from "../lib/enemies";
import { useShelf } from "../../reference/model";
import { Artwork } from "../../reference/Artwork";
import { profile } from "../lib/profile";
import { StatBody } from "./StatBody";
import "../profile.css";
import { BeastMark } from "./BeastMark";

function VitalStats({ enemy, sheet }: { enemy: EnemyTemplate; sheet: ReturnType<typeof profile> }) {
  const roll = sheet.group.startsWith("General /") && sheet.hp.match(/^(\d+d\d+(?:[+-]\d+)?) \((\d+)\)$/i);
  const average = enemy.maxHp;
  const formula = roll && Number(roll[2]) === average ? roll[1] : "";
  return (
    <dl className="bestiary-vitals">
      <div>
        <dt>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2C12 10 6 15 6 21a10 10 0 0 0 20 0C26 15 20 10 16 2Z" fill="var(--blood)" />
            <path d="M11 18q-3 5 3 8" />
          </svg>
          Max HP
        </dt>
        <dd>{formula ? <><span>{formula}</span> ({average})</> : average ?? (sheet.hp || "?")}</dd>
      </div>
      <div>
        <dt>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2q6 4 12 4v9q0 9-12 15Q4 24 4 15V6q6 0 12-4ZM16 6l8 3v6q0 6-8 11Q8 21 8 15V9ZM16 6v20" />
          </svg>
          AC
        </dt>
        <dd>{sheet.ac.includes("/") || enemy.ac == null ? sheet.ac || "—" : enemy.ac}</dd>
      </div>
      <div>
        <dt>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M5 3h22M5 29h22M8 4q0 9 8 12-8 3-8 12m16-24q0 9-8 12 8 3 8 12M11 10h10m-10 16 5-4 5 4Z" />
          </svg>
          Initiative
        </dt>
        <dd>{/^[A-Z]/.test(sheet.initiative) ? sheet.initiative : enemy.initiative > 0 ? "+" + enemy.initiative : enemy.initiative}</dd>
      </div>
      <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 16a10 10 0 1 1 20 0M12 15l6-8M4 19h16M5 10l2 1M12 5v2"/></svg>Speed</dt>
        <dd className="pace">{sheet.speed||"—"}</dd></div>
    </dl>
  );
}

export function EnemyRecord({ enemy, tactics, busy, adding, onBack, onEdit, onDuplicate, onArchive, onAdd }: {
  enemy: EnemyTemplate;
  tactics?: string;
  busy: boolean;
  adding: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onAdd?: () => void;
}) {
  const shelf = useShelf();
  const link = shelf.data.links[enemy.id];
  const sheet = profile(tactics, enemy.note);
  const [portrait,choose]=useState("");
  const pics=link?.images || [];
  const pictures=pics.includes(portrait)?[portrait,...pics.filter(id=>id!==portrait)]:pics;
  const full={...sheet,hp:sheet.hp||String(enemy.maxHp??"—"),ac:sheet.ac||String(enemy.ac??"—"),
    initiative:sheet.initiative||String(enemy.initiative)};
  if (link?.bio && !sheet.references.some(([key])=>key==="STORY")) {
    full.references=[...sheet.references,["STORY",[link.bio]]];
  }
  return (
    <article className="bestiary-record" aria-labelledby="bestiary-name">
      <button className="game-text-button bestiary-back" type="button" onClick={onBack}>‹ Back to enemies</button>
      <div className="beast-top">
        {link?.images.length ? <Artwork key={enemy.id} ids={link.images} onChoice={choose} compact /> : null}
        <div className="beast-head">
          <header>
            {!link?.images.length && <BeastMark />}
            <div><small>{sheet.group}</small><h2 id="bestiary-name">{enemy.name}</h2></div>
          </header>
          <div className="beast-measures">
            {sheet.metrics.map(([key,value],i) => <span key={i}><b>{key}</b> {value}</span>)}
          </div>
          <VitalStats enemy={enemy} sheet={sheet} />
          <Scores sheet={sheet}/>
        </div>
      </div>
      {shelf.error && <button type="button" className="game-text-button" onClick={shelf.retry}>Retry artwork</button>}
      <StatBody sheet={full} name={enemy.name} enemyId={enemy.id} />
      <p className="bestiary-visibility">{enemy.archived ? "Archived. Restore to use in new battles." : visibleStats(enemy)}</p>
      <footer className="bestiary-actions">
        <BoardButton tile={{id:"enemy:"+enemy.id,title:enemy.name,pictures,sheet:full}}/>
        <button className="game-text-button" type="button" onClick={onArchive} disabled={busy}>{enemy.archived ? "Restore" : "Archive"}</button>
        <button className="game-text-button" type="button" onClick={onDuplicate} disabled={busy}>Duplicate</button>
        <button className={onAdd ? "btn btn-ghost" : "btn btn-primary"} type="button" onClick={onEdit} disabled={busy}>Edit enemy</button>
        {onAdd && <button className="btn btn-primary" type="button" onClick={onAdd} disabled={busy}>{adding ? "Adding…" : "Add to battle"}</button>}
      </footer>
    </article>
  );
}
