import { DelveSeat } from "./DelveSeat";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import type { SavedWorld } from "@/api/savedCampaigns";
import { startCampaignSession } from "@/api/campaignAccess";
import { useCampaignRoster } from "@/features/campaignDesk/hooks/useCampaignRoster";
import { useGameDialog } from "../hooks/useGameDialog";
import { useCampaignPlay } from "../hooks/useCampaignPlay";
import { HunterWaiting } from "./HunterCampaigns";
import { CampaignDesk } from "@/features/campaignDesk/CampaignDesk";
import { useEncounterPlans } from "@/features/campaignDesk/battles/hooks/useEncounterPlans";
import { publicBattle } from "@/features/campaignDesk/lib/publicBattle";
import { battleCommands } from "@/features/campaignDesk/lib/battleCommands";
import { hasSavedBattle } from "@/features/game/lib/combatPresentation";
import { useUrlState } from "@/hooks/common/useUrlState";
import {
  createGameSession,
  discardGameSession,
  finishGameSession,
  resumeGameSession,
  respondToGameInvite,
  startGame,
  subscribeParticipants,
  subscribeUserGames,
} from "@/api/games";
import { hunterArt } from "@/world/hunterArt";
import { getClass } from "@/data/classes";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { isPreviewActive, livePreviewGame, previewGame, previewParticipants } from "@/dev/preview";
import { useTableCharacters } from "@/features/game/hooks/useTableCharacters";
import { useSessionLinkCheck, useSessionScroll } from "@/features/game/hooks/useSessionNavigation";
import { useResumeLiveSession } from "@/features/campaignDesk/hooks/useResumeLiveSession";
import { useEnemyLibrary } from "@/features/game/hooks/useEnemyLibrary";
import { battleStats } from "@/features/game/lib/enemies";
import { useAuthStore } from "@/features/auth/store/authStore";
import { PaperSheetModal } from "@/features/hunter/components/papersheet/PaperSheetModal";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import { useCombatSync } from "@/features/play/hooks/useCombatSync";
import { emptyEncounter } from "@/features/play/lib/turnTimer";
import { currentTurn, useCombatStore, useSessionCombatants } from "@/features/play/store/combatStore";
import type { EnemyStats, EnemyTemplate, Game, GameParticipant, HunterCard } from "@/types";
import { EnemyEditorDialog } from "./EnemyEditorDialog";
import { EnemyLibraryDialog } from "./EnemyLibraryDialog";
import { GamesMenu } from "./GamesMenu";
import { GameSessionHeader } from "./GameSessionHeader";
import { GameWaitingRoom } from "./GameWaitingRoom";
import { CreateItemDialog, SessionLootFeed, SessionRequests } from "./GameSessionPanels";
import { SessionBattleView } from "./SessionBattleView";
import { SessionCombatControls, SessionCombatSection } from "./SessionCombatSection";
import { PlayerShopPanel } from "./PlayerShopPanel";
import { SessionShopSection } from "./SessionShopSection";
import "./game.css";

const DEFAULT_TITLE = () => `Session ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date())}`;

function displayClass(participant: GameParticipant): string {
  return participant.className || getClass(participant.classId)?.name || participant.classId || "Hunter";
}

function historyDate(game: Game): string {
  const value = game.endedAt || game.createdAt;
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "Saved session";
}

