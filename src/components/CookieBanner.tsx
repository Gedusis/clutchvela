import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Cookie } from "lucide-react";

const STORAGE_KEY = "ekb-cookie-consent";

/** Bottom-anchored cookie consent notice. Stores the choice in localStorage. */
export const CookieBanner = () => {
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
    <div className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:gap-4">
        <Cookie className="h-5 w-5 shrink-0 text-accent" />
        <p className="flex-1 text-xs text-muted-foreground sm:text-sm">
          We use essential cookies to keep you signed in and to process payments securely. Optional
          cookies help us understand how the site is used. See our{" "}
          <Link to="/privacy" className="font-bold text-accent underline-offset-2 hover:underline">Privacy Notice</Link>.
        </p>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="outline" onClick={() => decide("essential")}>Essential only</Button>
          <Button size="sm" variant="hero" onClick={() => decide("accepted")}>Accept all</Button>
        </div>
      </div>
    </div>
  );
};