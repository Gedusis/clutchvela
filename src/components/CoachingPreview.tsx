import {StepTimeline} from "./StepTimeline";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Crosshair, ArrowRight as ExternalLink, ArrowRight, Target, X } from "@/components/icons/ClutchIcon";
import { Activity, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";

// Original author/channel verified through YouTube's oEmbed metadata.
export const COACHING_VIDEOS = [
  {id:"VGTbO-A38nE",key:"gridshot",title:"TOP 1 Gridshot 141k+ World Record (Speed) Aim Lab",author:"Horcus",channel:"https://www.youtube.com/@Horcus",Icon:Crosshair},
  {id:"oGRjAbBbuMU",key:"tracking",title:"Master Tracking With This Aim Training Playlist | Trackmaxxing",author:"Aimlabs",channel:"https://www.youtube.com/@Aimlab",Icon:Activity},
  {id:"yQ7EDnqGkLg",key:"valorant",title:"Calm Aim Training Routine for VALORANT (Full Guide + Drills)",author:"Aimlabs",channel:"https://www.youtube.com/@Aimlab",Icon:Target},
] as const;

export function CoachingPreview() {
  const {t}=useLocale(),copy=(key:string,params?:Record<string,string>)=>t("coachingPreview."+key,params);
  const [selected,setSelected]=useState(0),[playing,setPlaying]=useState(false);
  const frame=useRef<HTMLIFrameElement>(null),playButton=useRef<HTMLButtonElement>(null);
  const video=COACHING_VIDEOS[selected],watch="https://www.youtube.com/watch?v="+video.id;
  useEffect(()=>{if(playing)frame.current?.focus();},[playing]);
  const stop=()=>{setPlaying(false);setTimeout(()=>playButton.current?.focus(),0);};
  return (
    <section className="coaching-showcase coaching-references mb-12" aria-label={copy("label")}>
      <div className="coaching-watch">
        <div className="coaching-watch-heading"><span className="coaching-source-dot" aria-hidden="true"/><span>{t("training.references")}</span><a href={video.channel} target="_blank" rel="noopener noreferrer">{video.author} <ExternalLink size={12}/></a></div>
        <div className="coaching-screen">
          {playing ? <iframe ref={frame} key={video.id} src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&mute=1&playsinline=1&rel=0&cc_load_policy=1`} title={video.title+" · "+video.author} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> :
            <button ref={playButton} type="button" className="coaching-cover" aria-label={copy("play")+" · "+copy(video.key)} onClick={()=>setPlaying(true)}>
              <img key={video.id} src={`https://i.ytimg.com/vi/${video.id}/maxresdefault.jpg`} onError={event=>{if(event.currentTarget.src.includes('/maxresdefault.jpg'))event.currentTarget.src=`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;}} alt="" width={1280} height={720} decoding="async" referrerPolicy="no-referrer"/>
              <span className="coaching-cover-shade" aria-hidden="true"/>
              <span className="coaching-play"><Play size={25} fill="currentColor"/></span>
              <span className="coaching-cover-caption"><span>{copy("original",{author:video.author})}</span><strong>{copy(video.key)}</strong></span>
            </button>}
        </div>
        <div className="coaching-source-row"><span>{copy("credit",{author:video.author})}</span><div>{playing&&<button type="button" onClick={stop}><X size={14}/>{copy("close")}</button>}<a href={watch} target="_blank" rel="noopener noreferrer">{copy("watch")} <ExternalLink size={13}/></a></div></div>
        <div className="coaching-video-options" role="group" aria-label={copy("choose")}>
          {COACHING_VIDEOS.map((item,index)=><button type="button" key={item.id} aria-pressed={selected===index} onClick={()=>{setSelected(index);setPlaying(false);}}><img src={`https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`} alt="" width={120} height={68} loading="lazy" decoding="async" referrerPolicy="no-referrer"/><span><strong>{copy(item.key)}</strong><small>{copy(item.key+"Focus")}</small></span></button>)}
        </div>
        <p className="coaching-privacy">{copy("privacy")} {copy("reference")}</p>
      </div>

    </section>
  );
}

export function CoachingSteps({request}:{request:string}){
 const {t}=useLocale(),copy=(key:string)=>t('coachingPreview.'+key);
 return <section id="coaching-steps" className="coaching-next coaching-steps" aria-labelledby="coaching-steps-title"><span className="coaching-eyebrow">{t('training.eyebrow')}</span><h2 id="coaching-steps-title">{t('training.howWorks')}</h2><p>{copy('intro')}</p><StepTimeline steps={['assess','routine','review'].map(step=>({title:copy(step),body:copy(step+'Body')}))}/><Button asChild variant="hero"><Link to={request}>{t('training.custom')}<ArrowRight size={18}/></Link></Button></section>;
}
