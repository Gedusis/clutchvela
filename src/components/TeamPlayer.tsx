import { ArrowRight, ArrowUpRight, BadgeCheck, Expand, History } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useLocale } from "@/i18n/LocaleContext";
import type { Tables } from "@/integrations/supabase/types";
import type { Stats } from "@/hooks/useTeamStats";
import { RatingSummary } from "@/components/ReviewStars";
import { RegionFlag } from "@/components/RegionFlag";
import rankHistory from "@/assets/team/rank-history.png";

export type TeamMember = Pick<Tables<"booster_profiles">,
  "id" | "display_name" | "avatar_url" | "main_games" | "languages" | "peak_rank" | "bio"> &
  { specialties?: string[] };

// Editorial records belong to one public profile. Display names can change or be duplicated.
const featured = "793fceab-0fa3-49de-9ec3-d37a1924641b";
const tracker = "https://tracker.gg/valorant/profile/riot/dagestan%20aim%20f%23splsh/overview?platform=pc&playlist=competitive&season=d816f426-48ea-f052-117f-9697a155b319";

export function StatsRetry({retry}:{retry:()=>void}) {
  const {t}=useLocale();
  return <p role="alert" className="mb-4 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
    {t("experience.teamUnavailable")}
    <Button className="min-h-11" variant="outline" onClick={retry}>{t("common.tryAgain")}</Button>
  </p>;
}

function RankHistory() {
  const {t}=useLocale();
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" className="group w-full min-w-0 overflow-hidden rounded-xl border border-border bg-background text-left transition-colors duration-200 hover:border-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none">
        <span className="flex min-h-12 items-center gap-2.5 border-b border-border bg-secondary/60 px-4 py-2 text-sm font-bold">
          <History aria-hidden className="size-4 text-muted-foreground"/>
          {t("experience.teamHistory")}
          <Expand aria-hidden className="ml-auto size-4 shrink-0 text-muted-foreground transition duration-200 group-hover:text-accent motion-safe:group-hover:scale-110 motion-reduce:transition-none"/>
        </span>
        <img src={rankHistory} width={1062} height={511} alt={t("experience.teamHistoryAlt")} className="block h-auto w-full transition-[filter] duration-200 group-hover:brightness-110 motion-reduce:transition-none"/>
      </button>
    </DialogTrigger>
    <DialogContent className="grid-cols-[minmax(0,1fr)] max-h-[92dvh] w-[95vw] max-w-6xl overflow-y-auto rounded-xl p-4 sm:p-6 [&>button]:right-2 [&>button]:top-2 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center">
      <DialogTitle className="pr-10">{t("experience.teamHistory")}</DialogTitle>
      <DialogDescription>{t("experience.teamHistoryAlt")}</DialogDescription>
      <div className="overflow-x-auto rounded-lg focus-visible:ring-2 focus-visible:ring-ring" tabIndex={0} role="region" aria-label={t("experience.teamHistory")}>
          <img src={rankHistory} width={1062} height={511} className="h-auto w-full min-w-[860px] max-w-none" alt={t("experience.teamHistoryAlt")}/>
      </div>
      <Button asChild variant="outline" className="min-h-11 justify-self-start">
        <a href={rankHistory} target="_blank" rel="noopener noreferrer">{t("experience.teamImage")}<ArrowUpRight aria-hidden/></a>
      </Button>
    </DialogContent>
  </Dialog>;
}

