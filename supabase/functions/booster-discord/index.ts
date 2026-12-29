import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { protect } from "../_shared/httpPolicy.ts";
import { exchangeDiscord } from "../_shared/boosterAlerts.ts";

Deno.serve(protect(async request=>{
  if (request.method==="OPTIONS") return new Response(null,{status:204});
  if (request.method!=="POST") return new Response(null,{status:405});
  const auth=request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return new Response(null,{status:401});
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));
  if (error || !user || user.is_anonymous) return new Response(null,{status:401});
  const active=await db.rpc("active_booster",{uid:user.id});
  if (!active.data || active.error) return new Response(null,{status:403});
  const clientId=Deno.env.get("BOOSTER_DISCORD_CLIENT_ID")||"";
  const origin=new URL(Deno.env.get("SITE_URL")!).origin;
  if (!/^\d{17,20}$/.test(clientId) || !Deno.env.get("BOOSTER_DISCORD_BOT_TOKEN") || !origin.startsWith("https://"))
    return Response.json({configured:false});
  const redirect=origin+"/boosters";
  const body=await request.json();
  if (body.action==="config") return Response.json({configured:true,clientId,redirect});
  if (body.action!=="connect" || typeof body.code!=="string" || typeof body.verifier!=="string")
    return new Response(null,{status:400});
  const discordId=await exchangeDiscord(body.code,body.verifier,clientId,redirect);
  const result=await db.rpc("link_booster_discord",{_uid:user.id,_discord_id:discordId});
  if (result.error) return new Response(null,{status:409});
  return Response.json({linked:true});
},"browser",key=>Deno.env.get(key)));
