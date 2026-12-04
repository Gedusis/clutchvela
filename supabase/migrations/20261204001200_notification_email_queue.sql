create table public.notification_email_queue(
 notification_id uuid primary key references public.user_notifications(id) on delete cascade,
 recipient text not null,
 state text not null default 'pending' check(state in ('pending','sending','sent','failed','skipped')),
 attempts integer not null default 0,
 available_at timestamptz not null default now(),
 lease uuid, leased_at timestamptz, provider_id text,
 created_at timestamptz not null default now()
);
alter table public.notification_email_queue enable row level security;
revoke all on public.notification_email_queue from public,anon,authenticated;
grant all on public.notification_email_queue to service_role;
create function public.queue_notification_email() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into notification_email_queue(notification_id,recipient)
 select new.id,u.email from auth.users u where u.id=new.user_id and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false) and u.email is not null;
 return new;
end $$;
create trigger queue_transactional_email after insert on public.user_notifications for each row execute function public.queue_notification_email();
revoke all on function public.queue_notification_email() from public;

create function public.claim_notification_emails(_limit integer default 20)
returns table(notification_id uuid,lease uuid,recipient text,kind text,path text)
language plpgsql security definer set search_path=public as $$
begin
 update notification_email_queue q set state='failed' where q.state='sending' and q.attempts>=5 and q.leased_at<now()-interval '2 minutes';
 update notification_email_queue q set state='skipped' where q.state in ('pending','sending') and
 (q.created_at<now()-interval '23 hours' or not exists(select from user_notifications n join auth.users u on u.id=n.user_id where n.id=q.notification_id and u.email=q.recipient and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)));
 return query with chosen as (
  select q.notification_id from notification_email_queue q where q.attempts<5 and q.available_at<=now()
  and (q.state='pending' or (q.state='sending' and q.leased_at<now()-interval '2 minutes'))
  order by q.created_at for update skip locked limit greatest(1,least(_limit,20))
 ), claimed as (
  update notification_email_queue q set state='sending',lease=gen_random_uuid(),leased_at=now(),attempts=q.attempts+1
  from chosen c where q.notification_id=c.notification_id returning q.*
 ) select c.notification_id,c.lease,c.recipient,n.kind,n.path from claimed c join user_notifications n on n.id=c.notification_id;
end $$;
create function public.finish_notification_email(_id uuid,_lease uuid,_provider text default null)
returns void language sql security definer set search_path=public as $$
 update notification_email_queue set state=case when _provider is not null then 'sent' when attempts>=5 then 'failed' else 'pending' end,
 provider_id=_provider,available_at=now()+interval '5 minutes',lease=null,leased_at=null
 where notification_id=_id and lease=_lease and state='sending';
$$;
revoke all on function public.claim_notification_emails(integer),public.finish_notification_email(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_notification_emails(integer),public.finish_notification_email(uuid,uuid,text) to service_role;
