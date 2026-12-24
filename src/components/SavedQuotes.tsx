import { useEffect, useState } from "react";
import { Check, ArrowRight, ChevronDown } from "@/components/icons/ClutchIcon";
import { Link, useLocation } from "react-router-dom";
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
function Bookmark(){
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
    <path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5z"/>
  </svg>;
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
        {saved === query ? <Check size={18} aria-hidden="true"/> : <Bookmark/>}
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
export function SavedQuotes({compact=false}:{compact?:boolean}) {
  const {hash}=useLocation();
  const { user } = useAuth();
  const { t, language } = useLocale();
  const owner = user?.id || "guest";
  const [open, setOpen] = useState(() => hash === "#saved-quotes");
  useEffect(()=>{ if(hash==="#saved-quotes") setOpen(true); },[hash]);
  const [removed,setRemoved]=useState<SavedQuote|null>(null);
  const [error,setError]=useState(false);
  function change(row:SavedQuote,undo=false){
    try{
      const items=read(owner).filter(item=>item.query!==row.query);
      if(undo)items.unshift(row);
      localStorage.setItem(key(owner),JSON.stringify(items.slice(0,10)));
      setRemoved(undo?null:row);setError(false);
      window.dispatchEvent(new Event('cv-quotes-changed'));
    }catch{setError(true);}
  }
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener("cv-quotes-changed", refresh);
    return () => window.removeEventListener("cv-quotes-changed", refresh);
  }, []);
  const rows = read(owner);
  if(compact) {
    if(!rows.length && hash!=="#saved-quotes") return null;
    return <details id="saved-quotes" className="boost-library" open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
      <summary><Bookmark/>{t("experience.savedQuotes")} <b>{rows.length}</b><ChevronDown size={18}/></summary>
      {open && (rows.length ? <ul>
        {rows.map(row=><li key={row.query}>
          <Link to={"/configure?"+row.query}>
            <span><strong>{row.title}</strong>
              <time dateTime={row.at}>{new Date(row.at).toLocaleDateString(language,{day:"numeric",month:"short",year:"numeric"})}</time>
            </span>
            <span className="saved-estimate">{t("experience.savedEstimate")}<b>{formatEUR(row.price)}</b></span>
            <ArrowRight size={20}/>
          </Link>
        </li>)}
      </ul> : <p>{t("experience.noSavedQuotes")}</p>)}
    </details>;
  }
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
          {removed && <div role="status" className="sm:col-span-2">{removed.title} <Button variant="outline" type="button" onClick={()=>change(removed,true)}>{t("actions.undo")}</Button></div>}
          {error && <p role="alert">{t("training.saveError")}</p>}
          {rows.length ? (
            rows.map((row) => (
              <div key={row.query} className="rounded-xl border border-border p-4">
              <Link className="block text-sm hover:underline"
                to={"/configure?" + row.query}
              >
                <b>{row.title}</b>
                <span className="mt-2 block text-xs text-muted-foreground">
                  {t("experience.savedEstimate")} {formatEUR(row.price)} ·{" "}
                  {new Date(row.at).toLocaleDateString(language)}
                </span>
              </Link>
              <Button variant="ghost" type="button" className="mt-2" onClick={()=>change(row)}>{t("actions.remove")}</Button>
              </div>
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
