/// <reference types="node" />
import {protect} from "../../supabase/functions/_shared/httpPolicy";
import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {readJsonBody,RequestBodyError} from '../../supabase/functions/_shared/requestBody';
const request=(text:string,headers?:Record<string,string>)=>new Request('https://example.invalid',{method:'POST',body:text,headers});
describe('server request body boundaries',()=>{
 it('accepts a normal JSON object and counts UTF-8 bytes',async()=>{
   expect(await readJsonBody(request('{"tier":1}'),32)).toEqual({tier:1});
   await expect(readJsonBody(request('{"q":"ąąą"}'),12)).rejects.toMatchObject({status:413});
 });
 it('does not trust an absent or understated content length',async()=>{
   await expect(readJsonBody(request('{"q":"'+ 'a'.repeat(100)+'"}',{'content-length':'1'}),32)).rejects.toMatchObject({status:413});
 });
 it('rejects malformed, non-object and invalid UTF-8 bodies',async()=>{
   for(const body of ['{','null','[]','"hello"']) await expect(readJsonBody(request(body),100)).rejects.toMatchObject({status:400});
   await expect(readJsonBody(new Request('https://example.invalid',{method:'POST',body:new Uint8Array([255])}),100)).rejects.toBeInstanceOf(RequestBodyError);
 });
 it('cancels a stalled stream at its deadline',async()=>{
   const cancel=vi.fn();const body=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{'));},cancel});
   const req=new Request('https://example.invalid',{method:'POST',body,duplex:'half'} as RequestInit);
   await expect(readJsonBody(req,100,10)).rejects.toMatchObject({status:408});expect(cancel).toHaveBeenCalled();
 });
});
describe('privileged endpoint method guards',()=>{
 for(const name of ['stripe-membership-checkout','stripe-membership-cancel','owner-recover']){
   it(name+' rejects GET/PUT before authentication or mutations',async()=>{
     let handler:((r:Request)=>Promise<Response>)|undefined;
     const dependency=vi.fn(()=>{throw Error('Dependency must not execute');});
     const source=readFileSync('supabase/functions/'+name+'/index.ts','utf8');
     const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
     vm.runInNewContext(js,{exports:{},require:(key:string)=>key.includes("httpPolicy")?{protect}:new Proxy({},{get:()=>dependency}),Deno:{serve:(fn:typeof handler)=>{handler=fn;},env:{get:dependency}},Response,Request});
     for(const method of ['GET','PUT','DELETE'])expect((await handler!(new Request('https://example.invalid',{method}))).status).toBe(405);
     expect((await handler!(new Request('https://example.invalid',{method:'OPTIONS'}))).status).toBe(200);
     expect(dependency).not.toHaveBeenCalled();
   });
 }
});

