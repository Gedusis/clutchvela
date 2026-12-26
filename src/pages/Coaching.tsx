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
import {Check,ArrowRight} from '@/components/icons/ClutchIcon';
import {useLocale} from '@/i18n/LocaleContext';
import {COACHING_FOCUS,COACHING_PLANS,COACHING_ADDONS,coachingQuote,type CoachingPlan,type CoachingAddon} from '@/data/coachingPackages';
import {CoachingWorkspace} from '@/pages/CoachingStudio';
import {COACHES} from '@/data/coaches';
import './coaching-page.css';
import '../components/calculator/boost-summary.css';
import './coaching-sales.css';
const practicePhotos={
 valorant:{aim:'/maps/valorant/ascent-mid.jpg',sense:'/maps/valorant/ascent-market.jpg',analysis:'/assets/valorant.webp',live:'/maps/valorant/ascent-spawn.jpg'},
 cs2:{aim:'/maps/cs2/ancient.jpg',sense:'/maps/cs2/anubis.jpg',analysis:'/assets/cs2.webp',live:'/maps/cs2/nuke.jpg'}
};
// Coordinates use the 320 × 180 overlay. Keep them paired with the specific photos above.
const practiceMarks={
 valorant:{aim:[164,107],angles:[[33,119],[268,118]],live:[159,111]}, // Stair peek, then the two Market arches
 cs2:{aim:[183,85],angles:[[89,83],[220,86]],live:[242,97]}, // Ancient A boxes, then Anubis stairs and Connector
};
const services=COACHING_FOCUS;
const examples={aim:'exampleAim',sense:'exampleSense',analysis:'exampleAnalysis',live:'exampleLive'};
function scrollToId(id:string){
 const target=document.getElementById(id);
 target?.focus({preventScroll:true});
 target?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
export default function Coaching(){
 const {pathname,search}=useLocation();
 const {t}=useLocale();
 if(import.meta.env.MODE !== 'public-preview' && pathname==='/coaching-studio')return <PageShell className="coaching-page" title={t('coachingPage.sendClip')} subtitle={t('coachingPage.uploadHint')}><CoachingWorkspace/></PageShell>;
 return <CoachingPage key={search}/>;
}
function CoachingPage(){
 const {t,language}=useLocale(),copy=(key:string,values?:Record<string,string|number>)=>t('coachingPage.'+key,values);
 const [params]=useSearchParams(),[game,setGame]=useState<'valorant'|'cs2'>((()=>{if(params.get('game'))return params.get('game')==='cs2'?'cs2':'valorant';try{return sessionStorage.getItem('cv-coaching-game')==='cs2'?'cs2':'valorant'}catch{return 'valorant'}})());
 const [service,setService]=useState<typeof services[number]>(services.find(key=>key===params.get('focus'))??'aim');
 const [plan,setPlan]=useState<CoachingPlan>(COACHING_PLANS.find(key=>key===params.get('plan'))??'demo');
 const [addons,setAddons]=useState<CoachingAddon[]>(COACHING_ADDONS.filter(key=>params.get('addons')?.split(',').includes(key)));
 const [dock,setDock]=useState(false);
 const [region,setRegion]=useState<'EU'|'NA'>(params.get('region')==='NA'?'NA':'EU');
 const [faceit,setFaceit]=useState(game==='cs2'&&params.get('service')==='faceit');
 const [videoGame,setVideoGame]=useState(game);
 useEffect(()=>{try{sessionStorage.setItem('cv-coaching-game',game)}catch{/* Session storage is optional. */}},[game]);
 const summary=useRef<HTMLElement>(null),quote=coachingQuote(plan,addons),number=(n:number)=>new Intl.NumberFormat(language).format(n);
 useEffect(()=>{const nodes=[...document.querySelectorAll<HTMLElement>('.coaching-sales .coaching-section')];if(matchMedia('(prefers-reduced-motion: reduce)').matches||typeof IntersectionObserver==='undefined')return;const animations:Animation[]=[];const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){const node=entry.target as HTMLElement;if(node.animate)animations.push(node.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,delay:nodes.indexOf(node)%3*60,easing:'ease-out'}));observer.unobserve(node)}})},{threshold:.08});nodes.forEach(node=>observer.observe(node));return()=>{observer.disconnect();animations.forEach(animation=>animation.cancel())}},[]);
 const demo=()=>{setPlan('demo');scrollToId('coaching-session-options')};
 useEffect(()=>{
  if(typeof IntersectionObserver==='undefined')return;
  const hero=document.querySelector('.coaching-sales main>section:first-child');
  const footer=document.querySelector('.coaching-sales footer');
  const visible=new Set<Element>();
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(entry.isIntersecting)visible.add(entry.target);
    else visible.delete(entry.target);
   }
   setDock(visible.size===0);
  });
  for(const node of [hero,summary.current,footer])if(node)observer.observe(node);
  return()=>observer.disconnect();
 },[]);
 const selectionQuery=new URLSearchParams({game,service:faceit?'faceit':'coaching',focus:service,plan,region,addons:addons.join(',')}).toString();
 const checkout='/checkout?'+selectionQuery;
 const previousSelection=useRef(selectionQuery);
 useEffect(()=>{
  // Mirror the calculator. Preserve the current history entry and scroll position as choices change.
  if(previousSelection.current===selectionQuery||window.location.pathname!=='/coaching')return;
  previousSelection.current=selectionQuery;
  const url=new URL(window.location.href);
  url.search=selectionQuery;
  window.history.replaceState(window.history.state,'',url);
 },[selectionQuery]);
 const focusName=(key:typeof services[number])=>copy(key==='sense'&&game==='cs2'?'utility':key);
 const {aim:[aimX,aimY],angles,live:[callX,callY]}=practiceMarks[game];
 const mapPhoto=game==='cs2'?'/maps/cs2/mirage.jpg':'/maps/valorant/ascent-b.jpg';
 const round=copy(game==='cs2'?'roundCs':'roundVal');
 const gameLabel=faceit?'CS2 · FACEIT':game==='cs2'?'CS2':'Valorant';
 const sessionCount=quote.sessions===1?copy('oneSession'):copy('sessions',{count:number(quote.sessions)});
 const gameIcon=(id:'valorant'|'cs2')=><span className="boost-game-icon" data-game={id}>
  <img alt="" width="22" height="22" src={id==='valorant'?'/games/valorant.svg':'/games/counterstrike.svg'}/>
 </span>;
 return <PageShell game={game} className="coaching-page coaching-sales" eyebrow={faceit?t('productFlow.faceit'):copy('nav')}
   title={copy('plans')} subtitle={copy('heroBody')}>
  <div id="coaching-packages" className="coaching-plan-grid" data-boost-game={game}>
   <div className="coaching-choices">
    <div className="coaching-setup">
     <div>
      <h2>{copy('chooseGame')}</h2>
      <SegmentedControl<'valorant'|'cs2'|'faceit'> className="coach-games" label={copy('chooseGame')} value={faceit?'faceit':game}
       onChange={key=>{
        const next=key==='faceit'?'cs2':key;
        setGame(next);setVideoGame(next);setFaceit(key==='faceit');
       }}
       options={[
        {value:'valorant',label:'Valorant',icon:gameIcon('valorant')},
        {value:'cs2',label:'CS2',icon:gameIcon('cs2')},
        {value:'faceit',label:'CS2 · FACEIT'}
       ]}/>
     </div>
     <div>
      <h2>{t('calculator.region')}</h2>
      <SegmentedControl<'EU'|'NA'> label={t('calculator.region')} value={region} onChange={setRegion}
       options={[{value:'EU',label:'EU'},{value:'NA',label:'NA'}]}/>
     </div>
    </div>
    {faceit&&<p className="coach-faceit-note">{copy('faceitFocus')}</p>}
    <section aria-labelledby="coaching-services">
     <h2 id="coaching-services">{copy('services')}</h2>
     <div className="coaching-focus-grid">
      {services.map(key=><h3 key={key}>
       <button type="button" aria-pressed={service===key} onClick={()=>setService(key)}>
        <CoachingArtwork game={game} focus={key}/>
        <span className="session-choice" aria-hidden="true"/>
        <span>{focusName(key)}</span>
       </button>
      </h3>)}
     </div>
     <ul className="coach-focus-notes" aria-live="polite" aria-atomic="true">
      {copy(service+(game==='cs2'?'Cs':'Val')).split('|').map(item=><li key={item}><Check size={17}/>{item}</li>)}
     </ul>
     <button type="button" className="coaching-inline-link inline-flex min-h-11 items-center gap-2 text-sm" onClick={()=>scrollToId("coaching-session")}>
      {copy("exampleSession")} · {focusName(service)} <ArrowRight size={16}/>
     </button>
    </section>
    <section id="coaching-session-options" tabIndex={-1} aria-labelledby="coach-session-heading">
     <h2 id="coach-session-heading">{copy('sessionOptions')}</h2>
     <CoachingPriceChart selected={plan} onSelect={setPlan}/>
    </section>
   </div>
   <aside ref={summary} id="coaching-summary" tabIndex={-1} className="coaching-package" aria-labelledby="coach-order-heading">
    <header>
     <img src={'/assets/'+game+'.webp'} alt=""/>
     <span>{gameLabel} · {region}</span>
     <h2 id="coach-order-heading">{t('calculator.orderSummary')}</h2>
    </header>
    <div className="coach-receipt">
     <h3>{focusName(service)}</h3>
     <dl>
      <div><dt>{copy(plan)}</dt><dd>{sessionCount} × {quote.minutes} min</dd></div>
      <div><dt>{copy('perSession')}</dt><dd><SummaryPrice value={quote.perSession}/></dd></div>
     </dl>
     <fieldset className="coaching-addons">
      <legend>{copy('addons')}</legend>
      {COACHING_ADDONS.map(key=><button type="button" aria-pressed={addons.includes(key)} key={key}
       onClick={()=>setAddons(current=>current.includes(key)?current.filter(item=>item!==key):[...current,key])}>
       <Check size={18}/>{copy(key==='voice'?'voiceAddon':'writtenAddon')}
      </button>)}
     </fieldset>
     <div className="coach-total">
      <span>{copy('total')}</span>
      <SummaryPrice value={quote.total} announce/>
     </div>
     {import.meta.env.MODE === "public-preview" ? <Button disabled>{t("experience.closed")}</Button> : <>
     <Button asChild variant="hero"><Link to={checkout}>{copy('requestPackage')}<ArrowRight size={18}/></Link></Button>
     <p className="text-pretty">{t("purchase.assignment")} {service==='analysis'&&copy('afterPayment')}</p>
     <Link className="coaching-inline-link inline-flex min-h-11 items-center text-sm" target="_blank" rel="noopener noreferrer"
      to={"/contact?"+new URLSearchParams({source:"catalog",topic:t("purchase.availability")+" · "+gameLabel+" · "+region+" · "+copy(plan)})}>{t("purchase.availability")}</Link></>}
    </div>
   </aside>
  </div>

  <section className="coaching-section [&_p]:text-pretty" aria-labelledby="coaching-session">
   <h2 id="coaching-session" tabIndex={-1}>{copy('sessionTitle')}</h2>
   <div className="coach-walkthrough">
    <StepTimeline steps={['before','during','after'].map(key=>({title:copy(key),body:copy(key+'Body')}))}/>
    <aside className="round-review">
    <div className="round-cover">
      <img src={mapPhoto} alt=""/>
      <span>{gameLabel} / {copy('exampleSession')}</span>
      <h2>{round}</h2>
    </div>
    <ol>{copy(game==='cs2'?'reviewCs':'reviewVal').split('|').map((note,i)=>
      <li key={note}><time dateTime={'PT'+[12,18,24][i]+'S'}>00:{[12,18,24][i]}</time>{note}</li>
    )}</ol>
  </aside>
   </div>
   <Tabs defaultValue={service} key={service} className="coaching-deliverable">
    <h3>{copy('exampleSession')} · {gameLabel}</h3>
    <TabsList aria-label={copy('exampleFormat')}>{services.map(key=><TabsTrigger key={key} value={key}>{focusName(key)}</TabsTrigger>)}</TabsList>
    {services.map(key=><TabsContent key={key} value={key}>
      <div className="round-frame" aria-hidden="true">
        <img src={practicePhotos[game][key]} alt="" loading="lazy"/>
        <svg viewBox="0 0 320 180" fill="none" stroke="white" strokeWidth="2">
          {key==='aim'&&<path transform={`translate(${aimX} ${aimY})`} strokeWidth="1.5" d="M-6 0h4m4 0h4M0-6v4m0 4v4"/>}
          {key==='sense'&&angles.map(([x,y])=><g key={x}>
            <line x1="160" y1="180" x2={x} y2={y} strokeDasharray="4 4" strokeWidth="1.25"/>
            <circle cx={x} cy={y} r="7" stroke="currentColor"/>
          </g>)}
          {key==='analysis'&&<>
            <path d="M18 158h284" opacity=".65"/><path stroke="currentColor" strokeWidth="4" d="M18 158h114"/>
            <circle cx="132" cy="158" r="5" fill="white"/>
            <path d="M26 23v12m6-12v12" strokeWidth="3"/>
          </>}
          {key==='live'&&<g strokeLinecap="round" strokeLinejoin="round">
            <path d={`M110 149H${callX-149+callY}L${callX-9} ${callY+9}`} strokeWidth="1.5"/>
            <circle cx={callX} cy={callY} r="12" stroke="currentColor"/>
            <circle cx={callX} cy={callY} r="3" fill="white" stroke="none"/>
            <rect x="14" y="132" width="96" height="34" rx="17" fill="var(--cv-background)" fillOpacity=".9" stroke="none"/>
            <g stroke="currentColor" strokeWidth="1.6">
              <rect x="28" y="140" width="7" height="11" rx="3.5"/>
              <path d="M25 148a6.5 6.5 0 0 0 13 0m-6.5 7v3"/>
            </g>
            {[2,5,3,8,11,6,3,5,9,4,2].map((h,i)=><path key={i} strokeWidth="2.5" d={`M${48+i*5} ${149-h}v${h*2}`}/>)}
          </g>}
        </svg>
      </div>
      <p>{copy(examples[key])}</p>
    </TabsContent>)}
  </Tabs></section>
  <section className="coaching-section coach-library" aria-labelledby="coaching-videos">
   <div className="coach-library-heading">
    <h2 id="coaching-videos">{copy('videoTitle')}</h2>
    <SegmentedControl<'valorant'|'cs2'> label={copy('videoTitle')} value={videoGame} onChange={setVideoGame}
     options={[{value:'valorant',label:'Valorant'},{value:'cs2',label:'Counter-Strike 2'}]}/>
   </div>
   <CoachingPreview game={videoGame} key={videoGame}/>
  </section>
  {COACHES.length>0&&<section className="coaching-section"><h2>{copy('coachesTitle')}</h2><div className="coaching-service-grid">{COACHES.map(coach=><article key={coach.id}><h3>{coach.name}</h3><p>{coach.bio}</p><p>{coach.games.join(' · ')}</p></article>)}</div></section>}
  <section className="coaching-section coaching-faq" aria-labelledby="coaching-faq"><h2 id="coaching-faq">{copy('faqTitle')}</h2><Accordion type="single" collapsible>{['Demo','Plan','Clips','Voice','Refund'].map(key=><AccordionItem value={key} key={key}><AccordionTrigger>{copy('faq'+key+'Q')}</AccordionTrigger><AccordionContent>{copy('faq'+key+'A')}{key==='Refund'&&<> <Link className="coaching-inline-link" to="/refund-policy">{t('footer.refundPolicy')}</Link></>}</AccordionContent></AccordionItem>)}</Accordion></section>
  <section className="coaching-final"><div><h2>{copy('finalTitle')}</h2><p className="text-pretty">{copy('finalBody')}</p></div><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button></section>
  {dock&&<div className="coaching-mobile-dock">
   <div><strong><SummaryPrice value={quote.total}/></strong><small>{focusName(service)} · {quote.sessions} × {quote.minutes} min</small></div>
   <Button variant="hero" onClick={()=>scrollToId('coaching-summary')}>{t('productFlow.showDetails')}<ArrowRight size={16}/></Button>
  </div>}
 </PageShell>
}
