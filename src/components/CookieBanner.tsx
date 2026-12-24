import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import { Cookie } from "lucide-react";

const STORAGE_KEY = "ekb-cookie-consent";

/** In normal flow so the notice cannot intercept checkout or sign-in. */
export const CookieBanner = () => {
  const {t}=useLocale();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      /* storage blocked — stay hidden */
    }
  }, []);

  const decide = (choice: "accepted" | "essential") => {
    try { localStorage.setItem(STORAGE_KEY, choice); } catch { /* ignore */ }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="border-b border-border bg-card px-3 py-2 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 md:flex-row md:items-center md:gap-4">
        <Cookie className="hidden h-5 w-5 shrink-0 text-accent md:block" />
        <p className="flex-1 text-pretty text-sm leading-snug text-muted-foreground">
          {t("cookies.text")}{" "}
          <Link to="/privacy" className="font-bold text-accent underline-offset-2 hover:underline">{t("cookies.privacyLink")}</Link>.
        </p>
        <div className="flex shrink-0 gap-2">
          <Button className="h-auto min-h-11 flex-1 whitespace-normal md:flex-auto md:whitespace-nowrap px-2 py-2 sm:px-4" variant="outline" onClick={() => decide("essential")}>{t("cookies.essentialOnly")}</Button>
          <Button className="h-auto min-h-11 flex-1 whitespace-normal md:flex-auto md:whitespace-nowrap px-2 py-2 sm:px-4" variant="outline" onClick={() => decide("accepted")}>{t("cookies.acceptAll")}</Button>
        </div>
      </div>
    </div>
  );
};
