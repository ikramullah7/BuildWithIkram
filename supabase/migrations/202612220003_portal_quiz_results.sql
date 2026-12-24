create function learning_private.portal_is_correct(target uuid,selected jsonb) returns boolean language sql stable security definer set search_path='' as $$
 select array(select jsonb_array_elements_text(coalesce(selected->q.id::text,'[]'))::uuid order by 1)=array(select unnest(q.correct_option_ids) order by 1) from learning_private.portal_questions q where q.id=target
$$;
revoke all on function learning_private.portal_is_correct(uuid,jsonb) from public,anon,authenticated;
create or replace function public.portal_attempt(attempt uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a learning_private.portal_attempts;
begin
 if auth.uid() is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 select * into a from learning_private.portal_attempts where id=attempt and user_id=auth.uid();if not found then raise exception 'This quiz attempt is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 return jsonb_build_object('id',a.id,'title_id',a.title_id,'title_name',a.title_name,'course_id',a.course_id,'state',a.state,'created_at',a.created_at,'question_count',a.question_count,'submitted_at',a.submitted_at,'questions',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'options',q.options,'multiple',q.multiple,'selected',coalesce(a.answers->q.id::text,'[]'))||case when a.state='submitted' then jsonb_build_object('correct',learning_private.portal_is_correct(q.id,a.answers),'revealed',q.revealed_at is not null) else '{}'::jsonb end order by q.position) from learning_private.portal_questions q where q.attempt_id=a.id),'[]'))||case when a.state='submitted' then jsonb_build_object('correct_count',a.correct_count,'incorrect_count',a.question_count-a.correct_count,'score',round(100.0*a.correct_count/a.question_count,2),'passed',a.correct_count*100>a.question_count*80) else '{}'::jsonb end;
end $$;
create function public.portal_submit_quiz(attempt uuid,selected jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a learning_private.portal_attempts;correct integer;
begin
 perform pg_advisory_xact_lock(781239);
 if auth.uid() is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 select * into a from learning_private.portal_attempts where id=attempt and user_id=auth.uid() for update;if not found then raise exception 'This quiz attempt is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 if a.state='submitted' then return public.portal_attempt(a.id);end if;
 if a.state<>'open' then raise exception 'This quiz is no longer open';end if;
 perform learning_private.portal_validate_answers(a.id,selected,true);
 if (select count(*) from learning_private.portal_questions where attempt_id=a.id)<>a.question_count then raise exception 'The quiz assignment is incomplete';end if;
 select count(*) into correct from learning_private.portal_questions where attempt_id=a.id and learning_private.portal_is_correct(id,selected);
 update learning_private.portal_attempts set answers=selected,correct_count=correct,state='submitted',submitted_at=now() where id=a.id;
 return public.portal_attempt(a.id);
end $$;
revoke all on function public.portal_submit_quiz(uuid,jsonb) from public,anon,authenticated;grant execute on function public.portal_submit_quiz(uuid,jsonb) to authenticated;
create function public.portal_reveal_answer(question uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a learning_private.portal_attempts;q learning_private.portal_questions;
begin
 perform pg_advisory_xact_lock(781239);
 select * into q from learning_private.portal_questions where id=question;
 select * into a from learning_private.portal_attempts where id=q.attempt_id and user_id=auth.uid();
 if a.id is null then raise exception 'This question is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 if a.state<>'submitted' or learning_private.portal_is_correct(q.id,a.answers) then raise exception 'Only incorrect submitted questions can be revealed';end if;
 update learning_private.portal_questions set revealed_at=coalesce(revealed_at,now()) where id=q.id;
 return jsonb_build_object('correct_option_ids',q.correct_option_ids,'explanation',q.explanation);
end $$;
revoke all on function public.portal_reveal_answer(uuid) from public,anon,authenticated;grant execute on function public.portal_reveal_answer(uuid) to authenticated;
