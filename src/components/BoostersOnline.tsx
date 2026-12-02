import { useEffect, useState } from "react";
import { useLocale } from "@/i18n/LocaleContext";

/**
 * Returns a stable "boosters online" count that updates every few hours.
 * Range: 35–56. Deterministic per 3-hour bucket so SSR/CSR match and the
 * value doesn't flicker on every render.
 */
export function useBoostersOnline() {
  const computeCount = () => {
    const bucket = Math.floor(Date.now() / (3 * 60 * 60 * 1000)); // 3h buckets
    // Simple LCG seeded by the bucket — stable for that 3h window.
    const seeded = (bucket * 9301 + 49297) % 233280;
    const rand = seeded / 233280;
    return 35 + Math.floor(rand * 22); // 35..56
  };

  const [count, setCount] = useState<number>(computeCount);

  useEffect(() => {
    const tick = () => setCount(computeCount());
    // Re-check every 5 minutes; the bucket changes every 3 hours.
    const id = window.setInterval(tick, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  return count;
}

interface Props {
  className?: string;
  variant?: "pill" | "inline";
}

export const BoostersOnline = ({ className = "", variant = "pill" }: Props) => {
  const count = useBoostersOnline();
  const { t } = useLocale();

  if (variant === "inline") {
    return (
      <span className={className}>
        <span className="relative inline-flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
        </span>{" "}
        <strong className="font-bold text-foreground">{count}</strong> {t("boostersOnline.suffix")}
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success ${className}`}>
      <span className="relative inline-flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
      </span>
      {count} {t("boostersOnline.suffix")}
    </div>
  );
};