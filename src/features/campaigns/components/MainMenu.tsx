import { GoogleIcon } from "@/components/icons";
import { useLayoutEffect } from "react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { APP_NAME } from "@/config";
import { paths } from "@/world/artwork/seals";

export function MainMenu() {
  const { status, signIn, signingIn, error } = useAuthStore();
  // A Home Screen launch can leave the document offset by the status bar
  // after the splash disappears. Align the controls with the fixed scene.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <main className="title-screen">
      {status === "allowed" && (
        <Link className="title-profile" aria-label="Settings" title="Settings" to="/profile">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M10.3 2.5h3.4l.5 2.6 1.7.9 2.4-1.1 2.4 2.4-1.1 2.4.9 1.7 2.6.5v3.4l-2.6.5-.9 1.7 1.1 2.4-2.4 2.4-2.4-1.1-1.7.9-.5 2.6h-3.4l-.5-2.6-1.7-.9-2.4 1.1-2.4-2.4 1.1-2.4-.9-1.7-2.6-.5v-3.4l2.6-.5.9-1.7-1.1-2.4 2.4-2.4 2.4 1.1 1.7-.9z" />
            <circle cx="12" cy="12" r="3.2" />
          </svg>
        </Link>
      )}
      <h1>
        <img src="/world/title.webp" alt={APP_NAME} />
      </h1>
      <nav aria-label="Main menu">
        <svg className="crest-line" aria-hidden="true" viewBox="0 0 400 36" fill="none">
          <g stroke="currentColor" strokeWidth="1">
            <path d="M0 18H160Q175 18 184 9L200 18L216 9Q225 18 240 18H400M24 21H146Q162 21 171 26Q182 31 192 19M376 21H254Q238 21 229 26Q218 31 208 19" />
            <path d="M149 18Q164 16 168 10Q181 18 170 20Q160 21 170 15M251 18Q236 16 232 10Q219 18 230 20Q240 21 230 15" />
            <path fill="#260f0c" d="M200 1L206 12L217 18L206 24L200 35L194 24L183 18L194 12Z" />
            <path fill="#c5391e" d="M200 7L204 18L200 29L196 18Z" />
          </g>
        </svg>
        {(["hunter", "dm", "codex"] as const).map((choice) => {
          const codex = choice === "codex";
          const content = (
            <>
              <span className="order-seal" aria-hidden="true">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                >
                  <path d={paths[choice]} />
                </svg>
              </span>
              {codex ? (
                "Codex"
              ) : (
                <span>
                  Play <small>(as {choice === "dm" ? "GM" : "hunter"})</small>
                </span>
              )}
            </>
          );
          return codex || status === "allowed" ? (
            <Link key={choice} to={codex ? "/codex" : "/play/" + choice}>
              {content}
            </Link>
          ) : (
            <button key={choice} disabled>
              {content}
            </button>
          );
        })}
        {status !== "allowed" && (
          <button className="title-login" type="button" disabled={signingIn} onClick={() => void signIn()}>
            <GoogleIcon aria-hidden="true" />
            {signingIn ? "Signing in…" : "Sign in with Google to play"}
          </button>
        )}
      </nav>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
