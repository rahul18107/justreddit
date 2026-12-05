-- Apply to a new Supabase project using the SQL editor or Supabase CLI.
-- All data access is server-only. Browser roles have no table or RPC access.
begin;
create extension if not exists pgcrypto;

create table public.creators (
  id uuid primary key default gen_random_uuid(), reddit_username text not null,
  account_age_years numeric not null check (account_age_years >= 0), karma integer not null check (karma >= 0),
  subreddits text[] not null check (cardinality(subreddits) = 3), sample_comment_urls text[] not null check (cardinality(sample_comment_urls) = 3),
  payout_email text not null unique check (payout_email = lower(payout_email)), payout_method text not null check (payout_method in ('paypal','wise')),
  founding_number integer unique check (founding_number between 1 and 50),
  status text not null default 'applied' check (status in ('applied','approved','paused')),
  created_at timestamptz not null default now()
);
create unique index creators_username on public.creators(lower(reddit_username));
create table public.subreddit_creators (
  creator_id uuid not null references public.creators(id), subreddit text not null check (subreddit ~ '^[a-z0-9_]{2,21}$'),
  tier text not null check (tier in ('founding','standard')), payout_cents integer not null check (payout_cents >= 0),
  created_at timestamptz not null default now(), primary key(creator_id,subreddit)
);
create table public.brands (
  id uuid primary key default gen_random_uuid(), website text not null, email text not null check(email = lower(email)), created_at timestamptz not null default now()
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), brand_id uuid not null references public.brands(id), pack_size integer not null,
  price_cents integer not null, payout_floor_cents integer not null, creator_share_bps integer not null default 9500 check(creator_share_bps = 9500),
  placement_cost_cents integer not null check(placement_cost_cents >= 0), brief_sells text not null, brief_buyer text not null,
  requested_subreddits text[] not null default '{}',
  status text not null default 'brief_received' check(status in ('brief_received','awaiting_payment','paid','in_progress','complete','refunded')),
  paid_at timestamptz, magic_token text not null, stripe_session_id text unique, stripe_payment_intent text unique,
  created_at timestamptz not null default now(),
  check((pack_size=1 and price_cents=2500) or (pack_size=5 and price_cents=10000)),
  check(payout_floor_cents = ceil(price_cents::numeric * creator_share_bps / (pack_size * 10000))),
  check(price_cents >= pack_size * greatest(payout_floor_cents,placement_cost_cents))
);
create table public.order_subreddits (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id), subreddit text not null,
  thread_url text not null, creator_id uuid references public.creators(id), approved boolean not null default false,
  created_at timestamptz not null default now(), unique(order_id,thread_url)
);
create table public.placements (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id), subreddit text not null,
  thread_url text not null, creator_id uuid not null references public.creators(id),
  status text not null default 'queued' check(status in ('queued','assigned','live','survived_48h','removed')),
  comment_permalink text, comment_text text, posted_at timestamptz, checked_at timestamptz,
  payout_cents integer not null check(payout_cents >= 0), refund_status text not null default 'none' check(refund_status in ('none','pending','refunded')),
  refund_id text unique, created_at timestamptz not null default now(), unique(order_id,thread_url),
  foreign key(creator_id,subreddit) references public.subreddit_creators(creator_id,subreddit),
  check(status not in ('live','survived_48h','removed') or (posted_at is not null and comment_permalink is not null)),
  check(status <> 'removed' or (payout_cents=0 and refund_status <> 'none'))
);
create table public.payouts (
  id uuid primary key default gen_random_uuid(), creator_id uuid not null references public.creators(id),
  placement_id uuid not null unique references public.placements(id), amount_cents integer not null check(amount_cents > 0),
  status text not null default 'owed' check(status in ('owed','paid')), paid_at timestamptz,
  created_at timestamptz not null default now(), check((status='paid') = (paid_at is not null))
);
create table public.events (
  id uuid primary key default gen_random_uuid(), order_id uuid references public.orders(id), type text not null,
  payload jsonb not null default '{}', created_at timestamptz not null default now()
);
create index orders_brand on public.orders(brand_id);
create index placements_creator on public.placements(creator_id);
create index placements_order on public.placements(order_id);
create index candidates_order on public.order_subreddits(order_id);
create index events_order on public.events(order_id,created_at);

