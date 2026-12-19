/// <reference types="node" />
import {protect} from "../../supabase/functions/_shared/httpPolicy";
import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {readJsonBody,RequestBodyError} from '../../supabase/functions/_shared/requestBody';
async function invoke(user:unknown,available=true,token='untrusted-token') {
 let handler:(r:Request)=>Promise<Response>;
 const rpc=vi.fn(()=>({throwOnError:async()=>({data:available})}));
 const getUser=vi.fn(async()=>({data:{user},error:user?null:{message:'invalid'}}));
 const fetch=vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:'Help'}}]})));
 const source=readFileSync('supabase/functions/service-assistant/index.ts','utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(js,{exports:{},require:(name:string)=>name.includes("httpPolicy")?{protect}:name.includes('requestBody')?{readJsonBody,RequestBodyError}:{createClient:()=>({rpc,auth:{getUser}})},Deno:{serve:(fn:typeof handler)=>{handler=fn},env:{get:()=> 'configured'}},Response,Request,AbortSignal,fetch});
 const response=await handler!(new Request('https://example.invalid',{method:'POST',headers:token?{authorization:'Bearer '+token}:{},body:JSON.stringify({question:'Hello',_actor:'forged-user-id'})}));
 return {response,rpc,getUser,fetch};
}
it('does not trust forged IDs or invalid tokens to select a private budget',async()=>{const r=await invoke(null);expect(r.rpc).toHaveBeenCalledWith('take_assistant_budget',{_actor:null});expect(r.response.status).toBe(200)});
it('uses only the verified confirmed registered account',async()=>{const r=await invoke({id:'verified-user',email_confirmed_at:'2026-12-01',is_anonymous:false});expect(r.rpc).toHaveBeenCalledWith('take_assistant_budget',{_actor:'verified-user'})});
it('shares the public pool for anonymous and unconfirmed sessions',async()=>{for(const user of [{id:'anon',is_anonymous:true,email_confirmed_at:'2026-12-01'},{id:'unconfirmed',is_anonymous:false}]){const r=await invoke(user);expect(r.rpc).toHaveBeenCalledWith('take_assistant_budget',{_actor:null})}});
it('denied budgets do not call the paid AI provider',async()=>{const r=await invoke(null,false);expect(r.response.status).toBe(429);expect(r.fetch).not.toHaveBeenCalled()});
it('supports guests without creating an Auth account',async()=>{const r=await invoke(null,true,'');expect(r.getUser).not.toHaveBeenCalled();expect(r.rpc).toHaveBeenCalledWith('take_assistant_budget',{_actor:null})});
