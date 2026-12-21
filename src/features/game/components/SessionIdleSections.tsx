import type { ReactNode } from "react";
import type { SessionSection } from "../hooks/useSessionPanel";
import { SessionIcon } from "./SessionRail";

/** The live-only sections before a session starts: the session screen, the
 * battle, the shop and the notes stay in their places, dimmed and out of reach under a
 * "Session has not started" veil, so the panel keeps its shape. */
export function SessionIdleSections({ dm }: { dm: string }) {
  return <>
    <IdleSection section="screen" title="Session screen" dm={dm}>
      <div className="session-idle-screen"><SessionIcon section="screen" size={30} /></div>
    </IdleSection>
    <IdleSection section="battle" title="Battle" dm={dm}>
      <p className="session-battle-none">No battle</p>
    </IdleSection>
    <IdleSection section="shop" title="Shop" dm={dm}>
      <div className="session-empty">
        <SessionIcon section="shop" size={28} />
        <p>The shop is closed</p>
        <small>When {dm} opens it, the wares show up here.</small>
      </div>
    </IdleSection>
    <IdleSection section="notes" title="Session notes" dm={dm}>
      <div className="session-idle-notes"><i /><i /><i /><span>Add note</span></div>
    </IdleSection>
  </>;
}

function IdleSection({ section, title, dm, children }: {
  section: SessionSection; title: string; dm: string; children: ReactNode;
}) {
  const id = `session-${section}-title`;
  return (
    <section className="session-section is-idle" data-section={section} data-idle="" aria-labelledby={id}>
      <header className="session-section-head"><h3 id={id}>{title}</h3></header>
      <div className="session-idle">
        <div className="session-idle-body" inert aria-hidden="true">{children}</div>
        <p className="session-idle-veil">
          <strong>Session has not started</strong>
          <small>Opens when {dm} starts the session.</small>
        </p>
      </div>
    </section>
  );
}
