import { SignUp, useAuth as useClerkAuth } from "@clerk/clerk-react";
import { FlagMark } from "@/components/illustrations/FlagMark";
import { Link, useLocation } from "wouter";
import { AppFooter } from "@/components/AppFooter";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  type SessionPreference,
  getSessionPreference,
  setSessionPreference,
} from "@/lib/sessionPreference";

const DEFAULT_REDIRECT = "/";

export default function SignUpPage() {
  const { t } = useTranslation();
  const LEARNING_LANGUAGE_STORAGE_KEY = "learning-language";
  const [learningLanguage, setLearningLanguage] = useState<"en" | "de" | null>(null);
  const [preference, setPreference] = useState<SessionPreference>(getSessionPreference);
  const [, setLocation] = useLocation();
  const { isLoaded, isSignedIn } = useClerkAuth();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(LEARNING_LANGUAGE_STORAGE_KEY);
      if (stored === "en" || stored === "de") setLearningLanguage(stored);
    } catch {
      // ignore
    }
  }, []);

  const chooseLearningLanguage = (next: "en" | "de") => {
    setLearningLanguage(next);
    try {
      localStorage.setItem(LEARNING_LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handlePreferenceChange = (value: string) => {
    const pref = value as SessionPreference;
    setPreference(pref);
    setSessionPreference(pref);
  };

  const redirectUrl = (() => {
    const params = new URLSearchParams(window.location.search);
    const candidate = (params.get("redirect_url") || "").trim();
    if (!candidate) return DEFAULT_REDIRECT;
    // Prevent open redirects.
    if (!candidate.startsWith("/")) return DEFAULT_REDIRECT;
    if (candidate.startsWith("//")) return DEFAULT_REDIRECT;
    if (candidate.includes("://")) return DEFAULT_REDIRECT;
    return candidate;
  })();

  // Defensive SPA-Redirect: sobald Clerk den User als angemeldet meldet,
  // navigieren wir selbst via wouter zur Ziel-URL. Das ist unabhaengig davon,
  // ob Clerks internes Post-Sign-Up-Redirect (fallbackRedirectUrl) zieht,
  // vermeidet den beforeunload-Dialog eines Full-Page-Reloads und laesst
  // die Landingpage im SPA-Zustand weiterlaufen.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    setLocation(redirectUrl);
  }, [isLoaded, isSignedIn, redirectUrl, setLocation]);

  return (
    <div className="min-h-screen bg-[color:var(--bg)] text-[color:var(--ink)] flex flex-col">
      {/* Header */}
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

      {/* Sign Up Form */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          {!learningLanguage ? (
            <Card className="border border-[color:var(--line-soft)] shadow-none">
              <CardHeader>
                <CardTitle className="text-lg">{t("home.learningLanguage.title")}</CardTitle>
                <CardDescription>{t("home.learningLanguage.hint")}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0 flex flex-col items-center gap-3">
                <RadioGroup
                  value={learningLanguage ?? ""}
                  onValueChange={(value) => {
                    if (value !== "en" && value !== "de") return;
                    chooseLearningLanguage(value);
                  }}
                  className="grid w-full gap-3 sm:grid-cols-2"
                  aria-describedby="learning-language-note"
                >
                  <div className="relative">
                    <RadioGroupItem value="de" id="learning-language-de" className="peer sr-only" />
                    <Label
                      htmlFor="learning-language-de"
                      className="flex min-h-11 items-center justify-center rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] px-4 py-4 text-sm font-semibold shadow-none transition-colors hover:bg-[color:var(--bg)] peer-data-[state=checked]:border-[color:var(--blue)] peer-data-[state=checked]:bg-[color:var(--blue-soft)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--blue)] cursor-pointer select-none"
                    >
                      {t("home.learningLanguage.option.de")}
                    </Label>
                  </div>

                  <div className="relative">
                    <RadioGroupItem value="en" id="learning-language-en" className="peer sr-only" />
                    <Label
                      htmlFor="learning-language-en"
                      className="flex min-h-11 items-center justify-center rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] px-4 py-4 text-sm font-semibold shadow-none transition-colors hover:bg-[color:var(--bg)] peer-data-[state=checked]:border-[color:var(--blue)] peer-data-[state=checked]:bg-[color:var(--blue-soft)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--blue)] cursor-pointer select-none"
                    >
                      {t("home.learningLanguage.option.en")}
                    </Label>
                  </div>
                </RadioGroup>

                <div id="learning-language-note" className="text-xs text-muted-foreground text-center">
                  {t("home.learningLanguage.note")}
                </div>
              </CardContent>
            </Card>
          ) : null}

          {learningLanguage ? (
            <>
              <SignUp
                routing="virtual"
                signInUrl={`/sign-in?redirect_url=${encodeURIComponent(redirectUrl)}`}
                fallbackRedirectUrl={redirectUrl}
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
            </>
          ) : null}
        </div>
      </div>

      <AppFooter />
    </div>
  );
}
