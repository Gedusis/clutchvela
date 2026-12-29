import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { protect } from "../_shared/httpPolicy.ts";
import { discordTest, exchangeDiscord } from "../_shared/boosterAlerts.ts";

Deno.serve(protect(async request=>{
  if (request.method==="OPTIONS") return new Response(null,{status:204});
  if (request.method!=="POST") return new Response(null,{status:405});
  const auth=request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return new Response(null,{status:401});
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));
  if (error || !user || user.is_anonymous) return new Response(null,{status:401});
  const body=await request.json();
  const action=body?.action;
  const test=["adminConfig","adminTest","boosterTest"].includes(action);
  if (!test && action!=="config" && action!=="connect") return new Response(null,{status:400});
  if (test && Object.keys(body).some(k=>k!=="action" && !(action==="adminTest" && (k==="code" || k==="verifier"))))
    return new Response(null,{status:400});
  if ((action==="connect" || action==="adminTest") && (typeof body.code!=="string" || typeof body.verifier!=="string"))
    return new Response(null,{status:400});
  const access=test ? await db.rpc("discord_test_target",{_actor:user.id,_action:action})
    : await db.rpc("active_booster",{uid:user.id});
  if (access.error || !access.data || access.data==="denied") return new Response(null,{status:403});
  if (access.data==="limited" || access.data==="unlinked") return Response.json({status:access.data});
  const clientId=Deno.env.get("BOOSTER_DISCORD_CLIENT_ID")?.trim()||"";
  const token=Deno.env.get("BOOSTER_DISCORD_BOT_TOKEN")?.trim();
  const origin=new URL(Deno.env.get("SITE_URL")!).origin;
  if (!/^\d{17,20}$/.test(clientId) || !token || !origin.startsWith("https://"))
    return Response.json({configured:false});
  const redirect=origin+"/boosters";
  if (action==="adminConfig") return Response.json({configured:true,clientId,redirect,uid:user.id});
  if (body.action==="config") return Response.json({configured:true,clientId,redirect});
  let discordId:string;
  if (action==="boosterTest") discordId=access.data;
  else {
    try { discordId=await exchangeDiscord(body.code,body.verifier,clientId,redirect,fetch); }
    catch { return Response.json({status:"authorization"}); }
  }
  if (test) return Response.json({status:await discordTest(discordId,token,fetch)});
  const result=await db.rpc("link_booster_discord",{_uid:user.id,_discord_id:discordId});
  if (result.error) return new Response(null,{status:409});
  return Response.json({linked:true});
},"browser",key=>Deno.env.get(key)));
