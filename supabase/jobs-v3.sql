-- Optional sorting metadata. Unknown historical values remain NULL.
-- No status, note, application date, or owner changes.
begin;
alter table public.job_tracker_entries
  add column published_on date,
  add column published_source text check (char_length(published_source) <= 2048 and published_source ~* '^https://[^[:space:]]+$'),
  add column relevance smallint check (relevance between 1 and 3),
  add column company_employees integer check (company_employees between 1 and 1000000000),
  add column company_employees_scope text check (char_length(company_employees_scope) <= 80),
  add column company_size_source text check (char_length(company_size_source) <= 2048 and company_size_source ~* '^https://[^[:space:]]+$');
-- Preserve the private owner-only policies. Manual entries can optionally supply three metadata values.
grant insert (published_on, relevance, company_employees) on public.job_tracker_entries to authenticated;
commit;
