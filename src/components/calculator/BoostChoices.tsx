import type { CSSProperties } from 'react';
import { type GameId, type Rank, type ServiceType } from '@/data/pricing';
import { ArrowRight, Check } from '@/components/icons/ClutchIcon';
import { PremierRating, premierRatingColor } from '../sections/PremierRating';
import { rankName } from './RankTierPicker';
import immortal from '@/assets/ranks/valorant/immortal-3.png';
import eagle from '@/assets/ranks/cs2-real/16.png';

export type BoostService = Exclude<ServiceType, 'leveling'>;
const scenes = {
  valorant: { rank:'ascent-spawn', placement:'ascent-market', wins:'ascent-b', coaching:'ascent-mid' },
  cs2: { rank:'mirage', placement:'nuke', wins:'inferno', coaching:'overpass', wingman:'vertigo', map:'dust2', faceit:'ancient' },
} satisfies Record<GameId, Partial<Record<BoostService, string>>>;

function Insignia({game, service}: {game:GameId; service:BoostService}) {
  const val = game === 'valorant';
  if (val && service === 'rank') return <img className="service-medal" src={immortal} width="52" height="52" alt="" />;
  if (service === 'wingman') return <img className="service-medal" src={eagle} width="90" height="42" alt="" />;
  return <svg viewBox="0 0 80 48" className="service-medal" fill="currentColor" aria-hidden="true">
    {service === 'rank' && <>
      <path d="M13 8H78L68 40H3Z" fill="var(--cv-surface)" stroke="currentColor"/>
      <path d="M14 8h5L9 40H4zm8 0h2L14 40h-2z"/>
      <path d="m27 30 12-12 5 5 9-9h-5l2-3h12l-3 12-3 1 1-6-14 14-5-5-7 7z" fill="var(--cv-text)"/>
      <path d="M59 35h8l-1 2h-8z"/>
    </>}
    {service === 'placement' && <>
      {val ? <g stroke="currentColor" strokeWidth="2" fill="var(--cv-surface)">
        <path d="M40 3 65 44H15Z"/><path d="m24 20-12 20m44-20 12 20M29 40h22"/>
      </g> : <g transform="skewX(-12)">
        <rect x="14" y="9" width="62" height="30" fill="var(--cv-surface)" stroke="currentColor"/>
        <path d="M16 9h5v30h-5zm7 0h2v30h-2zm41 25h9v2h-9z"/>
      </g>}
      <path d="M34 22c0-7 12-7 12 0 0 4-6 4-6 8m0 4v.5" stroke="var(--cv-text)" fill="none" strokeWidth="3.5"/>
    </>}
    {service === 'wins' && (val ? <>
      <path d="M5 10h14l21 24 11-13h12L40 46zm22 0h12l7 8-6 7zm28 0h20l-7 7H49z"/>
      <path d="M12 26h8l12 14H24zm48 0h8L56 40h-8z" fill="var(--cv-text)"/>
    </> : <>
      <path d="m40 4 5 13 14 1-11 9 3 14-11-8-11 8 3-14-11-9 14-1z"/>
      <path d="m5 14 13 3 9 8-18-4zm70 0-13 3-9 8 18-4zM12 25l14 3-1 6-7-3zm56 0-14 3 1 6 7-3z" fill="var(--cv-text)"/>
    </>)}
    {service === 'map' && <>
      <path d="M17 7h46v25L40 45 17 32Z" fill="var(--cv-surface)" stroke="currentColor" strokeWidth="2"/>
      <path d="m30 30 7-18h6l7 18h-5l-1-4h-8l-1 4zm7-8h6l-3-7z" fillRule="evenodd"/>
    </>}
    {service === 'faceit' && <path d="M7 25h35L67 5v38z"/>}
    {service === 'coaching' && <g transform={val ? undefined : 'translate(80 0) scale(-1 1)'} fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="currentColor" d="M23 37q23 3 22-12t18-14m-7-6 8 6-7 7"/>
      <g stroke="var(--cv-text)"><circle cx="17" cy="36" r="5"/><path d="m23 9 9 9m0-9-9 9m33 13 8 8m0-8-8 8"/></g>
    </g>}
  </svg>;
}

export function ServiceArt({game, service}: {game:GameId; service:BoostService}) {
  const maps: Partial<Record<BoostService,string>> = scenes[game];
  return <span className="service-art" data-service={service}>
    <img className="service-scene" loading="lazy" src={`/maps/${game}/${maps[service]}.jpg`} alt="" />
    <Insignia game={game} service={service}/>
    <Check size={16} className="service-check" />
  </span>;
}

type RouteProps = {from:Rank;to:Rank} | {from:number;to:number;language:string};
export function QuickRoute(props:RouteProps & {selected:boolean;onChoose:()=>void}) {
  const names = 'language' in props
    ? [props.from.toLocaleString(props.language), props.to.toLocaleString(props.language)]
    : [rankName(props.from), rankName(props.to)];
  const color = typeof props.to === 'number' ? premierRatingColor(props.to) : props.to.color;
  const endpoint = (rank:Rank|number, index:number) => typeof rank === 'number'
    ? <PremierRating rating={rank} language={'language' in props ? props.language : undefined}/>
    : <span className="route-end" data-wide={!rank.tier}>
        <img src={rank.image} width="38" height="38" alt="" />
        <span>{names[index]}</span>
      </span>;
  return <button type="button" aria-label={names.join(' → ')} aria-pressed={props.selected}
    onClick={props.onChoose} style={{'--route-color':color} as CSSProperties}>
    {endpoint(props.from,0)}
    <ArrowRight size={20} aria-hidden="true"/>
    {endpoint(props.to,1)}
  </button>;
}
