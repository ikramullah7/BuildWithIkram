create function learning_private.eligible_versions(bank uuid) returns setof learning_private.question_versions
language sql stable set search_path='' as $$
 select v.* from learning_private.question_versions v join learning_private.questions q on q.id=v.question_id
 where q.bank_id=bank and v.status='published' and v.version=(select max(x.version) from learning_private.question_versions x where x.question_id=q.id and x.status='published')
 and (select count(*) from learning_private.answer_options o where o.version_id=v.id)>=2
 and (select count(*) from learning_private.answer_options o where o.version_id=v.id and o.correct)=1
$$;
revoke all on function learning_private.eligible_versions(uuid) from public;

create function learning_private.validate_quiz(target uuid) returns void language plpgsql set search_path='' as $$
declare cfg learning_private.quiz_configs; t record; total integer := 0;
begin
 select * into cfg from learning_private.quiz_configs where lesson_id=target;
 if not found then raise exception 'Quiz configuration is missing'; end if;
 if not exists(select 1 from learning_private.question_banks b join public.lessons l on l.id=target where b.id=cfg.bank_id and b.course_id=l.course_id) then raise exception 'Question bank belongs to another course'; end if;
 for t in select key,value from jsonb_each(cfg.topics) loop
 if jsonb_typeof(t.value)<>'number' or t.value::text !~ '^[0-9]+$' then raise exception 'Topic minima must be non-negative integers'; end if;
 total:=total+(t.value::text)::integer;
 if (select count(*) from learning_private.eligible_versions(cfg.bank_id) where topic=t.key)<(t.value::text)::integer then raise exception 'Insufficient questions for topic %',t.key; end if;
 end loop;
 if total>cfg.question_count then raise exception 'Topic minima exceed question count'; end if;
 if (select count(*) from learning_private.eligible_versions(cfg.bank_id))<cfg.question_count then raise exception 'Insufficient eligible questions'; end if;
end $$;
revoke all on function learning_private.validate_quiz(uuid) from public;

create function public.course_syllabus(course uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from public.courses where id=course and (status='published' or learning_private.is_admin())) then raise exception 'Course unavailable'; end if;
 select jsonb_build_object('course',(select to_jsonb(c) from public.courses c where id=course),
 'enrolled',exists(select 1 from public.enrolments where course_id=course and user_id=auth.uid()),
 'modules',coalesce((select jsonb_agg(to_jsonb(m) order by position,id) from public.modules m where course_id=course),'[]'),
 'lessons',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'module_id',l.module_id,'title',l.title,'status',l.status,'position',l.position,'required',l.required,
 'available',learning_private.can_access(l.id),'completed',exists(select 1 from public.lesson_completions x where x.lesson_id=l.id and x.user_id=auth.uid()),
 'missing_prerequisites',coalesce((select jsonb_agg(case when p2.status='published' then p2.title else 'An unavailable prerequisite' end) from public.lesson_prerequisites p join public.lessons p2 on p2.id=p.prerequisite_id where p.lesson_id=l.id and not exists(select 1 from public.lesson_completions x where x.lesson_id=p.prerequisite_id and x.user_id=auth.uid())),'[]')) order by l.position,l.id)
 from public.lessons l where l.course_id=course and (l.status='published' or learning_private.is_admin())),'[]')) into result;
 return result;
end $$;
revoke all on function public.course_syllabus(uuid) from public;
grant execute on function public.course_syllabus(uuid) to anon,authenticated;

create function learning_private.evaluate_completion(learner uuid,target uuid) returns boolean language plpgsql set search_path='' as $$
declare l public.lessons;
begin
 select * into l from public.lessons where id=target;
 if not exists(select 1 from public.checklist_items i where i.lesson_id=target and i.required and not exists(select 1 from public.checklist_confirmations c where c.item_id=i.id and c.user_id=learner))
 and (not l.quiz_required or exists(select 1 from learning_private.attempts a where a.lesson_id=target and a.user_id=learner and a.state='submitted' and a.passed and a.invalidated_at is null)) then
 insert into public.lesson_completions(user_id,lesson_id,revision) values(learner,target,l.revision) on conflict do nothing;
 return true;
 end if; return false;
