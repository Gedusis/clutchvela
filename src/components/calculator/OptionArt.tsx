import type { BoostMode } from "@/data/pricing";

export function AddOnArt({id}:{id:string}) {
  return <span className="addon-emblem" aria-hidden="true">
    <svg viewBox="0 0 48 48" width="44" height="44" fill="currentColor">
      {id==="specific-agent" && <>
        <path opacity=".36" d="M5 8h38L37 39H11z"/>
        <path d="M6 4h11l-3 3H7v7l-3 3V6zm36 0H31l3 3h7v7l3 3V6zM4 31l3 3v7h7l3 3H4zm40 0-3 3v7h-7l-3 3h13z"/>
        <path d="m15 17 4-6h10l4 6-2 9-7 5-7-5zm-4 18 6-5 7 5 7-5 6 5-2 3H13z"/>
        <path className="emblem-cut" d="m17 18 14-2-2 5-8 2z"/>
        <path className="emblem-light" d="m20 19 10-2-3 3-6 1z"/>
      </>}
      {id==="stream" && <>
        <path opacity=".3" d="M5 9h38v25H5z"/>
        <path d="M4 7h40v29H4zm3 3v23h34V10zm9 29h16l4 3H12z" fillRule="evenodd"/>
        <path className="emblem-play" d="m19 14 13 8-13 7z"/>
        <circle className="emblem-light" cx="36" cy="15" r="2.5"/>
      </>}
      {id==="appear-offline" && <>
        <path opacity=".32" d="m3 24 11-11h20l11 11-11 11H14z"/>
        <path d="M1 24 14 11h20l13 13-13 13H14zm5 0 10 10h16l10-10-10-10H16z" fillRule="evenodd"/>
        <circle cx="24" cy="24" r="8"/>
        <circle className="emblem-cut" cx="24" cy="24" r="4"/>
        <g className="emblem-slash"><path className="emblem-cut" d="m5 38 32-32 6 5-32 32z"/><path d="m6 39 33-33 3 3-33 33z"/></g>
      </>}
      {id==="extra-win" && <>
        <path opacity=".36" d="m2 19 12 3 6 10-12-4zm44 0-12 3-6 10 12-4z"/>
        <path d="m2 13 10 3 6 11L6 21zm44 0-10 3-6 11 12-6zM11 31l13 6 13-6-4 7-9 5-9-5z"/>
        <path d="m24 4 5 9 10 1-7 8 2 10-10-5-10 5 2-10-7-8 10-1z"/>
        <path className="emblem-cut" d="M22 13h4v5h5v4h-5v5h-4v-5h-5v-4h5z"/>
      </>}
    </svg>
  </span>;
}

export function ModeArt({mode}:{mode:BoostMode}) {
  const player=<g>
    <path d="M4 12 8 5l8-3 9 4 3 8-3 10-8 6-9-5zM0 39l3-7 7-4 6 5 7-5 7 4 2 7z"/>
    <path fill="var(--visor, hsl(var(--card)))" d="m6 13 20-2-2 7-13 2z"/>
    <path opacity=".85" d="m10 14 13-2-5 3-6 1z"/>
  </g>;
  return <svg className="mode-art" aria-hidden="true" viewBox="0 0 56 40" width="44" height="32" fill="currentColor">
    {mode==="duo"&&<g opacity=".55" transform="translate(30 6) scale(.8)">{player}</g>}
    <g transform={mode==="solo"?"translate(12 0)":"translate(2 0)"}>{player}</g>
  </svg>;
}
