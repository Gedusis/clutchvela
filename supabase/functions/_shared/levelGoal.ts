export type LevelGame="valorant"|"cs2";

export const levelLimit=(game:LevelGame)=>game==="cs2"?40:9999;

export function levelGoal(game:LevelGame,start:string,end:string){
 if(!/^\d{1,4}$/.test(start)||!/^\d{1,4}$/.test(end))return null;
 const from=Number(start),to=Number(end);
 return from>=1&&to>from&&to<=levelLimit(game)?{from,to,gain:to-from}:null;
}
