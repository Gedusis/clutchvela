export type CoachingVideo={id:string|null;key:string;title:string;author:string;channel:string};
export const VALORANT_COACHING_VIDEOS:CoachingVideo[]=[
{id:'VGTbO-A38nE',key:'gridshot',title:'TOP 1 Gridshot 141k+ World Record (Speed) Aim Lab',author:'Horcus',channel:'https://www.youtube.com/@Horcus'},
{id:'oGRjAbBbuMU',key:'tracking',title:'Master Tracking With This Aim Training Playlist | Trackmaxxing',author:'Aimlabs',channel:'https://www.youtube.com/@Aimlab'},
{id:'yQ7EDnqGkLg',key:'valorant',title:'Calm Aim Training Routine for VALORANT (Full Guide + Drills)',author:'Aimlabs',channel:'https://www.youtube.com/@Aimlab'}];
// TODO(video-id): verify three CS2 reference IDs, author credits and channel URLs before enabling.
export const CS2_COACHING_VIDEOS:CoachingVideo[]=['aim','sense','analysis'].map(key=>({id:null,key,title:'',author:'',channel:''}));