end $$;
revoke all on function learning_private.evaluate_completion(uuid,uuid) from public;
create function public.confirm_checklist(item uuid,confirmed boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 select lesson_id into target from public.checklist_items where id=item;
 if target is null or not learning_private.can_access(target) then raise exception 'Lesson is locked or unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||target::text,0));
 if not learning_private.can_access(target) then raise exception 'Lesson is locked or unavailable'; end if;
 if exists(select 1 from public.lesson_completions where user_id=auth.uid() and lesson_id=target) then return true; end if;
 if confirmed then insert into public.checklist_confirmations(user_id,item_id) values(auth.uid(),item) on conflict do nothing;
 else delete from public.checklist_confirmations where user_id=auth.uid() and item_id=item; end if;
 return learning_private.evaluate_completion(auth.uid(),target);
end $$;
revoke all on function public.confirm_checklist(uuid,boolean) from public;
grant execute on function public.confirm_checklist(uuid,boolean) to authenticated;

create function public.attempt_detail(attempt uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a learning_private.attempts; result jsonb;
begin
 select * into a from learning_private.attempts where id=attempt and user_id=auth.uid();
 if not found then raise exception 'Attempt unavailable'; end if;
 if a.state='cancelled' then raise exception 'Attempt was cancelled by an administrator'; end if;
 if a.state='open' and not learning_private.can_access(a.lesson_id) then raise exception 'Lesson is locked or unavailable'; end if;
 select jsonb_build_object('id',a.id,'lesson_id',a.lesson_id,'revision',a.revision,'state',a.state,'required_correct',a.required_correct,'question_count',a.question_count,
 'score',a.score,'passed',a.passed,'created_at',a.created_at,'submitted_at',a.submitted_at,'invalidated_at',a.invalidated_at,
 'questions',(select jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'topic',q.topic,'options',q.options) ||
 case when a.state='submitted' then jsonb_build_object('correct_option',q.correct_option,'explanation',q.explanation,'selected_option',s.option_id,'correct',s.correct) else '{}'::jsonb end order by q.position)
 from learning_private.attempt_questions q left join learning_private.submitted_answers s on s.attempt_question_id=q.id where q.attempt_id=a.id)) into result;
 return result;
end $$;
revoke all on function public.attempt_detail(uuid) from public;
grant execute on function public.attempt_detail(uuid) to authenticated;

create function public.start_attempt(lesson uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg learning_private.quiz_configs; aid uuid; chosen uuid[] := '{}'; t record; v learning_private.question_versions; ids uuid[]; opts jsonb; correct uuid; pos integer:=0;
begin
 perform pg_advisory_xact_lock_shared(781240);
 if not learning_private.can_access(lesson) then raise exception 'Lesson is locked or unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':attempt-rate',0));
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||lesson::text,0));
 if not learning_private.can_access(lesson) then raise exception 'Lesson is locked or unavailable'; end if;
 select id into aid from learning_private.attempts where user_id=auth.uid() and lesson_id=lesson and state='open';
 if aid is not null then return public.attempt_detail(aid); end if;
 if not exists(select 1 from public.lessons where id=lesson and quiz_required) then raise exception 'This lesson has no quiz'; end if;
 -- Unlimited retries over time; cap rapid attempt creation, not learner achievement.
 if (select count(*) from learning_private.attempts where user_id=auth.uid() and created_at>now()-interval '1 minute')>=10 then raise exception 'Please wait a minute before starting another attempt'; end if;
 perform learning_private.validate_quiz(lesson);
 select * into cfg from learning_private.quiz_configs where lesson_id=lesson;
 for t in select key,value from jsonb_each(cfg.topics) order by key loop
 select array_agg(id) into ids from (select e.id from learning_private.eligible_versions(cfg.bank_id) e
 where e.topic=t.key and not(e.id=any(chosen)) order by
 (select max(a.created_at) from learning_private.attempt_questions aq join learning_private.attempts a on a.id=aq.attempt_id where a.user_id=auth.uid() and aq.question_id=e.question_id) asc nulls first,random()
 limit (t.value::text)::integer) s;
 chosen:=chosen||coalesce(ids,'{}');
 end loop;
 select array_agg(id) into ids from (select e.id from learning_private.eligible_versions(cfg.bank_id) e where not(e.id=any(chosen)) order by
 (select max(a.created_at) from learning_private.attempt_questions aq join learning_private.attempts a on a.id=aq.attempt_id where a.user_id=auth.uid() and aq.question_id=e.question_id) asc nulls first,random()
 limit cfg.question_count-cardinality(chosen)) s;
 chosen:=chosen||coalesce(ids,'{}');
 if cardinality(chosen)<>cfg.question_count then raise exception 'Question pool changed; retry the request'; end if;
 insert into learning_private.attempts(user_id,lesson_id,revision,required_correct,question_count)
 select auth.uid(),lesson,revision,cfg.required_correct,cfg.question_count from public.lessons where id=lesson returning id into aid;
 for v in select e.* from learning_private.question_versions e where e.id=any(chosen)
 order by case when cfg.shuffle_questions then random() else 0 end,e.question_id loop
 select jsonb_agg(jsonb_build_object('id',o.id,'label',o.label) order by case when cfg.shuffle_options then random() else 0 end,o.position),
 (array_agg(o.id) filter(where o.correct))[1] into opts,correct from learning_private.answer_options o where o.version_id=v.id;
 insert into learning_private.attempt_questions(attempt_id,question_id,version_id,position,prompt,topic,explanation,options,correct_option)
 values(aid,v.question_id,v.id,pos,v.prompt,v.topic,v.explanation,opts,correct); pos:=pos+1;
 end loop;
 return public.attempt_detail(aid);
