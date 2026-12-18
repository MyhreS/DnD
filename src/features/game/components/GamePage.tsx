import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { SavedWorld } from "@/api/savedCampaigns";
import { CampaignDesk } from "@/features/campaignDesk/CampaignDesk";
import { useEncounterPlans } from "@/features/campaignDesk/battles/hooks/useEncounterPlans";
import { TableChat } from "@/features/campaignDesk/chat/TableChat";
import { useTableChat } from "@/features/campaignDesk/chat/useTableChat";
import { publicBattle } from "@/features/campaignDesk/lib/publicBattle";
import { hasSavedBattle } from "@/features/game/lib/combatPresentation";
import { useUrlState } from "@/hooks/common/useUrlState";
import {
  addGameParticipant,
  createGameSession,
  discardGameSession,
  finishGameSession,
  hasSessionSeat,
  removeGameParticipant,
  resumeGameSession,
  respondToGameInvite,
  startGame,
  subscribeActiveGameSeats,
  subscribeParticipants,
  subscribeUserGames,
  type ActiveGameSeat,
} from "@/api/games";
import { hunterArt } from "@/world/hunterArt";
import { getClass } from "@/data/classes";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { isPreviewActive, previewGame, previewParticipants } from "@/dev/preview";
import { useAllCharacters } from "@/features/game/hooks/useAllCharacters";
import { useEnemyLibrary } from "@/features/game/hooks/useEnemyLibrary";
import { templateStats } from "@/features/game/lib/enemies";
import { useAuthStore } from "@/features/auth/store/authStore";
import { PaperSheetModal } from "@/features/hunter/components/papersheet/PaperSheetModal";
import { cardClassName, portraitLook } from "@/features/hunter/lib/papersheet";
import { useCombatSync } from "@/features/play/hooks/useCombatSync";
import { emptyEncounter } from "@/features/play/lib/turnTimer";
import { currentTurn, useCombatStore, useSessionCombatants } from "@/features/play/store/combatStore";
import type { EnemyStats, EnemyTemplate, Game, GameParticipant, HunterCard } from "@/types";
import { EnemyEditorDialog } from "./EnemyEditorDialog";
import { EnemyLibraryDialog } from "./EnemyLibraryDialog";
import { GamesMenu } from "./GamesMenu";
import { GameSessionHeader } from "./GameSessionHeader";
import { GameWaitingRoom } from "./GameWaitingRoom";
import { CreateItemDialog, ManagePlayersDialog, SessionLootFeed, SessionSwitchRequests } from "./GameSessionPanels";
import { SessionBattleView } from "./SessionBattleView";
import { SessionCombatControls, SessionCombatSection } from "./SessionCombatSection";
import { PlayerShopPanel } from "./PlayerShopPanel";
import { SessionShopSection } from "./SessionShopSection";
import "./game.css";

const DEFAULT_TITLE = () => `Session ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date())}`;
type GameConfirmation = "end-battle" | "finish-session" | "discard-session";

function displayClass(participant: GameParticipant): string {
  return participant.className || getClass(participant.classId)?.name || participant.classId || "Hunter";
}

function hunterSearchText(card: HunterCard): string {
  return [card.name, card.ownerName, card.ownerEmail, card.classId, cardClassName(card), card.background, card.level]
    .join(" ")
    .toLocaleLowerCase();
}

function historyDate(game: Game): string {
  const value = game.endedAt || game.createdAt;
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "Saved session";
}

