import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
export async function paymentDatabase() {
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false, raw_user_meta_data jsonb default '{}',created_at timestamptz default now());
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('is_anonymous',coalesce(nullif(current_setting('request.jwt.claim.is_anonymous',true),''),'false')::boolean)$$;
create schema storage;create table storage.buckets(id text primary key,name text, public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text,owner uuid,metadata jsonb);
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$; create publication supabase_realtime;`);
for (const f of fs.readdirSync("supabase/migrations").sort()) {
  try {
    await db.exec(fs.readFileSync("supabase/migrations/" + f, "utf8"));
  } catch (e) {
    throw new Error(f + ": " + e.message);
  }
}
return db;
}

export async function stageProof(db, order, user) {
  const path = order+"/"+user+"/"+crypto.randomUUID()+".png";
  await db.query("insert into storage.objects(bucket_id,name,metadata) values('order-attachments',$1,$2)",
    [path,JSON.stringify({mimetype:"image/png",size:125})]);
  return path;
}