create function public.guard_order() returns trigger language plpgsql set search_path=public as $$
begin
  if TG_OP='UPDATE' then
    if (new.pack_size,new.price_cents,new.payout_floor_cents,new.creator_share_bps,new.placement_cost_cents,new.brand_id,new.magic_token)
      is distinct from (old.pack_size,old.price_cents,old.payout_floor_cents,old.creator_share_bps,old.placement_cost_cents,old.brand_id,old.magic_token) then
      raise exception 'Order prices and payout snapshots are immutable.';
    end if;
    if new.status <> old.status and not (
      (old.status='brief_received' and new.status='awaiting_payment') or
      (old.status='awaiting_payment' and new.status='paid') or
      (old.status='paid' and new.status in ('in_progress','complete','refunded')) or
      (old.status='in_progress' and new.status in ('complete','refunded')) or
      (old.status='complete' and new.status='refunded')
    ) then raise exception 'Invalid order status transition.'; end if;
  end if;
  if new.status in ('paid','in_progress','complete') and (TG_OP='INSERT' or new.status is distinct from old.status) then
    if new.paid_at is null or new.stripe_payment_intent is null then raise exception 'A verified payment is required.'; end if;
    if (select count(*) from placements p join order_subreddits s on s.order_id=p.order_id and s.thread_url=p.thread_url and s.subreddit=p.subreddit and s.creator_id=p.creator_id
      join creators c on c.id=p.creator_id join subreddit_creators sc on sc.creator_id=c.id and sc.subreddit=p.subreddit
      where p.order_id=new.id and s.approved and c.status='approved' and c.founding_number is not null and sc.tier='founding') <> new.pack_size
      then raise exception 'Every paid placement needs an approved thread and an eligible creator.'; end if;
  end if;
  return new;
end $$;
create trigger order_guard before insert or update on public.orders for each row execute function public.guard_order();

create function public.guard_placement() returns trigger language plpgsql set search_path=public as $$
declare o orders; minimum integer;
begin
  select * into o from orders where id=new.order_id for update;
  select greatest(o.payout_floor_cents,sc.payout_cents) into minimum from subreddit_creators sc join creators c on c.id=sc.creator_id
    where sc.creator_id=new.creator_id and sc.subreddit=new.subreddit and sc.tier='founding' and c.founding_number is not null and c.status='approved';
  if minimum is null then raise exception 'This creator is not approved for this subreddit.'; end if;
  if new.status <> 'removed' and new.payout_cents < minimum then raise exception 'Creator payout cannot fall below the order floor or subreddit rate.'; end if;
  if TG_OP='INSERT' then
    if o.status <> 'brief_received' or o.stripe_session_id is not null then raise exception 'Assignments are locked after approval.'; end if;
    if (select count(*) from placements where order_id=o.id) >= o.pack_size then raise exception 'The order is already fully assigned.'; end if;
  else
    if (new.order_id,new.subreddit,new.thread_url,new.creator_id) is distinct from (old.order_id,old.subreddit,old.thread_url,old.creator_id) then raise exception 'Assignments are immutable.'; end if;
    if new.status <> old.status and not ((old.status='assigned' and new.status='live') or (old.status='live' and new.status in ('survived_48h','removed'))) then raise exception 'Invalid placement status transition.'; end if;
  end if;
  if new.status='live' and o.status not in ('paid','in_progress') then raise exception 'The order must be paid before posting.'; end if;
  if new.status='survived_48h' and (new.posted_at > now()-interval '48 hours' or new.checked_at is null) then raise exception 'Wait until the full 48 hours have passed.'; end if;
  if new.status in ('queued','assigned','live') then
    perform pg_advisory_xact_lock(hashtextextended(new.creator_id::text || new.subreddit,0));
    if exists(select 1 from placements p join orders other on other.id=p.order_id join brands b on b.id=other.brand_id join brands current_brand on current_brand.id=o.brand_id
      where p.creator_id=new.creator_id and p.subreddit=new.subreddit and p.id<>new.id and p.status in ('queued','assigned','live')
      and b.website <> current_brand.website) then raise exception 'One brand per creator per subreddit at a time.'; end if;
  end if;
  return new;
end $$;
create trigger placement_guard before insert or update on public.placements for each row execute function public.guard_placement();

create function public.audit_record() returns trigger language plpgsql set search_path=public as $$
declare doc jsonb; oid uuid;
begin
  doc := to_jsonb(new);
  oid := case when TG_TABLE_NAME='orders' then (doc->>'id')::uuid else (doc->>'order_id')::uuid end;
  -- Secrets, email addresses and full comment copies are excluded from generic audit payloads.
  insert into events(order_id,type,payload) values(oid,TG_TABLE_NAME || '.' || lower(TG_OP),doc - 'magic_token' - 'payout_email' - 'comment_text');
  return new;
