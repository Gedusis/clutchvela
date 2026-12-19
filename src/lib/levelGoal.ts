import {levelGoal,type LevelGame} from "../../supabase/functions/_shared/levelGoal";
export {levelGoal,levelLimit,type LevelGame} from "../../supabase/functions/_shared/levelGoal";

export function plannerLevels(game:LevelGame,params:URLSearchParams){
 const goal=levelGoal(game,params.get("from")??"",params.get("to")??"");
 return goal?{from:String(goal.from),to:String(goal.to)}:null;
}

export function requestedLevels(params:URLSearchParams){
 const game=params.get("game");
 if(params.get("source")!=="leveling"||params.get("topic")!=="Account leveling"||
    (game!=="cs2"&&game!=="valorant"))return null;
 return levelGoal(game,params.get("from")??"",params.get("to")??"");
}
