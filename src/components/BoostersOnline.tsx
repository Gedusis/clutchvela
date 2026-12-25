import { useEffect, useState } from "react";
import { useLocale } from "@/i18n/LocaleContext";

import { watchPresence } from "@/lib/boosterPresence";
export function useBoostersOnline(){
  const [count,setCount]=useState<number|null>(null);
  useEffect(()=>import.meta.env.MODE === "public-preview" ? undefined : watchPresence(setCount),[]);
  return count;
}
interface Props {
  className?: string;
  variant?: "pill" | "inline";
}

export const BoostersOnline = ({ className = "", variant = "pill" }: Props) => {
  const count = useBoostersOnline();
  const { t } = useLocale();

  if(import.meta.env.MODE === "public-preview")return <span className={className}>{t("experience.closed")}</span>;
  if(typeof count!=='number'||!Number.isInteger(count)||count<=0)return <span className={`booster-idle ${className}`}><span aria-hidden="true"/>{t('boostersOnline.ordersOpen')}</span>;

  if (variant === "inline") {
    return (
      <span className={className}>
        <span className="relative inline-flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
        </span>{" "}
        <strong className="font-bold text-foreground">{count ?? "—"}</strong> {t("boostersOnline.suffix")}
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success ${className}`}>
      <span className="relative inline-flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
      </span>
      {count ?? "—"} {t("boostersOnline.suffix")}
    </div>
  );
};
