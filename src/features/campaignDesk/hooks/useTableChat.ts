import { useEffect, useRef, useState } from "react";
import { postChat, watchChat, type ChatPost } from "@/api/tableChat";
import type { Game } from "@/types";
import type { TableMessage } from "../types";

type Feed = { key: string; posts: ChatPost[]; incoming?: string; failed?: boolean };

export function useTableChat(game: Game | null, uid: string, preview: boolean) {
  const gameId = game?.id;
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([uid, gameId, preview, attempt]);
  const [feed, setFeed] = useState<Feed>();
  const sample = useRef(new Map<string, ChatPost[]>());

  useEffect(() => {
    if (!gameId || !uid) return;
    let active = true;
    // Existing history is the baseline. A cache reset isn't an empty server feed.
    let initial: string | null | undefined;
    const receive = (posts: ChatPost[], fromCache = false) => {
      if (!active) return;
      const latest = posts.filter(post => post.authorUid !== uid).at(-1)?.id;
      if (!fromCache && initial === undefined) initial = latest ?? null;
      setFeed({ key, posts, incoming: latest === initial ? undefined : latest });
    };
    const fail = () => { if (active) setFeed({ key, posts: [], failed: true }); };
    if (preview) {
      const timer = window.setTimeout(() => receive(sample.current.get(key) ?? []), 0);
      return () => window.clearTimeout(timer);
    }
    try {
      const stop = watchChat(uid, gameId, receive, fail);
      return () => { active = false; stop(); };
    } catch {
      const timer = window.setTimeout(fail, 0);
      return () => window.clearTimeout(timer);
    }
  }, [uid, gameId, key, preview]);

  async function send(value: string) {
    const text = value.trim();
    if (!uid || !gameId || game?.status === "ended" || !text || text.length > 1000) return false;
    if (preview) {
      const post = { id: crypto.randomUUID(), text, authorUid: uid, createdAt: Date.now() };
      const posts = [...(sample.current.get(key) ?? []), post].slice(-80);
      sample.current.set(key, posts);
      setFeed({ key, posts });
      return true;
    }
    try {
      await postChat(uid, gameId, text);
      return true;
    } catch {
      return false;
    }
  }

  const current = feed?.key === key ? feed : null;
  const messages: TableMessage[] = !game ? [] : (current?.posts ?? []).map(({ id, authorUid, text, createdAt }) => ({
    id, text, createdAt,
    author: authorUid === game.dmUid ? "DM"
      : game.participantRoster.find((participant) => participant.uid === authorUid)?.name || "Hunter",
  }));
  return { messages, incoming: current?.incoming, failed: current?.failed, retry: () => setAttempt((n) => n + 1), send };
}
