import { ArrowUpRight, BadgeCheck, Expand, Flag } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useLocale } from "@/i18n/LocaleContext";
import type { Tables } from "@/integrations/supabase/types";
import type { Stats } from "@/hooks/useTeamStats";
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
      <button type="button" className="group min-w-0 overflow-hidden rounded-xl border border-border bg-background text-left transition-colors duration-200 hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none">
        <img src={rankHistory} width={1062} height={511} alt={t("experience.teamHistoryAlt")} className="block h-auto w-full"/>
        <span className="flex min-h-11 items-center justify-between gap-2 px-4 py-2 text-sm font-semibold">
          {t("experience.teamHistory")}<Expand aria-hidden className="size-4 shrink-0 text-muted-foreground group-hover:text-accent"/>
        </span>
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
  return <article className={"grid min-w-0 items-center gap-6 rounded-2xl border border-border bg-gradient-to-br from-card to-card/50 p-4 [overflow-wrap:anywhere] sm:p-7 "+
    (spotlight ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10" : "")}>
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
        <span className="inline-flex items-center gap-1.5 text-success"><BadgeCheck className="size-4" aria-hidden/>{t("boosterProfile.verifiedBadge")}</span>
        {stats?.regions.map(region=><span key={region} className="inline-flex items-center gap-1.5">
          <Flag aria-hidden className="size-4 fill-current text-accent"/>{region}
          <span className="font-normal text-muted-foreground">{t("experience.team"+region)}</span>
        </span>)}
      </div>
      <div className="mt-5 flex items-center gap-4">
        {spotlight ? <img src="/ranks/valorant/radiant.png" alt="" className="size-14 shrink-0 object-contain sm:size-20"/> :
          member.avatar_url ? <img src={member.avatar_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-14 shrink-0 rounded-full object-cover"/> :
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-secondary text-xl font-bold">{member.display_name.slice(0,1).toUpperCase()}</span>}
        <div className="min-w-0">
          <Title className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {detail ? games?.join(" · ") : <Link className="rounded transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-ring" to={to}>{member.display_name}</Link>}
          </Title>
          <p className="mt-1 text-sm text-muted-foreground">{[!detail && games?.join(" · "),member.languages?.join(" · ")].filter(Boolean).join(" / ")}</p>
        </div>
      </div>
      <dl className={"mt-6 grid gap-4 border-t border-border pt-5 "+(spotlight?"grid-cols-2 sm:grid-cols-3":"grid-cols-2")}>
        <div><dt className="text-sm text-muted-foreground">{t("experience.teamPeak")}</dt>
          <dd className="mt-1 text-lg font-bold">{spotlight?"Radiant":member.peak_rank || "—"}</dd>
          {spotlight && <dd className="text-sm font-semibold text-accent">445 RR · #123</dd>}
        </div>
        {spotlight && <div><dt className="text-sm text-muted-foreground">{t("experience.teamCareer")}</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">700+</dd></div>}
        <div className={spotlight?"col-span-2 sm:col-span-1":""}><dt className="text-sm text-muted-foreground">{t("experience.teamOrders")}</dt>
          <dd className="mt-1 text-2xl font-extrabold tabular-nums">{total==null?"—":Number(total).toLocaleString(language)}</dd>
        </div>
      </dl>
      {!detail && member.bio && <p className="mt-4 leading-relaxed text-muted-foreground">{member.bio}</p>}
      {!detail && !!member.specialties?.length && <p className="mt-3 text-sm">{member.specialties.map(value=>t("finish."+value)).join(" · ")}</p>}
      {(!detail || spotlight) && <div className="mt-6 flex flex-wrap gap-3">
        {!detail && <Button asChild className="h-auto min-h-11 whitespace-normal"><Link to={to}>{t("experience.teamProfile")}</Link></Button>}
        {spotlight && <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal">
          <a href={tracker} target="_blank" rel="noopener noreferrer">{t("experience.teamTracker")}<ArrowUpRight aria-hidden/></a>
        </Button>}
      </div>}
    </div>
    {spotlight && <RankHistory/>}
  </article>;
}
