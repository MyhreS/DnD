import { useLayoutEffect, useRef, useState } from "react";
import type { Game } from "@/types";
import type { useTableChat } from "../hooks/useTableChat";
import "./chat.css";

interface Props {
  game: Game;
  feed: ReturnType<typeof useTableChat>;
  onPresent?: () => void;
  visible?: boolean;
}

export function TableChat({ game, feed, onPresent, visible = true }: Props) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const last = feed.messages.at(-1)?.id;
  useLayoutEffect(() => {
    if (visible && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [last, visible]);
  return (
    <section hidden={!visible} className={onPresent ? "table-chat desk-panel" : "table-chat game-focus-panel"} aria-label="Table chat">
      <header>
        <div>
          {onPresent && <p className="eyebrow">Table chat</p>}
          <h2>{onPresent ? game.title : "Table chat"}</h2>
        </div>
        {onPresent && <button className="btn btn-ghost" type="button" onClick={onPresent} disabled={!last}>Show chat on TV</button>}
      </header>
      <ol ref={list} className="desktop-list" aria-live="polite" aria-relevant="additions">
        {feed.failed ? <li role="alert">Chat disconnected. <button className="game-text-button" onClick={feed.retry}>Reconnect</button></li>
          : !last ? <li className="muted">No messages yet. Everyone at the table can read this chat.</li>
          : feed.messages.map(({ id, author, text, createdAt }) => (
            <li key={id}>
              <strong>{author}</strong>
              <time>{new Date(createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</time>
              <p>{text}</p>
            </li>
          ))}
      </ol>
      {game.status === "ended" ? <p className="muted">This session has ended.</p> : (
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (!value.trim() || sending) return;
          setSending(true);
          setError(false);
          const ok = await feed.send(value);
          if (ok) setValue("");
          setError(!ok);
          setSending(false);
        }}>
          <input className="input" aria-label="Table message" placeholder="Message the table…" autoComplete="off" maxLength={1000}
            value={value} readOnly={sending} onChange={(event) => setValue(event.currentTarget.value)} />
          <button className="btn btn-primary" type="submit" disabled={sending || !value.trim() || feed.failed}>{sending ? "Sending…" : "Send"}</button>
          {error && <p role="alert">Message couldn’t be sent. Try again.</p>}
        </form>
      )}
    </section>
  );
}
