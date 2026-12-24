import type { CoachingFocus } from "@/data/coachingPackages";

const scenes = {
  valorant: {aim:"ascent-mid", sense:"ascent-market", analysis:"ascent-b"},
  cs2: {aim:"dust2", sense:"mirage", analysis:"inferno"},
};

export function CoachingArtwork({game,focus}:{game:"cs2"|"valorant";focus:CoachingFocus}){
  const photo=focus==="live" ? "/assets/"+game+".webp" : "/maps/"+game+"/"+scenes[game][focus]+".jpg";
  return <span aria-hidden="true" className={'focus-art focus-'+focus}>
    <img alt="" src={photo} decoding="async"/>
    <svg viewBox="0 0 96 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      {focus==='aim'&&<>
        <circle cx="50" cy="31" r="20" strokeOpacity=".6" strokeDasharray="22 9.416" transform="rotate(13 50 31)"/>
        <path d="M50 6v18m0 14v18M25 31h18m14 0h18"/>
        <circle cx="50" cy="31" r="2" fill="currentColor" stroke="none"/>
      </>}
      {focus==='sense'&&<>
        <path d="M10 49Q30 0 68 33" strokeDasharray="3 5"/>
        <circle cx="10" cy="49" r="3" fill="currentColor"/>
        <ellipse cx="70" cy="41" rx="18" ry="7" strokeOpacity=".65"/>
        <path d="M63 40l7-7 7 7-7 7Z" fill="currentColor"/>
      </>}
      {focus==='analysis'&&<>
        <path d="M16 20v-9h10m44 0h10v9M16 39v9h10m44 0h10v-9" opacity=".8"/>
        <path d="M43 20v18l15-9Z" fill="currentColor" strokeLinejoin="round"/>
        <path d="M16 55h64" opacity=".55"/>
        <path d="M16 55h35m0-4v8"/>
      </>}
      {focus==='live'&&<g strokeWidth="3">
        {[3,8,4,13,22,10,5,11,3,7,18,12,4,8,3].map((h,i)=><path key={i} d={`M${13+i*5} ${32-h}v${h*2}`}/>)}
      </g>}
    </svg>
  </span>;
}
