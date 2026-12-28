import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import type { Enums } from "@/integrations/supabase/types";

export type Region = Enums<"order_region">;

export function BoosterRegions({ name, regions, busy, onToggle }: {
  name: string;
  regions: Region[];
  busy: boolean;
  onToggle: (region: Region, enabled: boolean) => void;
}) {
  const { t } = useLocale();
  return <fieldset disabled={busy} aria-busy={busy} className="min-w-0">
    <legend className="mb-1.5 text-sm font-medium text-muted-foreground">
      {t("room.regions")}<span className="sr-only"> · {name}</span>
    </legend>
    <div className="flex flex-wrap gap-2">
      {(["EU", "NA"] as const).map(region => {
        const selected = regions.includes(region);
        const Icon = selected ? Check : Plus;
        return <Button key={region} type="button" variant="outline" aria-pressed={selected}
          className="min-h-11 gap-2 aria-pressed:border-accent/60 aria-pressed:bg-accent/10 aria-pressed:text-foreground"
          onClick={() => onToggle(region, !selected)}>
          <Icon aria-hidden className={selected ? "text-accent" : "text-muted-foreground"}/>{region}
        </Button>;
      })}
    </div>
  </fieldset>;
}
