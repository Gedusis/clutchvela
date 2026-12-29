begin;

-- A receipt for an external EUR transfer. No payment provider calls or tip changes.
create table public.booster_payouts (
  id uuid primary key default gen_random_uuid(),
  booster_id uuid not null,
  reference text not null check (length(reference) between 1 and 120 and reference !~ '[[:cntrl:]]' and reference ~ '[^[:space:]]'),
  amount numeric(16,2) not null check (amount>0),
  recorded_by uuid not null,
  recorded_at timestamptz not null default now()
);
create unique index booster_payout_reference on public.booster_payouts
  (lower(regexp_replace(reference,'[[:space:]]+','','g')));
alter table public.booster_payouts enable row level security;
revoke all on public.booster_payouts from public, anon, authenticated;
alter table public.booster_earnings add column payout_id uuid references public.booster_payouts(id),
  add constraint linked_earning_paid check (payout_id is null or (status='paid' and paid_at is not null));
create index booster_earnings_payout on public.booster_earnings(payout_id) where payout_id is not null;
-- Only server procedures may change the ledger, including for admins.
revoke insert, update, delete, truncate on public.booster_earnings from public, anon, authenticated;
alter policy "Admins manage earnings" on public.booster_earnings
  using (public.has_role(auth.uid(),'admin')) with check (false);

-- Expose the real order code to the earning owner under existing order access rules.
create view public.my_booster_earnings with (security_invoker=true) as
 select e.id,e.booster_id,e.order_id,o.order_number,e.gross_amount,e.platform_fee,e.net_amount,
        e.status,e.created_at,e.paid_at,e.payout_id
 from public.booster_earnings e left join public.orders o on o.id=e.order_id
 where e.booster_id=auth.uid();
revoke all on public.my_booster_earnings from public,anon,authenticated;
grant select on public.my_booster_earnings to authenticated;

-- One eligibility rule for both review and recording. Never recalculate existing shares.
create view cv_access.payout_ledger as
 select e.id,e.booster_id,e.order_id,o.order_number::text,e.gross_amount,e.net_amount,e.created_at,e.paid_at,e.payout_id,
   case when e.status='paid' then 'paid'
        when e.status='pending' and e.paid_at is null and e.payout_id is null
          and o.status='completed' and o.paid_at is not null and o.booster_id=e.booster_id
          and e.gross_amount=o.total_price and e.net_amount>0 and e.platform_fee>=0
          and e.net_amount+e.platform_fee=e.gross_amount and e.net_amount=round(e.net_amount,2)
          and not exists(select from public.order_holds h where h.order_id=e.order_id and h.released_at is null)
        then 'pending' else 'held' end as state
 from public.booster_earnings e left join public.orders o on o.id=e.order_id;
revoke all on cv_access.payout_ledger from public,anon,authenticated;
create index order_proof_lookup on public.order_messages(order_id,created_at desc) where completion_image is not null;

create function public.admin_booster_payouts()
returns table(id uuid, booster_id uuid, booster_name text, order_id uuid, order_number text, gross_amount numeric,
  net_amount numeric, created_at timestamptz, paid_at timestamptz, state text, proof text,
  payout_id uuid, reference text, payout_amount numeric, recorded_by uuid)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(),'admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  return query
    select l.id,l.booster_id,b.display_name::text,l.order_id,l.order_number,l.gross_amount,l.net_amount,
      l.created_at,l.paid_at,l.state,
      (select m.completion_image from public.order_messages m where m.order_id=l.order_id
         and m.completion_image is not null and m.sender_role in ('booster','admin')
         order by m.created_at desc,m.id desc limit 1),
      l.payout_id,p.reference,p.amount,p.recorded_by
    from cv_access.payout_ledger l
    left join public.booster_profiles b on b.user_id=l.booster_id
    left join public.booster_payouts p on p.id=l.payout_id;
end $$;

create function public.record_booster_payout(_booster uuid,_earnings uuid[],_expected_cents bigint,_reference text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  receipt public.booster_payouts;
  total numeric;
  matched integer;
begin
  if actor is null or not public.has_role(actor,'admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  if _reference is null or length(btrim(_reference)) not between 1 and 120
    or _reference ~ '[[:cntrl:]]' or _reference !~ '[^[:space:]]' then return 'invalid'; end if;
  if _booster is null or coalesce(cardinality(_earnings),0)=0 or _expected_cents is null or _expected_cents<=0
    then return 'changed'; end if;

  -- Hold the same order locks as payment review. Re-read eligibility after waiting
  -- for a concurrent admin, and reject the entire batch if any item changed.
  perform 1 from public.orders o join public.booster_earnings e on e.order_id=o.id
    where e.id=any(_earnings) order by o.id for update of o,e;
  select count(*),sum(l.net_amount) into matched,total from cv_access.payout_ledger l
    where l.id=any(_earnings) and l.booster_id=_booster and l.state='pending';
  if matched<>cardinality(_earnings) or total*100 is distinct from _expected_cents::numeric then return 'changed'; end if;

  insert into public.booster_payouts(booster_id,reference,amount,recorded_by)
    values(_booster,btrim(_reference),total,actor) on conflict do nothing returning * into receipt;
  if not found then return 'duplicate'; end if;
  update public.booster_earnings set status='paid',paid_at=receipt.recorded_at,payout_id=receipt.id
    where id=any(_earnings) and status='pending' and booster_id=_booster and payout_id is null;
  get diagnostics matched = row_count;
  if matched<>cardinality(_earnings) then raise exception 'Batch changed'; end if;
  return 'recorded';
end $$;

revoke all on function public.admin_booster_payouts(), public.record_booster_payout(uuid,uuid[],bigint,text) from public,anon,authenticated;
grant execute on function public.admin_booster_payouts(), public.record_booster_payout(uuid,uuid[],bigint,text) to authenticated;
commit;
