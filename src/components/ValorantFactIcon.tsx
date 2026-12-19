// Compact inventory and progression marks on the same 24-unit grid.
const marks = {
 act: <path fillRule="evenodd" d="M12 1 24 22H0zm0 5-7.5 13h15zM12 10l4 7H8z"/>,
 level: <path d="M7 3h10l2 4H5zM1 8l11 5 11-5-3 6-8 4-8-4zm4 9 7 3 7-3-7 6z"/>,
 region: <path fillRule="evenodd" d="m2 6 6-4 8 3 6-3v15l-6 4-8-3-6 4zm2 1v11l3-2V5zm13 0v11l3-2V5z"/>,
 weapon: <path d="M1 8h5l1-2h10l1 2h5v5h-3l-3-2h-3l2 6-3 1-3-7H9l-2 5-3-1 2-4H1z"/>,
 agents: <path d="m12 2 5 3-1 7-4 3-4-3-1-7zM1 20l6-6 5 4 5-4 6 6-11 2z"/>,
 vp: <><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.7" fill="none"/><path d="m5 8 8 8h-4l-4-5zm14 0v3l-3 3h-3z"/></>,
 rp: <><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.7" fill="none"/><path fillRule="evenodd" d="M7 7h8l2 2v3l-2 1 3 4h-3l-4-6h3V9h-4v8H8V9z"/></>,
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