export function GamePage({ world }: { world?: SavedWorld }) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const member = useAuthStore((state) => state.member);
  const preview = isPreviewActive();
  const previewGameMode = preview ? new URLSearchParams(window.location.search).get("game") : null;
  const emptyGamePreview = previewGameMode === "empty";
  const switchInvitePreview = previewGameMode === "invite";
  const historyPreview = previewGameMode === "history";
  const { characters, error: charactersError } = useAllCharacters();
  const enemyLibrary = useEnemyLibrary(user?.uid, preview, world?.id);
  const catalogue = useEncounterPlans(user?.uid, world?.id, preview);
  const [review, setReview] = useState<{ session: string; plan: string } | null>(null);
  const otherCharacters = useMemo(
    () => (characters ?? []).filter((card) => card.ownerUid !== user?.uid),
    [characters, user?.uid],
  );
  const charactersById = useMemo(
    () => new Map((characters ?? []).map((card) => [card.id, card])),
    [characters],
  );
  const [games, setGames] = useState<Game[]>([]);
  const [activeSeats, setActiveSeats] = useState<Map<string, ActiveGameSeat>>(new Map());
  // In the address (?session=<id>) so a reload or app update returns to it;
  // only a confirmed loss of membership clears the saved session.
  const [selectedId, setSelectedId] = useUrlState("session");
  const [dismissedBattleKey, setDismissedBattleKey] = useState<string | null>(null);
  const [lastCombatActive, setLastCombatActive] = useState(false);
  const [showingPrevious, setShowingPrevious] = useState(false);
  const [participants, setParticipants] = useState<GameParticipant[]>([]);
  const [previewRosters, setPreviewRosters] = useState<Record<string, GameParticipant[]>>({
    "preview-game": previewParticipants(),
  });
  const [loading, setLoading] = useState(true);
  const [gamesRetry, setGamesRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentInvite, setSentInvite] = useState<{ gameId: string; uid: string; text: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [managingPlayers, setManagingPlayers] = useState(false);
  const [creatingItem, setCreatingItem] = useState(false);
  const [managingEnemies, setManagingEnemies] = useState(false);
  const [editingEnemy, setEditingEnemy] = useState<EnemyTemplate | "new" | null>(null);
  const [openSheet, setOpenSheet] = useState<HunterCard | null>(null);
  const [confirmation, setConfirmation] = useState<GameConfirmation | null>(null);

  useEffect(() => {
    if (!user) return;
    if (preview) {
      const timer = window.setTimeout(() => {
        const game = emptyGamePreview || (world && world.id !== "preview-world") ? null
          : world ? { ...previewGame(), campaignId: null, worldId: world.id, worldName: world.name, dmUid: user.uid }
          : previewGame();
        const request = game && switchInvitePreview ? {
          ...previewGame(),
          id: "preview-switch-request",
          campaignId: null,
          title: "The Ashen Cathedral",
          dmUid: "preview-dm-2",
          dmName: "Second DM",
          participantUids: [],
          participantRoster: [],
          invitedUids: [user.uid],
          inviteRoster: [previewParticipants()[0]],
          combat: emptyEncounter(),
        } : null;
        const history = game && historyPreview ? [{
          ...game,
          id: "preview-history",
          title: "The Old Cathedral",
          status: "ended" as const,
          endedAt: Date.now() - 86_400_000,
        }] : [];
        const previewGames = game ? [game, ...history, ...(request ? [request] : [])] : [];
        setGames(previewGames);
        setSelectedId((current) => current && previewGames.some((entry) => entry.id === current) ? current : null);
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    let retryTimer = 0;
    const unsubscribe = subscribeUserGames(
      user.uid,
      (next) => {
        setGames(next);
        setLoading(false);
        setError(null);
      },
      () => {
        setLoading(false);
        setError("Could not load your sessions.");
        // Right after an app update the listener can start before sign-in is
        // restored and be refused; try again instead of staying empty.
        retryTimer = window.setTimeout(() => setGamesRetry((count) => count + 1), 2000);
      },
    );
    return () => {
      window.clearTimeout(retryTimer);
      unsubscribe();
    };
  }, [emptyGamePreview, historyPreview, preview, switchInvitePreview, user, gamesRetry, setSelectedId, world]);

  useEffect(() => {
    if (preview) return;
    return subscribeActiveGameSeats(
      setActiveSeats,
      () => setError("Could not load player availability."),
    );
  }, [preview]);

  const pendingInvitations = games.filter((game) => !world && game.status !== "ended" && user && game.invitedUids.includes(user.uid));
  const joinedGames = games.filter((game) => Boolean(user && (game.dmUid === user.uid || game.participantUids.includes(user.uid))));
  const sessions = world ? joinedGames.filter((game) => game.dmUid === user?.uid && game.worldId === world.id) : joinedGames;
  const snapshot = sessions.find((game) => game.id === selectedId) ?? null;
  const missing = !loading && !preview && !snapshot ? selectedId : null;
  useEffect(() => {
    if (!missing || !user) return;
    let active = true;
    void hasSessionSeat(missing, user.uid, world?.id).then(joined => {
      if (active && !joined) setSelectedId(current => current === missing ? null : current);
    }).catch(() => { /* Stay on the saved link while offline. */ });
    return () => { active = false; };
  }, [missing, user, world?.id, setSelectedId]);
  const turn = useCombatStore(state => currentTurn(state, snapshot, user?.uid));
  const selected = snapshot && turn && turn !== snapshot.combat ? { ...snapshot, combat: turn } : snapshot;
  const notice = sentInvite && selected?.id === sentInvite.gameId && selected.invitedUids.includes(sentInvite.uid)
    ? sentInvite.text : null;
  const chat = useTableChat(selected, user?.uid ?? "", preview);
  const canAdd = selected?.status === "active" && (selected.combat?.active || !hasSavedBattle(selected.combat ?? emptyEncounter()));
  const currentGames = joinedGames.filter((game) => game.status !== "ended");
  const activeGame = currentGames[0] ?? null;
  const history = joinedGames.filter((game) => game.status === "ended");
  const effectiveSeats = useMemo(() => {
    if (!preview) return activeSeats;
    const seats = new Map<string, ActiveGameSeat>();
    for (const game of games.filter((item) => item.status !== "ended")) {
      seats.set(game.dmUid, { uid: game.dmUid, gameId: game.id, role: "dm" });
      game.participantUids.forEach((uid) => seats.set(uid, { uid, gameId: game.id, role: "player" }));
    }
    return seats;
  }, [activeSeats, games, preview]);
  const switchableOwnerUids = useMemo(() => new Set(
    [...effectiveSeats.values()].filter((seat) => seat.role === "player").map((seat) => seat.uid),
  ), [effectiveSeats]);
  const unavailableOwnerUids = useMemo(() => new Set(
    [...effectiveSeats.values()].filter((seat) => seat.role === "dm").map((seat) => seat.uid),
  ), [effectiveSeats]);
  const unavailableForSelected = useMemo(() => new Set(
    [...effectiveSeats.values()]
      .filter((seat) => seat.gameId !== selected?.id && seat.role === "dm")
      .map((seat) => seat.uid),
  ), [effectiveSeats, selected?.id]);
  const switchableForSelected = useMemo(() => new Set(
    [...effectiveSeats.values()]
      .filter((seat) => seat.gameId !== selected?.id && seat.role === "player")
      .map((seat) => seat.uid),
  ), [effectiveSeats, selected?.id]);
  const isSessionDm = Boolean(user && selected?.dmUid === user.uid);
  const battleKey = selected?.combat ? `${selected.id}:${selected.combat.encounterId}` : null;
  const battleMode = Boolean(selected?.status === "active" && selected.combat?.active && dismissedBattleKey !== battleKey);
  const sessionView = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // A hunter can be several screens down the turn order when the DM ends
    // combat. Start the next view at its heading, without moving a hidden desk.
    const view = sessionView.current;
    if (!view || view.closest("[hidden]")) return;
    view.scrollTop = 0;
    view.closest(".desk-session")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [battleMode, selectedId]);
  const displayedParticipants = selected && selected.campaignId === null
    ? selected.participantRoster
    : participants;
  const ownParticipant = displayedParticipants.find((participant) => participant.uid === user?.uid);
  const ownCard = ownParticipant?.characterId ? charactersById.get(ownParticipant.characterId) : undefined;
  const portrait = ownCard && hunterArt(portraitLook(ownCard)?.id);
  const focusedPlayerSession = Boolean(selected && !isSessionDm && selected.status !== "ended");

  useEffect(() => {
    if (!selectedId) {
      const timer = window.setTimeout(() => setParticipants([]), 0);
      return () => window.clearTimeout(timer);
    }
    if (preview) {
      const timer = window.setTimeout(() => setParticipants(previewRosters[selectedId] ?? []), 0);
      return () => window.clearTimeout(timer);
    }
    if (selected?.campaignId == null) return;
    return subscribeParticipants(
      selectedId,
      setParticipants,
      () => setError("Could not load the players in this session."),
    );
  }, [preview, previewRosters, selected?.campaignId, selectedId]);

  const combatActive = Boolean(selected?.combat?.active);
  // A dismissal only holds for the battle that was running when it happened.
  // The DM can "continue" an encounter, which reuses its encounterId, so the key
  // alone cannot tell the two runs apart — the dismissal has to clear when combat
  // stops. Adjusting the state during render rather than in an effect is React's
  // documented pattern for this and avoids the extra render pass.
  if (lastCombatActive !== combatActive) {
    setLastCombatActive(combatActive);
    if (!combatActive) setDismissedBattleKey(null);
  }

  useCombatSync(selected?.id ?? null, !isSessionDm);
  const combatBusy = useCombatStore((state) => state.busy);
  const combatError = useCombatStore((state) => state.error);
  const combatants = useSessionCombatants(selected?.id ?? null, !isSessionDm) ?? [];
  const addMonster = useCombatStore((state) => state.addMonster);

  async function perform(work: () => Promise<void>, message: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    setSentInvite(null);
    try {
      await work();
      return true;
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function updatePreviewGame(id: string, patch: Partial<Game>) {
    setGames((current) => current.map((game) => game.id === id ? { ...game, ...patch } : game));
  }

  useEffect(() => {
    if (!preview) return;
    const updateCombat = (event: Event) => {
      const detail = (event as CustomEvent<{ gameId: string; combat: Game["combat"] }>).detail;
      if (detail?.gameId) updatePreviewGame(detail.gameId, { combat: detail.combat });
    };
    const updateShop = (event: Event) => {
      const detail = (event as CustomEvent<{ gameId: string; shop: Game["shop"] }>).detail;
      if (detail?.gameId) updatePreviewGame(detail.gameId, { shop: detail.shop });
    };
    window.addEventListener("cs-preview-combat", updateCombat);
    window.addEventListener("cs-preview-shop", updateShop);
    return () => {
      window.removeEventListener("cs-preview-combat", updateCombat);
      window.removeEventListener("cs-preview-shop", updateShop);
    };
  }, [preview]);

  async function createSession(title: string, hunters: HunterCard[]) {
    if (!user) return;
    if (activeGame) {
      setError("End or discard your current session before creating another one.");
      return;
    }
    const input = {
      campaignId: null,
      worldId: world?.id ?? null,
      sessionId: null,
      title,
      dmUid: user.uid,
      dmName: member?.firstName || user.displayName || "DM",
    };
    if (preview) {
      const id = `preview-session-${Date.now()}`;
      const roster = hunters.map<GameParticipant>((hunter) => ({
        uid: hunter.ownerUid,
        characterId: hunter.id,
        playerName: hunter.ownerName,
        name: hunter.name,
        classId: hunter.classId,
        subclassId: hunter.subclassId ?? null,
        className: typeof hunter.sheet?.class === "string" ? hunter.sheet.class : null,
        level: hunter.level,
        role: "player",
        joinedAt: Date.now(),
        lastSeen: Date.now(),
      }));
      const game: Game = {
        ...previewGame(),
        id,
        campaignId: null,
        worldId: world?.id ?? null,
        worldName: world?.name ?? null,
        shop: undefined,
        title,
        dmUid: user.uid,
        dmName: input.dmName,
        participantUids: hunters.map((hunter) => hunter.ownerUid),
        participantRoster: roster,
        invitedUids: [],
        inviteRoster: [],
        attendeeRoster: roster,
        status: "lobby",
        combat: emptyEncounter(),
        createdAt: Date.now(),
        clockRunning: false,
        clockStartedAt: null,
        clockElapsedMs: 0,
      };
      setPreviewRosters((current) => ({ ...current, [id]: roster }));
      setGames((current) => [game, ...current]);
      setSelectedId(id);
      setCreating(false);
      return;
    }
    await perform(async () => {
      const id = await createGameSession(input, hunters);
      setSelectedId(id);
      setCreating(false);
    }, "Could not create the session.");
  }

  async function addHunter(card: HunterCard, invite = false) {
    if (!selected) return false;
    const occupied = effectiveSeats.get(card.ownerUid);
    if (occupied?.role === "dm" && occupied.gameId !== selected.id) {
      setError(`${card.ownerName || card.name} is currently running another session.`);
      return false;
    }
    if (preview) {
      const participant: GameParticipant = {
        uid: card.ownerUid,
        characterId: card.id,
        playerName: card.ownerName,
        name: card.name,
        classId: card.classId,
        subclassId: card.subclassId ?? null,
        className: typeof card.sheet?.class === "string" ? card.sheet.class : null,
        level: card.level,
        role: "player",
        joinedAt: Date.now(),
        lastSeen: Date.now(),
      };
      if (invite || (occupied && occupied.gameId !== selected.id)) {
        updatePreviewGame(selected.id, {
          invitedUids: [...new Set([...selected.invitedUids, card.ownerUid])],
          inviteRoster: [...selected.inviteRoster.filter(item => item.uid !== card.ownerUid), participant],
        });
        return true;
      }
      setPreviewRosters((current) => ({
        ...current,
        [selected.id]: [...(current[selected.id] ?? []).filter((item) => item.uid !== card.ownerUid), participant],
      }));
      updatePreviewGame(selected.id, {
        participantUids: [...new Set([...selected.participantUids, card.ownerUid])],
        participantRoster: [...selected.participantRoster.filter((item) => item.uid !== card.ownerUid), participant],
        attendeeRoster: [...(selected.attendeeRoster ?? selected.participantRoster).filter((item) => item.uid !== card.ownerUid), participant],
      });
      return true;
    }
    return perform(async () => {
      const pending = await addGameParticipant(selected, card, invite);
      if (pending) setSentInvite({
        gameId: selected.id,
        uid: card.ownerUid,
        text: `${invite ? "Invitation" : "Switch request"} sent to ${card.ownerName || card.name}.`,
      });
    }, "Could not add that player.");
  }

  async function respondToInvite(game: Game, action: "accept" | "decline") {
    if (preview && user) {
      setGames((current) => current.map((item) => {
        if (item.id === game.id) {
          const invitation = item.inviteRoster.find((participant) => participant.uid === user.uid);
          return {
            ...item,
            participantUids: action === "accept" ? [...new Set([...item.participantUids, user.uid])] : item.participantUids,
            participantRoster: action === "accept" && invitation
              ? [...item.participantRoster.filter((participant) => participant.uid !== user.uid), invitation]
              : item.participantRoster,
            invitedUids: item.invitedUids.filter((uid) => uid !== user.uid),
            inviteRoster: item.inviteRoster.filter((participant) => participant.uid !== user.uid),
          };
        }
        if (action === "accept") {
          return {
            ...item,
            participantUids: item.participantUids.filter((uid) => uid !== user.uid),
            participantRoster: item.participantRoster.filter((participant) => participant.uid !== user.uid),
          };
        }
        return item;
      }));
      if (action === "accept") setSelectedId(game.id);
      return;
    }
    const ok = await perform(
      () => respondToGameInvite(game.id, action),
      `Could not ${action} that session request.`,
    );
    if (ok && action === "accept") setSelectedId(game.id);
  }

  async function removeHunter(uid: string) {
    if (!selected) return;
    if (preview) {
      setPreviewRosters((current) => ({
        ...current,
        [selected.id]: (current[selected.id] ?? []).filter((item) => item.uid !== uid),
      }));
      updatePreviewGame(selected.id, {
        participantUids: selected.participantUids.filter((item) => item !== uid),
        participantRoster: selected.participantRoster.filter((item) => item.uid !== uid),
        invitedUids: selected.invitedUids.filter(item => item !== uid),
        inviteRoster: selected.inviteRoster.filter(item => item.uid !== uid),
      });
      return;
    }
    await perform(() => removeGameParticipant(selected, uid), "Could not remove that player.");
  }

  async function beginSession() {
    if (!selected) return;
    if (preview) {
      const now = Date.now();
      updatePreviewGame(selected.id, { status: "active", startedAt: now, clockRunning: true, clockStartedAt: now });
      return;
    }
    await perform(() => startGame(selected.id), "Could not start the session.");
  }

  async function finishSession() {
    if (!selected || selected.status !== "active") return;
    if (preview) {
      if (selected.combat?.active && !await useCombatStore.getState().closeSessionEncounter(selected.id, selected.combat)) return;
      updatePreviewGame(selected.id, {
        status: "ended",
        invitedUids: [],
        inviteRoster: [],
        endedAt: Date.now(),
        clockElapsedMs: selected.clockElapsedMs,
        clockRunning: false,
        clockStartedAt: null,
      });
      return;
    }
    await perform(() => finishGameSession(selected), "Could not end the session.");
  }

  async function resumeSession() {
    if (!selected || selected.status !== "ended" || !isSessionDm || busy || activeGame) return;
    if (preview) {
      updatePreviewGame(selected.id, {
        status: "active", endedAt: null, endedPhase: null, endedLocation: null,
        clockRunning: true, clockStartedAt: Date.now(),
      });
      return;
    }
    await perform(() => resumeGameSession(selected.id), "Could not resume the session.");
  }

  async function discardSession() {
    if (!selected || selected.status !== "lobby") return;
    if (preview) {
      setPreviewRosters((current) => {
        const next = { ...current };
        delete next[selected.id];
        return next;
      });
      setGames((current) => current.filter((game) => game.id !== selected.id));
      setSelectedId(null);
      return;
    }
    await perform(() => discardGameSession(selected.id), "Could not discard the session.");
  }

  async function addEnemyToBattle(template: EnemyTemplate, encounterId = selected?.combat?.encounterId ?? 0): Promise<boolean> {
    if (!selected) return false;
    return addMonster(selected.id, { ...templateStats(template), enemyTemplateId: template.id }, encounterId);
  }

  function openEnemyLibrary() {
    setManagingEnemies(true);
  }

  function closeEnemyLibrary() {
    setManagingEnemies(false);
  }

  async function endBattle() {
    if (!selected?.combat) return;
    await useCombatStore.getState().closeSessionEncounter(selected.id, selected.combat);
  }

  async function confirmGameAction() {
    const action = confirmation;
    setConfirmation(null);
    if (action === "end-battle") await endBattle();
    if (action === "finish-session") await finishSession();
    if (action === "discard-session") await discardSession();
  }

  function openEnemyEditor(template: EnemyTemplate | "new") {
    setManagingEnemies(false);
    setEditingEnemy(template);
  }

  function closeEnemyEditor() {
    setEditingEnemy(null);
    setManagingEnemies(true);
  }

  async function saveEnemy(stats: EnemyStats, addToCurrentBattle: boolean, saveToLibrary: boolean) {
    if (!saveToLibrary) {
      // A one-off foe: straight into the battle, never into the library.
      if (selected && await addMonster(selected.id, stats, selected.combat?.encounterId ?? 0)) closeEnemyEditor();
      return;
    }
    let saved: EnemyTemplate | null = null;
    if (editingEnemy === "new") {
      saved = await enemyLibrary.create(stats);
    } else if (editingEnemy) {
      const updated = await enemyLibrary.update(editingEnemy, stats);
      if (updated) saved = { ...editingEnemy, ...stats, updatedAt: Date.now() };
    }
    if (!saved) return;
    if (addToCurrentBattle && !await addEnemyToBattle(saved)) return;
    closeEnemyEditor();
  }

  const enemyDialogs = selected ? (
    <>
      {managingEnemies && (
        <EnemyLibraryDialog
          templates={enemyLibrary.templates}
          busy={enemyLibrary.busy || combatBusy || busy}
          canAddToBattle={canAdd}
          onAdd={async (template) => { await addEnemyToBattle(template); }}
          onEdit={openEnemyEditor}
          onArchive={async (template, archived) => { await enemyLibrary.update(template, { archived }); }}
          onNew={() => openEnemyEditor("new")}
          onClose={closeEnemyLibrary}
        />
      )}
      {editingEnemy && (
        <EnemyEditorDialog
          template={editingEnemy === "new" ? null : editingEnemy}
          busy={enemyLibrary.busy || combatBusy || busy}
          canAddToBattle={canAdd}
          onSave={saveEnemy}
          onClose={closeEnemyEditor}
        />
      )}
    </>
  ) : null;
  const confirmationCopy = confirmation === "end-battle" ? {
    title: "End battle?",
    description: "Everyone will return to the session view. Initiative, conditions, enemies, and damage stay saved.",
    confirmLabel: "End battle",
    cancelLabel: "Keep battling",
  } : confirmation === "finish-session" ? {
    title: "End session?",
    description: "The party, enemies, and damage will be saved in session history.",
    confirmLabel: "End session",
    cancelLabel: "Keep playing",
  } : confirmation === "discard-session" ? {
    title: "Discard session?",
    description: "This unstarted session will be removed and will not appear in session history.",
    confirmLabel: "Discard session",
    cancelLabel: "Keep session",
  } : null;
  const confirmationDialog = confirmationCopy ? (
    <ConfirmDialog
      {...confirmationCopy}
      onCancel={() => setConfirmation(null)}
      onConfirm={() => void confirmGameAction()}
    />
  ) : null;

  const page = !creating && selected && battleMode ? (
      <div ref={sessionView} className="game-page game-page-battle">
        {(error || charactersError || combatError || enemyLibrary.error) && <div className="banner-error" role="alert">{error || charactersError || combatError || enemyLibrary.error}</div>}
        {notice && <div className="game-notice" role="status">{notice}</div>}
        <SessionSwitchRequests
          invitations={pendingInvitations}
          hasCurrentSession={Boolean(activeGame)}
          busy={busy}
          onRespond={respondToInvite}
        />
        <SessionBattleView
          game={selected}
          characters={characters ?? []}
          isDm={isSessionDm}
          onBack={() => setDismissedBattleKey(battleKey)}
          dmControls={isSessionDm ? (
            <SessionCombatControls
              game={selected}
              disabled={combatBusy || busy}
              onAddEnemy={openEnemyLibrary}
              onCreateItem={() => setCreatingItem(true)}
              canCreateItem={selected.campaignId === null}
              onEndBattle={() => setConfirmation("end-battle")}
            />
          ) : null}
          disabled={combatBusy || busy}
        />
        {enemyDialogs}
        {creatingItem && <CreateItemDialog gameId={selected.id} onClose={() => setCreatingItem(false)} />}
        {confirmationDialog}
      </div>
  ) : (
    <div ref={sessionView} className="game-page">
      {(error || charactersError || combatError || enemyLibrary.error) && <div className="banner-error" role="alert">{error || charactersError || combatError || enemyLibrary.error}</div>}
      {notice && <div className="game-notice" role="status">{notice}</div>}

      {selected && <SessionSwitchRequests
        invitations={pendingInvitations}
        hasCurrentSession={Boolean(activeGame)}
        busy={busy}
        onRespond={respondToInvite}
      />}

      {creating && (
        <CreateSession
          characters={otherCharacters}
          unavailableOwnerUids={unavailableOwnerUids}
          switchableOwnerUids={switchableOwnerUids}
          busy={busy}
          onCancel={() => setCreating(false)}
          onCreate={createSession}
        />
      )}

      {!world && !creating && !selected && (
        <GamesMenu
          currentGames={currentGames}
          invitations={pendingInvitations}
          busy={busy}
          onRespond={respondToInvite}
          previousGames={history}
          showingPrevious={showingPrevious}
          loading={loading}
          onTogglePrevious={() => {
            setError(null);
            setShowingPrevious((current) => !current);
          }}
          onOpen={(id) => {
            setError(null);
            const session = sessions.find((item) => item.id === id);
            if (session?.worldId && session.dmUid === user?.uid) {
              navigate("/play/dm?" + new URLSearchParams({ world: session.worldId, session: id }));
            } else setSelectedId(id);
          }}
        />
      )}

      {!creating && selected && (
        <div className={isSessionDm && selected.status === "lobby" ? "game-layout is-dm-waiting" : focusedPlayerSession ? "game-layout is-player-focus" : "game-layout"}>
          <section className="game-table" aria-label={`${selected.title} session`}>
              {world && <button className="game-back-button" type="button" onClick={() => setSelectedId(null)}>‹ Sessions</button>}
              {isSessionDm && selected.status === "lobby" ? (
                <GameWaitingRoom
                  game={selected}
                  participants={displayedParticipants}
                  invitations={selected.inviteRoster}
                  characters={characters ?? []}
                  busy={busy}
                  onManagePlayers={selected.campaignId === null ? () => setManagingPlayers(true) : undefined}
                  onOpenSheet={setOpenSheet}
                  onStart={() => void beginSession()}
                  onDiscard={() => setConfirmation("discard-session")}
                />
              ) : <>
                <GameSessionHeader
                  game={selected}
                  isDm={isSessionDm}
                  disabled={busy || combatBusy}
                  canManagePlayers={selected.campaignId === null}
                  canCreateItem={selected.campaignId === null}
                  onManagePlayers={() => setManagingPlayers(true)}
                  onCreateItem={() => setCreatingItem(true)}
                  onManageEnemies={openEnemyLibrary}
                  onEndSession={() => setConfirmation("finish-session")}
                />

              {selected.status === "ended" ? (
                <section className="game-focus-panel">
                  <p className="eyebrow">Saved</p>
                  <h3>{(selected.attendeeRoster ?? displayedParticipants).length} {(selected.attendeeRoster ?? displayedParticipants).length === 1 ? "player" : "players"} attended</h3>
                  <p className="muted">Run by {selected.dmName} · {historyDate(selected)}</p>
                  {combatants.some(row => row.kind === "monster") && <p className="game-history-enemies">
                    <strong>Last encounter · </strong>{combatants.filter(row => row.kind === "monster").map(row => row.name).join(", ")}
                  </p>}
                  {isSessionDm && selected.campaignId === null && <div className="session-resume">
                    <p>{activeGame ? "Finish your current session before resuming this one."
                      : "Bring back the same party. You can continue the last battle or start a new one."}</p>
                    <button className="btn btn-primary" disabled={busy || !!activeGame} onClick={() => void resumeSession()}>
                      {busy ? "Resuming…" : "Resume session"}
                    </button>
                  </div>}
                </section>
              ) : isSessionDm ? (
                <>
                  {selected.campaignId === null && selected.status === "active" && !preview && <SessionLootFeed game={selected} isDm />}
                </>
              ) : (
                <>
                  {selected.status === "active" && selected.combat?.active && (
                    <button type="button" className="btn btn-primary" onClick={() => setDismissedBattleKey(null)}>
                      Return to battle
                    </button>
                  )}
                  {ownCard && <section className="game-focus-panel game-own-hunter">
                    {portrait && <img src={portrait} alt="" />}
                    <div>
                      <p className="eyebrow">Your Hunter</p>
                      <h3>{ownCard.name}</h3>
                      <span>{displayClass(ownParticipant!)} · Level {ownCard.level}</span>
                    </div>
                    <button className="btn btn-ghost" type="button" onClick={() => setOpenSheet(ownCard)}>Open sheet</button>
                  </section>}
                  {selected.status === "active" && <PlayerShopPanel game={selected} characterId={ownParticipant?.characterId} coins={ownCard?.coins ?? 0} live={!preview} />}
                  {selected.campaignId === null && selected.status === "active" && !preview && <SessionLootFeed game={selected} characterId={ownParticipant?.characterId} isDm={false} threats={canAdd && !combatActive ? combatants : []} />}
                </>
              )}

              {isSessionDm && selected.status === "active" && (
                <SessionCombatSection
                  game={selected}
                  participants={displayedParticipants}
                  characters={characters ?? []}
                  isDm
                  disabled={combatBusy || busy}
                  enemyTemplates={enemyLibrary.templates}
                  plans={catalogue.plans ?? []}
                  review={review?.session === selected.id ? review.plan : null}
                  dismissReview={() => setReview(null)}
                  onReturnToBattle={() => setDismissedBattleKey(null)}
                />
              )}

              {isSessionDm && selected.status === "active" && (
                <SessionShopSection game={selected} disabled={busy} live={!preview} />
              )}
              </>}
              {!world && <TableChat key={selected.id} game={selected} feed={chat} />}
          </section>
        </div>
      )}
      {selected && managingPlayers && <ManagePlayersDialog game={selected} characters={otherCharacters.concat((characters ?? []).filter((card) => displayedParticipants.some((participant) => participant.characterId === card.id)))} participants={displayedParticipants} invitations={selected.inviteRoster} unavailableOwnerUids={unavailableForSelected} switchableOwnerUids={switchableForSelected} busy={busy} error={charactersError || error} onAdd={addHunter} onRemove={removeHunter} onClose={() => setManagingPlayers(false)} />}
      {selected && creatingItem && <CreateItemDialog gameId={selected.id} onClose={() => setCreatingItem(false)} />}
      {enemyDialogs}
      {openSheet && <PaperSheetModal card={openSheet} readOnly={openSheet.ownerUid !== user?.uid} onClose={() => setOpenSheet(null)} />}
      {confirmationDialog}
    </div>
  );

  if (!world || !user) return page;
  return (
    <CampaignDesk
      scope={{ uid: user.uid, worldId: world.id, preview }} world={world}
      selected={selected} sessions={sessions} occupied={!!activeGame} creating={creating}
      error={error} loading={loading} library={enemyLibrary}
      catalogue={catalogue}
      onPrepare={plan => { if (selected) setReview({ session: selected.id, plan }); }}
      onAdd={canAdd ? addEnemyToBattle : undefined}
      onOpen={(id) => { setError(null); setSelectedId(id); }}
      onCreate={() => { setError(null); setCreating(true); }}
      chat={chat} battle={publicBattle(selected, combatants, characters ?? [])}
    >
      {page}
    </CampaignDesk>
  );
}

function CreateSession({
  characters,
  unavailableOwnerUids,
  switchableOwnerUids,
  busy,
  onCancel,
  onCreate,
}: {
  characters: HunterCard[];
  unavailableOwnerUids: Set<string>;
  switchableOwnerUids: Set<string>;
  busy: boolean;
  onCancel: () => void;
  onCreate: (title: string, hunters: HunterCard[]) => Promise<void>;
}) {
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<HunterCard[]>([]);
  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return characters.slice(0, 10);
    return characters.filter((card) => hunterSearchText(card).includes(needle)).slice(0, 10);
  }, [characters, query]);

  function choose(card: HunterCard) {
    setSelected((current) => [...current.filter((hunter) => hunter.ownerUid !== card.ownerUid), card]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    void onCreate(cleanTitle.slice(0, 80), selected);
  }

  return (
    <form className="game-creator" onSubmit={submit}>
      <div className="game-creator-heading">
        <div>
          <p className="eyebrow">Campaign</p>
          <h2>Create session</h2>
        </div>
        <button className="game-text-button" type="button" onClick={onCancel}>Cancel</button>
      </div>
      <label className="game-field">
        <span>Session name</span>
        <input className="input" value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} autoFocus />
      </label>
      <label className="game-field">
        <span>Search for a player or Hunter</span>
        <input className="input" type="search" value={query} placeholder="Name, class, background…" onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="game-hunter-results" aria-label="Hunter search results">
        {results.map((card) => {
          const picked = selected.some((hunter) => hunter.id === card.id);
          const unavailable = unavailableOwnerUids.has(card.ownerUid);
          const switchable = switchableOwnerUids.has(card.ownerUid);
          return (
            <button key={card.id} type="button" disabled={unavailable} className={picked ? "game-hunter-result is-picked" : "game-hunter-result"} onClick={() => choose(card)}>
              <span><strong>{card.name}</strong><small>{card.ownerName || card.ownerEmail} · {cardClassName(card) || "Hunter"} · Level {card.level}</small></span>
              <span>{unavailable ? "Running session" : picked ? "Added" : switchable ? "Ask to switch" : "Add"}</span>
            </button>
          );
        })}
        {results.length === 0 && <p className="muted">No matching Hunters.</p>}
      </div>
      {selected.length > 0 && (
        <div className="game-selected-hunters">
          <span>{selected.length} selected</span>
          {selected.map((hunter) => (
            <button key={hunter.id} type="button" onClick={() => setSelected((current) => current.filter((item) => item.id !== hunter.id))}>
              {hunter.name} ×
            </button>
          ))}
        </div>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? "Creating…" : "Create session"}</button>
    </form>
  );
}
