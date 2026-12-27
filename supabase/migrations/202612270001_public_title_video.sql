-- Published lesson videos are public; learner state and assessment operations remain protected.
create or replace function public.portal_title(target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 t learning_private.course_titles;
 learner uuid := auth.uid();
 course_name text;
begin
 select x.* into t from learning_private.course_titles x
 join public.courses c on c.id=x.course_id
 where x.id=target and x.status='published' and c.status='published';
 if not found then raise exception 'This title is not available.';end if;
 select title into course_name from public.courses where id=t.course_id;
 if learner is not null then
  insert into learning_private.portal_starts(user_id,course_id)
   values(learner,t.course_id) on conflict do nothing;
  insert into learning_private.portal_visits(user_id,title_id,course_id,title_name)
   values(learner,t.id,t.course_id,t.title) on conflict do nothing;
 end if;
 return jsonb_build_object(
  'id',t.id,'title',t.title,'course_id',t.course_id,'course_title',course_name,
  'video_id',t.video_id,
  'question_count',(select count(*) from learning_private.course_title_questions where title_id=t.id),
  'challenge_count',(select count(*) from learning_private.course_title_challenges where title_id=t.id),
  'progress',case when learner is not null then learning_private.portal_progress(learner,t.id) else null end
 );
end $$;
revoke all on function public.portal_title(uuid) from public,anon,authenticated;
grant execute on function public.portal_title(uuid) to anon,authenticated;
