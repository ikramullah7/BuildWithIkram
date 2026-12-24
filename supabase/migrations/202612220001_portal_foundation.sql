-- Title learner records are separate from legacy lesson assessments and survive content removal.
alter table learning_private.course_title_challenges add column expected_outcomes text not null default '' check(length(expected_outcomes)<=100000);
update learning_private.course_title_challenges set expected_outcomes=coalesce(substring(instructions from '(?is)(?:^|\n)Expected (?:outcomes?|results?|structure)\s*:?\s*\n?(.+)$'),'') where instructions<>'' and instructions !~ '```|~~~';
create table learning_private.portal_starts(user_id uuid not null references public.profiles on delete cascade,course_id uuid not null,created_at timestamptz not null default now(),primary key(user_id,course_id));
create table learning_private.portal_visits(user_id uuid not null references public.profiles on delete cascade,title_id uuid not null,course_id uuid not null,title_name text not null,created_at timestamptz not null default now(),primary key(user_id,title_id));
create table learning_private.portal_attempts(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,title_id uuid not null,course_id uuid not null,title_name text not null,title_revision integer not null,
 state text not null default 'open' check(state in ('open','submitted','cancelled')),question_count integer not null check(question_count between 1 and 200),answers jsonb not null default '{}' check(jsonb_typeof(answers)='object'),correct_count integer,created_at timestamptz not null default now(),submitted_at timestamptz,
 check(correct_count is null or correct_count between 0 and question_count));
create unique index portal_one_open on learning_private.portal_attempts(user_id,title_id) where state='open';
create index portal_attempt_history on learning_private.portal_attempts(user_id,title_id,created_at desc);
create table learning_private.portal_questions(
 id uuid primary key default gen_random_uuid(),attempt_id uuid not null references learning_private.portal_attempts on delete cascade,source_id uuid not null,source_position integer not null,position integer not null,prompt text not null,options jsonb not null,correct_option_ids uuid[] not null,explanation text not null default '',multiple boolean not null,revealed_at timestamptz,unique(attempt_id,position),unique(attempt_id,source_id));
create table learning_private.portal_assignments(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,title_id uuid not null,course_id uuid not null,title_name text not null,title_revision integer not null,created_at timestamptz not null default now(),unique(user_id,title_id));
create table learning_private.portal_challenges(id uuid primary key default gen_random_uuid(),assignment_id uuid not null references learning_private.portal_assignments on delete cascade,source_id uuid not null,position integer not null,title text not null,instructions text not null,expected_outcomes text not null default '',solution text not null,completed_at timestamptz,revealed_at timestamptz,unique(assignment_id,source_id),unique(assignment_id,position));
do $$ declare n text;begin foreach n in array array['portal_starts','portal_visits','portal_attempts','portal_questions','portal_assignments','portal_challenges'] loop execute format('alter table learning_private.%I enable row level security',n);execute format('revoke all on learning_private.%I from public,anon,authenticated',n);end loop;end $$;

create function learning_private.portal_require_title(target uuid) returns learning_private.course_titles language plpgsql stable security definer set search_path='' as $$
declare t learning_private.course_titles;
begin
 if auth.uid() is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 select x.* into t from learning_private.course_titles x join public.courses c on c.id=x.course_id where x.id=target and c.status='published';
 if not found then raise exception 'This title is not available.';end if;return t;
end $$;
revoke all on function learning_private.portal_require_title(uuid) from public,anon,authenticated;
create function learning_private.portal_progress(learner uuid,target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with best as(select a.*,round(100.0*correct_count/question_count,2) score from learning_private.portal_attempts a where user_id=learner and title_id=target and state='submitted' order by 1.0*correct_count/question_count desc,submitted_at,id limit 1),
 practical as(select count(*) total,count(*) filter(where c.completed_at is not null) completed from learning_private.portal_assignments a join learning_private.portal_challenges c on c.assignment_id=a.id where a.user_id=learner and a.title_id=target)
 select jsonb_build_object('quiz_completed',coalesce((select correct_count*100>question_count*80 from best),false),'best_score',(select score from best),'best_score_at',(select submitted_at from best),'attempts_count',(select count(*) from learning_private.portal_attempts where user_id=learner and title_id=target),'challenge_count',p.total,'completed_challenges',p.completed,'practical_percentage',case when p.total=0 then 0 else round(100.0*p.completed/p.total,2) end,'title_completed',coalesce((select correct_count*100>question_count*80 from best),false) and p.total>0 and p.completed=p.total) from practical p
$$;
revoke all on function learning_private.portal_progress(uuid,uuid) from public,anon,authenticated;
create function public.portal_course(course uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c public.courses;
begin
 select * into c from public.courses where id=course and status='published';if not found then raise exception 'This course is not available.';end if;
 return jsonb_build_object('course',to_jsonb(c),'mode',case when exists(select 1 from learning_private.course_titles where course_id=course) or not exists(select 1 from public.lessons where course_id=course) then 'titles' else 'legacy' end,'titles',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'position',t.position,'progress',case when auth.uid() is not null then learning_private.portal_progress(auth.uid(),t.id) else null end) order by t.position,t.id) from learning_private.course_titles t where t.course_id=course),'[]'));
