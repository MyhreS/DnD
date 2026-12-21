import { useEffect, useState } from "react";
import {
  enterCampaign, joinByCode, prepareCampaign, removeFromCampaign, watchJoinedCampaigns, type JoinedCampaign,
} from "@/api/campaignAccess";
import { useUrlState } from "@/hooks/common/useUrlState";
import { usePlayerStore } from "@/features/hunter/store/playerStore";
import { useJoinHandoff } from "./useJoinHandoff";
import type { Game, HunterCard } from "@/types";

function message(error: unknown) {
  const code = (error as { code?: string })?.code;
  return error instanceof Error && code && ["functions/failed-precondition", "functions/not-found",
    "functions/resource-exhausted", "functions/permission-denied"].includes(code)
    ? error.message : "Couldn’t connect to the campaign. Check your connection and try again.";
}

function sampleCampaign(uid: string, card: HunterCard): JoinedCampaign {
  return {
    tableId: "sample", dmUid: "preview-dm", worldId: "preview-world", name: "The Ashen Marches",
    uid, characterId: card.id, hunterName: card.name, playerName: card.ownerName, joinedAt: 0,
    // `?game=live` seats the sample at a live session (see livePreviewGame).
    table: ["live", "battle"].includes(new URLSearchParams(location.search).get("game") ?? "")
      ? { gameId: "preview-game", status: "active", title: "The Sunless Vault" } : { gameId: null, status: null, title: "" },
  };
}

type EntryIssue = { error?: string; characterId?: string };

/** Preview only: `?previewIssue=error` shows the entry notice without a server. */
function previewIssue(): EntryIssue | undefined {
  return new URLSearchParams(location.search).get("previewIssue") === "error"
    ? { error: "That session has finished." } : undefined;
}

