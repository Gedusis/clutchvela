import { supabase } from "@/integrations/supabase/client";

const key = "cv-booster-link";
type Config = {configured:boolean; clientId?:string; redirect?:string};

export async function discordConfig():Promise<Config> {
  const {data,error}=await supabase.functions.invoke("booster-discord",{body:{action:"config"}});
  if(error || !data) throw Error();
  return data;
}

export async function discordAuthorization(config:Config, uid:string) {
  if (!config.configured || !config.clientId || config.redirect!==location.origin+"/boosters") throw Error();
  const state=crypto.randomUUID();
  const verifier=crypto.randomUUID()+crypto.randomUUID();
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier)));
  const challenge=btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  sessionStorage.setItem(key,JSON.stringify({state,uid,verifier,expires:Date.now()+600000}));
  return "https://discord.com/oauth2/authorize?"+new URLSearchParams({
    response_type:"code",scope:"identify",client_id:config.clientId,redirect_uri:config.redirect,
    state,code_challenge:challenge,code_challenge_method:"S256",
  });
}

export async function completeDiscord(params:URLSearchParams, uid:string) {
  const cached=sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  const grant=cached && JSON.parse(cached);
  const code=params.get("code");
  if (!code || !grant || grant.uid!==uid || grant.state!==params.get("state") || grant.expires<Date.now() ||
    (params.has("iss") && params.get("iss")!=="https://discord.com")) throw Error();
  const {data,error}=await supabase.functions.invoke("booster-discord",{
    body:{action:"connect",code,verifier:grant.verifier},
  });
  if(error || !data?.linked) throw Error();
}
