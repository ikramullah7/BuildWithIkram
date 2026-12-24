-- Administrator-only authoring. No learner attempts, scoring or progress APIs.
create table learning_private.course_titles (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references public.courses on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 200),
 youtube_url text not null, video_id text not null check(video_id ~ '^[A-Za-z0-9_-]{11}$'),
 position integer not null check(position>=0), revision integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(course_id,position)
);
create table learning_private.course_title_questions (
 id uuid primary key default gen_random_uuid(), title_id uuid not null references learning_private.course_titles on delete cascade,
 position integer not null check(position>=0), prompt text not null check(length(btrim(prompt)) between 1 and 5000),
 options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options) between 2 and 8),
 correct_index integer not null check(correct_index>=0 and correct_index<jsonb_array_length(options)),
 unique(title_id,position)
);
create table learning_private.course_title_challenges (
 id uuid primary key default gen_random_uuid(), title_id uuid not null references learning_private.course_titles on delete cascade,
 position integer not null check(position>=0), title text not null check(length(btrim(title)) between 1 and 500),
 solution text not null check(length(btrim(solution)) between 1 and 100000), unique(title_id,position)
);
do $$ declare n text; begin foreach n in array array['course_titles','course_title_questions','course_title_challenges'] loop
 execute format('alter table learning_private.%I enable row level security',n);
 execute format('revoke all on learning_private.%I from public,anon,authenticated',n);
end loop; end $$;

create function learning_private.authoring_video_id(url text) returns text language plpgsql immutable set search_path='' as $$
declare result text;
begin
 if url ~ '^https://youtu\.be/[A-Za-z0-9_-]{11}([?#].*)?$' then
 result:=substring(url from '^https://youtu\.be/([A-Za-z0-9_-]{11})');
 elsif url ~ '^https://(?:(?:www|m)\.)?youtube\.com/watch\?' then
 result:=substring(url from '[?&]v=([A-Za-z0-9_-]{11})(?:[&#]|$)');
 elsif url ~ '^https://(?:(?:www|m)\.)?youtube\.com/(?:shorts|embed)/[A-Za-z0-9_-]{11}([?#].*)?$' then
 result:=substring(url from '/(?:shorts|embed)/([A-Za-z0-9_-]{11})');
 end if;
 if result is null then raise exception 'Enter a valid HTTPS YouTube video URL'; end if;
 return result;
end $$;
revoke all on function learning_private.authoring_video_id(text) from public,anon,authenticated;

