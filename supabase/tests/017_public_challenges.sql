begin;
select plan(12);
insert into public.courses(id,title,description,status,created_at) values
 ('26000000-0000-4000-8000-000000000001','Public discovery fixture','Synthetic','published','1900-01-01'),
 ('26000000-0000-4000-8000-000000000002','Draft discovery fixture','Synthetic','draft','1900-01-01');
insert into learning_private.course_titles(id,course_id,title,youtube_url,video_id,position,status) values
 ('26000000-0000-4000-8000-000000000011','26000000-0000-4000-8000-000000000001','Published topic','https://youtu.be/abcdefghijk','abcdefghijk',0,'published'),
 ('26000000-0000-4000-8000-000000000012','26000000-0000-4000-8000-000000000001','Draft topic','https://youtu.be/abcdefghijk','abcdefghijk',1,'draft'),
 ('26000000-0000-4000-8000-000000000013','26000000-0000-4000-8000-000000000002','Published topic in draft course','https://youtu.be/abcdefghijk','abcdefghijk',0,'published');
insert into learning_private.course_title_challenges(title_id,position,title,instructions,solution)
 select '26000000-0000-4000-8000-000000000011',i,'Public task '||i,'Private instructions','SECRET SOLUTION' from generate_series(0,11) i;
insert into learning_private.course_title_challenges(title_id,position,title,instructions,solution) values
 ('26000000-0000-4000-8000-000000000012',0,'Hidden draft task','Private instructions','SECRET SOLUTION'),
 ('26000000-0000-4000-8000-000000000013',0,'Hidden course task','Private instructions','SECRET SOLUTION');
select ok(has_function_privilege('anon','public.published_challenges(integer,integer)','execute'),'Anonymous discovery allowed');
select ok(has_function_privilege('authenticated','public.published_challenges(integer,integer)','execute'),'Authenticated discovery allowed');
select is(jsonb_array_length(public.published_challenges(10,0)),10,'Homepage limit');
select is(public.published_challenges(10,0)#>>'{0,title}','Public task 0','Course and challenge order');
select is(public.published_challenges(10,0)#>>'{9,title}','Public task 9','First ten ordered tasks');
select is(public.published_challenges(10,10)#>>'{0,title}','Public task 10','Directory pagination');
select ok(public.published_challenges(100,0)::text not like '%Hidden draft task%','Draft titles excluded');
select ok(public.published_challenges(100,0)::text not like '%Hidden course task%','Draft courses excluded');
select ok(public.published_challenges(100,0)::text not like '%SECRET SOLUTION%' and not ((public.published_challenges(1,0)->0) ? 'instructions'),'No private solution or instructions');
select is(public.published_challenges(1,-4),public.published_challenges(1,0),'Negative offset bounded');
update learning_private.course_titles set status='draft' where id='26000000-0000-4000-8000-000000000011';
select ok(not exists(select 1 from jsonb_array_elements(public.published_challenges(100,0)) x where x->>'course_id'='26000000-0000-4000-8000-000000000001'),'Unpublishing removes discovery');
set local role anon;
select lives_ok('select public.published_challenges(10,0)','Anonymous execution does not require private schema privileges');
reset role;
select * from finish();
rollback;
