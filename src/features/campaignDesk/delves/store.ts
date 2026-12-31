import { decodePlan, encodePlan } from "./planCodec";
import { guardDeparture, hasDesigns } from "./departure";
import { MapWriter } from "./mapWriter";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { getAuth } from "firebase/auth";
import type { CampaignScope } from "../types";
import { blank, type Plan } from "./model";

type Request = {
  owner: string;
  worldId: string;
  id: null;
  studio: 1;
  mapId?: string;
  list?: true;
  pair?: { id: string; payload: string; prior: number }[];
  payload?: string;
  prior?: number;
};
const maps = httpsCallable<
  Request,
  { id: string; payload: string; revision: number }[]
>(functions, "campaignDelves");
export function usePlans(scope: CampaignScope) {
  const [plans, set] = useState<Record<string, Plan>>({});
  const latest = useRef(plans);
  useLayoutEffect(() => {
    latest.current = plans;
  }, [plans]);
  const [status, say] = useState("Loading…");
  const [conflict, setConflict] = useState(false);
  const [failed, flag] = useState(false);
  const pending = useRef(false),
    frozen = useRef(false);
  const [generation, reload] = useState(0);
  const [unavailable, block] = useState(false);
  const ref = useRef<MapWriter | null>(null);
  const { uid, worldId, preview } = scope;
  useEffect(() => {
    let gone = false;
    function verify() {
      if (!uid || getAuth().currentUser?.uid !== uid) throw Error();
    }
    const writer = new MapWriter({
      read: async () => {
        verify();
        return (
          await maps({ owner: uid, worldId, id: null, studio: 1, list: true })
        ).data;
      },
      write: async (job) => {
        verify();
        await maps({
          owner: uid,
          worldId,
          id: null,
          studio: 1,
          mapId: job.id,
          prior: job.prior,
          payload: job.payload,
        });
      },
      report: (message, retry) => {
        say(message);
        flag(retry);
        setConflict(!!writer.conflict);
      },
    });
    const release = preview
      ? undefined
      : guardDeparture(
          () => writer.dirty || pending.current || hasDesigns(latest.current),
        );
    const unwatch = preview ? undefined : writer.watchConnection(window);
    ref.current = writer;
    async function load() {
      const result: Record<string, Plan> = {};
      if (!preview) {
        if (!uid || getAuth().currentUser?.uid !== uid) throw Error();
        const list = await maps({
          owner: uid,
          worldId,
          id: null,
          studio: 1,
          list: true,
        });
        if (gone) return;
        for (const x of list.data) {
          result[x.id] = decodePlan(x.payload);
          writer.rev.set(x.id, x.revision);
        }
      }
      if (preview && !Object.keys(result).length)
        result.exploration = blank("Exploration");
      if (!gone) {
        frozen.current = false;
        block(false);
        set(result);
        say(preview ? "Preview · temporary" : "Ready");
      }
    }
    void load().catch(() => {
      if (!gone) {
        block(true);
        say("Cannot load maps. Reconnect and reload.");
      }
    });
    return () => {
      unwatch?.();
      release?.();
      gone = true;
      writer.dispose();
      ref.current = null;
    };
  }, [uid, worldId, preview, generation]);
  async function commitPair(a: string, source: Plan, b: string, target: Plan) {
    const w = ref.current;
    if (!w || w.dirty || pending.current || frozen.current || a === b)
      throw Error("Wait for all map saves to finish before transferring.");
    if (!preview && hasDesigns(latest.current))
      throw Error("Save your dungeon drafts before transferring Hunters.");
    const pair = (
      [
        [a, source],
        [b, target],
      ] as const
    ).map(([id, p]) => ({
      id,
      payload: encodePlan(p),
      prior: w.rev.get(id) ?? 0,
    }));
    if (pair.some((j) => new TextEncoder().encode(j.payload).length > 800000))
      throw Error("Transfer exceeds the map save limit.");
    if (!preview) {
      pending.current = true;
      try {
        async function send() {
          if (!uid || getAuth().currentUser?.uid !== uid || ref.current !== w)
            throw Error();
          return (
            await maps({ owner: uid, worldId, id: null, studio: 1, pair })
          ).data;
        }
        const receipts = await send().catch(send);
        if (ref.current !== w) return false;
        if (
          !pair.every((j) =>
            receipts.some((r) => r.id === j.id && r.revision === j.prior + 1),
          )
        )
          throw Error();
        pair.forEach((j) => w.rev.set(j.id, j.prior + 1));
      } catch {
        const message =
          "Transfer unconfirmed. Reload Delves before editing maps.";
        frozen.current = true;
        set({});
        block(true);
        say(message);
        throw Error(message);
      } finally {
        pending.current = false;
      }
    }
    set((all) => ({ ...all, [a]: source, [b]: target }));
    return true;
  }
  function save(id: string, plan: Plan) {
    if (!ref.current || pending.current || frozen.current) return false;
    const payload = encodePlan(plan);
    if (new TextEncoder().encode(payload).length > 800000) {
      say("Change rejected · map exceeds the save limit.");
      return false;
    }
    set((all) => ({ ...all, [id]: plan }));
    if (preview) return true;

    void ref.current.enqueue(id, payload);
    return true;
  }
  function recover() {
    const writer = ref.current,
      conflict = writer?.conflict;
    if (!writer || !conflict) return;
    const local = plans[conflict.id];
    if (
      !local ||
      !window.confirm(
        "Keep your edits to " +
          local.name +
          " as a separate private map? The original will show the other saved version. The player map will close.",
      )
    )
      return;
    const copy = { ...local, name: local.name + " (recovered)" };
    const payload = encodePlan(copy);
    if (new TextEncoder().encode(payload).length > 800000) {
      say("Shorten the map name before recovering.");
      return;
    }
    const original: Plan = decodePlan(conflict.payload);
    const next = crypto.randomUUID();
    if (!writer.fork(next, payload)) return;
    set((all) => ({ ...all, [conflict.id]: original, [next]: copy }));
    return next;
  }
  return {
    conflict,
    recover,
    plans,
    save,
    commitPair,
    status,
    retry: unavailable
      ? () => {
          block(false);
          say("Reloading maps…");
          reload((n) => n + 1);
        }
      : failed
        ? () => void ref.current?.retry()
        : undefined,
  };
}
