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
  // Shop purchases use hundredths of a gold piece. Keep the arithmetic
  // integral so spending 0.1 from 0.3 leaves exactly 0.2.
  const money = kind === "coins";
  const scale = money ? 100 : 1;
  const units = Math.round(Number(amount.replace(",", ".")) * scale);
  const start = Math.round(value * scale);
  const total = mode === "set" ? units : mode === "add" ? start + units : start - units;
  const next = total / scale;
  const format = money ? /^(?:[0-9]+(?:[.,][0-9]{0,2})?|[.,][0-9]{1,2})$/ : /^[0-9]+$/;
  const warning = !amount ? "Enter an amount"
    : !format.test(amount) ? (money ? "Use up to two decimal places" : "Use a whole number")
    : !Number.isSafeInteger(units) || !Number.isSafeInteger(total) ? "Amount too large"
    : total < 0 ? "Not enough" : "";
  const valid = !warning;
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
          <input ref={input} data-dialog-initial-focus aria-label="Amount" inputMode={money ? "decimal" : "numeric"}
            value={amount} placeholder="0" autoComplete="off" aria-invalid={!!amount && !valid}
            onFocus={event => event.currentTarget.select()}
            onChange={event => setAmount(event.target.value)} />
          <div className="pack-result" role="status">
            <span>Now <b>{value}</b></span>
            <span aria-hidden="true">→</span>
            {valid ? <span>After <b>{next}</b></span> : <span>{warning}</span>}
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
    <button type="button" className="pack-amount" data-long={String(value).length > 4}
      aria-label={"Edit " + label} aria-description={"Currently " + value}
      aria-haspopup="dialog" onClick={event => {
        event.currentTarget.focus();
        setOpen(true);
      }}>
      <output aria-label={label}>{value}</output>
    </button>
    {open && <ChangeAmount {...props} close={() => setOpen(false)} />}
  </>;
}
