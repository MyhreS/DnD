import { useHapticTaps } from "@/hooks/common/useHapticTaps";
import { useThemedSelects } from "@/hooks/common/useThemedSelects";
import { useAppHeight } from "@/hooks/common/useAppHeight";
import { World } from "@/world/World";
import { useHunterCard } from "@/features/hunter/hooks/useHunterCard";
import { Suspense, lazy, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useCampaignSync } from "@/features/campaigns/hooks/useCampaignSync";
import { useAuthInit } from "@/hooks/auth/useAuthInit";
import { Splash } from "@/components/Splash";
import { MainLayout } from "@/components/MainLayout";
import { Onboarding } from "@/features/auth/components/Onboarding";
import { MainMenu } from "@/features/campaigns/components/MainMenu";
import { CharacterPage } from "@/features/hunter/components/CharacterPage";
import { ProfilePage } from "@/features/profile/components/ProfilePage";
import { KeptDesk } from "@/features/campaignDesk/KeptDesk";

// Heavy, rarely-first routes are code-split so their content data
// (generated Codex data / creature art / play scene) defers out of
// the first-paint bundle. Named exports are adapted to the default-export
// shape React.lazy expects.
const CodexPage = lazy(() =>
  import("@/features/codex/components/CodexPage").then((m) => ({ default: m.CodexPage })),
);
const CodexDocumentsPage = lazy(() =>
  import("@/features/codex/components/CodexPage").then((m) => ({ default: m.CodexDocumentsPage })),
);
const GamePage = lazy(() =>
  import("@/features/game/components/GamePage").then((m) => ({ default: m.GamePage })),
);
const StatusPage = lazy(() =>
  import("@/features/status/components/StatusPage").then((m) => ({ default: m.StatusPage })),
);
// Dev-only reference sheet for the shared realm primitives (stripped from prod).
const PrimitivesGallery = import.meta.env.DEV
  ? lazy(() => import("@/dev/PrimitivesGallery").then((m) => ({ default: m.PrimitivesGallery })))
  : null;
/** Preserve useful text from old bookmarks without reviving removed source
 * identifiers. Only current player documents are exposed as Codex sources. */
function LegacyCodexRedirect() {
  const { pathname, search } = useLocation();
  const previous = new URLSearchParams(search);
  const next = new URLSearchParams();
  const previousQuery = previous.get("q");
  if (previousQuery) next.set("q", previousQuery);

  if (pathname !== "/rules" && pathname !== "/reference" && pathname !== "/game-card") {
    const item = previous.get("item");
    const section = previous.get("section");
    const tab = previous.get("tab");
    if (item) {
      next.set("q", item.replaceAll("-", " "));
    } else if (section) {
      next.set("q", section.replaceAll("-", " "));
    } else if (tab === "rites") {
      next.set("group", "Rites");
    }
  }
  return <Navigate to={{ pathname: "/codex", search: next.toString() }} replace />;
}

/** The old "My sessions" page is gone. Keep saved links (incl. ?session=) working. */
function LegacyGameRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/play/hunter/games", search }} replace />;
}

function AuthedApp() {
  useHunterCard();
  useCampaignSync();
  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        {/* Main menu: account home, hunters, current sources, profile — no campaign. */}
        <Route path="/" element={<MainMenu />} />
        <Route element={<MainLayout />}>
          <Route path="play/hunter" element={<CharacterPage />} />
          <Route path="play/hunter/games" element={<GamePage />} />
          <Route path="character" element={<CharacterPage />} />
          <Route path="game" element={<LegacyGameRedirect />} />
          <Route path="game/:gameId/battle" element={<Navigate to="/play/hunter/games" replace />} />
          <Route path="codex" element={<CodexPage />} />
          <Route path="codex/documents" element={<CodexDocumentsPage />} />
          <Route path="handbook" element={<LegacyCodexRedirect />} />
          <Route path="rules" element={<LegacyCodexRedirect />} />
          <Route path="game-card" element={<LegacyCodexRedirect />} />
          <Route path="reference" element={<LegacyCodexRedirect />} />
          <Route path="dm" element={<Navigate to="/play/dm" replace />} />
          <Route path="profile" element={<ProfilePage />} />
          {PrimitivesGallery && <Route path="dev/primitives" element={<PrimitivesGallery />} />}
        </Route>
        {/* The workshop itself is the kept desk below: hidden, not unmounted, elsewhere. */}
        <Route path="play/dm" element={null} />
        {/* Chrome-less big-screen status board (its own full-bleed layout). */}
        <Route path="status" element={<StatusPage />} />
        <Route path="play/dm/board" element={<StatusPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <KeptDesk />
    </Suspense>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  return (
    <>
      <World onReady={setReady} />
      <RoutesForSession ready={ready} />
    </>
  );
}

function RoutesForSession({ ready }: { ready: boolean }) {
  useAuthInit();
  useHapticTaps();
  useThemedSelects();
  useAppHeight();
  const status = useAuthStore((s) => s.status);
  const needsOnboarding = useAuthStore((s) => s.needsOnboarding);

  if (!ready || status === "loading" || status === "checking") {
    return <Splash message={status === "checking" ? "Checking the ledger…" : undefined} />;
  }

  // Signed-out visitors get a public landing + Codex (deferred sign-in).
  if (status === "signedOut") {
    return (
      <Suspense fallback={<Splash />}>
        <Routes>
          <Route path="/" element={<MainMenu />} />
          <Route element={<MainLayout />}>
            <Route path="codex" element={<CodexPage />} />
            <Route path="codex/documents" element={<CodexDocumentsPage />} />
            <Route path="handbook" element={<LegacyCodexRedirect />} />
            <Route path="rules" element={<LegacyCodexRedirect />} />
            <Route path="game-card" element={<LegacyCodexRedirect />} />
            <Route path="reference" element={<LegacyCodexRedirect />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    );
  }

  // First login with no name yet → set it before entering.
  if (needsOnboarding) {
    return <Onboarding />;
  }

  // status === "allowed" (anyone signed in)
  return <AuthedApp />;
}
