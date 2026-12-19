import {protect} from "../_shared/httpPolicy.ts";
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import {operationalConfiguration} from '../_shared/operational.ts';
const cors={'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:cors});
Deno.serve(protect(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try{
  const token=(req.headers.get('authorization')||'').replace(/^Bearer /i,'');if(!token)return json({error:'Sign in required'},401);
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  const auth=await db.auth.getUser(token);if(auth.error||!auth.data.user||auth.data.user.is_anonymous)return json({error:'Sign in required'},401);
  const roles=await db.from('user_roles').select('role').eq('user_id',auth.data.user.id).in('role',['admin','owner']).limit(1);
  if(roles.error)return json({error:'Status unavailable'},503);
  if(!roles.data?.length)return json({error:'Administrator access required'},403);
  return json({backend:true,...operationalConfiguration(name=>Deno.env.get(name)),checkedAt:new Date().toISOString()});
 }catch{return json({error:'Status unavailable'},503);}
}, "browser", key => Deno.env.get(key)));