export function TeamPlayer({member, stats, detail=false, completed}:{
  member:TeamMember; stats?:Stats; detail?:boolean; completed?:number;
}) {
  const {t,language}=useLocale();
  const spotlight = member.id===featured;
  const total = stats?.completed ?? completed;
  const to = "/boosters/"+member.id;
  const games = member.main_games?.map(game=>game.toLowerCase()==="cs2"?"CS2":game.toLowerCase()==="valorant"?"Valorant":game);
  const Title = detail ? "p" : "h3";
  const riotTag = spotlight ? member.display_name.lastIndexOf("#") : -1;
  const name = riotTag > 0 ? <>{member.display_name.slice(0,riotTag)}<span className="font-semibold text-muted-foreground">{member.display_name.slice(riotTag)}</span></> : member.display_name;
  const metric = "flex min-w-0 flex-col gap-1.5";
  const value = "order-first text-xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-2xl";
  return <article className={"grid min-w-0 items-center gap-6 rounded-2xl border border-border bg-card p-5 [overflow-wrap:anywhere] sm:p-7 "+
    (spotlight ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-9" : "")}>
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <BadgeCheck aria-hidden className="size-[18px] fill-accent text-card"/>
          {t("boosterProfile.verifiedBadge")}
        </span>
        {stats?.regions.map(region=><span key={region} className="inline-flex items-center gap-2">
          <RegionFlag region={region}/>
          <span>{region}</span>
          <span className="font-normal text-muted-foreground">{t("experience.team"+region)}</span>
        </span>)}
      </div>
      <div className="mt-5 flex items-center gap-3 sm:gap-4">
        {spotlight ? <div className="grid size-16 shrink-0 place-items-center rounded-2xl border border-foreground/10 bg-gradient-to-br from-foreground/10 to-background/50 sm:size-20">
          <img src="/ranks/valorant/radiant.png" alt="" className="size-14 object-contain sm:size-[68px]"/>
        </div> : member.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-14 shrink-0 rounded-full object-cover"/> :
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-secondary text-xl font-bold">{member.display_name.slice(0,1).toUpperCase()}</span>}
        <div className="min-w-0">
          <Title className="text-xl font-extrabold leading-tight tracking-tight sm:text-[1.75rem]">
            {detail ? games?.join(" · ") : <Link className="rounded transition-colors duration-200 hover:text-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none" to={to}>{name}</Link>}
          </Title>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-muted-foreground">
            {!detail && games?.map(game=><span key={game} className="inline-flex items-center gap-1.5">
              {(game==="Valorant" || game==="CS2") && <img alt="" src={game==="Valorant"?"/games/valorant.svg":"/games/counterstrike.svg"} className="size-4 object-contain invert"/>}
              {game}
            </span>)}
            {!!member.languages?.length && <span className={!detail && games?.length?"border-l border-border pl-3":""}>{member.languages.join(" · ")}</span>}
          </div>
        </div>
      </div>
      {!detail && stats && <div className="mt-4"><RatingSummary rating={stats.rating} count={stats.review_count}/></div>}
      <dl className={"mt-5 grid grid-cols-2 gap-y-4 border-y border-border py-5 text-sm leading-snug text-muted-foreground "+
        (spotlight?"sm:grid-cols-[1fr_1fr_1.2fr]":"")}>
        <div className={metric+" pr-3"}>
          <dt>{t("experience.teamPeak")}</dt>
          <dd className={value+" text-foreground"}>{spotlight?"Radiant":member.peak_rank || "—"}</dd>
          {spotlight && <dd className="text-xs font-semibold tabular-nums text-accent">445 RR · #123</dd>}
        </div>
        {spotlight && <div className={metric+" border-l border-border pl-4 sm:px-4"}>
          <dt>{t("experience.teamCareer")}</dt>
          <dd className={value+" text-foreground"}>700+</dd>
        </div>}
        <div className={spotlight ? "col-span-2 flex items-center gap-3 border-t border-border pt-3 sm:col-span-1 sm:flex-col sm:items-start sm:gap-1.5 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" : metric+" border-l border-border pl-4"}>
          <dt>{t("experience.teamOrders")}</dt>
          <dd className={value+" text-foreground"}>{total==null?"—":Number(total).toLocaleString(language)}</dd>
        </div>
      </dl>
      {!detail && member.bio && <p className="mt-4 leading-relaxed text-muted-foreground">{member.bio}</p>}
      {!detail && !!member.specialties?.length && <p className="mt-3 text-sm">{member.specialties.map(value=>t("finish."+value)).join(" · ")}</p>}
      {(!detail || spotlight) && <div className="mt-5 flex flex-wrap gap-3">
        {!detail && <Button asChild className="group h-auto min-h-11 w-full whitespace-normal rounded-xl sm:w-auto sm:px-5">
          <Link to={to}>{t("experience.teamProfile")}<ArrowRight aria-hidden className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"/></Link>
        </Button>}
        {spotlight && <Button asChild variant="outline" className="h-auto min-h-11 w-full whitespace-normal rounded-xl bg-transparent sm:w-auto sm:px-5">
          <a href={tracker} target="_blank" rel="noopener noreferrer">{t("experience.teamTracker")}<ArrowUpRight aria-hidden/></a>
        </Button>}
      </div>}
    </div>
    {spotlight && <RankHistory/>}
  </article>;
}
