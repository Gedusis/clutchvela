create function public.submit_contact(contact_name text, email text, title text, body text) returns uuid
language plpgsql security definer set search_path=public as $$
declare ticket uuid;
begin
 if length(trim(contact_name)) not between 1 and 100 or email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or length(email)>255 or length(trim(title)) not between 1 and 200 or length(trim(body)) not between 1 and 2000
    or contact_name is null or email is null or title is null or body is null then raise exception 'Invalid contact details'; end if;
 insert into support_threads(user_id,ticket_type,subject,guest_name,guest_email)
 values(auth.uid(),'contact',trim(title),trim(contact_name),trim(email)) returning id into ticket;
 insert into support_messages(thread_id,sender_id,sender_role,message) values(ticket,auth.uid(),'customer',trim(body));
 return ticket;
end $$;
revoke all on function public.submit_contact(text,text,text,text) from public;
grant execute on function public.submit_contact(text,text,text,text) to anon,authenticated;
drop policy if exists "anon can create contact tickets" on public.support_threads;
drop policy if exists "anon can post first contact message" on public.support_messages;
revoke insert on public.support_threads,public.support_messages from anon;
alter function public.bump_support_thread() security definer;

do $$
declare name text;
begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
   foreach name in array array['support_threads','support_messages','orders','order_messages','order_status_events'] loop
     if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=name) then
       execute format('alter publication supabase_realtime add table public.%I',name);
     end if;
   end loop;
 end if;
end $$;
