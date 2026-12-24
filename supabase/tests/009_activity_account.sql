begin;
select plan(14);
select ok(not has_function_privilege('anon','public.admin_reset_activity(boolean)','EXECUTE'),'Anonymous callers cannot reset activity');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select throws_ok($$select public.admin_reset_activity(true)$$,'42501','Administrator permission required','Learners cannot reset activity');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select throws_ok($$select public.admin_reset_activity(false)$$,'P0001','Confirm resetting all activity before continuing','Reset requires confirmation');
select throws_ok($$select public.admin_reset_activity(null)$$,'P0001','Confirm resetting all activity before continuing','Null confirmation cannot reset activity');
create temporary table preserved_activity_data as select jsonb_build_object(
 'courses',(select coalesce(jsonb_agg(to_jsonb(c) order by id),'[]') from public.courses c),
 'titles',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from learning_private.course_titles t),
 'accounts',(select coalesce(jsonb_agg(id order by id),'[]') from auth.users),
 'progress',(select coalesce(jsonb_agg(to_jsonb(c) order by user_id,lesson_id),'[]') from public.lesson_completions c),
 'requests',(select coalesce(jsonb_agg(to_jsonb(r) order by user_id),'[]') from public.deletion_requests r)) data;
insert into learning_private.audit_events(action) select 'reset_fixture_'||n from generate_series(1,205) n;
create temporary table activity_count as select count(*) n from learning_private.audit_events;
select is(public.admin_reset_activity(true),(select n from activity_count),'Reset removes every event, including beyond the latest 100');
select is((select count(*) from learning_private.audit_events),0::bigint,'Activity history is completely empty');
select is(jsonb_array_length(public.admin_state()->'audit'),0,'Administrator state shows no reset event');
select is((select data from preserved_activity_data),jsonb_build_object(
 'courses',(select coalesce(jsonb_agg(to_jsonb(c) order by id),'[]') from public.courses c),
 'titles',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from learning_private.course_titles t),
 'accounts',(select coalesce(jsonb_agg(id order by id),'[]') from auth.users),
 'progress',(select coalesce(jsonb_agg(to_jsonb(c) order by user_id,lesson_id),'[]') from public.lesson_completions c),
 'requests',(select coalesce(jsonb_agg(to_jsonb(r) order by user_id),'[]') from public.deletion_requests r)), 'Reset preserves courses, titles, accounts, progress and requests');
insert into learning_private.audit_events(action) values('new_activity_after_reset');
select is(jsonb_array_length(public.admin_state()->'audit'),1,'New activity is recorded after a reset');
select throws_ok($$select public.request_account_deletion()$$,'42501','Administrator accounts cannot submit learner account deletion requests','Administrators cannot request learner-style deletion');
select is((select coalesce(jsonb_agg(to_jsonb(r) order by user_id),'[]') from public.deletion_requests r),(select data->'requests' from preserved_activity_data),'Rejected administrator request creates no record');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
select lives_ok($$select public.request_account_deletion()$$,'Learners retain deletion requests');
select ok(exists(select 1 from public.deletion_requests where user_id=auth.uid()),'Learner request is saved');
select set_config('request.jwt.claim.sub','',true);
select throws_ok($$select public.request_account_deletion()$$,'P0001','Sign in required','Unsigned callers cannot request deletion');
select * from finish();
rollback;
