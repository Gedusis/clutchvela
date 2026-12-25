import {readFileSync, readdirSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {ChartStyle} from "@/components/ui/chart";
import {edgeHandler} from "../../supabase/tests/edge-handler.mjs";
import {protect} from "../../supabase/functions/_shared/httpPolicy";
import {createPreviewHandler} from "../../supabase/functions/discord-preview/handler";

const origin="https://example.invalid";
const diagnostic="private@example.invalid SQL details";
const request=(method:string,site?:string)=>new Request(origin,{method,headers:site?{Origin:site}:{}});
beforeEach(()=>{vi.spyOn(console,"warn").mockImplementation(()=>{});});
afterEach(()=>{vi.restoreAllMocks();});

for(const name of readdirSync("supabase/functions").filter(n=>!n.startsWith("_"))){
  it(name+" filters actual requests and preflights and returns sanitized errors",async()=>{
    const discord=name==="discord-preview";
    const server=["notification-email","stripe-webhook"].includes(name);
    const handler=edgeHandler(name,class {},{},{
      "../_shared/selection.ts":{}, "../_shared/membership.ts":{}, "../_shared/pricing.ts":{},
      "../_shared/operational.ts":{}, "../_shared/requestBody.ts":{}, "../_shared/actionLimit.ts":{},
      "../_shared/checkoutOrigin.ts":{}, "./handler.ts":{createPreviewHandler},
    });
    for(const method of ["OPTIONS",discord?"GET":"POST"]){
      for(const site of [origin+".example","null",...(server?[origin]:[])]){
        const blocked=await handler(request(method,site));
        expect(blocked.status).toBe(403);
        expect(blocked.headers.has("Access-Control-Allow-Origin")).toBe(false);
        expect(await blocked.json()).toEqual({error:"Invalid request"});
      }
    }
    if(!server){
      const pre=await handler(request("OPTIONS",origin));
      expect(pre.ok).toBe(true);
      expect(pre.headers.get("Access-Control-Allow-Origin")).toBe(origin);
      expect(pre.headers.get("Vary")).toContain("Origin");
    }
    const error=await handler(request("PUT",server?undefined:origin));
    expect(error.status).toBe(405);
    expect(error.headers.get("Access-Control-Allow-Origin")).toBe(server?null:origin);
    expect(await error.json()).toEqual({error:"Invalid request"});
    expect(console.warn).toHaveBeenLastCalledWith(error.headers.get("X-Request-Id"),"RequestError");
  });
}
it("keeps status and retry headers while dropping diagnostic bodies and thrown details",async()=>{
  for(const status of [400,401,403,409,413,429,500,503]){
    const handle=protect(async()=>new Response(diagnostic,{status,headers:{"Retry-After":"60"}}),"browser",()=>origin);
    const r=await handle(request("POST",origin));
    expect(r.status).toBe(status);
    expect(r.headers.get("Retry-After")).toBe("60");
    expect(await r.json()).toEqual({error:status>=500?"Service unavailable":"Invalid request"});
  }
  const handle=protect(async()=>{throw Object.assign(new TypeError(diagnostic),{name:diagnostic});},"browser",()=>origin);
  const r=await handle(request("POST",origin));
  expect(r.status).toBe(500);
  expect(await r.json()).toEqual({error:"Service unavailable"});
  expect(console.warn).toHaveBeenLastCalledWith(r.headers.get("X-Request-Id"),"TypeError");
  for(const args of vi.mocked(console.warn).mock.calls)
    expect(args).toEqual([expect.stringMatching(/^[a-f0-9]{8}$/),expect.stringMatching(/^(RequestError|ServerError|TypeError)$/)]);
});
it("withholds SDK exception details on rejected Stripe signatures",async()=>{
  const handle=edgeHandler("stripe-webhook",class {
    webhooks={constructEventAsync(){throw Error(diagnostic);}};
  },{});
  const result=await handle(new Request(origin,{method:"POST",headers:{"stripe-signature":"fixture"},body:diagnostic}));
  expect(result.status).toBe(400);
  expect(await result.json()).toEqual({error:"Invalid request"});
  expect(console.warn).toHaveBeenCalledExactlyOnceWith(result.headers.get("X-Request-Id"),"RequestError");
});

const hostile='"><script>bad()</script><img src=x onerror="bad()">\'&';
it("renders hostile review fields as text in both cards and dialogs",()=>{
  const source=readFileSync("dist/app.js","utf8");
  const fragment=(a:string,b:string)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
  const helpers=fragment("const escapeMarkup","document.querySelector(\".proofCount");
  const review=fragment("function reviewCard","const rail=");
  const click=fragment("document.addEventListener('click',event=>{const b=event.target.closest('[data-review]')","const requestedService=");
  const row=Array(5).fill(hostile);
  const root=document.createElement("div");
  const card=new Function("document","reviews","show",helpers+"\nconst discordGlyph='';\n"+review+click+"\nreturn reviewCard;");
  const render=card(root,[row],(html:string)=>{root.innerHTML=html;});
  root.innerHTML=render(row);
  expect(root.querySelector("button")?.dataset.review).toBe(hostile);
  expect(root.querySelector("b")?.textContent).toBe(hostile);
  expect(root.querySelector("script,[onerror]")).toBeNull();
  root.querySelector("button")!.click();
  expect(root.querySelector("h3")?.textContent).toBe(hostile);
  expect(root.querySelector("img")?.alt).toBe(hostile+" "+hostile);
  expect(root.querySelector("script,[onerror]")).toBeNull();
});
it("keeps chart configuration inside a single scoped style",()=>{
  const config={valid:{color:"hsl(var(--accent))"},[hostile]:{color:"red"},bad:{color:"red;} body{display:none"}};
  expect(renderToStaticMarkup(<ChartStyle id={hostile} config={config}/>)).toBe("");
  const html=renderToStaticMarkup(<ChartStyle id="chart-1" config={config}/>);
  expect(html).toContain("--color-valid");
  expect(html).not.toMatch(/script|onerror|display:none/);
});
