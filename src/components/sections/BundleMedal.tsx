import { useId, type CSSProperties } from "react";
import type { Rank } from "@/data/pricing";

// Profiles follow the five tier-I emblems on their original 256px canvas.
// The other tiers and CS2 keep their own graphics.
const profiles: Record<string,string> = {
  "iron-1": "M128 2a94 94 0 0 1 94 94v63a94 94 0 0 1-188 0V96a94 94 0 0 1 94-94Z",
  "silver-1": "M128 6 214 94Q243 127 214 160L128 250 42 160Q13 127 42 94Z",
  "gold-1": "M69 5H187Q204 5 209 23L243 139Q249 161 230 176L128 252 26 176Q7 161 13 139L47 23Q52 5 69 5Z",
  "platinum-1": "M128 4Q81 4 57 42L6 128 57 214Q81 252 128 252T199 214L250 128 199 42Q175 4 128 4Z",
  "diamond-1": "M128 4 207 43Q226 52 230 73L245 143Q248 160 238 174L183 252H73L18 174Q8 160 11 143L26 73Q30 52 49 43Z",
};

const inset = (scale:number) => `translate(128 128) scale(${scale}) translate(-128 -128)`;

export function BundleMedal({rank}:{rank:Rank}) {
  const id = useId();
  const shape = profiles[rank.id];
  if (!shape) return <img src={rank.image} alt="" width={104} height={104} loading="lazy"/>;
  const plate = `#${id}-plate`;
  const paint = (name:string)=>`url(#${id}-${name})`;
  const core = rank.id==="iron-1" ? .66 : .585;
  return <svg className="bundle-medal" data-tier={rank.id} viewBox="0 0 256 256" width="112" height="112"
    style={{"--metal":rank.color} as CSSProperties} aria-hidden="true" focusable="false">
    <defs>
      <path id={id+"-plate"} d={shape}/>
      <clipPath id={id+"-inlay"}><path d={shape} transform={inset(core)}/></clipPath>
      <clipPath id={id+"-face"}><path d={shape} transform={inset(.94)}/></clipPath>
      <linearGradient id={id+"-wall"} x1="0" x2="1" y1="0" y2=".3">
        <stop stopColor="var(--metal-dark)"/><stop offset=".36" stopColor="var(--metal)"/>
        <stop offset=".52" stopColor="var(--metal-shadow)"/><stop offset=".77" stopColor="var(--metal-dark)"/>
        <stop offset=".9" stopColor="var(--metal)"/><stop offset="1" stopColor="var(--metal-shadow)"/>
      </linearGradient>
      <linearGradient id={id+"-edge"} x1=".2" y1="0" x2=".8" y2="1">
        <stop stopColor="var(--metal-light)"/><stop offset=".18" stopColor="var(--metal)"/>
        <stop offset=".29" stopColor="var(--cv-text)"/><stop offset=".41" stopColor="var(--metal-dark)"/>
        <stop offset=".59" stopColor="var(--metal-shadow)"/><stop offset=".86" stopColor="var(--metal)"/>
        <stop offset="1" stopColor="var(--metal-dark)"/>
      </linearGradient>
      <linearGradient id={id+"-alloy"} x1="0" y1="0" x2=".7" y2="1">
        <stop stopColor="var(--metal-light)"/><stop offset=".28" stopColor="var(--metal-dark)"/>
        <stop offset=".68" stopColor="var(--metal-shadow)"/><stop offset="1" stopColor="var(--metal-dark)"/>
      </linearGradient>
      <linearGradient id={id+"-reflection"} x1="0" y1="0" x2="1" y2=".3">
        <stop stopColor="white" stopOpacity="0"/><stop offset=".42" stopColor="white" stopOpacity=".52"/>
        <stop offset=".48" stopColor="white" stopOpacity=".15"/><stop offset="1" stopColor="white" stopOpacity="0"/>
      </linearGradient>
    </defs>
    {/* Stepped sidewall and a bright upper bevel. */}
    <use href={plate} x="10" y="13" fill="var(--cv-background)" stroke="var(--cv-background)" strokeWidth="5"/>
    <use href={plate} x="9" y="11" fill={paint("wall")}/>
    <use href={plate} x="5" y="6" fill={paint("wall")} stroke="var(--metal-shadow)" strokeWidth="2"/>
    <use href={plate} fill={paint("edge")} stroke={paint("edge")} strokeWidth="3"/>
    <use href={plate} transform={inset(.94)} fill={paint("alloy")}/>
    <g clipPath={paint("face")}>
      <path d="M128 128V0L0 83V128Z" fill="var(--metal)" opacity=".28"/>
      <path d="M128 128 256 74V0H128Z" fill="var(--metal-light)" opacity=".16"/>
      <path d="M128 128 256 74V160Z" fill="var(--metal)" opacity=".2"/>
      <path d="M128 128 256 160V256H128Z" fill="var(--metal-light)" opacity=".13"/>
      <path d="M128 128 0 186V256H128Z" fill="var(--cv-background)" opacity=".36"/>
      <path d="M128 128 0 186V128Z" fill="var(--metal)" opacity=".18"/>
    </g>
    {/* Recess the original cut stone in the darker face. */}
    <use href={plate} transform={inset(core+.085)} fill={paint("edge")}/>
    <use href={plate} transform={inset(core+.055)} fill="var(--metal-shadow)"/>
    <g clipPath={paint("inlay")}>
      <image href={rank.image} width="276" height="276" x="-10" y="-10"/>
      <path d="M128 128 138 0H212Z" fill="white" opacity=".23"/>
      <path d="M128 128 256 76V130Z" fill="var(--metal-light)" opacity=".3"/>
      <path d="M128 128 120 256H12Z" fill="var(--metal-dark)" opacity=".35"/>
    </g>
    <g clipPath={paint("face")}>
      <rect className="medal-glint" x="-10" y="0" width="96" height="256" fill={paint("reflection")}/>
    </g>
  </svg>;
}
