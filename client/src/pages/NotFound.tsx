import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { HomeMark, NotFoundMark } from "@/components/illustrations/appMarks";
import { useLocation } from "wouter";
import { AppFooter } from "@/components/AppFooter";
import { useTranslation } from "react-i18next";

export default function NotFound() {
  const [, setLocation] = useLocation();
  const { t } = useTranslation();

  const handleGoHome = () => {
    setLocation("/");
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <div className="flex-1 flex items-center justify-center">
        <Card className="w-full max-w-lg mx-4 shadow-none border border-[color:var(--line-soft)] bg-[color:var(--paper)]">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-destructive/10 rounded-full animate-pulse" />
                <NotFoundMark className="relative h-16 w-16" />
              </div>
            </div>

            <h1 className="text-4xl font-bold text-foreground mb-2">404</h1>

            <h2 className="text-xl font-semibold text-foreground/80 mb-4">
              {t("notFound.heading")}
            </h2>

            <p className="text-muted-foreground mb-8 leading-relaxed">
              {t("notFound.desc")}
            </p>

            <div
              id="not-found-button-group"
              className="flex flex-col sm:flex-row gap-3 justify-center"
            >
              <Button onClick={handleGoHome}>
                <HomeMark className="w-4 h-4 mr-2" />
                {t("notFound.goHome")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <AppFooter />
    </div>
  );
}
