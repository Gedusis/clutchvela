import {BUNDLES,type CalcInput,CS2_MAPS,getRanks,type Bundle} from '@/data/pricing';
export function bundleSelection(bundle:Bundle,mapId=CS2_MAPS[0].id){
 const service=bundle.service||'rank',ranks=getRanks(bundle.game,service),params=new URLSearchParams({game:bundle.game,service,region:'EU',mode:'solo',addons:'',priority:'0',bundle:bundle.id});
 if(bundle.game==='cs2'&&service==='rank'){params.set('fromRating',String(bundle.fromRating));params.set('toRating',String(bundle.toRating));}
 else {params.set('from',String(ranks.findIndex(rank=>rank.id===bundle.fromRankId)));params.set('to',String(ranks.findIndex(rank=>rank.id===bundle.toRankId)));}
 if(service==='map')params.set('map',CS2_MAPS.some(map=>map.id===mapId)?mapId:CS2_MAPS[0].id);
 return params;
}

// Compare endpoints independently so a conflicting option can be explained.
export function compareRoute(input:CalcInput) {
  const ranks=getRanks(input.game,input.service);
  const match=BUNDLES.find(b=>b.game===input.game && (b.service||'rank')===input.service &&
    (b.fromRating!==undefined
      ? b.fromRating===input.fromRating && b.toRating===input.toRating
      : ranks[input.fromIndex!]?.id===b.fromRankId && ranks[input.toIndex!]?.id===b.toRankId));
  const eligible=input.region==='EU'&&input.mode==='solo'&&!input.priority&&!input.addOns.length;
  // Keep explicitly selected bundles editable, but only suggest a cheaper bundle.
  const discounted = match && match.bundlePrice < match.originalPrice ? match : null;
  return {match,eligible,discounted};
}
