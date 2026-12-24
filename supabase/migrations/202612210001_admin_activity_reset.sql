-- Explicit administrator-only activity reset. Course and learner records are untouched.
create function public.admin_reset_activity(confirmed boolean default false) returns bigint
language plpgsql security definer set search_path='' as $$
declare removed bigint;
begin
 perform learning_private.require_admin();
 if confirmed is distinct from true then raise exception 'Confirm resetting all activity before continuing'; end if;
 -- Serialise with activity writers: pending earlier writes finish before the clear;
 -- subsequent writes form the new history. Do not create a reset event in the cleared log.
 lock table learning_private.audit_events in exclusive mode;
 delete from learning_private.audit_events where id is not null;
 get diagnostics removed = row_count;
 return removed;
end $$;
revoke all on function public.admin_reset_activity(boolean) from public,anon,authenticated;
grant execute on function public.admin_reset_activity(boolean) to authenticated;

create or replace function public.request_account_deletion() returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if learning_private.is_admin() then raise exception 'Administrator accounts cannot submit learner account deletion requests' using errcode='42501'; end if;
 insert into public.deletion_requests(user_id) values(auth.uid()) on conflict do nothing;
end $$;
revoke all on function public.request_account_deletion() from public,anon;
grant execute on function public.request_account_deletion() to authenticated;
