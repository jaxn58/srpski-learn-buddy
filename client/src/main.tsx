import { Suspense } from "react";
import { ClerkProvider, useAuth } from "@clerk/clerk-react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { useTranslation } from "react-i18next";
import { deDE } from "@clerk/localizations";
import App from "./App";
import { SessionGuard } from "./components/SessionGuard";
import "./index.css";
import i18n from "./i18n";

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const CONVEX_URL = import.meta.env.VITE_CONVEX_URL;

// Stale-deployment guard: auto-reload once when a lazy chunk 404s after a new deployment.
// Vite fires this event for any failed dynamic import (all lazy pages/layouts are affected).
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const attempts = parseInt(sessionStorage.getItem('_chunkReload') ?? '0', 10);
  if (attempts < 2) {
    sessionStorage.setItem('_chunkReload', String(attempts + 1));
    window.location.reload();
  }
});


if (!CLERK_PUBLISHABLE_KEY) {
  console.error("Missing VITE_CLERK_PUBLISHABLE_KEY environment variable");
}

if (!CONVEX_URL) {
  console.error("Missing VITE_CONVEX_URL environment variable");
}

const convex = new ConvexReactClient(CONVEX_URL);

// Dynamic ClerkProvider wrapper that responds to language changes
function DynamicClerkProvider({ children }: { children: React.ReactNode }) {
  const { i18n: i18nInstance } = useTranslation();
  const locale = i18nInstance.language === "de" ? deDE : undefined;

  return (
    <ClerkProvider 
      publishableKey={CLERK_PUBLISHABLE_KEY}
      localization={locale}
    >
      {children}
    </ClerkProvider>
  );
}

// Ensure we only create one root instance across HMR reloads
const rootElement = document.getElementById("root")!;

const appTree = (
  <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
    <I18nextProvider i18n={i18n}>
      <DynamicClerkProvider>
        <SessionGuard>
          <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
            <App />
          </ConvexProviderWithClerk>
        </SessionGuard>
      </DynamicClerkProvider>
    </I18nextProvider>
  </Suspense>
);

// Store root in a way that survives HMR.
//
// The production build injects prerendered landing HTML into index.html.
// vercel.json then serves that same file for every SPA route. The client tree
// does not match that markup: `/` hydrates Home (lazy, language select, Clerk)
// against LandingSsg, and every other route hydrates Sign-in/Dashboard against
// the landing page. React reports that as minified error #418.
// Keep the prerendered HTML for the first paint and crawlers, then mount the
// SPA with createRoot instead of hydrating a mismatched tree.
if (!(window as any).__react_root__) {
  if (rootElement.hasAttribute("data-prerendered") || rootElement.childNodes.length > 0) {
    rootElement.replaceChildren();
    rootElement.removeAttribute("data-prerendered");
  }
  (window as any).__react_root__ = createRoot(rootElement);
}

(window as any).__react_root__.render(appTree);
