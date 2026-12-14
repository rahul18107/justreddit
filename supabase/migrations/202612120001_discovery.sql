-- Shared, atomic jobs, query cache and quota ledger. Server service role only.
create table if not exists public.discovery_state (
  key text primary key,
  value jsonb not null,
  version bigint not null default 1,
  expires_at timestamptz not null
);
create index if not exists discovery_state_expiry on public.discovery_state(expires_at);
alter table public.discovery_state enable row level security;
revoke all on public.discovery_state from anon, authenticated;
grant all on public.discovery_state to service_role;

create or replace function public.discovery_compare_exchange(
  p_key text, p_value jsonb, p_expected bigint, p_expires timestamptz
) returns boolean language plpgsql security definer set search_path = public as $$
declare changed integer;
begin
  -- Serializes updates to one key across all application replicas.
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));
  delete from public.discovery_state where key = p_key and expires_at <= now();
  if p_expected is null then
    insert into public.discovery_state(key, value, version, expires_at)
      values (p_key, p_value, 1, p_expires) on conflict do nothing;
  else
    update public.discovery_state set value = p_value, version = version + 1, expires_at = p_expires
      where key = p_key and version = p_expected;
  end if;
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;
revoke all on function public.discovery_compare_exchange(text,jsonb,bigint,timestamptz) from public, anon, authenticated;
grant execute on function public.discovery_compare_exchange(text,jsonb,bigint,timestamptz) to service_role;
