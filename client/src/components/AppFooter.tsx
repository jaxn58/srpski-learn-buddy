import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function AppFooter({ className, lng }: { className?: string; lng?: "en" | "de" }) {
  const { t } = useTranslation();
  const year = new Date().getFullYear();
  const options = lng ? { lng } : undefined;

  return (
    <footer
      className={cn(
        "w-full border-t border-[color:var(--line-soft)] bg-[color:var(--nav)]",
        className
      )}
    >
      <div className="container py-8">
        <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
          <p className="max-w-2xl">{t("home.guarantee.line", options)}</p>
          <nav
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
            aria-label="Legal links"
          >
            <a
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              href="/terms#terms"
            >
              {t("footer.terms", options)}
            </a>
            <a
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              href="/terms#privacy"
            >
              {t("footer.privacy", options)}
            </a>
            <a
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              href="/terms#refunds"
            >
              {t("footer.refunds", options)}
            </a>
          </nav>

          <p className="font-semibold">{t("home.footer.copyright", { ...options, year })}</p>
        </div>
      </div>
    </footer>
  );
}

