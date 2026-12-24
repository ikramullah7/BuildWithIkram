-- Preserve existing single-answer titles while supporting richer authoring imports.
alter table learning_private.course_title_questions add column correct_indices integer[], add column explanation text not null default '' check(length(explanation)<=10000);
update learning_private.course_title_questions set correct_indices=array[correct_index] where correct_indices is null;
alter table learning_private.course_title_questions alter column correct_indices set not null;
alter table learning_private.course_title_questions add constraint title_correct_answers check(cardinality(correct_indices) between 1 and 8 and correct_indices[1]=correct_index and 0<=all(correct_indices) and 7>=all(correct_indices) and jsonb_array_length(options)>all(correct_indices));
alter table learning_private.course_title_challenges add column instructions text not null default '' check(length(instructions)<=100000);
create or replace function public.admin_title_detail(target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform learning_private.require_admin();
 select to_jsonb(t)||jsonb_build_object(
 'questions',coalesce((select jsonb_agg(jsonb_build_object('prompt',q.prompt,'options',q.options,'correct_index',q.correct_index)||case when cardinality(q.correct_indices)>1 then jsonb_build_object('correct_indices',q.correct_indices) else '{}'::jsonb end||case when q.explanation<>'' then jsonb_build_object('explanation',q.explanation) else '{}'::jsonb end order by q.position) from learning_private.course_title_questions q where q.title_id=t.id),'[]'),
 'challenges',coalesce((select jsonb_agg(jsonb_build_object('title',c.title,'solution',c.solution)||case when c.instructions<>'' then jsonb_build_object('instructions',c.instructions) else '{}'::jsonb end order by c.position) from learning_private.course_title_challenges c where c.title_id=t.id),'[]')) into result
 from learning_private.course_titles t where t.id=target;
 if result is null then raise exception 'Title unavailable'; end if; return result;
end $$;

create or replace function public.admin_title_save(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid; existing learning_private.course_titles; course uuid; q jsonb; c jsonb; opt jsonb; i integer:=0; n integer:=0; idx integer; vid text; seen text[]:='{}'; labels text[];
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 course:=(payload->>'course_id')::uuid;
 if not exists(select 1 from public.courses where id=course) then raise exception 'Course unavailable'; end if;
 if jsonb_typeof(payload->'title') is distinct from 'string' or length(btrim(payload->>'title')) not between 1 and 200 then raise exception 'Title must contain 1 to 200 characters'; end if;
 if jsonb_typeof(payload->'youtube_url') is distinct from 'string' or length(payload->>'youtube_url')>2000 then raise exception 'Enter a valid HTTPS YouTube video URL'; end if;
 vid:=learning_private.authoring_video_id(payload->>'youtube_url');
 if jsonb_typeof(payload->'questions') is distinct from 'array' then raise exception 'Quiz questions must be an array'; end if;
 if jsonb_array_length(payload->'questions') not between 1 and 200 then raise exception 'Provide between 1 and 200 quiz questions'; end if;
 if jsonb_typeof(payload->'challenges') is distinct from 'array' then raise exception 'Practical challenges must be an array'; end if;
 if jsonb_array_length(payload->'challenges') not between 1 and 100 then raise exception 'Provide between 1 and 100 practical challenges'; end if;
 -- Validate the full replacement before touching saved content.
 for q in select value from jsonb_array_elements(payload->'questions') loop
 n:=n+1;
 if jsonb_typeof(q->'prompt') is distinct from 'string' or length(btrim(q->>'prompt')) not between 1 and 5000 then raise exception 'Question % needs a prompt of 1 to 5000 characters',n; end if;
 if lower(btrim(q->>'prompt'))=any(seen) then raise exception 'Question % duplicates an earlier question',n; end if;
 seen:=seen||lower(btrim(q->>'prompt'));
 if jsonb_typeof(q->'options') is distinct from 'array' then raise exception 'Question % needs answer options',n; end if;
 if jsonb_array_length(q->'options') not between 2 and 8 then raise exception 'Question % needs 2 to 8 options',n; end if;
 labels:='{}';
 for opt in select value from jsonb_array_elements(q->'options') loop
 if jsonb_typeof(opt) is distinct from 'string' or length(btrim(opt#>>'{}')) not between 1 and 2000 then raise exception 'Question % has an empty or oversized option',n; end if;
 if lower(btrim(opt#>>'{}'))=any(labels) then raise exception 'Question % has duplicate options',n; end if;
 labels:=labels||lower(btrim(opt#>>'{}'));
 end loop;
 if jsonb_typeof(q->'correct_index') is distinct from 'number' or (q->>'correct_index') !~ '^[0-7]$' then raise exception 'Question % needs one valid correct answer',n; end if;

 if q ? 'correct_indices' then
 if jsonb_typeof(q->'correct_indices') is distinct from 'array' then raise exception 'Correct answers must be an array'; end if;
 if jsonb_array_length(q->'correct_indices') not between 1 and 8 then raise exception 'Provide 1 to 8 correct answers'; end if;
 if exists(select 1 from jsonb_array_elements(q->'correct_indices') x where jsonb_typeof(x) is distinct from 'number' or x::text !~ '^[0-7]$') then raise exception 'Invalid correct answer index'; end if;
 if (select count(*)<>count(distinct x) from jsonb_array_elements(q->'correct_indices') x) then raise exception 'Duplicate correct answers'; end if;
 if exists(select 1 from jsonb_array_elements_text(q->'correct_indices') x where x::integer>=jsonb_array_length(q->'options')) or (q#>>'{correct_indices,0}')::integer<>(q->>'correct_index')::integer then raise exception 'Correct answers must match available options and first correct_index'; end if;
 end if;
 if q ? 'explanation' and (jsonb_typeof(q->'explanation') is distinct from 'string' or length(q->>'explanation')>10000) then raise exception 'Explanation must be text of at most 10000 characters'; end if;
 idx:=(q->>'correct_index')::integer;
 if idx>=jsonb_array_length(q->'options') then raise exception 'Question % correct answer is outside its options',n; end if;
 end loop;
 seen:='{}';n:=0;
 for c in select value from jsonb_array_elements(payload->'challenges') loop
 n:=n+1;
 if jsonb_typeof(c->'title') is distinct from 'string' or length(btrim(c->>'title')) not between 1 and 500 then raise exception 'Challenge % needs a title of 1 to 500 characters',n; end if;
 if jsonb_typeof(c->'solution') is distinct from 'string' or length(btrim(c->>'solution')) not between 1 and 100000 then raise exception 'Challenge % needs a solution of 1 to 100000 characters',n; end if;
 if c ? 'instructions' and (jsonb_typeof(c->'instructions') is distinct from 'string' or length(c->>'instructions')>100000) then raise exception 'Challenge instructions must be text of at most 100000 characters'; end if;
 if lower(btrim(c->>'title'))=any(seen) then raise exception 'Challenge % duplicates an earlier challenge',n; end if;
 seen:=seen||lower(btrim(c->>'title'));
 end loop;
 if nullif(payload->>'id','') is not null then
 target:=(payload->>'id')::uuid;
 select * into existing from learning_private.course_titles where id=target for update;
 if not found or existing.course_id<>course then raise exception 'Title unavailable in this course'; end if;
 if (payload->>'revision')::integer is distinct from existing.revision then raise exception 'This title changed in another session. Reload before saving'; end if;
 update learning_private.course_titles set title=btrim(payload->>'title'),youtube_url='https://www.youtube.com/watch?v='||vid,video_id=vid,revision=revision+1,updated_at=now() where id=target;
 delete from learning_private.course_title_questions where title_id=target;
 delete from learning_private.course_title_challenges where title_id=target;
 else
 insert into learning_private.course_titles(course_id,title,youtube_url,video_id,position)
 select course,btrim(payload->>'title'),'https://www.youtube.com/watch?v='||vid,vid,coalesce(max(position)+1,0) from learning_private.course_titles where course_id=course returning id into target;
 end if;
 i:=0;
 for q in select value from jsonb_array_elements(payload->'questions') loop
 insert into learning_private.course_title_questions(title_id,position,prompt,options,correct_index,correct_indices,explanation) values(target,i,btrim(q->>'prompt'),q->'options',(q->>'correct_index')::integer,case when q ? 'correct_indices' then array(select jsonb_array_elements_text(q->'correct_indices')::integer) else array[(q->>'correct_index')::integer] end,coalesce(q->>'explanation',''));i:=i+1;
 end loop;
 i:=0;
 for c in select value from jsonb_array_elements(payload->'challenges') loop
 insert into learning_private.course_title_challenges(title_id,position,title,solution,instructions) values(target,i,btrim(c->>'title'),btrim(c->>'solution'),coalesce(c->>'instructions',''));i:=i+1;
 end loop;
 perform learning_private.audit('save_title',target,jsonb_build_object('course_id',course));return target;
end $$;

