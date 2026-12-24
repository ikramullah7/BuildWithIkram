-- Compare question content across authoring revisions, whose row IDs are replaced.
create or replace function public.portal_start_quiz(target uuid,retry boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare t learning_private.course_titles;a learning_private.portal_attempts;prior learning_private.portal_attempts;n integer;lo integer;hi integer;k integer;selected uuid[];previous text[];replacement uuid;q learning_private.course_title_questions;options jsonb;keys uuid[];option_id uuid;label text;idx integer;pos integer:=0;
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
 if prior.id is not null then
 select array_agg(lower(btrim(prompt)) order by lower(btrim(prompt))) into previous from learning_private.portal_questions where attempt_id=prior.id;
 if (select array_agg(lower(btrim(prompt)) order by lower(btrim(prompt))) from learning_private.course_title_questions where id=any(selected))=previous then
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
