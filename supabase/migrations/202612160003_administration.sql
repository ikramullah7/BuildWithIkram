create function learning_private.require_admin() returns void language plpgsql stable set search_path='' as $$
begin if not learning_private.is_admin() then raise exception 'Administrator permission required' using errcode='42501'; end if; end $$;
revoke all on function learning_private.require_admin() from public;

create function learning_private.audit(action text,target uuid,details jsonb default '{}') returns void language sql set search_path='' as $$
 insert into learning_private.audit_events(actor_id,action,target_id,details) values(auth.uid(),action,target,details)
$$;
revoke all on function learning_private.audit(text,uuid,jsonb) from public;

create function learning_private.validate_lesson(target uuid) returns void language plpgsql set search_path='' as $$
declare l public.lessons;
begin
 select * into l from public.lessons where id=target;
 if not found then raise exception 'Lesson unavailable'; end if;
 if btrim(l.title)='' or btrim(l.body)='' or btrim(l.objectives)='' then raise exception 'Title, body and objectives are required'; end if;
 if exists(select 1 from public.checklist_items where lesson_id=target and btrim(label)='') then raise exception 'Practical item labels cannot be blank'; end if;
 if not exists(select 1 from public.checklist_items where lesson_id=target and required) then raise exception 'At least one required practical item is needed'; end if;
 if exists(select 1 from public.lesson_prerequisites p join public.lessons x on x.id=p.prerequisite_id where p.lesson_id=target and x.status<>'published') then raise exception 'Prerequisites must be published'; end if;
 if l.quiz_required then perform learning_private.validate_quiz(target); end if;
end $$;
revoke all on function learning_private.validate_lesson(uuid) from public;

create function public.admin_save_course(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid());
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 if payload->>'title' is null or btrim(payload->>'title')='' then raise exception 'Course title required'; end if;
 if exists(select 1 from public.courses where id=target and status='published') and nullif(btrim(payload->>'description'),'') is null then raise exception 'Published course description required'; end if;
 insert into public.courses(id,title,description,demonstration) values(target,payload->>'title',coalesce(payload->>'description',''),coalesce((payload->>'demonstration')::boolean,false))
 on conflict(id) do update set title=excluded.title,description=excluded.description,demonstration=excluded.demonstration;
 perform learning_private.audit('save_course',target); return target;
end $$;
create function public.admin_save_module(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid());
begin
 perform learning_private.require_admin();
 if payload->>'title' is null or btrim(payload->>'title')='' then raise exception 'Module title required'; end if;
 if exists(select 1 from public.modules where id=target and course_id<>(payload->>'course_id')::uuid) then raise exception 'Cannot move module between courses'; end if;
 insert into public.modules(id,course_id,title,position) values(target,(payload->>'course_id')::uuid,payload->>'title',(payload->>'position')::integer)
 on conflict(id) do update set title=excluded.title,position=excluded.position;
 perform learning_private.audit('save_module',target); return target;
end $$;

