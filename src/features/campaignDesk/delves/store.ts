import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { getAuth } from "firebase/auth";
import type { CampaignScope } from "../types";
import { blank, type Plan } from "./model";

type Request = {
  owner: string;
  worldId: string;
  id?: string;
  payload?: string;
  prior?: number;
};
const maps = httpsCallable<
  Request,
  { id: string; payload: string; revision: number }[]
>(functions, "campaignDelves");
export function usePlans(scope: CampaignScope) {
  const [plans, set] = useState<Record<string, Plan>>({});
  const [status, say] = useState("Loading…");
  const [writer] = useState(() => ({
    rev: new Map<string, number>(),
    queue: Promise.resolve(),
    failed: false,
  }));
  const { uid, worldId, preview } = scope;
  useEffect(() => {
    let gone = false;
    async function load() {
      const result: Record<string, Plan> = {};
      if (!preview) {
        if (!uid || getAuth().currentUser?.uid !== uid) throw Error();
        const list = await maps({ owner: uid, worldId });
        if (gone) return;
        for (const x of list.data) {
          result[x.id] = JSON.parse(x.payload);
          writer.rev.set(x.id, x.revision);
        }
      }
      if (!Object.keys(result).length)
        result.exploration = blank("Exploration");
      if (!gone) {
        set(result);
        say(preview ? "Preview · temporary" : "Ready");
      }
    }
    void load().catch(() => {
      if (!gone) say("Cannot load maps. Reconnect and reload.");
    });
    return () => {
      gone = true;
    };
  }, [uid, worldId, preview, writer]);
  function save(id: string, plan: Plan) {
    if (writer.failed) return;
    set((all) => ({ ...all, [id]: plan }));
    if (preview) return;
    const payload = JSON.stringify(plan);
    say("Saving…");
    const task = writer.queue
      .then(async () => {
        if (writer.failed) return;
        const prior = writer.rev.get(id) ?? 0;
        await maps({ owner: uid, worldId, id, payload, prior });
        writer.rev.set(id, prior + 1);
        if (writer.queue === task) say("Saved");
      })
      .catch(() => {
        writer.failed = true;
        say(
          "Not saved · connection or version changed. Reload before continuing.",
        );
      });
    writer.queue = task;
  }
  return { plans, save, status };
}
