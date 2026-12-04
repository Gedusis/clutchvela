import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { formatEUR } from "@/data/pricing";
type SavedQuote = { query: string; title: string; price: number; at: string };
const key = (owner: string) => "cv-saved-quotes:" + owner;
function read(owner: string): SavedQuote[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key(owner)) || "[]");
    return Array.isArray(rows)
      ? rows
          .filter(
            (row) =>
              typeof row.query === "string" &&
              typeof row.title === "string" &&
              Number.isFinite(row.price) &&
              row.price >= 0 &&
              typeof row.at === "string" &&
              Number.isFinite(Date.parse(row.at)),
          )
          .slice(0, 10)
      : [];
  } catch {
    return [];
  }
}
export function SaveQuote({
  query,
  title,
  price,
}: {
  query: string;
  title: string;
  price: number;
}) {
  const { user } = useAuth();
  const { t } = useLocale();
  const [saved, setSaved] = useState("");
  const [failed, setFailed] = useState(false);
  const owner = user?.id || "guest";
  function save() {
    try {
      const rows = read(owner).filter((row) => row.query !== query);
      localStorage.setItem(
        key(owner),
        JSON.stringify(
          [
            { query, title, price, at: new Date().toISOString() },
            ...rows,
          ].slice(0, 10),
        ),
      );
      setSaved(query);
      setFailed(false);
      window.dispatchEvent(new Event("cv-quotes-changed"));
    } catch {
      setFailed(true);
    }
  }
  return (
    <div>
      <Button
        variant="outline"
        type="button"
        className="mt-3 w-full"
        onClick={save}
      >
        {t(saved === query ? "experience.quoteSaved" : "experience.saveQuote")}
      </Button>
      {failed && (
        <p role="alert" className="mt-2 text-xs text-muted-foreground">
          {t("training.saveError")}
        </p>
      )}
    </div>
  );
}
export function SavedQuotes() {
  const { user } = useAuth();
  const { t, language } = useLocale();
  const owner = user?.id || "guest";
  const [open, setOpen] = useState(() => location.hash === "#saved-quotes");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener("cv-quotes-changed", refresh);
    return () => window.removeEventListener("cv-quotes-changed", refresh);
  }, []);
  const rows = read(owner);
  return (
    <details
      id="saved-quotes"
      open={open}
      className="my-6 rounded-2xl border border-border bg-card/60 p-5"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        {t("experience.savedQuotes")}
      </summary>
      {open && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {rows.length ? (
            rows.map((row) => (
              <Link
                className="rounded-xl border border-border p-4 text-sm transition hover:border-accent/50"
                key={row.query}
                to={"/configure?" + row.query}
              >
                <b>{row.title}</b>
                <span className="mt-2 block text-xs text-muted-foreground">
                  {t("experience.savedEstimate")} {formatEUR(row.price)} ·{" "}
                  {new Date(row.at).toLocaleDateString(language)}
                </span>
              </Link>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("experience.noSavedQuotes")}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