create function public.admin_save_lesson(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid()); course uuid; i jsonb; iid uuid; kept uuid[]:='{}'; p jsonb; l public.lessons;
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 perform pg_advisory_xact_lock(781240);
 select course_id into course from public.modules where id=(payload->>'module_id')::uuid;
 if course is null then raise exception 'Module unavailable'; end if;
 if exists(select 1 from public.lessons where id=target and course_id<>course) then raise exception 'Cannot move lesson between courses'; end if;
 if jsonb_typeof(payload->'checklist') is distinct from 'array' or jsonb_typeof(payload->'prerequisites') is distinct from 'array' then raise exception 'Checklist and prerequisites must be arrays'; end if;
 insert into public.lessons(id,module_id,course_id,title,body,objectives,prerequisites_text,video_id,position,required,quiz_required)
 values(target,(payload->>'module_id')::uuid,course,payload->>'title',payload->>'body',payload->>'objectives',coalesce(payload->>'prerequisites_text',''),nullif(payload->>'video_id',''),(payload->>'position')::integer,(payload->>'required')::boolean,(payload->>'quiz_required')::boolean)
 on conflict(id) do update set module_id=excluded.module_id,title=excluded.title,body=excluded.body,objectives=excluded.objectives,prerequisites_text=excluded.prerequisites_text,video_id=excluded.video_id,position=excluded.position,required=excluded.required,quiz_required=excluded.quiz_required,revision=public.lessons.revision+1;
 for i in select value from jsonb_array_elements(payload->'checklist') loop
 iid:=coalesce(nullif(i->>'id','')::uuid,gen_random_uuid());
 if iid=any(kept) then raise exception 'Duplicate checklist item'; end if;
 if exists(select 1 from public.checklist_items where id=iid and lesson_id<>target) then raise exception 'Checklist item belongs to another lesson'; end if;
 insert into public.checklist_items(id,lesson_id,label,required,position) values(iid,target,i->>'label',coalesce((i->>'required')::boolean,true),cardinality(kept))
 on conflict(id) do update set label=excluded.label,required=excluded.required,position=excluded.position;
 kept:=kept||iid;
 end loop;
 delete from public.checklist_items where lesson_id=target and not(id=any(kept));
 delete from public.lesson_prerequisites where lesson_id=target;
 for p in select value from jsonb_array_elements(payload->'prerequisites') loop
 insert into public.lesson_prerequisites values(target,(p#>>'{}')::uuid,course);
 end loop;
 select * into l from public.lessons where id=target;
 if l.status='published' then perform learning_private.validate_lesson(target); end if;
 perform learning_private.audit('save_lesson',target,jsonb_build_object('revision',l.revision)); return target;
end $$;

create function public.admin_save_bank(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid());
begin
 perform learning_private.require_admin();
 if nullif(btrim(payload->>'title'),'') is null then raise exception 'Bank title required'; end if;
 if exists(select 1 from learning_private.question_banks where id=target and course_id<>(payload->>'course_id')::uuid) then raise exception 'Cannot move a bank between courses'; end if;
 insert into learning_private.question_banks(id,course_id,title) values(target,(payload->>'course_id')::uuid,payload->>'title')
 on conflict(id) do update set title=excluded.title;
 perform learning_private.audit('save_bank',target); return target;
end $$;

create function public.admin_save_question(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare qid uuid:=coalesce(nullif(payload->>'question_id','')::uuid,gen_random_uuid()); vid uuid; n integer; o jsonb; correct_count integer:=0; pos integer:=0;
begin
 perform learning_private.require_admin();
 if nullif(btrim(payload->>'prompt'),'') is null or nullif(btrim(payload->>'topic'),'') is null or nullif(btrim(payload->>'explanation'),'') is null then raise exception 'Question prompt, topic and explanation required'; end if;
 perform pg_advisory_xact_lock(781240);
 if jsonb_typeof(payload->'options') is distinct from 'array' or jsonb_array_length(payload->'options') not between 2 and 8 then raise exception 'Provide two to eight options'; end if;
 if exists(select 1 from learning_private.questions where id=qid and bank_id<>(payload->>'bank_id')::uuid) then raise exception 'Question belongs to another bank'; end if;
 insert into learning_private.questions(id,bank_id) values(qid,(payload->>'bank_id')::uuid) on conflict do nothing;
 select coalesce(max(version),0)+1 into n from learning_private.question_versions where question_id=qid;
 insert into learning_private.question_versions(question_id,version,prompt,topic,explanation) values(qid,n,payload->>'prompt',payload->>'topic',payload->>'explanation') returning id into vid;
 for o in select value from jsonb_array_elements(payload->'options') loop
 if nullif(btrim(o->>'label'),'') is null then raise exception 'Answer option labels cannot be blank'; end if;
 if coalesce((o->>'correct')::boolean,false) then correct_count:=correct_count+1; end if;
 insert into learning_private.answer_options(version_id,label,correct,position) values(vid,o->>'label',coalesce((o->>'correct')::boolean,false),pos); pos:=pos+1;
 end loop;
 if correct_count<>1 then raise exception 'Exactly one correct answer is required'; end if;
 perform learning_private.audit('save_question_version',vid,jsonb_build_object('question_id',qid,'version',n)); return vid;
end $$;

create function public.admin_question_status(target_version uuid,new_status text) returns void language plpgsql security definer set search_path='' as $$
declare qid uuid; target record;
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781240);
 if new_status not in ('published','retired') or new_status is null then raise exception 'Invalid question status'; end if;
 select question_id into qid from learning_private.question_versions where id=target_version;
 if qid is null then raise exception 'Question version unavailable'; end if;
 if new_status='published' then
 if (select count(*) from learning_private.answer_options where version_id=target_version)<2 or (select count(*) from learning_private.answer_options where version_id=target_version and correct)<>1 then raise exception 'Exactly one correct answer and at least two options required'; end if;
 update learning_private.question_versions set status='retired' where question_id=qid and status='published';
 end if;
 update learning_private.question_versions set status=new_status where id=target_version;
 -- Retiring a version must not silently break currently published quizzes.
 for target in select l.id from public.lessons l join learning_private.quiz_configs c on c.lesson_id=l.id join learning_private.questions q on q.bank_id=c.bank_id where q.id=qid and l.status='published' loop
 perform learning_private.validate_quiz(target.id);
 end loop;
 perform learning_private.audit('question_'||new_status,target_version);
end $$;

create function public.admin_save_quiz(payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare target uuid:=(payload->>'lesson_id')::uuid;
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781240);
 insert into learning_private.quiz_configs(lesson_id,bank_id,question_count,required_correct,topics,shuffle_questions,shuffle_options)
 values(target,(payload->>'bank_id')::uuid,(payload->>'question_count')::integer,(payload->>'required_correct')::integer,coalesce(payload->'topics','{}'),(payload->>'shuffle_questions')::boolean,(payload->>'shuffle_options')::boolean)
 on conflict(lesson_id) do update set bank_id=excluded.bank_id,question_count=excluded.question_count,required_correct=excluded.required_correct,topics=excluded.topics,shuffle_questions=excluded.shuffle_questions,shuffle_options=excluded.shuffle_options;
 perform learning_private.validate_quiz(target);
 update public.lessons set revision=revision+1 where id=target;
 perform learning_private.audit('save_quiz',target);
end $$;

create function public.admin_publish(kind text,target uuid,published boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 perform pg_advisory_xact_lock(781240);
 if published is null then raise exception 'Publication state required'; end if;
 if kind='lesson' then
 if published then perform learning_private.validate_lesson(target); end if;
 update public.lessons set status=case when published then 'published' else 'draft' end where id=target;
 elsif kind='course' then
 if published and not exists(select 1 from public.courses c where id=target and btrim(title)<>'' and btrim(description)<>'' and exists(select 1 from public.lessons l where l.course_id=c.id and l.status='published')) then raise exception 'Course needs a description and a published lesson'; end if;
 update public.courses set status=case when published then 'published' else 'draft' end where id=target;
 else raise exception 'Unsupported publication target'; end if;
 if not found then raise exception 'Content unavailable'; end if;
 perform learning_private.audit(case when published then 'publish_' else 'unpublish_' end||kind,target);
end $$;

create function public.admin_reset_progress(learner uuid,lesson uuid,reason text,confirmed boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare affected uuid[]; target uuid;
begin
 perform learning_private.require_admin();
 if confirmed is distinct from true or reason is null or length(btrim(reason)) not between 5 and 1000 then raise exception 'Confirmation and a reason of 5 to 1000 characters required'; end if;
 if not exists(select 1 from public.lessons where id=lesson) or not exists(select 1 from public.profiles where id=learner) then raise exception 'Learner or lesson unavailable'; end if;
 perform pg_advisory_xact_lock(781239);
 with recursive downstream(id) as (select lesson union select p.lesson_id from public.lesson_prerequisites p join downstream d on p.prerequisite_id=d.id) select array_agg(id order by id) into affected from downstream;
 foreach target in array affected loop
 perform pg_advisory_xact_lock(hashtextextended(learner::text||target::text,0));
 end loop;
 -- Lock attempts before cancelling, retaining every submitted feedback snapshot.
 perform id from learning_private.attempts where user_id=learner and lesson_id=any(affected) order by id for update;
 delete from public.lesson_completions where user_id=learner and lesson_id=any(affected);
 delete from public.checklist_confirmations where user_id=learner and item_id in(select id from public.checklist_items where lesson_id=any(affected));
 update learning_private.attempts set state=case when state='open' then 'cancelled' else state end,invalidated_at=now() where user_id=learner and lesson_id=any(affected);
 perform learning_private.audit('reset_progress',learner,jsonb_build_object('reason',btrim(reason),'lesson_id',lesson,'affected_lessons',affected));
 return jsonb_build_object('affected_lessons',affected);
end $$;

create function public.admin_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform learning_private.require_admin();
 return jsonb_build_object(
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
create function public.admin_attempt_detail(attempt uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform learning_private.require_admin();
 select to_jsonb(a)||jsonb_build_object('questions',coalesce((select jsonb_agg(to_jsonb(q)||jsonb_build_object('answer',(select to_jsonb(s) from learning_private.submitted_answers s where s.attempt_question_id=q.id)) order by position) from learning_private.attempt_questions q where attempt_id=a.id),'[]')) into result from learning_private.attempts a where id=attempt;
 if result is null then raise exception 'Attempt unavailable'; end if; return result;
end $$;

do $$ declare f record; begin for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'admin_%' loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to authenticated',f.signature);
end loop; end $$;
