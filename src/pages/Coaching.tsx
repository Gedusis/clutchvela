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
const practicePhotos={
 valorant:{aim:'/maps/valorant/ascent-mid.jpg',sense:'/maps/valorant/ascent-market.jpg',analysis:'/assets/valorant.webp',live:'/maps/valorant/ascent-spawn.jpg'},
 cs2:{aim:'/maps/cs2/ancient.jpg',sense:'/maps/cs2/anubis.jpg',analysis:'/assets/cs2.webp',live:'/maps/cs2/nuke.jpg'}
};
// Coordinates use the 320 × 180 overlay. Keep them paired with the specific photos above.
const practiceMarks={
 valorant:{aim:[164,107],angles:[[33,119],[254,118]]}, // Stair peek, then the two Market arches
 cs2:{aim:[183,85],angles:[[89,83],[211,89]]}, // Ancient A boxes, then Anubis stairs and canal
};
const services=['aim','sense','analysis','live'] as const;
const icons={aim:Crosshair,sense:Map,analysis:Route,live:Headphones};
const examples={aim:'exampleAim',sense:'exampleSense',analysis:'exampleAnalysis',live:'exampleLive'};
function scrollToId(id:string){document.getElementById(id)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
export default function Coaching(){
 const {pathname,search}=useLocation();
 const {t}=useLocale();
 if(pathname==='/coaching-studio')return <PageShell className="coaching-page" title={t('coachingPage.sendClip')} subtitle={t('coachingPage.uploadHint')}><CoachingWorkspace/></PageShell>;
 return <CoachingPage key={search}/>;
}
function CoachingPage(){
 const {t,language}=useLocale(),copy=(key:string,values?:Record<string,string|number>)=>t('coachingPage.'+key,values);
 const location=useLocation();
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
 const {aim:[aimX,aimY],angles}=practiceMarks[game];
 const mapPhoto=game==='cs2'?'/maps/cs2/mirage.jpg':'/maps/valorant/ascent-b.jpg';
 const round=copy(game==='cs2'?'roundCs':'roundVal');
 const gameLabel=faceit?'FACEIT':game==='cs2'?'CS2':'Valorant';
 const platforms=<SegmentedControl<'valorant'|'cs2'|'faceit'> className="coaching-pills" label={copy('chooseGame')} value={faceit?'faceit':game}
   onChange={key=>{const next=key==='faceit'?'cs2':key;setGame(next);setVideoGame(next);setFaceit(key==='faceit')}}
   options={[{value:'valorant',label:'Valorant'},{value:'cs2',label:'CS2'},{value:'faceit',label:'CS2 · FACEIT'}]}/>;
 return <PageShell className="coaching-page coaching-sales" eyebrow={faceit?t('productFlow.faceit'):copy('nav')} title={copy('heroTitle')} subtitle={copy('heroBody')} heroActions={<><div className="coaching-hero-actions"><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button><Button variant="outline" onClick={()=>scrollToId('coaching-packages')}>{copy('packages')}</Button></div><p className="session-meta">{gameLabel} · {copy('oneOnOne')} · {copy('demo')} 30 min · {money(coachingQuote('demo').total)}</p></>}
  heroAside={<aside className="round-review">
    <div className="round-cover">
      <img src={mapPhoto} alt=""/>
      <span>{gameLabel} / {copy('exampleSession')}</span>
      <h2>{round}</h2>
    </div>
    <ol>{copy(game==='cs2'?'reviewCs':'reviewVal').split('|').map((note,i)=>
      <li key={note}><time dateTime={'PT'+[12,18,24][i]+'S'}>00:{[12,18,24][i]}</time>{note}</li>
    )}</ol>
  </aside>}>
  <span hidden data-boost-game={game}/><section className="coaching-section" aria-labelledby="coaching-services"><span className="coaching-eyebrow">{copy('nav')}</span><h2 id="coaching-services">{copy('services')}</h2>{platforms}<div className="coaching-service-grid" key={game}>
    {services.map((key,index)=><article key={key} data-selected={service===key}>
      <header>
        <CoachingArtwork game={game} focus={key}/>
        <span className="coaching-eyebrow">{faceit?'FACEIT':game==='cs2'?'CS2':'Valorant'} / 0{index+1}</span>
        <h3>{focusName(key)}</h3>
      </header>
      <ul>{copy(key+(game==='cs2'?'Cs':'Val')).split('|').map(item=><li key={item}>{item}</li>)}</ul>
      <div className="focus-actions">
        <Button variant="ghost" aria-pressed={service===key} aria-label={(service===key?t("payment.selected"):copy('chooseService'))+' · '+focusName(key)} onClick={()=>{setService(key);scrollToId('coaching-packages')}}>
          {service===key&&<Check size={16}/>}{service===key?t("payment.selected"):copy('chooseService')}<ArrowRight size={16}/>
        </Button>

      </div>
    </article>)}
  </div></section>

  <section className="coaching-section" aria-labelledby="coaching-session"><h2 id="coaching-session">{copy('sessionTitle')}</h2><StepTimeline steps={['before','during','after'].map(key=>({title:copy(key),body:copy(key+'Body')}))}/><Tabs defaultValue="aim" className="coaching-deliverable">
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
          {key==='live'&&<g strokeLinecap="round" strokeWidth="3">
            {[3,8,4,10,17,9,5,11,3,2,6,14,9,5,3].map((h,i)=><path key={i} d={`M${118+i*6} ${136-h}v${h*2}`}/>)}
          </g>}
        </svg>
      </div>
      <p>{copy(examples[key])}</p>
    </TabsContent>)}
  </Tabs></section>
  <section ref={packages} id="coaching-packages" className="coaching-section" aria-labelledby="coaching-packages-title"><h2 id="coaching-packages-title">{copy('plans')}</h2>
  {platforms}
  {faceit&&<p>{copy('faceitFocus')}</p>}
  <SegmentedControl<'EU'|'NA'> label={t('calculator.region')} className="coaching-pills" value={region} onChange={setRegion} options={['EU','NA'].map(value=>({value:value as 'EU'|'NA',label:t('calculator.region')+' · '+value}))}/>
  <SegmentedControl<typeof services[number]> className="coaching-pills" label={copy('services')} value={service} onChange={setService} options={services.map(key=>({value:key,label:focusName(key),icon: (()=>{const Icon=icons[key];return <Icon size={18}/>})()}))}/><div className="coaching-plan-grid">
  <CoachingPriceChart selected={plan} onSelect={setPlan}/><article className="coaching-package"><div className="coaching-package-heading"><div><span className="coaching-eyebrow">{faceit?'FACEIT':game==='cs2'?'CS2':'Valorant'} · {region} · {focusName(service)}</span><h3>{copy(plan)}</h3><p>{quote.sessions===1?copy('oneSession'):copy('sessions',{count:number(quote.sessions)})} × {quote.minutes} min</p></div>{plan!=='demo'&&quote.saving>0&&<span className="coaching-saving">{copy('save',{percent:number(quote.saving*100)})}</span>}</div><dl className="coaching-package-prices"><div><dt>{copy('perSession')}</dt><dd>{money(quote.perSession)}</dd></div><div><dt>{copy('total')}</dt><dd>{money(quote.total)}</dd></div></dl><fieldset className="coaching-addons"><legend>{copy('addons')}</legend>{COACHING_ADDONS.map(key=><button type="button" aria-pressed={addons.includes(key)} key={key} onClick={()=>setAddons(current=>current.includes(key)?current.filter(item=>item!==key):[...current,key])}><Check size={16} aria-hidden="true"/>{copy(key==='voice'?'voiceAddon':'writtenAddon')}</button>)}</fieldset><p>{copy('schedule')} {service==='analysis'&&copy('afterPayment')}</p><Button asChild variant="hero"><Link to={checkout}>{copy('requestPackage')}<ArrowRight size={18}/></Link></Button></article></div></section>
  <section className="coaching-section" aria-labelledby="coaching-videos"><h2 id="coaching-videos">{copy('videoTitle')}</h2><SegmentedControl<'valorant'|'cs2'> label={copy('videoTitle')} value={videoGame} onChange={setVideoGame} options={[{value:'valorant',label:'Valorant'},{value:'cs2',label:'Counter-Strike 2'}]}/><CoachingPreview game={videoGame} key={videoGame}/></section>
  {COACHES.length>0&&<section className="coaching-section"><h2>{copy('coachesTitle')}</h2><div className="coaching-service-grid">{COACHES.map(coach=><article key={coach.id}><h3>{coach.name}</h3><p>{coach.bio}</p><p>{coach.games.join(' · ')}</p></article>)}</div></section>}
  <section className="coaching-section coaching-faq" aria-labelledby="coaching-faq"><h2 id="coaching-faq">{copy('faqTitle')}</h2><Accordion type="single" collapsible>{['Demo','Plan','Clips','Voice','Refund'].map(key=><AccordionItem value={key} key={key}><AccordionTrigger>{copy('faq'+key+'Q')}</AccordionTrigger><AccordionContent>{copy('faq'+key+'A')}{key==='Refund'&&<> <Link className="coaching-inline-link" to="/refund-policy">{t('footer.refundPolicy')}</Link></>}</AccordionContent></AccordionItem>)}</Accordion></section>
  <section className="coaching-final"><div><h2>{copy('finalTitle')}</h2><p>{copy('finalBody')}</p></div><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button></section>
  {dock&&<div className="coaching-mobile-dock"><Button variant="hero" onClick={demo}>{copy('bookDemo')}</Button></div>}
 </PageShell>
}
