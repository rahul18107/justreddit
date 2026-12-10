create table public.waitlist_entries (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 254 and email = lower(btrim(email))),
  role text not null check (role in ('brand', 'creator')),
  source text not null default 'email' check (source in ('email', 'google')),
  created_at timestamptz not null default now(),
  constraint waitlist_entries_email_role_key unique (email, role)
);

alter table public.waitlist_entries enable row level security;

-- All writes go through the server. Neither anonymous visitors nor signed-in
-- users can read, edit, or enumerate the waitlist through the Data API.
revoke all on public.waitlist_entries from anon, authenticated;
grant select, insert on public.waitlist_entries to service_role;
