-- Included only inside a rolled-back test transaction. Never seed owner content.
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
create temporary table portal_fixture(course uuid,title uuid);
insert into portal_fixture(course) values(public.admin_save_course('{"title":"Portal transaction fixture","description":"Synthetic portal test"}'));
update portal_fixture set title=public.admin_title_save(jsonb_build_object('course_id',course,'title','Portal title','youtube_url','https://youtu.be/abcdefghijk','questions',(select jsonb_agg(jsonb_build_object('prompt','Question '||i,'options',jsonb_build_array('First','Second','Third'),'correct_index',0,'correct_indices',case when i=2 then '[0,2]'::jsonb else '[0]'::jsonb end,'explanation','Explanation '||i) order by i) from generate_series(1,7) i),'challenges',(select jsonb_agg(jsonb_build_object('title','Challenge '||i,'instructions','Instructions '||i,'expected_outcomes','Outcome '||i,'solution','Solution '||i) order by i) from generate_series(1,4) i)));
select public.admin_title_publish((select title from portal_fixture),true);
