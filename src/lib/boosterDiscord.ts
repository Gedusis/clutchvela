import { supabase } from "@/integrations/supabase/client";

const key = "cv-booster-link";
type Config = {configured:boolean; clientId?:string; redirect?:string; uid?:string};
const testKey="cv-discord-admin-test";
export const testPrefix="cv-admin-test-";
const results=["sent","expired","limited","authorization","invalid","unlinked","retry"] as const;
export type TestResult=typeof results[number];
export function testResult(value:unknown):TestResult {
  return results.find(item=>item===value)??"retry";
}

export async function discordConfig(admin=false):Promise<Config> {
  const {data,error}=await supabase.functions.invoke("booster-discord",{body:{action:admin?"adminConfig":"config"}});
  if(error || !data) throw Error();
  return data;
}

export async function discordAuthorization(config:Config, uid:string, admin=false) {
  if (!config.configured || !config.clientId || config.redirect!==location.origin+"/boosters") throw Error();
  const state=(admin?testPrefix:"")+crypto.randomUUID();
  const verifier=crypto.randomUUID()+crypto.randomUUID();
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier)));
  const challenge=btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  sessionStorage.setItem(admin?testKey:key,JSON.stringify({state,uid,verifier,expires:Date.now()+600000}));
  return "https://discord.com/oauth2/authorize?"+new URLSearchParams({
    response_type:"code",scope:"identify",client_id:config.clientId,redirect_uri:config.redirect,
    state,code_challenge:challenge,code_challenge_method:"S256",
  });
}

function consumeGrant(params:URLSearchParams,uid:string,storageKey:string) {
  const cached=sessionStorage.getItem(storageKey);
  sessionStorage.removeItem(storageKey);
  const grant=cached && JSON.parse(cached);
  const code=params.get("code");
  if (!code || !grant || !uid || grant.uid!==uid || grant.state!==params.get("state") || !Number.isFinite(grant.expires) || grant.expires<Date.now() ||
    (params.has("iss") && params.get("iss")!=="https://discord.com")) throw Error();
  return {code,verifier:grant.verifier};
}

export async function runDiscordTest(params?:URLSearchParams, uid?:string):Promise<TestResult> {
  let body;
  try {
    body=params ? {action:"adminTest",...consumeGrant(params,uid??"",testKey)} : {action:"boosterTest"};
  } catch { return "authorization"; }
  const {data,error}=await supabase.functions.invoke("booster-discord",{body});
  if (error || !data) return "retry";
  return data.configured===false?"invalid":testResult(data.status);
}

export async function completeDiscord(params:URLSearchParams, uid:string) {
  const {data,error}=await supabase.functions.invoke("booster-discord",{
    body:{action:"connect",...consumeGrant(params,uid,key)},
  });
  if(error || !data?.linked) throw Error();
}
