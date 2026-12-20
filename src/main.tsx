import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { UpdateBar } from "./components/UpdateBar";
import { setupPwaUpdates } from "./app/pwaUpdates";
import "./styles/global.css";

import "./styles/realm.css";
import "./styles/primitives.css";
import "./styles/desktop.css";

// On the first launch from the iPhone Home Screen, WebKit can subtract
// the status bar from 100dvh until the first navigation, even with
// viewport-fit=cover. The full portrait display is already known here.
if ((navigator as Navigator & { standalone?: boolean }).standalone && /iPhone/.test(navigator.userAgent)) {
  const height = Math.max(screen.width, screen.height);
  document.documentElement.style.setProperty("--iphone-screen-height", height + "px");
}

setupPwaUpdates();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <UpdateBar />
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
