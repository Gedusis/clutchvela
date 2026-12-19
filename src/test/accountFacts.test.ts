import {it,expect} from "vitest";
import {blank,parseSkins} from "@/lib/catalog";
import {titleFor,matching,photoIndex,linkPhoto,publishable,withCounts} from "@/lib/accountFacts";
const images=["Oni Phantom","Another"].map((alt,i)=>({alt,storage_path:String(i),sort_order:i,is_cover:!i}));
const skins=parseSkins("Oni Phantom\nGaia");
const a={...blank(),rank:"Immortal 1",region:"EU",level:542,price_cents:30000,images,skins};

it("requires a real region, rank, cover and individual photo checks",()=>{
 expect(publishable(a,["0","1"])).toBe(true);
 expect(publishable(a,["0"])).toBe(false);
 for(const patch of [{rank:"  "},{region:""},{images:[images[1]]}])expect(publishable({...a,...patch},["0","1"])).toBe(false);
});
it("omits missing facts and prefers an override",()=>{
 expect(titleFor({...a,region:""},"Level")).toBe("Immortal 1 – Level 542");
 expect(titleFor({...a,title:"Custom"},"Level")).toBe("Custom");
 expect(withCounts(a).agents_owned).toBeNull();
 expect(withCounts({...a,agents:["X","X","Y"]}).agents_owned).toBe(2);
 expect(withCounts(a).skins_count).toBeNull();
 expect(withCounts({...a,skins_count:47}).skins_count).toBe(47);
});
it("searches live and resolves explicit captions ahead of auto matching",()=>{
 expect(matching(skins," PHAN ")).toEqual([skins[0]]);
 expect(photoIndex(skins[0],images)).toBe(0);
 expect(photoIndex(skins[1],images)).toBe(-1);
 expect(photoIndex(skins[0],linkPhoto(images,"Oni Phantom","1"))).toBe(1);
});