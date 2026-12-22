-- Add an optional private reason to jobs the owner has decided not to apply for.
-- Existing entries and their application dates remain unchanged.
begin;

alter table public.job_tracker_entries
  add column not_applied_reason text
    check (char_length(not_applied_reason) <= 1000);

alter table public.job_tracker_entries
  drop constraint job_tracker_entries_status_check,
  add constraint job_tracker_entries_status_check
    check (status in ('new', 'applied', 'not_applied')),
  add constraint job_tracker_entries_not_applied_reason_state
    check (not_applied_reason is null or status = 'not_applied');

-- Keep the existing owner-only RLS policies and column-limited permissions.
grant update (not_applied_reason) on public.job_tracker_entries to authenticated;

commit;
