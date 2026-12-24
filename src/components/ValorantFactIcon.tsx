// Compact inventory and progression marks on the same 24-unit grid.
const marks = {
 act: <path fillRule="evenodd" d="M12 1 24 22H0zm0 5-7.5 13h15zM12 10l4 7H8z"/>,
 level: <><path d="M1 7h3l3-4h10l3 4h3l-2 4-2 1V8l-3-3H8L5 8v4l-2-1zM4 13l8 5 8-5-1 4-7 5-7-5z"/><path d="m12 6 1.65 3.2 3.55.55-2.6 2.5.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.6-2.5 3.55-.55z"/></>,
 region: <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
  <circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-5.8 5-5.8 14 0 19 5.8-5 5.8-14 0-19Z"/>
 </g>,
 weapon: <path d="M1 8h5l1-2h10l1 2h5v5h-3l-3-2h-3l2 6-3 1-3-7H9l-2 5-3-1 2-4H1z"/>,
 agents: <path d="m12 2 5 3-1 7-4 3-4-3-1-7zM1 20l6-6 5 4 5-4 6 6-11 2z"/>,
 vp: <><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.7" fill="none"/><path d="m5 8 8 8h-4l-4-5zm14 0v3l-3 3h-3z"/></>,
 rp: <><path d="M10 2.2a10 10 0 1 0 4 0M10 2.2h4" fill="none" stroke="currentColor" strokeWidth="1.8"/>
 <path fillRule="evenodd" d="M6.5 6.8h8.4l2.4 2.3v3l-2.6 2 3.3 3.3h-3.4l-4.1-5.2h3.3l1.1-.9v-1.2l-1-.9h-3.6v8.2H8V9.2z"/></>,
 wins: <path d="M2 5h4l6 8 6-8h4L12 19zm7 0h6l-3 5zM4 20h16v2H4z"/>,
 buddy: <path fillRule="evenodd" d="M9 1h6v5l-2 2v1l7 6-8 8-8-8 7-6V7L9 6zm2 2v2h2V3zm1 8-5 4 5 5 5-5z"/>,
 rr: <path d="M1 13 12 2l11 11h-5l-6-6-6 6zm4 5 7-7 7 7-3 3-4-4-4 4z"/>,
};

export function ValorantFactIcon({name}:{name:keyof typeof marks}){
 return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">{marks[name]}</svg>;
}

export function HighlightIcon({text}:{text:string}){
 const name=/buddy/i.test(text)?"buddy":/wins?/i.test(text)?"wins":/classic|vandal|phantom|sheriff|operator|edition/i.test(text)?"weapon":"act";
 return <ValorantFactIcon name={name}/>;
}
