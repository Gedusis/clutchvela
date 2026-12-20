import type { CoachingFocus } from "@/data/coachingPackages";

function Rifle({cs}:{cs:boolean}){
  return <g transform="rotate(-13 126 62)" fill="currentColor" stroke="currentColor" strokeLinejoin="round">
    {cs ? <>
      <path d="M12 48h36l4-9h9l5 8h39l5-6h48l4 4h16l10 4 47-3v26l-43-13-15-1-8 6h-46l-17-5H53l-5-7H12Z"/>
      <path d="M26 48V36h4l5 12m107 15q-4 23-25 34l-14-12q18-8 21-23m31 0 7 22 13-3-7-19"/>
      <path d="M144 64v8h14M49 44H32" fill="none" strokeWidth="2"/>
      <path d="M68 51h34m10-4h39m-42 6h66m-42 13q-4 15-19 24m81-39 34-1v15Z" fill="none" stroke="var(--art-cut)" strokeWidth="2"/>
    </> : <>
      <path d="M9 49h32l7-5h23l6-6h34l5 5h14l4-10h22l6 10h21l8 6h43l-5 25-32-14h-14l-8 5h-57l-14-6H61l-7-5H9Z"/>
      <path d="m118 63-4 12-10 12 23 9 10-17 3-16m16 0 8 20 14-4-9-17M47 46l6-11h5v11"/>
      <path d="m141 65 4 8h14" fill="none" strokeWidth="2"/>
      <path d="M79 44h30l6 6h58l-9 9h-41l-8-5H67m129 0h32l-2 12Zm-67 13-9 19" fill="none" stroke="var(--art-cut)" strokeWidth="3"/>
      <path d="m84 47-5 7m13-7-5 7m13-7-5 7" stroke="var(--art-cut)" strokeWidth="3"/>
    </>}
  </g>;
}

function Tactics({cs}:{cs:boolean}){
  return <g transform={cs?'translate(25 -4) rotate(-12 120 60)':'translate(30 -8) rotate(12 120 60)'}>
    <g fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeOpacity=".6">
      <path d={cs?'M24 96V62h40V16h84v28h56v17h-36v52h-29V85H85V63H73v33Z':'M33 95V46h45V14h90v58h32v24h-55V50h-19v38H82V68H59v27Z'}/>
      <path d="M86 29h18v13H86Zm29 22h8v13h-8Zm30 8h13v17h-13Zm-51 8h14v9H94Z"/>
    </g>
    <path d="M45 84V57h32l19-7h14l16-17" stroke="white" fill="none" strokeDasharray="4 4" strokeWidth="1.6"/>
    <path d="m115 34 12-3-3 12" fill="none" stroke="white" strokeWidth="2"/>
    <circle cx="45" cy="84" r="4" fill="white"/>
    <circle cx="141" cy="26" r="15" fill="currentColor"/>
    <text x="141" y="31" fontSize="14" fontWeight="900" textAnchor="middle" fill="var(--art-cut)">A</text>
  </g>;
}

export function CoachingArtwork({game,focus}:{game:"cs2"|"valorant";focus:CoachingFocus}){
  const cs=game==="cs2";
  return <div aria-hidden="true" className={'focus-art focus-'+focus}>
    <img alt="" loading="lazy" src={cs&&focus!=="live"?'/maps/cs2/'+({aim:'dust2',sense:'mirage',analysis:'inferno'}[focus])+'.jpg':'/assets/'+game+'.webp'}/>
    <svg viewBox="0 0 246 120" fill="none">
      {focus==='aim'&&<Rifle cs={cs}/>}
      {focus==='sense'&&<Tactics cs={cs}/>}
      {focus==='analysis'&&<>
        <path stroke="white" strokeOpacity=".7" d="M58 31V18h16m130 0h16v13M58 66v13h16m130 0h16V66"/>
        <path fill="white" d="M131 35v25l21-12Z"/>
        <path stroke="white" strokeOpacity=".5" strokeWidth="4" strokeDasharray="2 4" d="M58 92h162"/>
        <path stroke="currentColor" strokeWidth="3" d="M58 92h94m0-7v15"/>
        <circle cx="152" cy="92" r="4" fill="currentColor"/>
      </>}
      {focus==='live'&&<g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        {[1,4,8,2,6,12,20,10,5,8,2,1,7,14,9,3,6,12,4,1,2,1].map((h,i)=><path key={i} d={`M${95+i*6} ${87-h}v${2*h}`}/>)}
      </g>}
    </svg>
  </div>;
}
