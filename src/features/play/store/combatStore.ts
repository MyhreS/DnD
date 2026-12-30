import { create } from "zustand";
import type { Combatant, EncounterState, Game, HunterCard } from "@/types";
import { changeHunter, type BattleAction } from "../../../../functions/src/battleVitals";
import {
  subscribeCombatants, startBattle, moveBattle, addCombatant, patchCombatant, removeCombatant, adjustHunter,
} from "@/api/combat";
import {
  BattleError, battleGroups, checkEditable, checkEncounter, initiativeOrder, monsterRow, planBattle, playerRow,
  type BattleRecord, type BattleRequest, type MonsterInput, type NewCombatant,
} from "@/features/campaignDesk/battles/lib/battle";
import { isPreviewActive, previewCombatants } from "@/dev/preview";
import { emptyEncounter } from "../lib/turnTimer";
import { resetEnemyPatch } from "@/features/game/lib/enemies";

export { initiativeOrder };

let previewSeq = 0;
function previewRow(data: NewCombatant): Combatant {
  return { ...data, id: `prev-combatant-${++previewSeq}`, createdAt: Date.now() };
}

interface PreviewBattle {
  combat?: EncounterState;
  combatants: Combatant[];
  history: BattleRecord[];
}

interface CombatState {
  combatants: Combatant[];
  loaded: boolean;
  busy: boolean;
  error: string | null;
  preview: boolean;
  previewSessions: Record<string, PreviewBattle>;
  previewHunters: Record<string, HunterCard>;
  _unsub: (() => void) | null;
  _gameId: string | null;
  _publicView: boolean;
  committedTurn: EncounterState | null;
  sync: (gameId: string | null, publicView?: boolean) => void;
  stop: () => void;
  startSessionEncounter: (gameId: string, request: BattleRequest) => Promise<boolean>;
  addMonster: (gameId: string, m: MonsterInput, encounterId?: number) => Promise<boolean>;
  resetMonster: (gameId: string, id: string) => Promise<boolean>;
  patch: (gameId: string, id: string, partial: Partial<Combatant>, turn?: EncounterState) => Promise<boolean>;
  adjustHunter: (gameId: string, turn: EncounterState, row: Combatant, card: HunterCard, action: BattleAction, points: number) => Promise<boolean>;
  remove: (gameId: string, id: string, game: Game, combatants: Combatant[]) => Promise<boolean>;
  toggleCondition: (gameId: string, c: Combatant, conditionId: string, round: number, turn?: EncounterState) => Promise<boolean>;
  nextTurn: (gameId: string, game: Game, combatants: Combatant[]) => Promise<boolean>;
  previousTurn: (gameId: string, game: Game, combatants: Combatant[]) => Promise<boolean>;
  jumpTurn: (game: Game, id: string) => Promise<boolean>;
  reorder: (game: Game, ids: string[]) => Promise<boolean>;
  closeSessionEncounter: (gameId: string, encounter: EncounterState) => Promise<boolean>;
}

/** The DM's transaction can finish before the games listener delivers it.
 * Only use a newer, acknowledged turn for this encounter and this DM. */
export function currentTurn(state: CombatState, game: Game | null, uid?: string): EncounterState | undefined {
  const live = game?.combat;
  const saved = state.committedTurn;
  if (!game || !live || !saved || !uid || game.dmUid !== uid || game.status !== "active"
    || state._gameId !== game.id || state._publicView || state.preview || live.encounterId !== saved.encounterId) return live;
  if (saved.active && saved.turnId && !state.combatants.some(row => row.id === saved.turnId)) return live;
  return (saved.revision ?? 0) > (live.revision ?? 0) ? saved : live;
}

function nextRevision(current: EncounterState) {
  const revision = (current.revision ?? 0) + 1;
  if (!Number.isSafeInteger(revision)) throw new BattleError();
  return revision;
}

