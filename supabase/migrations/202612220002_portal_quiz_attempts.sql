create function learning_private.portal_validate_answers(target uuid,selected jsonb,complete boolean default false) returns void language plpgsql stable security definer set search_path='' as $$
declare q learning_private.portal_questions;entry record;choice jsonb;
begin
 if selected is null or jsonb_typeof(selected)<>'object' then raise exception 'Answers must be an object';end if;
 for entry in select * from jsonb_each(selected) loop
 if not exists(select 1 from learning_private.portal_questions where attempt_id=target and id::text=entry.key) then raise exception 'Answer does not belong to this quiz';end if;
 if jsonb_typeof(entry.value)<>'array' then raise exception 'Select answers from the available options';end if;
 end loop;
 for q in select * from learning_private.portal_questions where attempt_id=target loop
 if selected ? q.id::text then
 if jsonb_array_length(selected->q.id::text)>jsonb_array_length(q.options) then raise exception 'Too many selected options';end if;
 if not q.multiple and jsonb_array_length(selected->q.id::text)>1 then raise exception 'Choose one answer for this question';end if;
 if (select count(*)<>count(distinct value) from jsonb_array_elements(selected->q.id::text)) then raise exception 'Duplicate selected option';end if;
 for choice in select value from jsonb_array_elements(selected->q.id::text) loop
 if jsonb_typeof(choice)<>'string' or not exists(select 1 from jsonb_array_elements(q.options) o where o->>'id'=choice#>>'{}') then raise exception 'Selected option is not available in this question';end if;
 end loop;
 end if;
 if complete and (not selected ? q.id::text or jsonb_array_length(selected->q.id::text)=0) then raise exception 'Answer every question before submitting';end if;
 end loop;
end $$;
revoke all on function learning_private.portal_validate_answers(uuid,jsonb,boolean) from public,anon,authenticated;
create function public.portal_attempt(attempt uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a learning_private.portal_attempts;
begin
 if auth.uid() is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 select * into a from learning_private.portal_attempts where id=attempt and user_id=auth.uid();if not found then raise exception 'This quiz attempt is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 return jsonb_build_object('id',a.id,'title_id',a.title_id,'title_name',a.title_name,'course_id',a.course_id,'state',a.state,'created_at',a.created_at,'question_count',a.question_count,'submitted_at',a.submitted_at,'questions',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'options',q.options,'multiple',q.multiple,'selected',coalesce(a.answers->q.id::text,'[]')) order by q.position) from learning_private.portal_questions q where q.attempt_id=a.id),'[]'));
end $$;
revoke all on function public.portal_attempt(uuid) from public,anon,authenticated;grant execute on function public.portal_attempt(uuid) to authenticated;
create function public.portal_start_quiz(target uuid,retry boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare t learning_private.course_titles;a learning_private.portal_attempts;prior learning_private.portal_attempts;n integer;lo integer;hi integer;k integer;selected uuid[];previous uuid[];replacement uuid;q learning_private.course_title_questions;options jsonb;keys uuid[];option_id uuid;label text;idx integer;pos integer:=0;
begin
 perform pg_advisory_xact_lock(781239);
 t:=learning_private.portal_require_title(target);
 perform pg_advisory_xact_lock(hashtextextended('portal-user:'||auth.uid()::text,0));
 if retry is null then raise exception 'Choose whether to start a retry';end if;
 select * into a from learning_private.portal_attempts where user_id=auth.uid() and title_id=target and state='open' for update;
 if found then return public.portal_attempt(a.id);end if;
 select * into prior from learning_private.portal_attempts where user_id=auth.uid() and title_id=target and state='submitted' order by submitted_at desc,id desc limit 1;
 if found and not retry then return public.portal_attempt(prior.id);end if;
 if (select count(*) from learning_private.portal_attempts where user_id=auth.uid() and created_at>now()-interval '1 minute')>=10 then raise exception 'Please wait a minute before starting another quiz';end if;
 select count(*) into n from learning_private.course_title_questions where title_id=target;
 if n=0 then raise exception 'This title has no quiz questions yet';end if;
 lo:=ceil(n*0.6);hi:=floor(n*0.8);if lo>hi then lo:=least(n,greatest(1,ceil(n*0.7)));hi:=lo;end if;
 k:=lo+floor(random()*(hi-lo+1))::integer;
 select array_agg(id order by position) into selected from(select id,position from learning_private.course_title_questions where title_id=target order by random() limit k) x;
 if prior.id is not null and prior.title_revision=t.revision then
 select array_agg(source_id order by source_position) into previous from learning_private.portal_questions where attempt_id=prior.id;
 if selected=previous then
 if k<n then
 select id into replacement from learning_private.course_title_questions where title_id=target and not(id=any(selected)) order by position limit 1;
 selected[k]:=replacement;
 elsif lo<hi then selected:=selected[1:lo];end if;
 end if;
 end if;
 k:=cardinality(selected);
 insert into learning_private.portal_attempts(user_id,title_id,course_id,title_name,title_revision,question_count) values(auth.uid(),target,t.course_id,t.title,t.revision,k) returning * into a;
 for q in select * from learning_private.course_title_questions where id=any(selected) order by position loop
 options:='[]';keys:='{}';idx:=0;
 for label in select jsonb_array_elements_text(q.options) loop
 option_id:=gen_random_uuid();options:=options||jsonb_build_array(jsonb_build_object('id',option_id,'label',label));if idx=any(q.correct_indices) then keys:=keys||option_id;end if;idx:=idx+1;
 end loop;
 insert into learning_private.portal_questions(attempt_id,source_id,source_position,position,prompt,options,correct_option_ids,explanation,multiple) values(a.id,q.id,q.position,pos,q.prompt,options,keys,q.explanation,cardinality(keys)>1 or q.prompt ilike '%select all that apply%');pos:=pos+1;
 end loop;
 insert into learning_private.portal_starts(user_id,course_id) values(auth.uid(),t.course_id) on conflict do nothing;
 insert into learning_private.portal_visits(user_id,title_id,course_id,title_name) values(auth.uid(),target,t.course_id,t.title) on conflict do nothing;
 return public.portal_attempt(a.id);
end $$;
revoke all on function public.portal_start_quiz(uuid,boolean) from public,anon,authenticated;grant execute on function public.portal_start_quiz(uuid,boolean) to authenticated;
create function public.portal_save_answers(attempt uuid,selected jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare a learning_private.portal_attempts;
begin
 perform pg_advisory_xact_lock(781239);
 if auth.uid() is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 select * into a from learning_private.portal_attempts where id=attempt and user_id=auth.uid() for update;if not found then raise exception 'This quiz attempt is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 if a.state<>'open' then raise exception 'This quiz is no longer open';end if;
 perform learning_private.portal_validate_answers(a.id,selected,false);
 update learning_private.portal_attempts set answers=selected where id=a.id;return true;
end $$;
revoke all on function public.portal_save_answers(uuid,jsonb) from public,anon,authenticated;grant execute on function public.portal_save_answers(uuid,jsonb) to authenticated;
