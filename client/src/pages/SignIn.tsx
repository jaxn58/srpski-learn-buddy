import { SignIn, useAuth as useClerkAuth } from "@clerk/clerk-react";
import { FlagMark } from "@/components/illustrations/FlagMark";
import { Link, useLocation } from "wouter";
import { AppFooter } from "@/components/AppFooter";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  type SessionPreference,
  getSessionPreference,
  setSessionPreference,
} from "@/lib/sessionPreference";

const DEFAULT_REDIRECT = "/";

export default function SignInPage() {
  const { t } = useTranslation();
  const [preference, setPreference] = useState<SessionPreference>(getSessionPreference);
  const [, setLocation] = useLocation();
  const { isLoaded, isSignedIn } = useClerkAuth();

  const redirectUrl = (() => {
    const params = new URLSearchParams(window.location.search);
    const candidate = (params.get("redirect_url") || "").trim();
    if (!candidate) return DEFAULT_REDIRECT;
    if (!candidate.startsWith("/")) return DEFAULT_REDIRECT;
    if (candidate.startsWith("//")) return DEFAULT_REDIRECT;
    if (candidate.includes("://")) return DEFAULT_REDIRECT;
    return candidate;
  })();

  // Defensive SPA-Redirect: sobald Clerk den User als angemeldet meldet,
  // navigieren wir selbst via wouter zur Ziel-URL. Das ist unabhaengig davon,
  // ob Clerks internes Post-Sign-In-Redirect (fallbackRedirectUrl) zieht,
  // vermeidet den beforeunload-Dialog eines Full-Page-Reloads und laesst
  // die Landingpage im SPA-Zustand weiterlaufen.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    setLocation(redirectUrl);
  }, [isLoaded, isSignedIn, redirectUrl, setLocation]);

  const handlePreferenceChange = (value: string) => {
    const pref = value as SessionPreference;
    setPreference(pref);
    setSessionPreference(pref);
  };

  return (
    <div className="min-h-screen bg-[color:var(--bg)] text-[color:var(--ink)] flex flex-col">
      <header className="w-full border-b border-[color:var(--line-soft)] bg-[color:var(--paper)]">
        <div className="container py-6">
          <div className="flex items-center justify-between">
            <Link href="/">
              <div className="flex items-center gap-2 cursor-pointer">
                <FlagMark className="h-10 w-10" title="Serbian AI Tutor" />
                <h1 className="font-heading text-2xl font-bold text-[color:var(--ink)]">
                  {t("app.title")}
                </h1>
              </div>
            </Link>
          </div>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <SignIn
            routing="virtual"
            fallbackRedirectUrl={redirectUrl}
            signUpUrl={`/sign-up?redirect_url=${encodeURIComponent(redirectUrl)}`}
            appearance={{
              elements: {
                rootBox: "mx-auto",
                cardBox: "!shadow-none border border-[color:var(--line-soft)]",
                card: "!shadow-none",
                headerTitle: "text-2xl font-bold",
                headerSubtitle: "text-muted-foreground",
                formButtonPrimary: {
                  backgroundColor: "var(--red-button)",
                  color: "#FFFFFF",
                },
                footerActionLink: "text-primary hover:text-primary/90",
              },
            }}
          />

          <div className="rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] p-4 shadow-none space-y-3">
            <p className="text-sm font-medium leading-none">
              {t("session.preference.label")}
            </p>
            <RadioGroup
              value={preference}
              onValueChange={handlePreferenceChange}
              className="space-y-2"
            >
              <div className="flex items-start space-x-3">
                <RadioGroupItem value="permanent" id="sp-permanent" className="mt-0.5" />
                <Label htmlFor="sp-permanent" className="font-normal leading-snug cursor-pointer">
                  {t("session.preference.permanent")}
                </Label>
              </div>
              <div className="flex items-start space-x-3">
                <RadioGroupItem value="week" id="sp-week" className="mt-0.5" />
                <Label htmlFor="sp-week" className="font-normal leading-snug cursor-pointer">
                  {t("session.preference.week")}
                </Label>
              </div>
              <div className="flex items-start space-x-3">
                <RadioGroupItem value="browser-close" id="sp-browser-close" className="mt-0.5" />
                <Label htmlFor="sp-browser-close" className="font-normal leading-snug cursor-pointer">
                  {t("session.preference.browserClose")}
                </Label>
              </div>
            </RadioGroup>
            <p className="text-sm text-muted-foreground">
              {t("session.preference.hint")}
            </p>
          </div>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}
