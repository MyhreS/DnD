import { conditionName } from "@/data/conditions";
import { BACKGROUNDS } from "@/data/backgrounds";
import { getClass } from "@/data/classes";
import { useUrlState } from "@/hooks/common/useUrlState";
import { HunterInsignia } from "@/features/hunter/components/appsheet/HunterInsignia";
import { CharacterSheetIcon, type CharacterSheetIconName } from "@/features/hunter/components/character-sheet/CharacterSheetIcons";
import type { CharacterSheetPanel } from "@/features/hunter/components/character-sheet/CharacterSheetHome";
import { cardClassName, characterSheetInt, characterVitals, portraitLook } from "@/features/hunter/lib/papersheet";
import type { Combatant, HunterCard } from "@/types";
import { hunterArt } from "@/world/hunterArt";
import { combatVitals } from "../lib/combatPresentation";
import "./hunter-turn.css";

interface Props {
  card: HunterCard;
  row?: Combatant;
  current?: string;
  next?: string;
  round: number;
  open: (card: HunterCard) => void;
}

export function HunterTurn({ card, row, current, next, round, open }: Props) {
  const [, setPanel] = useUrlState("panel");
  const acting = !!row && !row.defeated && row.id === current;
  const status = !row ? "Watching this battle" : row.defeated ? "Fallen"
    : acting ? "Your turn" : row.id === next ? "You’re next" : "Your Hunter";
  const portrait = hunterArt(portraitLook(card)?.id);
  const sheet = characterVitals(card);
  const vitals = row && combatVitals(row, [card]);
  const caster = getClass(card.classId)?.caster || BACKGROUNDS.some(entry => entry.id === card.backgroundId && entry.feat === "Listener")
    || (card.subclassId === "hunter-zealot" && card.level >= 3);
  // These are the sheet's own panel links. HP, resources and equipment all
  // use the same editor and autosave path as the full sheet.
  function show(panel: CharacterSheetPanel | null) {
    setPanel(panel);
    open(card);
  }
  function action(panel: CharacterSheetPanel, icon: CharacterSheetIconName, label: string) {
    return <button type="button" onClick={() => show(panel)}>
      <CharacterSheetIcon name={icon} />{label}
    </button>;
  }
  return (
    <section className="hunter-turn" data-acting={acting || undefined} aria-label="Your battle">
      <header>
        {portrait && <img src={portrait} alt="" />}
        <div>
          <strong role="status">{status}</strong>
          <h2>{card.name}</h2>
          <span>{cardClassName(card) || "Hunter"} · Level {card.level}</span>
        </div>
      </header>
      <div className="hunter-turn-body">
        <div className="hunter-battle-meters">
          <Meter name="health" label="Hit points" amount={vitals?.currentHp ?? sheet.hpCur} max={sheet.hpMax}
            temp={vitals?.tempHp ?? Number(card.sheet?.hpTemp)} onClick={() => show("health")} />
          <Meter name="madness" label="Madness" amount={card.madness ?? 0} max={sheet.sanityMax}
            onClick={() => show("sanity")} />
        </div>
        <dl className="hunter-turn-stats">
          <div><dt><HunterInsignia name="ac" />AC</dt><dd>{vitals?.ac ?? sheet.ac ?? "–"}</dd></div>
          <div><dt><HunterInsignia name="speed" />Speed</dt><dd>{vitals?.speed ?? characterSheetInt(card, "speed") ?? "–"} ft</dd></div>
          {row && <div><dt><HunterInsignia name="initiative" />Initiative</dt><dd>{row.initiative}</dd></div>}
        </dl>
        {row && !!row.conditions.length && <p className="hunter-afflictions">
          {row.conditions.map(id => {
            const since = row.conditionSince?.[id];
            const duration = since && Math.max(1, round - since + 1);
            return <span key={id}>{conditionName(id)}{duration ? ` · ${duration} round${duration === 1 ? "" : "s"}` : ""}</span>;
          })}
        </p>}
        <div className="hunter-turn-actions">
          {action("resources", "resources", "Resources")}
          {action("equipment", "armor", "Equipment")}
          {action("inventory", "inventory", "Inventory")}
          {action("classAbilities", "features", "Class abilities")}
          {caster && action("rites", "rites", "Rites & Whispers")}
        </div>
      </div>
      <button className="hunter-open-sheet" type="button" onClick={() => show(null)}
        aria-label="Open your character sheet">Open sheet <span aria-hidden="true">›</span></button>
    </section>
  );
}

function Meter({ name, label, amount, max, temp, onClick }: {
  name: "health" | "madness"; label: string; amount: number | null; max: number | null; temp?: number; onClick: () => void;
}) {
  const reserve = temp && temp > 0 ? temp : 0;
  const current = Math.max(0, amount ?? 0);
  const scale = Math.max(1, max ?? 0, current + reserve);
  return <button type="button" data-vital={name} onClick={onClick}>
    <HunterInsignia name={name} />
    <span>{label}</span>
    <strong>{amount ?? "–"} <span>/ {max ?? "–"}</span>{reserve > 0 && <small> +{reserve} temp</small>}</strong>
    <i aria-hidden="true">
      <span style={{ width: (max ? 100 * current / scale : 0) + "%" }} />
      {reserve > 0 && <span className="battle-health-temp" style={{ width: 100 * reserve / scale + "%" }} />}
    </i>
    <span aria-hidden="true">›</span>
  </button>;
}
