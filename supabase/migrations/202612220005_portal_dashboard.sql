create function public.portal_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare learner uuid:=auth.uid();result jsonb;
begin
 if learner is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 with title_progress as materialized (
 select t.id,t.course_id,t.title,t.position,learning_private.portal_progress(learner,t.id) progress,exists(select 1 from learning_private.portal_visits v where v.user_id=learner and v.title_id=t.id) started
 from learning_private.course_titles t join public.courses c on c.id=t.course_id join learning_private.portal_starts s on s.course_id=c.id and s.user_id=learner where c.status='published'),
 course_rows as(
 select c.id,c.title,c.description,s.created_at,
 (select count(*) from title_progress p where p.course_id=c.id) title_count,
 (select count(*) from title_progress p where p.course_id=c.id and (p.progress->>'title_completed')::boolean) completed_titles,
 coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'position',p.position,'started',p.started,'progress',p.progress) order by p.position,p.id) from title_progress p where p.course_id=c.id),'[]') titles
 from public.courses c join learning_private.portal_starts s on s.course_id=c.id and s.user_id=learner where c.status='published' and exists(select 1 from title_progress p where p.course_id=c.id)),
 practical as(select count(*) total,count(*) filter(where c.completed_at is not null) completed from learning_private.portal_assignments a join learning_private.portal_challenges c on c.assignment_id=a.id where a.user_id=learner)
 select jsonb_build_object('admin',learning_private.is_admin(),
 'courses_started',(select count(*) from learning_private.portal_starts where user_id=learner),
 'titles_attempted',(select count(*) from(select title_id from learning_private.portal_attempts where user_id=learner union select title_id from learning_private.portal_assignments where user_id=learner) attempted),
 'practical_completed',p.completed,'practical_assigned',p.total,'practical_percentage',case when p.total=0 then 0 else round(100.0*p.completed/p.total,2) end,
 'legacy_courses',(select count(*) from public.enrolments e where e.user_id=learner and exists(select 1 from public.lessons l where l.course_id=e.course_id)),
 'unavailable_courses',(select count(*) from learning_private.portal_starts s where s.user_id=learner and not exists(select 1 from course_rows c where c.id=s.course_id)),
 'courses',coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object('percentage',case when c.title_count=0 then 0 else round(100.0*c.completed_titles/c.title_count,2) end) order by created_at,id) from course_rows c),'[]'),
 'latest_attempts',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title_id',a.title_id,'title_name',a.title_name,'state',a.state,'score',case when a.state='submitted' then round(100.0*a.correct_count/a.question_count,2) else null end,'passed',case when a.state='submitted' then a.correct_count*100>a.question_count*80 else null end,'created_at',a.created_at,'submitted_at',a.submitted_at,'available',exists(select 1 from learning_private.course_titles t join public.courses c on c.id=t.course_id where t.id=a.title_id and c.status='published')) order by a.created_at desc,a.id) from(select * from learning_private.portal_attempts where user_id=learner order by created_at desc,id limit 20) a),'[]')) into result from practical p;
 return result;
end $$;
revoke all on function public.portal_dashboard() from public,anon,authenticated;grant execute on function public.portal_dashboard() to authenticated;