end $$;
revoke all on function public.start_attempt(uuid) from public;
grant execute on function public.start_attempt(uuid) to authenticated;

create function public.submit_attempt(attempt uuid,answers jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a learning_private.attempts; q learning_private.attempt_questions; picked uuid; points integer:=0;
begin
 select * into a from learning_private.attempts where id=attempt and user_id=auth.uid();
 if not found then raise exception 'Attempt unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||a.lesson_id::text,0));
 select * into a from learning_private.attempts where id=attempt and user_id=auth.uid() for update;
 if a.state='submitted' then return public.attempt_detail(a.id); end if;
 if a.state<>'open' then raise exception 'Attempt is not open'; end if;
 if not learning_private.can_access(a.lesson_id) then raise exception 'Lesson is locked or unavailable'; end if;

 if answers is null or jsonb_typeof(answers)<>'object' then raise exception 'Answers must be an object'; end if;
 if (select count(*) from jsonb_object_keys(answers))<>a.question_count then raise exception 'Answer every assigned question'; end if;
 for q in select * from learning_private.attempt_questions where attempt_id=a.id order by position loop
 if not(answers ? q.id::text) or jsonb_typeof(answers->q.id::text)<>'string' then raise exception 'Answer every assigned question'; end if;
 begin picked:=(answers->>q.id::text)::uuid; exception when invalid_text_representation then raise exception 'Invalid answer option'; end;
 if not exists(select 1 from jsonb_array_elements(q.options) o where o->>'id'=picked::text) then raise exception 'Answer option does not belong to assigned question'; end if;
 insert into learning_private.submitted_answers values(q.id,picked,picked=q.correct_option);
 if picked=q.correct_option then points:=points+1; end if;
 end loop;
 update learning_private.attempts set state='submitted',score=points,passed=points>=required_correct,submitted_at=now() where id=a.id;
 perform learning_private.evaluate_completion(auth.uid(),a.lesson_id);
 return public.attempt_detail(a.id);
end $$;
revoke all on function public.submit_attempt(uuid,jsonb) from public;
grant execute on function public.submit_attempt(uuid,jsonb) to authenticated;

create function public.lesson_attempts(lesson uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'state',state,'score',score,'passed',passed,'question_count',question_count,'required_correct',required_correct,'created_at',created_at,'invalidated_at',invalidated_at) order by created_at desc,id),'[]')
 from learning_private.attempts where lesson_id=lesson and user_id=auth.uid()
$$;
revoke all on function public.lesson_attempts(uuid) from public;
grant execute on function public.lesson_attempts(uuid) to authenticated;

create function public.lesson_detail(lesson uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not learning_private.can_access(lesson) then raise exception 'Lesson is locked or unavailable. Enrol and complete its prerequisites.'; end if;
 return jsonb_build_object('lesson',(select to_jsonb(l) from public.lessons l where id=lesson),
 'checklist',coalesce((select jsonb_agg(to_jsonb(i)||jsonb_build_object('confirmed',exists(select 1 from public.checklist_confirmations c where c.item_id=i.id and c.user_id=auth.uid())) order by position,id) from public.checklist_items i where i.lesson_id=lesson),'[]'),
 'completed',exists(select 1 from public.lesson_completions where lesson_id=lesson and user_id=auth.uid()),'attempts',public.lesson_attempts(lesson));
end $$;
revoke all on function public.lesson_detail(uuid) from public;
grant execute on function public.lesson_detail(uuid) to authenticated;