end $$;
revoke all on function public.portal_course(uuid) from public,anon,authenticated;grant execute on function public.portal_course(uuid) to anon,authenticated;
create function public.portal_title(target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t learning_private.course_titles;
begin
 t:=learning_private.portal_require_title(target);
 insert into learning_private.portal_starts(user_id,course_id) values(auth.uid(),t.course_id) on conflict do nothing;
 insert into learning_private.portal_visits(user_id,title_id,course_id,title_name) values(auth.uid(),t.id,t.course_id,t.title) on conflict do nothing;
 return jsonb_build_object('id',t.id,'title',t.title,'course_id',t.course_id,'course_title',(select title from public.courses where id=t.course_id),'video_id',t.video_id,'question_count',(select count(*) from learning_private.course_title_questions where title_id=t.id),'challenge_count',(select count(*) from learning_private.course_title_challenges where title_id=t.id),'progress',learning_private.portal_progress(auth.uid(),t.id));
end $$;
revoke all on function public.portal_title(uuid) from public,anon,authenticated;grant execute on function public.portal_title(uuid) to authenticated;
create function learning_private.portal_validate_course(target uuid) returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.courses where id=target and btrim(title)<>'' and btrim(description)<>'') or not exists(select 1 from learning_private.course_titles where course_id=target) then raise exception 'Add a course description and at least one saved title before publishing';end if;
 if exists(select 1 from learning_private.course_titles t where course_id=target and (not exists(select 1 from learning_private.course_title_questions where title_id=t.id) or not exists(select 1 from learning_private.course_title_challenges where title_id=t.id) or exists(select 1 from learning_private.course_title_challenges where title_id=t.id and btrim(instructions)=''))) then raise exception 'Every title needs questions and practical challenges with learner instructions before publishing';end if;
end $$;
revoke all on function learning_private.portal_validate_course(uuid) from public,anon,authenticated;
create function public.admin_portal_publish(target uuid,published boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform learning_private.require_admin();perform pg_advisory_xact_lock(781239);
 if published is null then raise exception 'Choose a publication state';end if;
 if not exists(select 1 from public.courses where id=target) then raise exception 'Course unavailable';end if;
 if published then perform learning_private.portal_validate_course(target);end if;
 update public.courses set status=case when published then 'published' else 'draft' end where id=target;
 perform learning_private.audit(case when published then 'publish_course' else 'unpublish_course' end,target);
end $$;
revoke all on function public.admin_portal_publish(uuid,boolean) from public,anon,authenticated;grant execute on function public.admin_portal_publish(uuid,boolean) to authenticated;

create or replace function public.admin_title_detail(target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform learning_private.require_admin();
 select to_jsonb(t)||jsonb_build_object(
 'questions',coalesce((select jsonb_agg(jsonb_build_object('prompt',q.prompt,'options',q.options,'correct_index',q.correct_index)||case when cardinality(q.correct_indices)>1 then jsonb_build_object('correct_indices',q.correct_indices) else '{}'::jsonb end||case when q.explanation<>'' then jsonb_build_object('explanation',q.explanation) else '{}'::jsonb end order by q.position) from learning_private.course_title_questions q where q.title_id=t.id),'[]'),
 'challenges',coalesce((select jsonb_agg(jsonb_build_object('title',c.title,'solution',c.solution)||case when c.instructions<>'' then jsonb_build_object('instructions',c.instructions) else '{}'::jsonb end||case when c.expected_outcomes<>'' then jsonb_build_object('expected_outcomes',c.expected_outcomes) else '{}'::jsonb end order by c.position) from learning_private.course_title_challenges c where c.title_id=t.id),'[]')) into result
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
 if c ? 'expected_outcomes' and (jsonb_typeof(c->'expected_outcomes') is distinct from 'string' or length(c->>'expected_outcomes')>100000) then raise exception 'Expected outcomes must be text of at most 100000 characters';end if;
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
 insert into learning_private.course_title_challenges(title_id,position,title,solution,instructions,expected_outcomes) values(target,i,btrim(c->>'title'),btrim(c->>'solution'),coalesce(c->>'instructions',''),coalesce(c->>'expected_outcomes',''));i:=i+1;
 end loop;
 if exists(select 1 from public.courses where id=course and status='published') then perform learning_private.portal_validate_course(course);end if;
 perform learning_private.audit('save_title',target,jsonb_build_object('course_id',course));return target;
end $$;


create or replace function public.admin_publish(kind text,target uuid,published boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 perform pg_advisory_xact_lock(781240);
 if published is null then raise exception 'Publication state required'; end if;
 if kind='lesson' then
 if published then perform learning_private.validate_lesson(target); end if;
 update public.lessons set status=case when published then 'published' else 'draft' end where id=target;
 elsif kind='course' then
 if published and exists(select 1 from learning_private.course_titles where course_id=target) then perform learning_private.portal_validate_course(target);elsif published and not exists(select 1 from public.courses c where id=target and btrim(title)<>'' and btrim(description)<>'' and exists(select 1 from public.lessons l where l.course_id=c.id and l.status='published')) then raise exception 'Course needs a description and a published lesson';end if;
 update public.courses set status=case when published then 'published' else 'draft' end where id=target;
 else raise exception 'Unsupported publication target'; end if;
 if not found then raise exception 'Content unavailable'; end if;
 perform learning_private.audit(case when published then 'publish_' else 'unpublish_' end||kind,target);
end $$;

create or replace function public.admin_title_delete(target uuid) returns void language plpgsql security definer set search_path='' as $$
declare course uuid;
begin
 perform learning_private.require_admin();perform pg_advisory_xact_lock(781239);
 select course_id into course from learning_private.course_titles where id=target;
 if not found then raise exception 'Title unavailable';end if;
 delete from learning_private.course_titles where id=target;
 if exists(select 1 from public.courses where id=course and status='published') then perform learning_private.portal_validate_course(course);end if;
 perform learning_private.audit('delete_title',target);
end $$;
