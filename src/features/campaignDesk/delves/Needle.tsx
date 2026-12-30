import { useState } from "react";
type State = "armed" | "disarmed";
export function Needle({
  state,
  change,
  open,
  disabled,
}: {
  state: State;
  change: (s: State) => void;
  open: () => void;
  disabled: boolean;
}) {
  const [total, setTotal] = useState("");
  const [pull, confirm] = useState(false);
  const score = Number(total);
  const valid = total.trim() !== "" && Number.isSafeInteger(score);
  return (
    <fieldset disabled={disabled} style={{ minWidth: 0 }}>
      <legend>Needle trap · {state}</legend>
      {state === "armed" ? (
        <>
          <p>
            Find the door with DC 20 Wisdom (Perception). A slow pull reveals
            the needle before it strikes.
          </p>
          <label>
            Thieves’ tools · Dexterity check total{" "}
            <input
              type="number"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              style={{ width: "5em" }}
            />
          </label>
          {valid && (
            <p role="status">
              {score >= 15 ? (
                <button
                  onClick={() => {
                    change("disarmed");
                    confirm(false);
                    setTotal("");
                  }}
                >
                  Disarm needle
                </button>
              ) : score <= 10 ? (
                "Needle fires. DC 15 Dexterity save or take 1d6 piercing damage."
              ) : (
                "Failed. Needle remains armed."
              )}
            </p>
          )}
          <button onClick={open}>Push left · open safely</button>
          {pull ? (
            <>
              <p role="alert">
                The person pulling takes 1d6 piercing damage. Roll and apply it
                at the table.
              </p>
              <button onClick={open}>Confirm pull and open</button>
              <button onClick={() => confirm(false)}>Stop</button>
            </>
          ) : (
            <button onClick={() => confirm(true)}>
              Pull right · trigger needle
            </button>
          )}
        </>
      ) : (
        <button onClick={open}>Open passage</button>
      )}
    </fieldset>
  );
}
