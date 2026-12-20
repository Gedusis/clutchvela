import {CoachingArtwork} from '@/components/CoachingArtwork';
import {CoachingPriceChart} from '@/components/CoachingPriceChart';
import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams,useLocation} from 'react-router-dom';
import {PageShell} from '@/components/sections/PageShell';
import {Button} from '@/components/ui/button';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {Accordion,AccordionItem,AccordionTrigger,AccordionContent} from '@/components/ui/accordion';
import {SegmentedControl} from '@/components/calculator/SegmentedControl';
import {SummaryPrice} from '@/components/calculator/SummaryPrice';
import {StepTimeline} from '@/components/StepTimeline';
import {CoachingPreview} from '@/components/CoachingPreview';
import {Crosshair,Map,Route,Headphones,Check,ArrowRight} from '@/components/icons/ClutchIcon';
import {useLocale} from '@/i18n/LocaleContext';
import {COACHING_PACKAGES,COACHING_PLANS,COACHING_ADDONS,coachingQuote,type CoachingPlan,type CoachingAddon} from '@/data/coachingPackages';
import {CoachingWorkspace} from '@/pages/CoachingStudio';
import {COACHES} from '@/data/coaches';
import './coaching-page.css';
import '../components/calculator/boost-summary.css';
import './coaching-sales.css';
const services=['aim','sense','analysis','live'] as const;
const icons={aim:Crosshair,sense:Map,analysis:Route,live:Headphones};
const examples={aim:'exampleAim',sense:'exampleSense',analysis:'exampleAnalysis',live:'exampleLive'};
function scrollToId(id:string){document.getElementById(id)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
export default function Coaching(){
 return <CoachingPage key={useLocation().search}/>;
}
function CoachingPage(){
 const {t,language}=useLocale(),copy=(key:string,values?:Record<string,string|number>)=>t('coachingPage.'+key,values);
 const location=useLocation();
 const [workspace,setWorkspace]=useState(location.hash==='#send-clip');
 useEffect(()=>{if(location.hash==='#send-clip'){setWorkspace(true);setTimeout(()=>scrollToId('send-clip'),0)}},[location.hash]);
 const [params]=useSearchParams(),[game,setGame]=useState<'valorant'|'cs2'>((()=>{if(params.get('game'))return params.get('game')==='cs2'?'cs2':'valorant';try{return sessionStorage.getItem('cv-coaching-game')==='cs2'?'cs2':'valorant'}catch{return 'valorant'}})());
 const [service,setService]=useState<typeof services[number]>(services.find(key=>key===params.get('focus'))??'aim');
 const [plan,setPlan]=useState<CoachingPlan>(COACHING_PLANS.find(key=>key===params.get('plan'))??'demo');
 const [addons,setAddons]=useState<CoachingAddon[]>(COACHING_ADDONS.filter(key=>params.get('addons')?.split(',').includes(key)));
 const [dock,setDock]=useState(false);
 const [region,setRegion]=useState<'EU'|'NA'>(params.get('region')==='NA'?'NA':'EU');
 const [faceit,setFaceit]=useState(game==='cs2'&&params.get('service')==='faceit');
 const [videoGame,setVideoGame]=useState(game);
 useEffect(()=>{
  if(location.hash!=='#coaching-packages')return;
  const timer=setTimeout(()=>scrollToId('coaching-packages'),0);
  return ()=>clearTimeout(timer);
 },[location.hash]);
 useEffect(()=>{try{sessionStorage.setItem('cv-coaching-game',game)}catch{/* Session storage is optional. */}},[game]);
 const packages=useRef<HTMLElement>(null),quote=coachingQuote(plan,addons),number=(n:number)=>new Intl.NumberFormat(language).format(n);
 useEffect(()=>{const nodes=[...document.querySelectorAll<HTMLElement>('.coaching-sales .coaching-section')];if(matchMedia('(prefers-reduced-motion: reduce)').matches||typeof IntersectionObserver==='undefined')return;const animations:Animation[]=[];const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){const node=entry.target as HTMLElement;if(node.animate)animations.push(node.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,delay:nodes.indexOf(node)%3*60,easing:'ease-out'}));observer.unobserve(node)}})},{threshold:.08});nodes.forEach(node=>observer.observe(node));return()=>{observer.disconnect();animations.forEach(animation=>animation.cancel())}},[]);
 const demo=()=>{setPlan('demo');scrollToId('coaching-packages')};
 useEffect(()=>{if(typeof IntersectionObserver==='undefined')return;const hero=document.querySelector('.coaching-sales main>section:first-child'),footer=document.querySelector('.coaching-sales footer');let heroVisible=true,packageVisible=false,footerVisible=false;const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.target===hero)heroVisible=entry.isIntersecting;if(entry.target===packages.current)packageVisible=entry.isIntersecting;if(entry.target===footer)footerVisible=entry.isIntersecting}setDock(!heroVisible&&!packageVisible&&!footerVisible)});[hero,packages.current,footer].forEach(node=>{if(node)observer.observe(node)});return()=>observer.disconnect()},[]);
 const checkout='/checkout?'+new URLSearchParams({game,service:faceit?'faceit':'coaching',focus:service,plan,region,addons:addons.join(',')});
 const money=(value:number)=><SummaryPrice value={value}/>;
 const focusName=(key:typeof services[number])=>copy(key==='sense'&&game==='cs2'?'utility':key);
 const platforms=<SegmentedControl<'valorant'|'cs2'|'faceit'> className="coaching-pills" label={copy('chooseGame')} value={faceit?'faceit':game}
   onChange={key=>{const next=key==='faceit'?'cs2':key;setGame(next);setVideoGame(next);setFaceit(key==='faceit')}}
   options={[{value:'valorant',label:'Valorant'},{value:'cs2',label:'CS2'},{value:'faceit',label:'CS2 · FACEIT'}]}/>;
 return <PageShell className="coaching-page coaching-sales" eyebrow={faceit?t('productFlow.faceit'):copy('nav')} title={copy('heroTitle')} subtitle={copy('heroBody')} heroActions={<><div className="coaching-hero-actions"><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button><Button variant="outline" onClick={()=>scrollToId('coaching-packages')}>{copy('packages')}</Button></div><ul className="coaching-chips"><li>{copy('oneOnOne')}</li><li>{copy('games')}</li><li>{copy('demoChip',{percent:number(COACHING_PACKAGES.demoMultiplier*100)})}</li></ul></>} heroAside={<aside className="coaching-example"><span className="coaching-eyebrow">{copy('example')}</span><h2>{copy('exampleSession')}</h2><Crosshair animated="idle" className="coaching-orbit" size={56} aria-hidden="true"/><strong>{copy('goal')}</strong><p>{copy('goalBody')}</p><ul>{['focusFlick','focusTracking','focusControl','customRoutine','writtenNotes'].map(key=><li key={key}><Check size={16} aria-hidden="true"/>{copy(key)}</li>)}</ul></aside>}>
  <span hidden data-boost-game={game}/><section className="coaching-section" aria-labelledby="coaching-services"><span className="coaching-eyebrow">{copy('nav')}</span><h2 id="coaching-services">{copy('services')}</h2>{platforms}<div className="coaching-service-grid" key={game}>
    {services.map((key,index)=><article key={key} data-selected={service===key}>
      <header>
        <CoachingArtwork game={game} focus={key}/>
        <span className="coaching-eyebrow">{faceit?'FACEIT':game==='cs2'?'CS2':'Valorant'} / 0{index+1}</span>
        <h3>{focusName(key)}</h3>
      </header>
      <ul>{copy(key+(game==='cs2'?'Cs':'Val')).split('|').map(item=><li key={item}>{item}</li>)}</ul>
      <div className="focus-actions">
        <Button variant="ghost" aria-pressed={service===key} aria-label={copy('chooseService')+' · '+focusName(key)} onClick={()=>{setService(key);scrollToId('coaching-packages')}}>
          {service===key&&<Check size={16}/>}{service===key?t("payment.selected"):copy('chooseService')}<ArrowRight size={16}/>
        </Button>
        {key==='analysis'&&<a href="#send-clip" onClick={()=>setWorkspace(true)} className="coaching-inline-link">{copy('sendClip')}</a>}
      </div>
    </article>)}
  </div></section>
  <details id="send-clip" className="coaching-section coaching-clip-panel" open={workspace} onToggle={event=>setWorkspace(event.currentTarget.open)}><summary><h2>{copy("sendClip")}</h2></summary><p>{copy("uploadHint")}</p>{workspace&&<CoachingWorkspace/>}</details>
  <section className="coaching-section" aria-labelledby="coaching-session"><h2 id="coaching-session">{copy('sessionTitle')}</h2><StepTimeline steps={['before','during','after'].map(key=>({title:copy(key),body:copy(key+'Body')}))}/><Tabs defaultValue="aim" className="coaching-deliverable"><p className="coaching-eyebrow">{copy('exampleFormat')}</p><TabsList aria-label={copy('exampleFormat')}>{services.map(key=><TabsTrigger key={key} value={key}>{focusName(key)}</TabsTrigger>)}</TabsList>{services.map(key=><TabsContent key={key} value={key}><h3>{copy('example')} · {focusName(key)}</h3>{key==='aim'&&<div className="coaching-mock-routine">{['focusFlick','focusTracking','focusControl'].map(item=><div key={item}><span>{copy(item)}</span><b>05:00</b></div>)}</div>}{key==='sense'&&<svg className="coaching-map" viewBox="0 0 400 160" aria-hidden="true"><path d="M20 20h130v40h90V20h140v120H240v-40h-90v40H20Z" fill="currentColor" fillOpacity=".07" stroke="currentColor"/><path d="M70 100 180 65l140 40" stroke="currentColor" strokeDasharray="4 6" fill="none"/>{[70,180,320].map((x,i)=><g key={x}><circle cx={x} cy={i===1?65:100} r="12" fill="currentColor" fillOpacity=".2"/><circle cx={x} cy={i===1?65:100} r="3" fill="currentColor"/></g>)}</svg>}{key==='analysis'&&<ol className="coaching-mock-notes"><li><time>00:12</time>{copy('goal')}</li><li><time>00:38</time>{copy('writtenNotes')}</li></ol>}{key==='live'&&<div className="coaching-mock-call"><Headphones size={40} aria-hidden="true"/><b>{copy('oneOnOne')}</b><ul><li>{copy('goal')}</li><li>{copy('customRoutine')}</li><li>{copy('writtenNotes')}</li></ul></div>}<p>{copy(examples[key])}</p></TabsContent>)}</Tabs></section>
  <section ref={packages} id="coaching-packages" className="coaching-section" aria-labelledby="coaching-packages-title"><h2 id="coaching-packages-title">{copy('plans')}</h2>
  {platforms}
  {faceit&&<p>{copy('faceitFocus')}</p>}
  <SegmentedControl<'EU'|'NA'> label={t('calculator.region')} className="coaching-pills" value={region} onChange={setRegion} options={['EU','NA'].map(value=>({value:value as 'EU'|'NA',label:t('calculator.region')+' · '+value}))}/>
  <SegmentedControl<typeof services[number]> className="coaching-pills" label={copy('services')} value={service} onChange={setService} options={services.map(key=>({value:key,label:focusName(key),icon: (()=>{const Icon=icons[key];return <Icon size={18}/>})()}))}/><SegmentedControl<CoachingPlan> className="coaching-pills" label={copy('plans')} value={plan} onChange={setPlan} options={COACHING_PLANS.map(key=>({value:key,label:copy(key)}))}/><div className="coaching-plan-grid"><article className="coaching-package"><div className="coaching-package-heading"><div><span className="coaching-eyebrow">{faceit?'FACEIT':game==='cs2'?'CS2':'Valorant'} · {region} · {focusName(service)}</span><h3>{copy(plan)}</h3><p>{quote.sessions===1?copy('oneSession'):copy('sessions',{count:number(quote.sessions)})} × {quote.minutes} min</p></div>{plan!=='demo'&&quote.saving>0&&<span className="coaching-saving">{copy('save',{percent:number(quote.saving*100)})}</span>}</div><dl className="coaching-package-prices"><div><dt>{copy('perSession')}</dt><dd>{money(quote.perSession)}</dd></div><div><dt>{copy('total')}</dt><dd>{money(quote.total)}</dd></div></dl><fieldset className="coaching-addons"><legend>{copy('addons')}</legend>{COACHING_ADDONS.map(key=><button type="button" aria-pressed={addons.includes(key)} key={key} onClick={()=>setAddons(current=>current.includes(key)?current.filter(item=>item!==key):[...current,key])}><Check size={16} aria-hidden="true"/>{copy(key==='voice'?'voiceAddon':'writtenAddon')}</button>)}</fieldset><p>{copy('schedule')}</p><Button asChild variant="hero"><Link to={checkout}>{copy('requestPackage')}<ArrowRight size={18}/></Link></Button></article><CoachingPriceChart selected={plan}/></div></section>
  <section className="coaching-section" aria-labelledby="coaching-videos"><h2 id="coaching-videos">{copy('videoTitle')}</h2><SegmentedControl<'valorant'|'cs2'> label={copy('videoTitle')} value={videoGame} onChange={setVideoGame} options={[{value:'valorant',label:'Valorant'},{value:'cs2',label:'Counter-Strike 2'}]}/><CoachingPreview game={videoGame} key={videoGame}/></section>
  {COACHES.length>0&&<section className="coaching-section"><h2>{copy('coachesTitle')}</h2><div className="coaching-service-grid">{COACHES.map(coach=><article key={coach.id}><h3>{coach.name}</h3><p>{coach.bio}</p><p>{coach.games.join(' · ')}</p></article>)}</div></section>}
  <section className="coaching-section coaching-faq" aria-labelledby="coaching-faq"><h2 id="coaching-faq">{copy('faqTitle')}</h2><Accordion type="single" collapsible>{['Demo','Plan','Clips','Voice','Refund'].map(key=><AccordionItem value={key} key={key}><AccordionTrigger>{copy('faq'+key+'Q')}</AccordionTrigger><AccordionContent>{copy('faq'+key+'A')}{key==='Refund'&&<> <Link className="coaching-inline-link" to="/refund-policy">{t('footer.refundPolicy')}</Link></>}</AccordionContent></AccordionItem>)}</Accordion></section>
  <section className="coaching-final"><div><h2>{copy('finalTitle')}</h2><p>{copy('finalBody')}</p></div><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button></section>
  {dock&&<div className="coaching-mobile-dock"><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button></div>}
 </PageShell>
}
