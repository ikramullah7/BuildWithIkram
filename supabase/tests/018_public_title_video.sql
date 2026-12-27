begin;
select plan(17);
insert into public.courses(id,title,description,status) values
 ('27000000-0000-4000-8000-000000000001','Video access fixture','Synthetic','published'),
 ('27000000-0000-4000-8000-000000000002','Draft video fixture','Synthetic','draft');
insert into learning_private.course_titles(id,course_id,title,youtube_url,video_id,position,status) values
 ('27000000-0000-4000-8000-000000000011','27000000-0000-4000-8000-000000000001','Public video','https://youtu.be/abcdefghijk','abcdefghijk',0,'published'),
 ('27000000-0000-4000-8000-000000000012','27000000-0000-4000-8000-000000000001','Draft video','https://youtu.be/abcdefghijk','abcdefghijk',1,'draft'),
 ('27000000-0000-4000-8000-000000000013','27000000-0000-4000-8000-000000000002','Video in draft course','https://youtu.be/abcdefghijk','abcdefghijk',0,'published');
select set_config('request.jwt.claim.sub','',true);
select ok(has_function_privilege('anon','public.portal_title(uuid)','execute'),'Visitors can read published video metadata');
select ok(not has_function_privilege('anon','public.portal_start_quiz(uuid,boolean)','execute'),'Visitors cannot create quizzes');
select ok(not has_function_privilege('anon','public.portal_start_practice(uuid)','execute'),'Visitors cannot create practical assignments');
select ok(not has_table_privilege('anon','learning_private.course_title_questions','select'),'Question banks stay private');
select ok(not has_table_privilege('anon','learning_private.portal_challenges','select'),'Assigned solutions stay private');
set local role anon;
select is(public.portal_title('27000000-0000-4000-8000-000000000011')->>'video_id','abcdefghijk','Actual anonymous role can read video');
select is(public.portal_title('27000000-0000-4000-8000-000000000011')->'progress','null'::jsonb,'Anonymous response contains no progress');
select is((select array_agg(k order by k) from jsonb_object_keys(public.portal_title('27000000-0000-4000-8000-000000000011')) k),array['challenge_count','course_id','course_title','id','progress','question_count','title','video_id']::text[],'Response is restricted to safe metadata');
select throws_ok($$select public.portal_title('27000000-0000-4000-8000-000000000012')$$,'P0001','This title is not available.','Draft title denied anonymously');
select throws_ok($$select public.portal_title('27000000-0000-4000-8000-000000000013')$$,'P0001','This title is not available.','Draft course denied anonymously');
select throws_ok($$select public.portal_title('00000000-0000-0000-0000-000000000000')$$,'P0001','This title is not available.','Unknown ID has same unavailable response');
reset role;
select is((select count(*) from learning_private.portal_starts where course_id='27000000-0000-4000-8000-000000000001'),0::bigint,'Public reads do not start courses');
select is((select count(*) from learning_private.portal_visits where title_id='27000000-0000-4000-8000-000000000011'),0::bigint,'Public reads do not record visits');
update learning_private.course_titles set status='draft' where id='27000000-0000-4000-8000-000000000011';
set local role anon;
select throws_ok($$select public.portal_title('27000000-0000-4000-8000-000000000011')$$,'P0001','This title is not available.','Unpublishing immediately removes public video');
reset role;
update learning_private.course_titles set status='published' where id='27000000-0000-4000-8000-000000000011';
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
set local role authenticated;
select is(public.portal_title('27000000-0000-4000-8000-000000000011')#>>'{progress,attempts_count}','0','Signed-in learners still receive their progress');
reset role;
select is((select count(*) from learning_private.portal_visits where title_id='27000000-0000-4000-8000-000000000011'),1::bigint,'Signed-in visits retain existing tracking');
select set_config('request.jwt.claim.sub','',true);
select is(public.portal_title('27000000-0000-4000-8000-000000000011')->'progress','null'::jsonb,'Signing out does not expose earlier progress');
select * from finish();
rollback;
