import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {drawInteractiveDrill,hitTrainingTarget} from '@/lib/aimScene';
import {replaceTarget,saveTrainingResult,bestTrainingResult,type TrainingResult} from '@/lib/trainingResults';
import {useAuth} from '@/hooks/useAuth';
import {useLocale} from '@/i18n/LocaleContext';
import {Button} from '@/components/ui/button';
import {Crosshair,ArrowRight,Zap,Target} from '@/components/icons/ClutchIcon';

function TrainerIcon({name}:{name:'time'|'sound'|'muted'|'restart'}){return <svg className="trainer-control-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name==='time'?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>:name==='restart'?<><path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/></>:<><path d="M4 9h4l5-4v14l-5-4H4Z"/>{name==='muted'?<path d="m17 9 5 6m0-6-5 6"/>:<path d="M17 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>}</>}</svg>}
type RunState='ready'|'countdown'|'running'|'paused'|'finished';
const initialGame=()=>({elapsed:0,countdown:0,hits:0,shots:0,onTarget:0,streak:0,cells:[5,14,2],pointer:null as {x:number;y:number}|null,held:false,device:'pointer' as 'pointer'|'touch',spawn:null as {cell:number;at:number}|null});
function TrainerSession({onResult}:{onResult:(result:TrainingResult)=>void}){
 const {user}=useAuth(),{t}=useLocale(),copy=(key:string)=>t('training.'+key),owner=user?.id||'guest';
 const [mode,setMode]=useState<'flick'|'tracking'>('flick'),[status,setStatus]=useState<RunState>('ready');
 const [stats,setStats]=useState({seconds:30,hits:0,accuracy:0,streak:0}),[countdown,setCountdown]=useState(3),[result,setResult]=useState<TrainingResult|null>(null);
 const [best,setBest]=useState(()=>bestTrainingResult('flick',owner));
 const [storageError,setStorageError]=useState(false),[muted,setMuted]=useState(true),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [feedback,setFeedback]=useState<{id:number;x:number;y:number;hit:boolean}|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null),room=useRef<HTMLDivElement>(null),results=useRef<HTMLDivElement>(null),game=useRef(initialGame());
 const callback=useRef(onResult),resumePhase=useRef<'running'|'countdown'>('running'),audio=useRef<AudioContext|null>(null);
 callback.current=onResult;
 const active=status==='running'||status==='countdown';
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReduced(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[]);
 useEffect(()=>()=>{void audio.current?.close().catch(()=>{})},[]);
 useEffect(()=>{if(status==='finished')results.current?.focus({preventScroll:true})},[status]);
 useEffect(()=>{
  const element=canvas.current,ctx=element?.getContext('2d');if(!element||!ctx)return;
  let last=0,frame=0,lastPaint=0;
  const accuracy=()=>mode==='flick'?(game.current.shots?game.current.hits/game.current.shots*100:0):(game.current.elapsed?game.current.onTarget/game.current.elapsed*100:0);
  function paint(){const state=game.current;drawInteractiveDrill(ctx!,960,540,state.elapsed,mode,state.cells,state.pointer,undefined,{reduced,spawn:state.spawn?{cell:state.spawn.cell,age:state.elapsed-state.spawn.at}:undefined})}
  function finish(){
   const state=game.current,value:TrainingResult={id:crypto.randomUUID(),at:new Date().toISOString(),mode,seconds:30,hits:state.hits,shots:state.shots,accuracy:Math.round(accuracy()*10)/10,device:state.device};
   state.held=false;
   try{saveTrainingResult(value,owner);setBest(bestTrainingResult(mode,owner));setStorageError(false)}catch{setStorageError(true)}
   setStats({seconds:0,hits:state.hits,accuracy:Math.round(accuracy()),streak:state.streak});setResult(value);setFeedback(null);setStatus('finished');callback.current(value);
  }
  function tick(now:number){
   const dt=last?Math.max(0,(now-last)/1000):0;last=now;
   if(status==='countdown'){
    game.current.countdown+=dt;setCountdown(Math.max(1,3-Math.floor(game.current.countdown)));
    if(game.current.countdown>=3){setStatus('running');return}
   }else if(status==='running'){
    const elapsed=Math.min(dt,30-game.current.elapsed);game.current.elapsed+=elapsed;
    if(mode==='tracking'&&game.current.held&&game.current.pointer&&hitTrainingTarget(game.current.pointer,960,540,undefined,game.current.elapsed))game.current.onTarget+=elapsed;
    if(now-lastPaint>80){setStats({seconds:Math.max(0,30-game.current.elapsed),hits:game.current.hits,accuracy:Math.round(accuracy()),streak:game.current.streak});lastPaint=now}
   }
   paint();if(status==='running'&&game.current.elapsed>=30){finish();return}
   if(status==='running'||status==='countdown')frame=requestAnimationFrame(tick);
  }
  function pause(){if(status==='running'||status==='countdown'){resumePhase.current=status;game.current.held=false;cancelAnimationFrame(frame);setFeedback(null);setStatus('paused')}}
  const visibility=()=>{if(document.hidden)pause()};
  const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{if(entries.some(entry=>!entry.isIntersecting))pause()});
  if(room.current)observer?.observe(room.current);document.addEventListener('visibilitychange',visibility);
  paint();if(document.hidden)pause();else if(status==='running'||status==='countdown')frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener('visibilitychange',visibility)};
 },[mode,status,owner,reduced]);
 function start(){game.current=initialGame();setFeedback(null);setResult(null);setStorageError(false);setCountdown(3);setStats({seconds:30,hits:0,accuracy:0,streak:0});setStatus('countdown')}
 function locate(event:PointerEvent<HTMLCanvasElement>){
  const bounds=event.currentTarget.getBoundingClientRect(),position={x:(event.clientX-bounds.left)/bounds.width,y:(event.clientY-bounds.top)/bounds.height};game.current.pointer=position;game.current.device=event.pointerType==='touch'?'touch':'pointer';return position;
 }
 function hitSound(){
  if(muted||typeof AudioContext==='undefined')return;
  try{const context=audio.current||(audio.current=new AudioContext());void context.resume().catch(()=>{});const tone=context.createOscillator(),gain=context.createGain();tone.frequency.value=620;gain.gain.setValueAtTime(.025,context.currentTime);gain.gain.exponentialRampToValueAtTime(.001,context.currentTime+.05);tone.connect(gain);gain.connect(context.destination);tone.start();tone.stop(context.currentTime+.055)}catch{/* Sound is optional; the drill remains silent if unavailable. */}
 }
 function shoot(event:PointerEvent<HTMLCanvasElement>){
  if(status!=='running'||event.pointerType==='mouse'&&event.button!==0)return;
  event.preventDefault();event.currentTarget.setPointerCapture?.(event.pointerId);const position=locate(event);game.current.held=true;
  if(mode==='flick'){
   const state=game.current;state.shots++;const hit=state.cells.find(cell=>hitTrainingTarget(position,960,540,cell));
   if(hit!==undefined){state.hits++;state.streak++;const old=state.cells;state.cells=replaceTarget(old,hit);state.spawn={cell:state.cells[old.indexOf(hit)],at:state.elapsed};hitSound()}else state.streak=0;
   setFeedback({id:performance.now(),x:position.x*100,y:position.y*100,hit:hit!==undefined});
  }
 }
 function release(){game.current.held=false}
 const misses=result?result.shots-result.hits:0;
 return <section id="practice" className="trainer-panel" aria-labelledby="trainer-title">
  <div className="trainer-heading"><div><h2 id="trainer-title">{copy('tryDrill')}</h2><p>{copy('sessionLength')}</p></div><div className="trainer-modes" role="group" aria-label={copy('mainFocus')}>{(['flick','tracking'] as const).map(value=><button type="button" key={value} disabled={active||status==='paused'} aria-pressed={mode===value} onClick={()=>{setMode(value);setBest(bestTrainingResult(value,owner));setStatus('ready');setResult(null);setFeedback(null)}}>{copy(value)}</button>)}</div></div>
  <div ref={room} className="trainer-room" data-active={active}>
   <canvas ref={canvas} width={960} height={540} onPointerDown={shoot} onPointerMove={event=>{if(active&&event.pointerType==='touch')event.preventDefault();locate(event)}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} aria-label={copy('instructions')}/>
   <div className="trainer-light" aria-hidden="true"/>
   {feedback&&<span key={feedback.id} className={'trainer-feedback '+(feedback.hit?'is-hit':'is-miss')} style={{left:feedback.x+'%',top:feedback.y+'%'}} aria-hidden="true" onAnimationEnd={event=>{if(event.target===event.currentTarget)setFeedback(null)}}>{feedback.hit&&<><i/><b>+1</b></>}</span>}
   {(status==='ready'||status==='paused')&&<div className="trainer-overlay"><button type="button" className="trainer-start" onClick={status==='paused'?()=>setStatus(resumePhase.current):start}><Crosshair size={34}/><strong>{copy(status==='paused'?'resume':'clickToStart')}</strong><span>{copy(mode)} · {copy('sessionLength')}</span></button></div>}
   {status==='countdown'&&<div className="trainer-overlay trainer-countdown" role="status" aria-live="polite"><span>{copy('getReady')} · {copy(mode)}</span><strong>{countdown}</strong></div>}
   {status==='finished'&&result&&<div className="trainer-overlay trainer-results" ref={results} tabIndex={-1} role="region" aria-label={copy('finished')}><h3>{copy('finished')}</h3><dl>{[[copy('accuracy'),result.accuracy+'%'],[copy('hits'),mode==='flick'?String(result.hits):'—'],[copy('misses'),mode==='flick'?String(misses):'—'],[copy('averageHit'),mode==='flick'&&result.hits?(result.seconds/result.hits).toFixed(2)+'s':'—']].map(([label,value])=><div key={label}><dt>{label}</dt><dd title={value==='—'?copy('notApplicable'):undefined}>{value}</dd></div>)}</dl>{best&&<p>{copy('best')}: {mode==='flick'?best.hits+' '+copy('hits'):best.accuracy+'%'}</p>}<div className="trainer-result-actions"><Button onClick={start}>{copy('playAgain')}</Button><Button asChild variant="outline"><a href="#coaching-steps">{copy('getCoached')}<ArrowRight size={16}/></a></Button></div></div>}
  </div>
  <div className="trainer-stats"><div><span><TrainerIcon name="time"/>{copy('timeLeft')} <b>{Math.ceil(stats.seconds)}s</b></span>{mode==='flick'&&<><span><Crosshair size={16}/>{copy('hits')} <b>{stats.hits}</b></span><span><Zap size={16}/>{copy('streak')} <b>{stats.streak}</b></span></>}<span><Target size={16}/>{copy('accuracy')} <b>{stats.accuracy}%</b></span></div><div className="trainer-actions"><Button size="sm" variant="ghost" aria-pressed={!muted} onClick={()=>setMuted(value=>!value)}><TrainerIcon name={muted?'muted':'sound'}/>{copy(muted?'soundOff':'soundOn')}</Button>{status==='running'&&<Button size="sm" variant="outline" onClick={()=>{game.current.held=false;resumePhase.current='running';setStatus('paused')}}>{copy('pause')}</Button>}<Button size="sm" variant="outline" onClick={start}><TrainerIcon name="restart"/>{copy('restart')}</Button></div></div>
  <p className="trainer-note">{copy('instructions')}</p>{status==='finished'&&<p role="status" className="trainer-note">{copy(storageError?'saveError':'localResults')}</p>}
 </section>;
}
export function AimTrainer({onResult}:{onResult:(result:TrainingResult)=>void}){const {user}=useAuth();return <TrainerSession key={user?.id||'guest'} onResult={onResult}/>}