export function GamePage({ world, onDelete }: {
  world?: SavedWorld;
  /** DM desk: delete this (empty) campaign; resolves to an error message or null. */
  onDelete?: () => Promise<string | null>;
}) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const member = useAuthStore((state) => state.member);
  const preview = isPreviewActive();
  const previewGameMode = preview ? new URLSearchParams(window.location.search).get("game") : null;
  const emptyGamePreview = previewGameMode === "empty";
  const switchInvitePreview = previewGameMode === "invite";
  const historyPreview = previewGameMode === "history";
  // `?game=live` (or `battle`) seats the sample campaign's hunter at a live session.
  const livePreview = previewGameMode === "live" || previewGameMode === "battle";
  const playingHunter = useMatch("/play/hunter/games") !== null;
  const party = useCampaignRoster(user?.uid, world, preview);
  const libraryId = world?.catalogueId ?? world?.id;
  const enemyLibrary = useEnemyLibrary(user?.uid, preview, libraryId);
  const catalogue = useEncounterPlans(user?.uid, libraryId, preview);
  const [review, setReview] = useState<{ session: string; plan: string; map?: import("@/features/campaignDesk/battles/lib/encounters").EncounterPlan } | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  // In the address (?session=<id>) so a reload or app update returns to it;
  // only a confirmed loss of membership clears the saved session.
  const [sessionLink, setSelectedId] = useUrlState("session");
  const play = useCampaignPlay(playingHunter ? user?.uid : undefined, preview, games, sessionLink);
  const selectedId = play.key ? play.gameId ?? null : sessionLink;
  const [dismissedBattleKey, setDismissedBattleKey] = useState<string | null>(null);
  const [lastCombatActive, setLastCombatActive] = useState(false);
  const [participants, setParticipants] = useState<GameParticipant[]>([]);
  const [previewRosters, setPreviewRosters] = useState<Record<string, GameParticipant[]>>({
    "preview-game": previewParticipants(),
  });
  const [loading, setLoading] = useState(true);
  const [gamesRetry, setGamesRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [openSheet, setOpenSheet] = useState<HunterCard | null>(null);

  useEffect(() => {
    if (!user) return;
    if (preview) {
      const timer = window.setTimeout(() => {
        const game = emptyGamePreview || (world && world.id !== "preview-world") ? null
          : world ? { ...previewGame(), campaignId: null, worldId: world.id, worldName: world.name, dmUid: user.uid }
          : livePreview ? livePreviewGame(previewGameMode === "battle")
          : previewGame();
        const request = game && switchInvitePreview ? {
          ...previewGame(),
          id: "preview-switch-request",
          campaignId: null,
          title: "The Ashen Cathedral",
          dmUid: "preview-dm-2",
          dmName: "Second GM",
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
  }, [emptyGamePreview, historyPreview, livePreview, previewGameMode, preview, switchInvitePreview, user, gamesRetry, setSelectedId, world]);

  const pendingInvitations = games.filter((game) => !world && !game.worldId && game.status !== "ended" && user && game.invitedUids.includes(user.uid));
  const joinedGames = games.filter((game) => Boolean(user && (game.dmUid === user.uid || game.participantUids.includes(user.uid))));
  const sessions = world ? joinedGames.filter((game) => game.dmUid === user?.uid && game.worldId === world.id)
    : playingHunter && !preview ? joinedGames.filter(game => game.dmUid !== user?.uid) : joinedGames;
  const requested = sessions.find((game) => game.id === selectedId);
  // The workshop can browse an older session while running a live table.
  // Combat and presentation always follow the table in this campaign.
  const deskGame = world && sessions.find(game => game.status !== "ended");
  const snapshot = deskGame ?? requested ?? null;
  const missing = !play.key && !loading && !preview && !requested ? selectedId : null;
  useSessionLinkCheck(missing, user?.uid, world?.id, setSelectedId);
  useResumeLiveSession(!!world, loading, sessions, sessionLink, setSelectedId);
  const turn = useCombatStore(state => currentTurn(state, snapshot, user?.uid));
  const selected = snapshot && turn && turn !== snapshot.combat ? { ...snapshot, combat: turn } : snapshot;
  const canAdd = selected?.status === "active" && (selected.combat?.active || !hasSavedBattle(selected.combat ?? emptyEncounter()));
  const currentGames = joinedGames.filter((game) => game.status !== "ended");
  // Seats are per session: playing or running elsewhere never blocks this table.
  // A campaign table holds one open session at a time, so only that is checked.
  const openAt = (worldId: string | null | undefined) =>
    currentGames.find(game => game.dmUid === user?.uid && (game.worldId ?? null) === (worldId ?? null)) ?? null;
  const isSessionDm = Boolean(user && selected?.dmUid === user.uid);
  const { dialog, openDialog, closeDialog } = useGameDialog(isSessionDm ? selected : null);
  const editingEnemy = dialog?.kind === "edit-enemy" ? dialog.template : null;
  const battleKey = selected?.combat ? `${selected.id}:${selected.combat.encounterId}` : null;
  const battleMode = Boolean(selected?.status === "active" && selected.combat?.active && dismissedBattleKey !== battleKey);
  const sessionView = useSessionScroll(battleMode, selectedId);
  const displayedParticipants = selected && selected.campaignId === null
    ? selected.participantRoster
    : participants;
  const { characters, error: charactersError } = useTableCharacters([
    ...(party.members ?? []).map(player => player.characterId),
    ...displayedParticipants.flatMap(row => row.characterId ? [row.characterId] : []),
  ]);
  const charactersById = useMemo(() => new Map((characters ?? []).map((card) => [card.id, card])), [characters]);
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

  async function createSession(title: string, start = false) {
    if (!user) return;
    if (openAt(world?.id)) {
      setError("End or discard this campaign’s current session first.");
      return;
    }
    const input = {
      campaignId: null,
      worldId: world?.id ?? null,
      sessionId: null,
      title,
      dmUid: user.uid,
      dmName: member?.firstName || user.displayName || "GM",
    };
    if (preview) {
      const id = `preview-session-${Date.now()}`;
      const roster = previewParticipants().filter(p => p.uid !== user.uid);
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
        participantUids: roster.map(player => player.uid),
        participantRoster: roster,
        invitedUids: [],
        inviteRoster: [],
        attendeeRoster: roster,
        status: start ? "active" : "lobby",
        combat: emptyEncounter(),
        createdAt: Date.now(),
        ...(start ? { startedAt: Date.now() } : {}),
        clockRunning: start,
        clockStartedAt: start ? Date.now() : null,
        clockElapsedMs: 0,
      };
      setPreviewRosters((current) => ({ ...current, [id]: roster }));
      setGames((current) => [game, ...current]);
      setSelectedId(id);
      setCreating(false);
      return;
    }
    await perform(async () => {
      const id = await createGameSession(input);
      setSelectedId(id);
      setCreating(false);
      if (start) await startCampaignSession({ gameId: id });
    }, start ? "Could not start the session." : "Could not create the session.");
  }

  /** One click from an encounter: start the waiting session, or open a new one. */
  async function startTable() {
    if (selected?.status === "lobby") return beginSession();
    if (selected?.status !== "active") await createSession(DEFAULT_TITLE(), true);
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
        // Seats are per session: accepting never leaves another table.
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

  async function beginSession() {
    if (!selected) return;
    if (preview) {
      const now = Date.now();
      updatePreviewGame(selected.id, { status: "active", startedAt: now, clockRunning: true, clockStartedAt: now });
      return;
    }
    await perform(async () => {
      if (selected.worldId) await startCampaignSession({ gameId: selected.id });
      else await startGame(selected.id);
    }, "Could not start the session.");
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
    if (!selected || selected.status !== "ended" || !isSessionDm || busy || openAt(selected.worldId)) return;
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
    return addMonster(selected.id, { ...battleStats(template), enemyTemplateId: template.id }, encounterId);
  }

  function openEnemyLibrary() {
    openDialog({ kind: "enemies" });
  }

  async function endBattle() {
    if (!selected?.combat) return;
    await useCombatStore.getState().closeSessionEncounter(selected.id, selected.combat);
  }

  async function confirmGameAction() {
    if (!dialog || !selected || !isSessionDm || busy || combatBusy) return;
    const action = dialog.kind;
    closeDialog();
    if (action === "end-battle") await endBattle();
    if (action === "finish-session") await finishSession();
    if (action === "discard-session") await discardSession();
  }

  function openEnemyEditor(template: EnemyTemplate | "new") {
    openDialog({ kind: "edit-enemy", template });
  }

  async function saveEnemy(stats: EnemyStats, addToCurrentBattle: boolean, saveToLibrary: boolean) {
    if (!saveToLibrary) {
      // A one-off foe: straight into the battle, never into the library.
      if (selected && await addMonster(selected.id, stats, selected.combat?.encounterId ?? 0)) openEnemyLibrary();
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
    openEnemyLibrary();
  }

  const enemyDialogs = selected ? (
    <>
      {dialog?.kind === "enemies" && (
        <EnemyLibraryDialog
          templates={enemyLibrary.templates}
          busy={enemyLibrary.busy || combatBusy || busy}
          canAddToBattle={canAdd}
          onAdd={async (template) => { await addEnemyToBattle(template); }}
          onEdit={openEnemyEditor}
          onArchive={async (template, archived) => { await enemyLibrary.update(template, { archived }); }}
          onNew={() => openEnemyEditor("new")}
          onClose={closeDialog}
        />
      )}
      {editingEnemy && (
        <EnemyEditorDialog
          template={editingEnemy === "new" ? null : editingEnemy}
          busy={enemyLibrary.busy || combatBusy || busy}
          canAddToBattle={canAdd}
          onSave={saveEnemy}
          onClose={openEnemyLibrary}
        />
      )}
    </>
  ) : null;
  const confirmationCopy = dialog?.kind === "end-battle" ? {
    title: "End battle?",
    description: "Everyone will return to the session view. Initiative, conditions, enemies, and damage stay saved.",
    confirmLabel: "End battle",
    cancelLabel: "Keep battling",
  } : dialog?.kind === "finish-session" ? {
    title: selected ? `End “${selected.title}”?` : "End session?",
    description: "Players leave the table and the session moves to history."
      + (selected?.combat?.active ? " The running battle ends too." : ""),
    confirmLabel: "End session",
    cancelLabel: "Keep playing",
  } : dialog?.kind === "discard-session" ? {
    title: "Discard session?",
    description: "The session and its private prep will be removed. Campaign files and journal entries will stay.",
    confirmLabel: "Discard session",
    cancelLabel: "Keep session",
  } : null;
  const confirmationDialog = confirmationCopy ? (
    <ConfirmDialog
      {...confirmationCopy}
      onCancel={closeDialog}
      onConfirm={() => void confirmGameAction()}
    />
  ) : null;

  const renderBattle = !creating && selected && battleMode ? (onBack: () => void) => (
      <div ref={sessionView} className="game-page game-page-battle">
        {(error || charactersError || combatError || enemyLibrary.error) && <div className="game-alert" role="alert">{error || charactersError || combatError || enemyLibrary.error}</div>}
        <SessionRequests
          invitations={pendingInvitations}
          busy={busy}
          onRespond={respondToInvite}
        />
        <SessionBattleView
          game={selected}
          hunter={ownCard?.ownerUid === user?.uid ? ownCard : undefined}
          onOpenSheet={setOpenSheet}
          characters={characters ?? []}
          isDm={isSessionDm}
          onBack={onBack}
          dmControls={isSessionDm ? (
            <SessionCombatControls
              game={selected}
              disabled={combatBusy || busy}
              onAddEnemy={openEnemyLibrary}
              onCreateItem={() => openDialog({ kind: "create-item" })}
              canCreateItem={selected.campaignId === null}
              onEndBattle={() => openDialog({ kind: "end-battle" })}
            />
          ) : null}
          disabled={combatBusy || busy}
        />
      </div>
  ) : null;

  const sheet = selected && openSheet && displayedParticipants.some(player => player.characterId === openSheet.id)
    ? charactersById.get(openSheet.id) : null;
  const dialogs = <>
    {selected && dialog?.kind === "create-item" && <CreateItemDialog gameId={selected.id} onClose={closeDialog} />}
    {enemyDialogs}
    {confirmationDialog}
    {sheet && <PaperSheetModal key={sheet.id} card={sheet} readOnly={sheet.ownerUid !== user?.uid} onClose={() => setOpenSheet(null)} />}
  </>;
  const create = creating && (
    <CreateSession busy={busy} onCancel={() => setCreating(false)} onCreate={createSession} />
  );
  const combat = isSessionDm && selected?.status === "active" && (
    <SessionCombatSection key={selected.id}
      game={selected} participants={displayedParticipants} characters={characters ?? []}
      isDm disabled={combatBusy || busy} enemyTemplates={enemyLibrary.templates}
      plans={review?.session === selected.id && review.map ? [review.map, ...catalogue.plans ?? []] : catalogue.plans ?? []} review={review?.session === selected.id ? review.plan : null}
      dismissReview={() => setReview(null)} onReturnToBattle={() => setDismissedBattleKey(null)}
    />
  );

  if (world && user) return (
    <CampaignDesk
      battleParty={displayedParticipants} roster={party} cards={characters ?? []}
      scope={{ uid: user.uid, worldId: world.id, preview }} world={world} onDelete={onDelete}
      selected={selected} sessions={sessions} creator={create}
      openSession={requested && requested.id === selected?.id ? selected : requested ?? null}
      error={error || charactersError || combatError || enemyLibrary.error} loading={loading} library={enemyLibrary}
      catalogue={catalogue} renderBattle={renderBattle} setup={combat}
      onPrepare={(plan, map) => { if (selected) setReview({ session: selected.id, plan, map }); }}
      onAdd={canAdd ? addEnemyToBattle : undefined}
      onStartTable={() => void startTable()} onBattle={() => setDismissedBattleKey(null)}
      onOpen={(id) => { setError(null); setSelectedId(id); }}
      onCreate={() => { setError(null); setCreating(true); }}
      battle={publicBattle(selected, combatants, characters ?? [])}
      commands={battleCommands(selected, user.uid, combatants, combatBusy || busy, characters ?? [], () => openDialog({ kind: "end-battle" }))}
      actions={{
        busy: busy || combatBusy, onStart: beginSession, onDiscard: () => openDialog({ kind: "discard-session" }),
        onResume: selected && openAt(selected.worldId) ? undefined : resumeSession, onEnd: () => openDialog({ kind: "finish-session" }),
        onItem: () => openDialog({ kind: "create-item" }), onEnemies: openEnemyLibrary,
      }}
    >{dialogs}</CampaignDesk>
  );

  // A campaign hunter keeps their sheet, with the session panel beside it
  // while a session is live. A battle leaves the page as it is: the hunter
  // follows it on the session screen.
  if (play.key && (!isSessionDm || selected?.status !== "active")) {
    const live = selected?.status === "active" ? selected : null;
    return <>
      <HunterWaiting play={play} games={games} preview={preview} session={live}
        screenBattle={live ? publicBattle(live, combatants, characters ?? []) : null}
        alert={live ? error || charactersError || combatError || "" : ""}
        loot={live && live.campaignId === null && !preview ? <SessionLootFeed game={live} characterId={ownParticipant?.characterId}
          isDm={false} threats={canAdd && !combatActive ? combatants : []} /> : null} />
      {dialogs}
    </>;
  }

  const page = renderBattle ? renderBattle(() => setDismissedBattleKey(battleKey)) : (
    <div ref={sessionView} className="game-page">
      {(error || charactersError || combatError || enemyLibrary.error) && <div className="game-alert" role="alert">{error || charactersError || combatError || enemyLibrary.error}</div>}

      {selected && <SessionRequests
        invitations={pendingInvitations}
        busy={busy}
        onRespond={respondToInvite}
      />}

      {create}

      {!world && !creating && !selected && (
        <GamesMenu
          play={play}
          currentGames={playingHunter ? currentGames.filter(item => !item.worldId && item.dmUid !== user?.uid) : currentGames}
          invitations={pendingInvitations}
          busy={busy}
          onRespond={respondToInvite}
          loading={loading}
          onOpen={(id) => {
            setError(null);
            const session = sessions.find((item) => item.id === id);
            if (session?.worldId && session.dmUid === user?.uid) {
              navigate("/play/dm?" + new URLSearchParams({ world: session.worldId, session: id }));
            } else if (session?.worldId && session.status !== "ended" && !preview) {
              navigate("/play/hunter/games?" + new URLSearchParams({ campaign: session.worldId + "." + session.dmUid }));
            } else setSelectedId(id);
          }}
        />
      )}

      {!creating && selected && (
        <div className={isSessionDm && selected.status === "lobby" ? "game-layout is-dm-waiting" : focusedPlayerSession ? "game-layout is-player-focus" : "game-layout"}>
          <section className="game-table" aria-label={`${selected.title} session`}>
              {isSessionDm && selected.status === "lobby" ? (
                <GameWaitingRoom
                  game={selected}
                  participants={displayedParticipants}
                  invitations={selected.worldId ? [] : selected.inviteRoster}
                  characters={characters ?? []}
                  busy={busy}
                  onOpenSheet={setOpenSheet}
                  onStart={() => void beginSession()}
                  onDiscard={() => openDialog({ kind: "discard-session" })}
                />
              ) : <>
                <GameSessionHeader
                  game={selected}
                  isDm={isSessionDm}
                  disabled={busy || combatBusy}
                  canCreateItem={selected.campaignId === null}
                  onCreateItem={() => openDialog({ kind: "create-item" })}
                  onManageEnemies={openEnemyLibrary}
                  onEndSession={() => openDialog({ kind: "finish-session" })}
                  onReturnToBattle={!isSessionDm && selected.status === "active" && selected.combat?.active
                    ? () => setDismissedBattleKey(null) : undefined}
                />

              {selected.status === "ended" ? (
                <section className="game-focus-panel">
                  <p className="eyebrow">Saved</p>
                  <h3>{(selected.attendeeRoster ?? displayedParticipants).length} {(selected.attendeeRoster ?? displayedParticipants).length === 1 ? "player" : "players"} attended</h3>
                  <p className="game-note">Run by {selected.dmName} · {historyDate(selected)}</p>
                  {combatants.some(row => row.kind === "monster") && <p className="game-history-enemies">
                    <strong>Last encounter · </strong>{combatants.filter(row => row.kind === "monster").map(row => row.name).join(", ")}
                  </p>}
                  {isSessionDm && selected.campaignId === null && <div className="session-resume">
                    <p>{openAt(selected.worldId) ? "Finish this campaign’s current session before resuming this one."
                      : "Bring back the same party. You can continue the last battle or start a new one."}</p>
                    <button className="btn btn-primary" disabled={busy || !!openAt(selected.worldId)} onClick={() => void resumeSession()}>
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
                  {ownCard && <section className="game-focus-panel game-own-hunter">
                    {portrait && <img src={portrait} alt="" />}
                    <div>
                      <p className="eyebrow">Your Hunter</p>
                      <h3>{ownCard.name}</h3>
                      <span>{displayClass(ownParticipant!)} · Level {ownCard.level}</span>
                    </div>
                    <button className="btn btn-ghost" type="button" onClick={() => setOpenSheet(ownCard)}>Open sheet</button>
                  </section>}
                  {!preview && selected.worldId && selected.status === "active" && ownCard && <DelveSeat gameId={selected.id} characterId={ownCard.id} />}
                  {selected.status === "active" && <PlayerShopPanel game={selected} hunter={ownCard} live={!preview} />}
                  {selected.campaignId === null && selected.status === "active" && !preview && <SessionLootFeed game={selected} characterId={ownParticipant?.characterId} isDm={false} threats={canAdd && !combatActive ? combatants : []} />}
                </>
              )}

              {combat}

              {isSessionDm && selected.status === "active" && (
                <SessionShopSection game={selected} disabled={busy} live={!preview} />
              )}
              </>}
          </section>
        </div>
      )}
    </div>
  );
  return <>{page}{dialogs}</>;
}

function CreateSession({ busy, onCancel, onCreate }: {
  busy: boolean;
  onCancel: () => void;
  onCreate: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(DEFAULT_TITLE);
  function submit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    void onCreate(cleanTitle.slice(0, 80));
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
      <p className="game-note">Players join with the campaign code. The session starts when you’re ready.</p>
      <button className="btn btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? "Creating…" : "Create session"}</button>
    </form>
  );
}