export function useCampaignPlay(uid: string | undefined, preview: boolean, games: Game[], sessionLink: string | null) {
  const [requested, open] = useUrlState("campaign");
  // An explicit link to a completed session must never follow the campaign
  // into a new live session or reserve a seat at that table.
  const linked = uid && !preview && games.find(game => game.id === sessionLink
    && game.status !== "ended" && game.participantUids.includes(uid));
  const key = requested ?? (linked && linked.worldId ? linked.worldId + "." + linked.dmUid : null);
  const [records, setRecords] = useState<JoinedCampaign[] | null>(null);
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [sample, setSample] = useState<JoinedCampaign | null>(null);
  const card = usePlayerStore(state => state.card);
  // Preview: a `?campaign=sample` link reopens the sample campaign after a reload.
  const seeded = sample ?? (requested === "sample" && uid && card ? sampleCampaign(uid, card) : null);
  const list = preview ? (seeded ? [seeded] : []) : records?.filter(member => member.uid === uid);
  const campaign = key && uid ? list?.find(row => row.tableId === key) : undefined;
  const gameId = campaign?.table?.gameId;
  const seated = !!gameId && !!uid && games.some(game => game.id === gameId && game.participantUids.includes(uid));
  const own = card?.ownerUid === uid ? card : null;
  // The Hunter chosen in the main menu is the one brought into the campaign.
  // A live session keeps the Hunter it started with until it ends.
  const wanted = own && campaign && campaign.characterId !== own.id ? own.id : undefined;
  const live = seated && games.some(game => game.id === gameId && game.status === "active");
  // After leaving, the emptied membership must not pull the Hunter straight back in.
  const [held, setHeld] = useState<string | null>(null);
  const rebind = !!wanted && !live && held !== key;
  // A campaign that disappears while open: the DM removed this player.
  const [seen, setSeen] = useState<{ key: string; name: string; characterId: string } | null>(null);
  const [removed, setRemoved] = useState("");
  if (campaign && (seen?.key !== campaign.tableId || seen.characterId !== campaign.characterId)) {
    // The DM took this Hunter out while the campaign was open: wait for the player to choose.
    if (seen?.key === campaign.tableId && seen.characterId && !campaign.characterId) setHeld(campaign.tableId);
    setSeen({ key: campaign.tableId, name: campaign.name, characterId: campaign.characterId });
  }
  // Leaving on purpose (`held`) is not being removed.
  const gone = !!key && !preview && !!records && !campaign && seen?.key === key && held !== key ? seen.name : "";
  if (gone && removed !== `You’re no longer in ${gone}.`) setRemoved(`You’re no longer in ${gone}.`);
  useEffect(() => {
    if (gone) open(null);
  }, [gone, open]);

  useEffect(() => {
    if (!uid || preview) return;
    return watchJoinedCampaigns(uid, setRecords, () => setFailure("Couldn’t load your campaigns."));
  }, [uid, preview, attempt]);

  // A hunter may be the first person to open a campaign from before codes.
  // Upgrade at most once per world, based on a confirmed server-side seat.
  const missing = new Map<string, string>();
  if (uid && !preview && records) for (const game of games) {
    if (!game.worldId || game.campaignId !== null || !game.participantUids.includes(uid)) continue;
    const id = game.worldId + "." + game.dmUid;
    if (!records.some(row => row.uid === uid && row.tableId === id) && !missing.has(id)) missing.set(id, game.id);
  }
  const previous = [...missing.values()].sort().join(",");
  useEffect(() => {
    if (!uid || !previous) return;
    let active = true;
    for (const previousGameId of previous.split(",")) {
      void prepareCampaign({ previousGameId }).catch(() => {
        if (active) setFailure("Couldn’t restore a previous campaign.");
      });
    }
    return () => { active = false; };
  }, [uid, previous, attempt]);

  const [result, setResult] = useState<EntryIssue & { id: string }>();
  const id = JSON.stringify([uid, key, gameId, attempt, wanted]);
  // Nothing to bring: the server would only refuse, so ask the player to choose.
  const unbound = !!gameId && !seated && !rebind && !!campaign && !campaign.characterId;
  useEffect(() => {
    if (!uid || !key || gameId === undefined || preview || unbound) return;
    if ((!gameId || seated) && !rebind) return;
    let active = true;
    const characterId = rebind ? wanted : undefined;
    void enterCampaign({ tableId: key, gameId, characterId }).then(() => {
      if (active) setResult(undefined);
    }).catch(error => {
      if (active) setResult({ id, error: message(error), characterId });
    });
    return () => { active = false; };
  }, [uid, key, id, gameId, seated, preview, rebind, wanted, unbound]);

  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  // A code that was just accepted: shown as "Campaign found" until the page turns.
  const [found, setFound] = useState<string | null>(null);
  // Campaigns listed when the code was submitted. The new membership can sync
  // before the join call returns; it must not pop into the list meanwhile.
  const [before, setBefore] = useState<string[] | null>(null);
  const joined = found ? list?.find(row => row.tableId === found) : undefined;
  // Leaving the lobby ends a pending join. Reset in the render that opens the
  // campaign, not before it: the page turn takes its picture of the lobby
  // just before that commit, and must not show the list jump first.
  if (key && (found || before)) {
    setFound(null);
    setBefore(null);
  }
  function choose(tableId: string) {
    setError("");
    setHeld(null);
    setSeen(null);
    setRemoved("");
    setResult(undefined);
    open(tableId);
  }
  const handoff = useJoinHandoff(found, !!joined?.table, choose);

  // A confirmation belongs to the exact session that prompted it. Never
  // carry it into a new session or a second visit to the same campaign.
  async function confirmEntry(characterId?: string) {
    if (!uid || !key || gameId === undefined || joining || preview) return;
    setJoining(true);
    try {
      await enterCampaign({ tableId: key, gameId, characterId });
      setResult(undefined);
    } catch (reason) {
      setResult({ id, error: message(reason) });
    } finally {
      setJoining(false);
    }
  }

  /** This player leaves the open campaign (also mid-session), then returns to the list. */
  async function leave() {
    if (!key) return;
    if (!preview) {
      setHeld(key);
      try {
        await removeFromCampaign({ tableId: key, remove: true });
      } catch (reason) {
        setHeld(null);
        throw new Error(message(reason), { cause: reason });
      }
    }
    open(null);
  }

  async function join(code: string) {
    if (!uid || !card || card.ownerUid !== uid || joining || found || code.length !== 7) return;
    setJoining(true);
    setError("");
    setBefore(list?.map(row => row.tableId) ?? []);
    try {
      if (preview) {
        if (code !== "3DE-393") {
          setBefore(null);
          return setError("No campaign has that code. Check it with your DM.");
        }
        const member = sampleCampaign(uid, card);
        setSample(member);
        setFound(member.tableId);
        return;
      }
      const { data } = await joinByCode({ code, characterId: card.id });
      setFound(data.tableId);
    } catch (reason) {
      setBefore(null);
      setError(message(reason));
    } finally {
      setJoining(false);
    }
  }

  const issue = preview ? previewIssue() : result?.id === id && (!seated || rebind) ? result
    : unbound ? { error: "Choose a Hunter to bring into this campaign." } : undefined;
  return {
    card: own,
    // Waiting for the chosen Hunter to replace the one bound to this campaign.
    rebinding: rebind && !issue,
    // The campaign holds another Hunter: the live session's, or one the swap failed for.
    other: wanted && (live || issue?.error) ? { live, chosen: own!.name } : null,
    key: uid ? key : null, list, campaign,
    // The lobby's list, without the campaign being joined (shown as "found").
    rows: list?.filter(row => row.tableId !== found && (!before || before.includes(row.tableId))), gameId, choose, join, joining, error, failure,
    // `found` stays set from the accepted code until the page turns.
    found: found ? { tableId: found, campaign: joined, ...handoff } : null,
    issue,
    replaceMissingHunter: () => confirmEntry(card?.id),
    keepBound: () => { if (campaign?.characterId) usePlayerStore.getState().select(campaign.characterId); },
    clearError: () => { setError(""); setRemoved(""); },
    leave, removed,
    retry: () => { setFailure(""); setAttempt(value => value + 1); },
  };
}

export type CampaignPlay = ReturnType<typeof useCampaignPlay>;
