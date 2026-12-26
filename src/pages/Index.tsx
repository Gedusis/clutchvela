import './commerce-typography.css';
import { Header } from "@/components/sections/Header";
import { PriceCalculator } from "@/components/calculator/PriceCalculator";
import { Bundles } from "@/components/sections/Bundles";
import { Footer } from "@/components/sections/Footer";
import {useCallback,useState} from 'react';
import {useLocale} from '@/i18n/LocaleContext';
import {Link,Navigate,useSearchParams} from 'react-router-dom';
import type {GameId,ServiceType} from '@/data/pricing';

export default function Configure() {
  const [params]=useSearchParams();
  const [selection,setSelection]=useState({game:params.get('game')==='cs2'?'cs2':'valorant',service:params.get('service')||'rank',mapId:params.get('map')||'mirage',editor:""});
  const update=useCallback((game:GameId,service:ServiceType,mapId:string,editor:string)=>setSelection({game,service,mapId,editor}),[]);
  const {t}=useLocale();
  const requested=params.get('service');
  if(requested==='coaching'||requested==='faceit'||requested==='leveling'){
    const next=new URLSearchParams(params);
    next.set('game',requested==='faceit'?'cs2':selection.game);
    const path=requested==='leveling'?'/account-leveling':'/coaching';
    return <Navigate replace to={path+'?'+next.toString()}/>;
  }
  if(requested&&!['rank','placement','wins',...(params.get("game")==='cs2'?['map','wingman']:[])].includes(requested)){
    return <div className="commerce-type product-page min-h-screen"><Header variant="product" game={selection.game as GameId}/>
      <main id="main-content" className="container max-w-2xl py-16">
        <h1 className="text-2xl font-bold">{t('journey.unknown')}</h1>
        <Link className="context-link mt-6 inline-block py-3" reloadDocument to="/#services">{t('productFlow.services')}</Link>
      </main><Footer/></div>;
  }
  return <div className="commerce-type product-page min-h-screen bg-background text-foreground"><Header variant="product" game={selection.game as GameId}/><main id="main-content"><PriceCalculator onSelectionChange={update}/><Bundles game={selection.game as GameId} service={selection.service as ServiceType} mapId={selection.mapId} editor={selection.editor}/></main><Footer /></div>;
}