end $$;
create trigger audit_orders after insert or update on public.orders for each row execute function public.audit_record();
create trigger audit_placements after insert or update on public.placements for each row execute function public.audit_record();
create trigger audit_candidates after insert or update on public.order_subreddits for each row execute function public.audit_record();
create trigger audit_creators after insert or update on public.creators for each row execute function public.audit_record();
create trigger audit_memberships after insert or update on public.subreddit_creators for each row execute function public.audit_record();
create trigger audit_payouts after insert or update on public.payouts for each row execute function public.audit_record();
create function public.immutable_event() returns trigger language plpgsql as $$ begin raise exception 'Events are append-only.'; end $$;
create trigger events_immutable before update or delete on public.events for each row execute function public.immutable_event();

create function public.create_brand_order(p_website text,p_email text,p_size integer,p_sells text,p_buyer text,p_subreddits text[],p_token text,p_cost integer)
returns uuid language plpgsql set search_path=public as $$
declare bid uuid; oid uuid; price integer;
begin
  price := case p_size when 1 then 2500 when 5 then 10000 else null end;
  if price is null then raise exception 'Choose a valid pack.'; end if;
  insert into brands(website,email) values(p_website,lower(p_email)) returning id into bid;
  insert into orders(brand_id,pack_size,price_cents,payout_floor_cents,placement_cost_cents,brief_sells,brief_buyer,requested_subreddits,magic_token)
    values(bid,p_size,price,ceil(price::numeric*9500/(p_size*10000)),p_cost,p_sells,p_buyer,p_subreddits,p_token) returning id into oid;
  return oid;
end $$;

create function public.approve_creator(p_id uuid) returns void language plpgsql set search_path=public as $$
declare c creators; next_number integer;
begin
  perform pg_advisory_xact_lock(50719500);
  select * into c from creators where id=p_id for update;
  if not found then raise exception 'Creator not found.'; end if;
  if c.founding_number is null then
    select coalesce(max(founding_number),0)+1 into next_number from creators;
    if next_number>50 then raise exception 'The first 50 founding creator places are filled. Standard terms must be configured before further approvals.'; end if;
  else next_number := c.founding_number; end if;
  update creators set status='approved',founding_number=next_number where id=p_id;
  insert into subreddit_creators(creator_id,subreddit,tier,payout_cents)
    select p_id,unnest(c.subreddits),'founding',0 on conflict(creator_id,subreddit) do nothing;
end $$;

create function public.add_candidate(p_order uuid,p_subreddit text,p_url text,p_creator uuid) returns void language plpgsql set search_path=public as $$
declare o orders;
begin
  select * into o from orders where id=p_order for update;
  if not found or o.status<>'brief_received' or o.stripe_session_id is not null then raise exception 'Candidates are locked after approval.'; end if;
  if (select count(*) from order_subreddits where order_id=p_order)>=greatest(3,o.pack_size) then raise exception 'The candidate list is full. Remove an unused candidate first.'; end if;
  if p_creator is not null and not exists(select 1 from subreddit_creators sc join creators c on c.id=sc.creator_id where sc.creator_id=p_creator and sc.subreddit=p_subreddit and c.status='approved' and c.founding_number is not null and sc.tier='founding') then raise exception 'Choose an approved creator in that subreddit.'; end if;
  insert into order_subreddits(order_id,subreddit,thread_url,creator_id) values(p_order,p_subreddit,p_url,p_creator);
end $$;

create function public.approve_order(p_order uuid,p_candidates uuid[]) returns void language plpgsql set search_path=public as $$
declare o orders; candidate order_subreddits; rate integer;
begin
  select * into o from orders where id=p_order for update;
  if o.status<>'brief_received' then raise exception 'This order has already been approved.'; end if;
  if cardinality(p_candidates)<>o.pack_size or (select count(distinct id) from order_subreddits where order_id=p_order and id=any(p_candidates) and creator_id is not null)<>o.pack_size then raise exception 'Select exactly the pack size in staffed thread candidates.'; end if;
  for candidate in select * from order_subreddits where order_id=p_order and id=any(p_candidates) loop
    select greatest(o.payout_floor_cents,payout_cents) into rate from subreddit_creators where creator_id=candidate.creator_id and subreddit=candidate.subreddit;
    if rate*o.pack_size>o.price_cents then raise exception 'This creator rate exceeds the pack margin.'; end if;
    insert into placements(order_id,subreddit,thread_url,creator_id,status,payout_cents) values(p_order,candidate.subreddit,candidate.thread_url,candidate.creator_id,'assigned',rate);
    update order_subreddits set approved=true where id=candidate.id;
  end loop;
  update orders set status='awaiting_payment' where id=p_order;
end $$;

