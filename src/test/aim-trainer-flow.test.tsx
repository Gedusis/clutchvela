import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {AimTrainer} from '@/components/AimTrainer';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {bestTrainingResult,readTrainingResults,saveTrainingResult} from '@/lib/trainingResults';
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:null})}));
vi.mock('@/lib/aimScene',async original=>({...await original<typeof import('@/lib/aimScene')>(),drawInteractiveDrill:vi.fn()}));
let frames:Map<number,FrameRequestCallback>,now:number,id:number,visibility:IntersectionObserverCallback;
beforeEach(()=>{
 localStorage.clear();frames=new Map();now=100;id=0;
 vi.stubGlobal('requestAnimationFrame',(callback:FrameRequestCallback)=>{frames.set(++id,callback);return id});
 vi.stubGlobal('cancelAnimationFrame',(frame:number)=>frames.delete(frame));
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({} as CanvasRenderingContext2D);
 vi.stubGlobal('IntersectionObserver',class{constructor(callback:IntersectionObserverCallback){visibility=callback}observe(){}disconnect(){}});
 vi.stubGlobal('PointerEvent',MouseEvent);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals()});
function mount(){const callback=vi.fn();const view=render(<LocaleProvider><AimTrainer onResult={callback}/></LocaleProvider>);return {...view,callback}}
function advance(milliseconds:number){for(let elapsed=0;elapsed<milliseconds;elapsed+=50)act(()=>{now+=50;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(callback=>callback(now))})}
function start(){fireEvent.click(screen.getByRole('button',{name:/Click to start/}));advance(3200)}
it('runs a countdown before allowing a 30-second drill and defaults sound off',()=>{
 mount();expect(screen.getByRole('button',{name:'Sound off'})).toHaveAttribute('aria-pressed','false');
 fireEvent.click(screen.getByRole('button',{name:/Click to start/}));expect(screen.getByRole('status')).toHaveTextContent('Get ready');
 advance(1500);expect(screen.getByRole('status')).toBeInTheDocument();expect(screen.queryByRole('button',{name:'Pause'})).toBeNull();
 advance(1800);expect(screen.queryByText('Get ready · Flicking')).toBeNull();expect(screen.getByRole('button',{name:'Pause'})).toBeInTheDocument();
});
it('keeps flick scoring, misses and saved personal best consistent through the results screen',()=>{
 const {container,callback}=mount();start();const canvas=container.querySelector('canvas')!;
 vi.spyOn(canvas,'getBoundingClientRect').mockReturnValue({left:0,top:0,width:960,height:540,right:960,bottom:540,x:0,y:0,toJSON:()=>({})});
 fireEvent.pointerDown(canvas,{clientX:400,clientY:540*(.27+.37/3),button:0});
 fireEvent.pointerDown(canvas,{clientX:0,clientY:0,button:0});
 advance(30500);const result=screen.getByRole('region',{name:'Session finished'});
 expect(result).toHaveTextContent('50%');expect(within(result).getByText('Misses').nextElementSibling).toHaveTextContent('1');
 expect(within(result).getByText('Average time per hit').nextElementSibling).toHaveTextContent('30.00s');
 expect(callback).toHaveBeenCalledTimes(1);expect(readTrainingResults()[0]).toMatchObject({hits:1,shots:2,accuracy:50,seconds:30});
 expect(bestTrainingResult('flick')?.hits).toBe(1);expect(within(result).getByRole('link',{name:'Get coached on this'})).toHaveAttribute('href','#coaching-steps');
 fireEvent.click(within(result).getByRole('button',{name:'Play again'}));expect(screen.getByRole('status')).toHaveTextContent('Get ready');
});
it('pauses offscreen without consuming session time or leaving a frame loop running',()=>{
 mount();start();act(()=>visibility([{isIntersecting:false} as IntersectionObserverEntry],{} as IntersectionObserver));
 expect(screen.getByRole('button',{name:/Resume/})).toBeInTheDocument();expect(frames.size).toBe(0);
 advance(60000);expect(readTrainingResults()).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:/Resume/}));advance(1000);expect(screen.getByRole('button',{name:'Pause'})).toBeInTheDocument();
});
it('compares personal bests within each mode and account',()=>{
 const base={id:'flick-a',at:new Date().toISOString(),mode:'flick' as const,seconds:30,hits:10,shots:12,accuracy:83,device:'pointer' as const};
 saveTrainingResult(base,'one');saveTrainingResult({...base,id:'flick-b',hits:12,shots:20,accuracy:60},'one');saveTrainingResult({...base,id:'tracking',mode:'tracking',hits:0,shots:0,accuracy:92},'one');
 expect(bestTrainingResult('flick','one')?.id).toBe('flick-b');expect(bestTrainingResult('tracking','one')?.accuracy).toBe(92);expect(bestTrainingResult('flick','two')).toBeUndefined();
});
it('pauses immediately when the tab becomes hidden',()=>{
 mount();start();vi.spyOn(document,'hidden','get').mockReturnValue(true);fireEvent(document,new Event('visibilitychange'));
 expect(screen.getByRole('button',{name:/Resume/})).toBeInTheDocument();expect(frames.size).toBe(0);
});
it('retains tracking time-on-target scoring without inventing hit or miss counts',()=>{
 const {container}=mount();fireEvent.click(screen.getByRole('button',{name:'Tracking'}));start();const canvas=container.querySelector('canvas')!;
 vi.spyOn(canvas,'getBoundingClientRect').mockReturnValue({left:0,top:0,width:960,height:540,right:960,bottom:540,x:0,y:0,toJSON:()=>({})});
 fireEvent.pointerDown(canvas,{clientX:480,clientY:540*.455,button:0});advance(1000);fireEvent.pointerUp(canvas);advance(30000);
 const saved=readTrainingResults()[0];expect(saved).toMatchObject({mode:'tracking',hits:0,shots:0});expect(saved.accuracy).toBeGreaterThan(0);expect(saved.accuracy).toBeLessThan(100);
 const result=screen.getByRole('region',{name:'Session finished'});expect(within(result).getByText('Misses').nextElementSibling).toHaveTextContent('—');
});
