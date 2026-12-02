import { useEffect, useState } from "react";
import { Sparkles, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLocale } from "@/i18n/LocaleContext";

/** A horizontally-scrolling strip of recent boosts, mixing real (anonymized)
 *  completed orders with a few generated samples so it always feels alive. */
interface TickerItem {
  id: string;
  game: string;
  fromRank: string;
  toRank: string;
  whenMin: number | null; // null => "just now" style not applicable, use whenIso instead
  whenIso?: string;
}

const SAMPLE: TickerItem[] = [
  { id: "s1", game: "valorant", fromRank: "Gold II",     toRank: "Platinum I",  whenMin: 0 },
  { id: "s2", game: "cs2",      fromRank: "8,200 Premier", toRank: "12,000 Premier", whenMin: 2 },
  { id: "s3", game: "valorant", fromRank: "Diamond III", toRank: "Ascendant I", whenMin: 5 },
  { id: "s4", game: "cs2",      fromRank: "Silver II",   toRank: "Gold Nova",   whenMin: 8 },
  { id: "s5", game: "valorant", fromRank: "Iron III",    toRank: "Bronze III",  whenMin: 11 },
  { id: "s6", game: "valorant", fromRank: "Immortal I",  toRank: "Immortal III",whenMin: 17 },
  { id: "s7", game: "cs2",      fromRank: "15,000 Premier",toRank: "20,000 Premier",whenMin: 23 },
];

export const LiveOrderTicker = () => {
  const { t } = useLocale();
  const [items, setItems] = useState<TickerItem[]>(SAMPLE);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, game, from_rank, to_rank, updated_at, status")
        .in("status", ["completed", "in_progress"])
        .order("updated_at", { ascending: false })
        .limit(8);
      if (!mounted || !data || data.length === 0) return;
      const real: TickerItem[] = data.map((o) => ({
        id: o.id,
        game: o.game,
        fromRank: o.from_rank,
        toRank: o.to_rank,
        whenMin: null,
        whenIso: o.updated_at as string,
      }));
      // Interleave real + sample so we always have enough to scroll.
      setItems([...real, ...SAMPLE].slice(0, 12));
    })();
    return () => { mounted = false; };
  }, []);

  const relativeLabel = (it: TickerItem) => {
    if (it.whenIso) {
      const diff = Date.now() - new Date(it.whenIso).getTime();
      const m = Math.max(1, Math.floor(diff / 60000));
      if (m < 60) return `${m} ${t("ticker.minAgo")}`;
      const h = Math.floor(m / 60);
      if (h < 24) return `${h}${t("ticker.hAgo")}`;
      return `${Math.floor(h / 24)}${t("ticker.dAgo")}`;
    }
    const m = it.whenMin ?? 0;
    if (m === 0) return t("ticker.justNow");
    return `${m} ${t("ticker.minAgo")}`;
  };

  // Duplicate items so the marquee loops seamlessly.
  const loop = [...items, ...items];

  return (
    <section aria-label={t("ticker.ariaLabel")} className="border-y border-border/50 bg-card/40 py-3 overflow-hidden">
      <div className="flex items-center gap-3 container">
        <div className="hidden shrink-0 items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-success sm:inline-flex">
          <span className="relative inline-flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
          </span>
          {t("ticker.live")}
        </div>
        <div className="relative flex-1 overflow-hidden">
          <div className="flex w-max gap-8 animate-[ticker_40s_linear_infinite]">
            {loop.map((it, idx) => (
              <div key={`${it.id}-${idx}`} className="flex shrink-0 items-center gap-2 text-xs sm:text-sm">
                {idx % 3 === 0 ? (
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5 text-primary-glow" />
                )}
                <span className="font-semibold uppercase text-muted-foreground">{it.game}</span>
                <span className="text-foreground/90">{it.fromRank}</span>
                <span className="text-muted-foreground">→</span>
                <span className="font-bold text-accent">{it.toRank}</span>
                <span className="text-muted-foreground">· {relativeLabel(it)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <style>{`
        @keyframes ticker {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  );
};
