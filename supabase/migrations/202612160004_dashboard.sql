create function public.learner_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 return jsonb_build_object('admin',learning_private.is_admin(),
 'courses',coalesce((select jsonb_agg(jsonb_set(s.syllabus,'{lessons}',coalesce((select jsonb_agg(l) from jsonb_array_elements(s.syllabus->'lessons') l where l->>'status'='published'),'[]')) order by e.created_at,c.id)
 from public.enrolments e join public.courses c on c.id=e.course_id cross join lateral(select public.course_syllabus(c.id) as syllabus) s where e.user_id=auth.uid() and c.status='published'),'[]'),
 'unavailable_courses',(select count(*) from public.enrolments e join public.courses c on c.id=e.course_id where e.user_id=auth.uid() and c.status<>'published'),
 'latest_attempts',coalesce((select jsonb_agg(to_jsonb(a) order by created_at desc,id) from (
 select id,lesson_id,state,score,passed,question_count,required_correct,created_at,invalidated_at from learning_private.attempts where user_id=auth.uid() order by created_at desc,id limit 10) a),'[]'));
end $$;
revoke all on function public.learner_dashboard() from public;
grant execute on function public.learner_dashboard() to authenticated;