create function public.admin_title_detail(target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform learning_private.require_admin();
 select to_jsonb(t)||jsonb_build_object(
 'questions',coalesce((select jsonb_agg(jsonb_build_object('prompt',q.prompt,'options',q.options,'correct_index',q.correct_index) order by q.position) from learning_private.course_title_questions q where q.title_id=t.id),'[]'),
 'challenges',coalesce((select jsonb_agg(jsonb_build_object('title',c.title,'solution',c.solution) order by c.position) from learning_private.course_title_challenges c where c.title_id=t.id),'[]')) into result
 from learning_private.course_titles t where t.id=target;
 if result is null then raise exception 'Title unavailable'; end if; return result;
end $$;

create function public.admin_title_save(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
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
 idx:=(q->>'correct_index')::integer;
 if idx>=jsonb_array_length(q->'options') then raise exception 'Question % correct answer is outside its options',n; end if;
 end loop;
 seen:='{}';n:=0;
 for c in select value from jsonb_array_elements(payload->'challenges') loop
 n:=n+1;
 if jsonb_typeof(c->'title') is distinct from 'string' or length(btrim(c->>'title')) not between 1 and 500 then raise exception 'Challenge % needs a title of 1 to 500 characters',n; end if;
 if jsonb_typeof(c->'solution') is distinct from 'string' or length(btrim(c->>'solution')) not between 1 and 100000 then raise exception 'Challenge % needs a solution of 1 to 100000 characters',n; end if;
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
 insert into learning_private.course_title_questions(title_id,position,prompt,options,correct_index) values(target,i,btrim(q->>'prompt'),q->'options',(q->>'correct_index')::integer);i:=i+1;
 end loop;
 i:=0;
 for c in select value from jsonb_array_elements(payload->'challenges') loop
 insert into learning_private.course_title_challenges(title_id,position,title,solution) values(target,i,btrim(c->>'title'),btrim(c->>'solution'));i:=i+1;
 end loop;
 perform learning_private.audit('save_title',target,jsonb_build_object('course_id',course));return target;
end $$;

create function public.admin_title_delete(target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform learning_private.require_admin();perform pg_advisory_xact_lock(781239);
 delete from learning_private.course_titles where id=target;
 if not found then raise exception 'Title unavailable'; end if;
 perform learning_private.audit('delete_title',target);
end $$;

-- Shared operator helper for scoped removal, never available to API clients.
create function learning_private.remove_course_content(target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(781239);perform pg_advisory_xact_lock(781240);
 delete from learning_private.attempts where lesson_id in(select id from public.lessons where course_id=target);
 delete from learning_private.quiz_configs where lesson_id in(select id from public.lessons where course_id=target);
 delete from public.courses where id=target;
end $$;
revoke all on function learning_private.remove_course_content(uuid) from public,anon,authenticated;

create function public.admin_course_delete(target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform learning_private.require_admin();perform pg_advisory_xact_lock(781239);
 if not exists(select 1 from public.courses where id=target) then raise exception 'Course unavailable'; end if;
 perform learning_private.remove_course_content(target);
 perform learning_private.audit('delete_course',target);
end $$;

do $$ declare signature text; begin foreach signature in array array['admin_title_detail(uuid)','admin_title_save(jsonb)','admin_title_delete(uuid)','admin_course_delete(uuid)'] loop
 execute 'revoke all on function public.'||signature||' from public,anon,authenticated';
 execute 'grant execute on function public.'||signature||' to authenticated';
end loop; end $$;

create or replace function public.admin_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform learning_private.require_admin();
 return jsonb_build_object(
 'titles',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'course_id',t.course_id,'title',t.title,'youtube_url',t.youtube_url,'position',t.position,'revision',t.revision,'question_count',(select count(*) from learning_private.course_title_questions q where q.title_id=t.id),'challenge_count',(select count(*) from learning_private.course_title_challenges c where c.title_id=t.id)) order by t.position,t.id) from learning_private.course_titles t),'[]'),
 'courses',coalesce((select jsonb_agg(to_jsonb(c) order by created_at,id) from public.courses c),'[]'),
 'modules',coalesce((select jsonb_agg(to_jsonb(m) order by position,id) from public.modules m),'[]'),
 'lessons',coalesce((select jsonb_agg(to_jsonb(l)||jsonb_build_object('checklist',coalesce((select jsonb_agg(to_jsonb(i) order by position,id) from public.checklist_items i where lesson_id=l.id),'[]'),'prerequisites',coalesce((select jsonb_agg(prerequisite_id) from public.lesson_prerequisites p where lesson_id=l.id),'[]')) order by position,id) from public.lessons l),'[]'),
 'banks',coalesce((select jsonb_agg(to_jsonb(b) order by title,id) from learning_private.question_banks b),'[]'),
 'questions',coalesce((select jsonb_agg(to_jsonb(v)||jsonb_build_object('bank_id',q.bank_id,'options',(select jsonb_agg(to_jsonb(o) order by position) from learning_private.answer_options o where version_id=v.id)) order by q.id,v.version desc) from learning_private.question_versions v join learning_private.questions q on q.id=v.question_id),'[]'),
 'quizzes',coalesce((select jsonb_agg(to_jsonb(c)) from learning_private.quiz_configs c),'[]'),
 'learners',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('enrolments',coalesce((select jsonb_agg(to_jsonb(e)) from public.enrolments e where user_id=p.id),'[]'),'completions',coalesce((select jsonb_agg(to_jsonb(c)) from public.lesson_completions c where user_id=p.id),'[]'),'attempts',coalesce((select jsonb_agg(to_jsonb(a) order by created_at desc) from learning_private.attempts a where user_id=p.id),'[]'))) from public.profiles p),'[]'),
 'deletion_requests',coalesce((select jsonb_agg(to_jsonb(d)) from public.deletion_requests d),'[]'),
 'audit',coalesce((select jsonb_agg(to_jsonb(e) order by created_at desc) from(select * from learning_private.audit_events order by created_at desc limit 100) e),'[]'));
end $$;