export const useCombatStore = create<CombatState>((set, get) => {
  // Never let a delayed snapshot or operation from another session overwrite
  // the current roster, including when switching between DM and player views.
  let generation = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let confirmed: Combatant[] = [];
  const edits = new Map<string, { partial: Partial<Combatant>; done: Promise<boolean> }[]>();

  function canWrite(gameId: string) {
    const state = get();
    return !state.busy && state.loaded && !state._publicView && state._gameId === gameId
      && state.preview === Boolean(isPreviewActive());
  }

  async function run(gameId: string, work: () => Promise<void | EncounterState>, message: string): Promise<boolean> {
    if (!canWrite(gameId)) return false;
    const scope = generation;
    set({ busy: true, error: null });
    try {
      // Finishing a turn or encounter must include the last damage tap.
      const saves = await Promise.all([...edits.values()].map(queue => queue.at(-1)?.done));
      if (scope !== generation || saves.some(ok => !ok) || get().preview !== Boolean(isPreviewActive())) return false;
      const committedTurn = await work();
      if (scope !== generation) return false;
      if (committedTurn) set({ committedTurn });
      return true;
    } catch (err) {
      if (scope === generation) set({ error: err instanceof BattleError ? err.message : message });
      return false;
    } finally {
      if (scope === generation) set({ busy: false });
    }
  }

  /** Synthetic sessions stay in memory, separated by game. Never put private
   * rows in the preview event or copy any real subscription into preview. */
  function savePreview(gameId: string, combatants: Combatant[], combat?: EncounterState, archives: BattleRecord[] = []) {
    const { previewSessions } = get();
    const previous = previewSessions[gameId];
    const history = previous?.history ?? [];
    const session = {
      combatants,
      combat: combat ?? previous?.combat,
      history: [...archives, ...history],
    };
    set({ combatants, previewSessions: { ...previewSessions, [gameId]: session } });
    if (combat) window.dispatchEvent(new CustomEvent("cs-preview-combat", { detail: { gameId, combat } }));
  }

  function previewEncounter(gameId: string, expected: EncounterState) {
    const current = get().previewSessions[gameId]?.combat;
    if (current) checkEncounter(current, expected);
  }

  function move(gameId: string, current: EncounterState, next: EncounterState) {
    return run(gameId, async () => {
      if (!current.active) throw new BattleError();
      const updated = { ...next, revision: nextRevision(current) };
      if (!get().preview) {
        await moveBattle(gameId, current, updated);
        return updated;
      }
      previewEncounter(gameId, current);
      savePreview(gameId, get().combatants, updated);
    }, "Couldn't save this turn. Check your connection and try again.");
  }

  function selectTurn(gameId: string, encounter: EncounterState, turnId: string, round: number) {
    return move(gameId, encounter, {
      ...encounter, round, turnId,
      timerPhase: "idle", timerEndsAt: null, pausedRemainingMs: null,
    });
  }

  function stepTurn(gameId: string, game: Game, combatants: Combatant[], step: 1 | -1) {
    const encounter = game.combat;
    if (!encounter?.active || game.id !== gameId || !combatants.length) return Promise.resolve(false);
    const order = initiativeOrder(combatants, encounter);
    // After an empty battle receives a reinforcement, the view is already
    // showing the first combatant even though there is no saved turn yet.
    const index = Math.max(0, order.findIndex(row => row.id === encounter.turnId)) + step;
    const round = Math.max(1, encounter.round) + (index < 0 ? -1 : index >= order.length ? 1 : 0);
    if (round < 1) return Promise.resolve(false);
    return selectTurn(gameId, encounter, order[(index + order.length) % order.length].id, round);
  }

  return {
    combatants: [],
    loaded: false,
    busy: false,
    error: null,
    preview: false,
    previewSessions: {},
    previewHunters: {},
    _unsub: null,
    _gameId: null,
    _publicView: false,
    committedTurn: null,

    sync: (gameId, publicView = false) => {
      const preview = Boolean(isPreviewActive());
      if (gameId === get()._gameId && publicView === get()._publicView
        && preview === get().preview && (get()._unsub || get().loaded)) return;
      get().stop();
      if (!gameId) return;
      set({ _gameId: gameId, _publicView: publicView, preview });
      if (preview) {
        const rows = get().previewSessions[gameId]?.combatants
          ?? (gameId === "preview-game" || gameId === "preview-history" ? previewCombatants() : []);
        set({ combatants: publicView ? rows.map(playerRow) : rows, loaded: true });
        return;
      }
      const scope = generation;
      const unsub = subscribeCombatants(
        gameId,
        publicView,
        combatants => {
          if (scope !== generation) return;
          confirmed = combatants;
          // A snapshot acknowledging an earlier tap cannot undo later taps.
          const rows = combatants.map(row => edits.get(row.id)?.reduce(
            (value, edit) => ({ ...value, ...edit.partial }), row,
          ) ?? row);
          set({ combatants: rows, loaded: true, ...(!get().loaded && { error: null }) });
        },
        () => {
          if (scope !== generation) return;
          set({ combatants: [], loaded: false, error: "Couldn't load combat. Retrying…" });
          // An early listen before auth restoration may be refused permanently.
          retry = setTimeout(() => {
            if (scope !== generation) return;
            get().stop();
            get().sync(gameId, publicView);
          }, 2000);
        },
      );
      set({ _unsub: unsub });
    },

    stop: () => {
      generation++;
      clearTimeout(retry);
      confirmed = [];
      edits.clear();
      get()._unsub?.();
      set({ _unsub: null, _gameId: null, _publicView: false, committedTurn: null, combatants: [], loaded: false, busy: false, error: null });
    },

    startSessionEncounter: (gameId, request) => run(gameId, async () => {
      if (!get().preview) return startBattle(gameId, request);
      previewEncounter(gameId, request.encounter);
      const previous = get().combatants;
      const plan = planBattle(request, previous, previewRow);
      const replacing = request.mode === "new";
      const archives = replacing
        ? battleGroups(request.encounter, previous).map(row => ({ ...row, archivedAt: Date.now() }))
        : [];
      savePreview(gameId, replacing ? plan.combatants : [...previous, ...plan.created], plan.combat, archives);
      request.opponents?.[0]?.onLinked?.(gameId, plan.combat.encounterId, plan.created.filter(row=>row.kind==="monster").map(row=>row.id));
    }, "Couldn't open the battle. Check your connection and try again."),

    addMonster: (gameId, monster, encounterId = 0) => run(gameId, async () => {
      const data = monsterRow(monster, encounterId);
      if (!get().preview) return addCombatant(gameId, data);
      const current = get().previewSessions[gameId]?.combat;
      if (current) {
        if (current.encounterId !== encounterId) throw new BattleError();
        checkEditable(current);
      }
      savePreview(gameId, [...get().combatants, previewRow(data)]);
    }, "Couldn't add the enemy. Check the battle and try again."),

    resetMonster: async (gameId, id) => {
      const current = get().combatants.find(row => row.id === id && row.kind === "monster");
      if (!current) return false;
      return get().patch(gameId, id, resetEnemyPatch(current));
    },

    adjustHunter: (gameId, turn, row, card, action, points) => run(gameId, async () => {
      if (row.kind !== "pc" || row.characterId !== card.id || row.id !== turn.turnId || row.defeated
        || !turn.active || (row.encounterId ?? 0) !== turn.encounterId) throw new BattleError();
      if (!get().preview) return adjustHunter(gameId, turn, row, action, points);
      previewEncounter(gameId, turn);
      const { previewHunters, combatants } = get();
      const current = previewHunters[card.id] ?? card;
      const change = changeHunter(current, action, points, turn.round, row.bloodTingeRound);
      if (!change) throw new BattleError();
      const next = { ...current, ...change.card, sheet: { ...current.sheet, ...change.sheet } };
      set({ previewHunters: { ...previewHunters, [card.id]: next } });
      if (change.overflow !== undefined || change.bloodTingeRound !== undefined) {
        savePreview(gameId, combatants.map(c => c.id !== row.id ? c : {
          ...c, currentHp: change.overflow, bloodTingeRound: change.bloodTingeRound ?? c.bloodTingeRound,
        }));
      }
    }, "Couldn’t update this Hunter. Check the current turn and try again."),

    patch: async (gameId, id, partial, turn) => {
      const current = get().combatants.find(row => row.id === id);
      if (!current || !canWrite(gameId)) return false;
      const combatants = get().combatants.map(row => row.id === id ? { ...row, ...partial } : row);
      if (get().preview) {
        const combat = get().previewSessions[gameId]?.combat;
        if (combat && ((current.encounterId ?? 0) !== combat.encounterId || !combat.active)) return false;
        if (turn && combat && (combat.turnId !== turn.turnId || combat.revision !== turn.revision)) return false;
        savePreview(gameId, combatants);
        return true;
      }

      // Apply immediately without disabling the battle. Serialize edits per
      // row so fast taps keep their order and unrelated rows stay responsive.
      const scope = generation;
      const queue = edits.get(id) ?? [];
      const prior = queue.at(-1)?.done ?? Promise.resolve(true);
      const done = prior.then(async ok => {
        if (!ok || scope !== generation) return false;
        try {
          await patchCombatant(gameId, current, partial, turn);
          return true;
        } catch (err) {
          if (scope === generation) set({ error: err instanceof BattleError
            ? err.message : "Couldn't save the combatant. Check the latest values and try again." });
          return false;
        }
      }).then(ok => {
        if (scope !== generation) return false;
        queue.shift();
        if (ok) confirmed = confirmed.map(row => row.id === id ? { ...row, ...partial } : row);
        if (!queue.length) {
          edits.delete(id);
          const saved = confirmed.find(row => row.id === id);
          if (!ok && saved) set({ combatants: get().combatants.map(row => row.id === id ? saved : row) });
        }
        return ok;
      });
      queue.push({ partial, done });
      edits.set(id, queue);
      set({ combatants, error: null });
      return done;
    },

    remove: (gameId, id, game, combatants) => run(gameId, async () => {
      const encounter = game.combat ?? emptyEncounter();
      const order = initiativeOrder(combatants, encounter);
      const idx = order.findIndex(row => row.id === id);
      if (idx < 0 || game.id !== gameId) throw new BattleError();
      const rest = order.filter(row => row.id !== id);
      const next = { ...encounter };
      if (encounter.turnOrder?.length) next.turnOrder = rest.map(c => c.id);
      if (next.active) next.revision = nextRevision(encounter);
      if (encounter.turnId === id) {
        next.turnId = rest[idx]?.id ?? rest[0]?.id ?? null;
        if (rest.length && idx >= rest.length) next.round++;
      }
      if (!get().preview) {
        await removeCombatant(gameId, id, encounter, next);
        return next.active ? next : undefined;
      }
      previewEncounter(gameId, encounter);
      checkEditable(encounter);
      savePreview(gameId, get().combatants.filter(row => row.id !== id), next);
    }, "Couldn't remove the combatant. Check the roster and try again."),

    toggleCondition: async (gameId, c, conditionId, round, turn) => {
      const current = get().combatants.find(row => row.id === c.id) ?? c;
      const on = current.conditions.includes(conditionId);
      const conditions = on
        ? current.conditions.filter(x => x !== conditionId)
        : [...current.conditions, conditionId];
      const conditionSince = { ...(current.conditionSince ?? {}) };
      if (on) delete conditionSince[conditionId];
      else conditionSince[conditionId] = Math.max(1, round);
      return get().patch(gameId, c.id, { conditions, conditionSince }, turn);
    },

    nextTurn: (gameId, game, combatants) => stepTurn(gameId, game, combatants, 1),
    previousTurn: (gameId, game, combatants) => stepTurn(gameId, game, combatants, -1),
    jumpTurn: async (game, id) => {
      const encounter = game.combat;
      if (game.status !== "active" || !encounter?.active || !canWrite(game.id)
        || !get().combatants.some(row => row.id === id && (row.encounterId ?? 0) === encounter.encounterId)) return false;
      if (encounter.turnId === id) return true;
      return selectTurn(game.id, encounter, id, Math.max(1, encounter.round));
    },

    reorder: async (game, ids) => {
      const encounter = game.combat;
      if (game.status !== "active" || !encounter?.active || !canWrite(game.id)) return false;
      const rows = get().combatants.filter(c => (c.encounterId ?? 0) === encounter.encounterId);
      const members = new Set(rows.map(c => c.id));
      if (ids.length && (ids.length !== members.size || new Set(ids).size !== ids.length || ids.some(id => !members.has(id)))) return false;
      const actor = encounter.turnId ?? initiativeOrder(rows, encounter)[0]?.id ?? null;
      return move(game.id, encounter, { ...encounter, turnId: actor, turnOrder: ids });
    },

    closeSessionEncounter: (gameId, encounter) => move(gameId, encounter, {
      ...encounter,
      active: false,
      timerPhase: "idle",
      timerEndsAt: null,
      pausedRemainingMs: null,
    }),
  };
});

/** While the subscription switches, never render rows from a different game
 * or the previous viewer's private roster, even for a single frame. */
export function useSessionCombatants(gameId: string | null, publicView = false) {
  return useCombatStore(state => state.loaded && state._gameId === gameId && state._publicView === publicView
    ? state.combatants : null);
}
