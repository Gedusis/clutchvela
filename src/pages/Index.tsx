import './commerce-typography.css';
import { Header } from "@/components/sections/Header";
import { PriceCalculator } from "@/components/calculator/PriceCalculator";
import { Bundles } from "@/components/sections/Bundles";
import { Footer } from "@/components/sections/Footer";
import {useCallback,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import type {GameId,ServiceType} from '@/data/pricing';

export default function Configure() {
  const [params]=useSearchParams();
  const [selection,setSelection]=useState({game:params.get('game')==='cs2'?'cs2':'valorant',service:params.get('service')||'rank',mapId:params.get('map')||'mirage'});
  const update=useCallback((game:GameId,service:ServiceType,mapId:string)=>setSelection({game,service,mapId}),[]);
  return <div className="commerce-type product-page min-h-screen bg-background text-foreground"><Header variant="product" game={selection.game as GameId}/><main id="main-content"><PriceCalculator onSelectionChange={update}/><Bundles game={selection.game as GameId} service={selection.service as ServiceType} mapId={selection.mapId}/></main><Footer /></div>;
}
