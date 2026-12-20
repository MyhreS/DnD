import { useState } from "react";
import { useAuthStore } from "../store/authStore";
import { AsyncButton } from "@/components/AsyncButton";
import { StatePanel, StateScreen } from "@/components/StatePanel";
import "./onboarding.css";

/** First-login: a new user sets their name before entering the app. */
export function Onboarding() {
  const user = useAuthStore((s) => s.user);
  const saveProfile = useAuthStore((s) => s.saveProfile);
  const error = useAuthStore((s) => s.error);

  const guess = (user?.displayName ?? "").trim().split(/\s+/);
  const [firstName, setFirstName] = useState(guess[0] ?? "");
  const [lastName, setLastName] = useState(guess.slice(1).join(" "));

  return (
    <StateScreen>
      <StatePanel className="onboarding-panel" eyebrow="Welcome, hunter" title="What should we call you?" titleId="onboarding-title">
        <p>Your name appears to the others at your table.</p>
        <div className="onboarding-form">
          <label className="onboarding-field">
            <span>First name</span>
            <input
              className="input"
              value={firstName}
              maxLength={40}
              autoComplete="given-name"
              placeholder="e.g. Eileen"
              onChange={(e) => setFirstName(e.target.value)}
            />
          </label>
          <label className="onboarding-field">
            <span>Last name <small>(optional)</small></span>
            <input
              className="input"
              value={lastName}
              maxLength={40}
              autoComplete="family-name"
              onChange={(e) => setLastName(e.target.value)}
            />
          </label>
          {error && <div className="state-alert" role="alert">{error}</div>}
          <AsyncButton
            className="btn-primary"
            pendingText="Saving…"
            showDone={false}
            disabled={!firstName.trim()}
            onClick={() => saveProfile(firstName, lastName)}
          >
            Enter the hunt
          </AsyncButton>
        </div>
      </StatePanel>
    </StateScreen>
  );
}
