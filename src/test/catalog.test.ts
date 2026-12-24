import {it,expect} from "vitest";
import {blank,publicRow,parseSkins,priceCents,type Listing} from "@/lib/catalog";
import {catalogResults,catalogRegions,filters,setPriceRange} from "@/lib/catalogFilters";
import {formatPrice} from "@/i18n/LocaleContext";

it("parses cents and renders account prices in the active currency",()=>{
 expect(priceCents("300,00")).toBe(30000);
 expect(priceCents("0.001")).toBe(0);
 expect(formatPrice(30000/100)).toContain("300");
});
it("imports one skin per line without duplicates or invented tiers",()=>{
 const skins=parseSkins(" Oni Phantom \r\n\noni phantom\nGaia");
 expect(skins.map(x=>x.name)).toEqual(["Oni Phantom","Gaia"]);
 expect(skins[0].tier).toBeNull();
});
it("redacts sold listings even if a stale server returns details",()=>{
 const a=publicRow({slug:"x",status:"sold",price_cents:1,created_at:"",details:{title:"hidden",images:[{}],skins:[{}]}});
 expect([a.title,a.images,a.skins]).toEqual(["",[],[]]);
});
it("applies shared URL filters and keeps sold results last",()=>{
 const row:Listing={...blank(),rank:"Gold 2",level:542,region:"EU",skins_count:4,agents_owned:9,skins:parseSkins("Oni Phantom"),email_access_included:true,price_cents:30000,status:"available"};
 const items:Listing[]=[row,{...row,status:"draft"},{...row,status:"sold",price_cents:100}];
 const q=new URLSearchParams("region=EU&from=Gold&to=Diamond&min=30000&max=30000");
 expect(catalogResults(items,q)).toEqual([row]);
 q.set("max","29999");expect(catalogResults(items,q)).toEqual([]);
 expect(catalogResults(items,new URLSearchParams("sort=low")).map(x=>x.status)).toEqual(["available","sold"]);
 const legacy=new URLSearchParams("name=other&level=999&skins_count=500&agents_owned=50&email_access_included=1&hide=1");
 expect(filters(legacy)).toEqual({});
 expect(catalogResults(items,legacy)).toEqual([row,items[2]]);
 expect(filters(new URLSearchParams("from=fake&max=-1&level=NaN"))).toEqual({});
});
it("updates both price handles together without clearing the selected region or sort",()=>{
 const q=new URLSearchParams("region=NA&sort=low&min=300&max=900&page=2");
 const narrowed=setPriceRange(q,450,625,1000);
 expect(filters(narrowed)).toEqual({region:"NA",min:"450",max:"625"});
 expect(narrowed.has("page")).toBe(false);
 expect(setPriceRange(narrowed,0,1000,1000).toString()).toBe("region=NA&sort=low");
 expect(setPriceRange(q,0,0,1000).get("max")).toBe("0");
});
it("offers NA before stock arrives and filters it separately from EU",()=>{
 const eu:Listing={...blank(),region:"EU",status:"available"};
 const na={...eu,region:"NA"};
 const query=new URLSearchParams("region=NA");
 expect(catalogRegions([eu])).toContain("NA");
 expect(catalogResults([eu],query)).toEqual([]);
 expect(catalogRegions([eu,na])).toEqual(["any","EU","NA"]);
 expect(catalogResults([eu,na],query)).toEqual([na]);
});
