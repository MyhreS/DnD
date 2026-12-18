import type { ComponentPropsWithRef, ReactNode } from "react";
import "./desk-choice.css";

interface Props extends ComponentPropsWithRef<"button"> {
  title: string;
  caption: ReactNode;
  detail: ReactNode;
  art: ReactNode;
}

/** One large selection button and independent shortcuts, as on the Hunter roster. */
export function DeskChoice({ title, caption, detail, art, children, ...button }: Props) {
  return (
    <div className="desk-choice">
      <button type="button" className="desk-choice-slot" {...button}>
        <span className="desk-choice-art" aria-hidden="true">{art}</span>
        <span className="desk-choice-caption">
          <small>{caption}</small>
          <strong dir="auto" title={title}>{title}</strong>
          <span dir="auto" title={typeof detail === "string" ? detail : undefined}>{detail}</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      {children && <div className="desk-choice-shortcuts">{children}</div>}
    </div>
  );
}
