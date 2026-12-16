create table public.job_tracker_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  company text not null check (char_length(btrim(company)) between 1 and 200),
  location text check (char_length(location) <= 200),
  work_model text check (char_length(work_model) <= 120),
  url text check (char_length(url) <= 2048 and url ~* '^https?://[^[:space:]]+$'),
  fit_note text check (char_length(fit_note) <= 2000),
  status text not null default 'new' check (status in ('new', 'applied')),
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  constraint job_tracker_entries_applied_state check ((status = 'applied') = (applied_at is not null)),
  constraint job_tracker_entries_user_url_key unique (user_id, url)
);

create index job_tracker_entries_owner_created_idx
  on public.job_tracker_entries (user_id, created_at desc);

alter table public.job_tracker_entries enable row level security;

revoke all on public.job_tracker_entries from public, anon, authenticated;
grant select on public.job_tracker_entries to authenticated;
grant insert (title, company, location, work_model, url, fit_note, status, applied_at)
  on public.job_tracker_entries to authenticated;
grant update (status, applied_at) on public.job_tracker_entries to authenticated;

create policy job_tracker_entries_read_own on public.job_tracker_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy job_tracker_entries_insert_own on public.job_tracker_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy job_tracker_entries_update_own on public.job_tracker_entries
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