create function public.confirm_payment(p_order uuid,p_session text,p_intent text,p_amount integer) returns void language plpgsql set search_path=public as $$
declare o orders;
begin
  select * into o from orders where id=p_order for update;
  if o.stripe_session_id is distinct from p_session or o.price_cents<>p_amount then raise exception 'Payment does not match the order.'; end if;
  if o.paid_at is not null then return; end if;
  update orders set status='paid',paid_at=now(),stripe_payment_intent=p_intent where id=p_order;
end $$;

create function public.mark_posted(p_id uuid,p_permalink text,p_text text,p_actor text) returns void language plpgsql set search_path=public as $$
declare p placements;
begin
  select * into p from placements where id=p_id for update;
  if p.status<>'assigned' then raise exception 'Only an assigned placement can be posted.'; end if;
  update placements set status='live',comment_permalink=p_permalink,comment_text=p_text,posted_at=now() where id=p_id;
  update orders set status='in_progress' where id=p.order_id and status='paid';
  insert into events(order_id,type,payload) values(p.order_id,'placement.posted',jsonb_build_object('placement_id',p_id,'actor',p_actor));
end $$;

create function public.check_placement(p_id uuid,p_removed boolean,p_actor text) returns void language plpgsql set search_path=public as $$
declare p placements;
begin
  select * into p from placements where id=p_id for update;
  if p.status in ('removed','survived_48h') then return; end if;
  if p.status<>'live' then raise exception 'Only live placements can be checked.'; end if;
  if p_removed then
    update placements set status='removed',payout_cents=0,checked_at=now(),refund_status='pending' where id=p_id;
  else
    if p.posted_at>now()-interval '48 hours' then raise exception 'Wait until the full 48 hours have passed.'; end if;
    update placements set status='survived_48h',checked_at=now() where id=p_id;
    insert into payouts(creator_id,placement_id,amount_cents) values(p.creator_id,p_id,p.payout_cents) on conflict(placement_id) do nothing;
  end if;
  insert into events(order_id,type,payload) values(p.order_id,'placement.checked',jsonb_build_object('placement_id',p_id,'removed_in_window',p_removed,'actor',p_actor));
  if not exists(select 1 from placements where order_id=p.order_id and status not in ('survived_48h','removed')) and not exists(select 1 from placements where order_id=p.order_id and refund_status='pending') then
    update orders set status=case when not exists(select 1 from placements where order_id=p.order_id and status='survived_48h') then 'refunded' else 'complete' end where id=p.order_id;
  end if;
end $$;

create function public.record_refund(p_id uuid,p_refund text,p_actor text) returns void language plpgsql set search_path=public as $$
declare p placements;
begin
  select * into p from placements where id=p_id for update;
  if p.refund_status='refunded' then return; end if;
  if p.status<>'removed' then raise exception 'Only a removed placement can be refunded.'; end if;
  update placements set refund_status='refunded',refund_id=p_refund where id=p_id;
  insert into events(order_id,type,payload) values(p.order_id,'refund.recorded',jsonb_build_object('placement_id',p_id,'refund_id',p_refund,'actor',p_actor));
  if not exists(select 1 from placements where order_id=p.order_id and (status not in ('survived_48h','removed') or refund_status='pending')) then
    update orders set status=case when not exists(select 1 from placements where order_id=p.order_id and status='survived_48h') then 'refunded' else 'complete' end where id=p.order_id;
  end if;
end $$;

-- Rate limits are durable across Vercel instances. Public action subjects are hashed.
create table public.action_limits(subject text primary key,window_start timestamptz not null default now(),attempts integer not null default 1);
create function public.consume_limit(p_subject text,p_max integer,p_seconds integer) returns boolean language plpgsql set search_path=public as $$
declare n integer;
begin
  insert into action_limits(subject) values(p_subject) on conflict(subject) do update set
    attempts=case when action_limits.window_start<now()-make_interval(secs=>p_seconds) then 1 else action_limits.attempts+1 end,
    window_start=case when action_limits.window_start<now()-make_interval(secs=>p_seconds) then now() else action_limits.window_start end returning attempts into n;
  return n<=p_max;
end $$;

do $$ declare t text; f record;
begin
  foreach t in array array['creators','subreddit_creators','brands','orders','order_subreddits','placements','payouts','events','action_limits'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon,authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('guard_order','guard_placement','audit_record','immutable_event','create_brand_order','approve_creator','add_candidate','approve_order','confirm_payment','mark_posted','check_placement','record_refund','consume_limit') loop
    execute format('revoke all on function %s from public,anon,authenticated',f.signature);
    execute format('grant execute on function %s to service_role',f.signature);
  end loop;
end $$;
commit;
