import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/common/useModalDialog";
import "./pack-amount.css";

type Adjustment = {
  label: string;
  value: number;
  kind: "coins" | "quantity";
  onChange: (next: number) => void;
};

function ChangeAmount({ label, value, kind, onChange, close }: Adjustment & { close: () => void }) {
  const dialog = useModalDialog(close);
  const title = useId();
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"set" | "add" | "remove">("set");
  const [amount, setAmount] = useState(String(value));
  const number = Number(amount);
  const next = mode === "set" ? number : mode === "add" ? value + number : value - number;
  const valid = amount !== "" && Number.isSafeInteger(number) && Number.isSafeInteger(next) && next >= 0;
  const removing = valid && next === 0 && kind === "quantity";
  return createPortal(
    <div className="sheet-explain-backdrop" onMouseDown={event => {
      if (event.target === event.currentTarget) close();
    }}>
      <section ref={dialog} className="sheet-explain pack-amount-dialog" role="dialog" aria-modal="true"
        aria-labelledby={title} tabIndex={-1}>
        <h2 id={title}>{kind === "coins" ? "Gold pieces" : label}</h2>
        <form onSubmit={event => {
          event.preventDefault();
          if (!valid || next === value) return;
          onChange(next);
          close();
        }}>
          <div className="pack-arithmetic" role="group" aria-label="Change amount">
            {(["set", "add", "remove"] as const).map(choice => <button key={choice} type="button"
              aria-pressed={mode === choice} onClick={() => {
                if (mode !== choice) setAmount("");
                setMode(choice);
                input.current?.focus();
              }}>
              {choice === "set" ? "Set total" : choice === "add" ? "Add" : kind === "coins" ? "Spend" : "Remove"}
            </button>)}
          </div>
          <input ref={input} data-dialog-initial-focus aria-label="Amount" inputMode="numeric" pattern="[0-9]+"
            value={amount} placeholder="0" autoComplete="off"
            onFocus={event => event.currentTarget.select()}
            onChange={event => { if (/^[0-9]*$/.test(event.target.value)) setAmount(event.target.value); }} />
          <div className="pack-result" role="status">
            <span>Now <b>{value}</b></span>
            <span aria-hidden="true">→</span>
            {valid ? <span>After <b>{next}</b></span> :
              <span>{!amount ? "Enter an amount" : next < 0 ? "Not enough" : "Amount too large"}</span>}
          </div>
          <footer>
            <button type="button" onClick={close}>Cancel</button>
            <button type="submit" disabled={!valid || next === value}>{removing ? "Remove all" : "Save"}</button>
          </footer>
        </form>
      </section>
    </div>,
    document.querySelector(".character-sheet-modal") ?? document.body,
  );
}

export function PackAmount(props: Adjustment) {
  const [open, setOpen] = useState(false);
  const { label, value } = props;
  return <>
    <button type="button" className="pack-amount" aria-label={"Edit " + label} aria-description={"Currently " + value}
      aria-haspopup="dialog" onClick={event => {
        event.currentTarget.focus();
        setOpen(true);
      }}>
      <output aria-label={label}>{value}</output>
    </button>
    {open && <ChangeAmount {...props} close={() => setOpen(false)} />}
  </>;
}
