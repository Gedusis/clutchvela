import {ArrowRight} from '@/components/icons/ClutchIcon';
import { useId, useRef, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import type { Rank } from "@/data/pricing";
import { useLocale } from "@/i18n/LocaleContext";
import "./rank-tier-picker.css";

type Entry = { rank: Rank; index: number; division: string };
export type RankFamily = { name: string; entries: Entry[] };
export const rankName = (rank: Rank) => [rank.name, rank.tier].filter(Boolean).join(" ");
const isCSRank = (rank: Rank) => !rank.tier && rank.name !== "Radiant";

/** Group existing ladder entries without changing their order or price indices. */
export function rankFamilies(ranks: Rank[]): RankFamily[] {
  const families: RankFamily[] = [];
  ranks.forEach((rank, index) => {
    let name = rank.name, division = rank.tier || rank.name;
    if (!rank.tier) {
      if (name.startsWith("Silver ")) { division = name.slice(7); name = "Silver"; }
      else if (name.startsWith("Gold Nova ")) { division = name.slice(10); name = "Gold Nova"; }
      else if (name.includes("Master Guardian")) {
        division = name === "Distinguished Master Guardian" ? "DMG" : name.replace("Master Guardian ", ""); name = "Master Guardian";
      } else if (name.startsWith("Legendary Eagle")) { division = name.endsWith("Master") ? "Master" : "Eagle"; name = "Legendary Eagle"; }
      else if (name === "Supreme Master First Class") name = "Supreme";
    }
    let family = families.find(group => group.name === name);
    if (!family) { family = { name, entries: [] }; families.push(family); }
    family.entries.push({ rank, index, division });
  });
  return families;
}

export function RankTierPicker({ ranks, value, onChange, disabledBefore = -1, label }: {
  ranks: Rank[]; value: number; onChange: (index: number) => void; disabledBefore?: number; label: string;
}) {
  const { t } = useLocale();
  const uid = useId(), ref = useRef<HTMLFieldSetElement>(null);
  const families = rankFamilies(ranks);
  const selected = ranks[value] || ranks[0];
  const familyIndex = Math.max(0, families.findIndex(group => group.entries.some(entry => entry.index === value)));
  const active = families[familyIndex];
  const desired = disabledBefore >= 0;
  const hint = t("calculator.higherRankHint");
  const keyMove = (event: KeyboardEvent, options: number[], current: number, attribute: string, select: (next: number) => void) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !options.length) return;
    const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 0;
    if (!direction && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next = event.key === "Home" ? options[0] : event.key === "End" ? options[options.length - 1] : options[(Math.max(0, options.indexOf(current)) + direction + options.length) % options.length];
    select(next);
    ref.current?.querySelector<HTMLButtonElement>(`[${attribute}="${next}"]`)?.focus();
  };
  const selectFamily = (index: number) => {
    const entries = families[index].entries.filter(entry => entry.index > disabledBefore);
    if (entries.length && index !== familyIndex) onChange(entries[0].index);
  };
  const enabledFamilies = families.flatMap((group, index) => group.entries.some(entry => entry.index > disabledBefore) ? [index] : []);
  const enabledDivisions = active.entries.filter(entry => entry.index > disabledBefore).map(entry => entry.index);
  return <fieldset ref={ref} className="rank-selector" data-rank-kind={desired ? "desired" : "current"}>
    <legend>{label}</legend>
    <div className="rank-selected-preview">
      {selected.image && <img src={selected.image} alt="" width={64} height={56} loading="lazy" className={isCSRank(selected) ? "is-cs-rank" : ""}/>}
      <div><strong>{rankName(selected)}</strong><span><Check size={12} aria-hidden="true"/>{t("calculator.selected")}</span></div>
    </div>
    <div className="rank-tier-grid" role="radiogroup" aria-label={`${label} · ${t("rankPicker.tier")}`}>
      {families.map((group, index) => {
        const checked = index === familyIndex;
        const disabled = !enabledFamilies.includes(index);
        const icon = checked ? selected.image : group.entries[0].rank.image;
        return <button key={group.name} type="button" role="radio" aria-checked={checked} aria-label={group.name} disabled={disabled}
          title={disabled ? hint : group.name} aria-describedby={disabled ? uid + "-hint" : undefined}
          tabIndex={index === (enabledFamilies.includes(familyIndex) ? familyIndex : enabledFamilies[0]) ? 0 : -1}
          data-rank-tier={index} data-selected={checked} onClick={() => selectFamily(index)}
          onKeyDown={event => keyMove(event, enabledFamilies, index, "data-rank-tier", selectFamily)}>
          {icon && <img src={icon} alt="" width={48} height={44} loading="lazy" className={isCSRank(group.entries[0].rank) ? "is-cs-rank" : ""}/>}
          <span>{group.name}</span>{checked && <Check className="rank-tier-check" size={12} aria-hidden="true"/>}
        </button>;
      })}
    </div>
    {active.entries.length > 1 ? <div className="rank-division-control">
      <span>{t("rankPicker.division")}</span>
      <div role="radiogroup" aria-label={`${label} · ${t("rankPicker.division")}`}>
        {active.entries.map(({ rank, index, division }) => <button key={rank.id} type="button" role="radio" aria-checked={index === value} aria-label={rankName(rank)}
          disabled={index <= disabledBefore} title={index <= disabledBefore ? hint : rankName(rank)} aria-describedby={index <= disabledBefore ? uid + "-hint" : undefined}
          tabIndex={index === (enabledDivisions.includes(value) ? value : enabledDivisions[0]) ? 0 : -1}
          data-rank-division={index} onClick={() => onChange(index)} onKeyDown={event => keyMove(event, enabledDivisions, index, "data-rank-division", onChange)}>
          {division}{index === value && <Check size={12} aria-hidden="true"/>}
        </button>)}
      </div>
    </div> : <p className="rank-single-choice"><Check size={14} aria-hidden="true"/>{t("calculator.selected")}: {rankName(selected)}</p>}
    {desired && <p id={uid + "-hint"} className="rank-disabled-hint">{hint}</p>}
  </fieldset>;
}

export function RankRangeSummary({from,to,divisions}:{from:Rank;to:Rank;divisions:number}) {
  const {t}=useLocale();
  return <><div className="rank-summary-path"><div>{from.image&&<img src={from.image} alt="" width={84} height={38} loading="lazy" className={isCSRank(from)?"is-cs-rank":""}/>}<span>{rankName(from)}</span></div><ArrowRight size={24}/><div>{to.image&&<img src={to.image} alt="" width={84} height={38} loading="lazy" className={isCSRank(to)?"is-cs-rank":""}/>}<span>{rankName(to)}</span></div></div><p className="rank-distance">{t(divisions===1?"rankPicker.oneDivision":"rankPicker.divisions",{count:Math.max(0,divisions)})}</p></>;
}
