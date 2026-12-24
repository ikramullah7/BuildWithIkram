-- Course and title publication are independent. Preserve visibility of previously live titles.
alter table learning_private.course_titles add column status text not null default 'draft' check(status in ('draft','published'));
update learning_private.course_titles t set status='published' from public.courses c where c.id=t.course_id and c.status='published';

create or replace function learning_private.portal_require_title(target uuid) returns learning_private.course_titles language plpgsql stable security definer set search_path='' as $$
declare t learning_private.course_titles;
begin
 if auth.uid() is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 select x.* into t from learning_private.course_titles x join public.courses c on c.id=x.course_id where x.id=target and x.status='published' and c.status='published';
 if not found then raise exception 'This title is not available.';end if;return t;
end $$;

create function learning_private.portal_validate_title(target uuid) returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from learning_private.course_titles where id=target) then raise exception 'Title unavailable';end if;
 if not exists(select 1 from learning_private.course_title_questions where title_id=target) or not exists(select 1 from learning_private.course_title_challenges where title_id=target) or exists(select 1 from learning_private.course_title_challenges where title_id=target and btrim(instructions)='') then raise exception 'Every title needs questions and practical challenges with learner instructions before publishing';end if;
end $$;
revoke all on function learning_private.portal_validate_title(uuid) from public,anon,authenticated;

create or replace function learning_private.portal_validate_course(target uuid) returns void language plpgsql stable security definer set search_path='' as $$
declare t uuid;
begin
 if not exists(select 1 from public.courses where id=target and btrim(title)<>'' and btrim(description)<>'') or not exists(select 1 from learning_private.course_titles where course_id=target) then raise exception 'Add a course description and at least one saved title before publishing';end if;
 for t in select id from learning_private.course_titles where course_id=target and status='published' loop perform learning_private.portal_validate_title(t);end loop;
end $$;

create function public.admin_title_publish(target uuid,published boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform learning_private.require_admin();perform pg_advisory_xact_lock(781239);
 if published is null then raise exception 'Choose a publication state';end if;
 if not exists(select 1 from learning_private.course_titles where id=target) then raise exception 'Title unavailable';end if;
 if published then perform learning_private.portal_validate_title(target);end if;
 update learning_private.course_titles set status=case when published then 'published' else 'draft' end,revision=revision+1,updated_at=now() where id=target and status is distinct from case when published then 'published' else 'draft' end;
 if found then perform learning_private.audit(case when published then 'publish_title' else 'unpublish_title' end,target);end if;
end $$;
revoke all on function public.admin_title_publish(uuid,boolean) from public,anon,authenticated;grant execute on function public.admin_title_publish(uuid,boolean) to authenticated;

-- Keep validation and replacement atomic, including titles published while their course is draft.
alter function public.admin_title_save(jsonb) rename to admin_title_save_content;
alter function public.admin_title_save_content(jsonb) set schema learning_private;
revoke all on function learning_private.admin_title_save_content(jsonb) from public,anon,authenticated;
create function public.admin_title_save(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 target:=learning_private.admin_title_save_content(payload);
 if exists(select 1 from learning_private.course_titles where id=target and status='published') then perform learning_private.portal_validate_title(target);end if;
 return target;
end $$;
revoke all on function public.admin_title_save(jsonb) from public,anon,authenticated;grant execute on function public.admin_title_save(jsonb) to authenticated;

alter function public.admin_state() rename to admin_state_content;
alter function public.admin_state_content() set schema learning_private;
revoke all on function learning_private.admin_state_content() from public,anon,authenticated;
create function public.admin_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 result:=learning_private.admin_state_content();
 return jsonb_set(result,'{titles}',coalesce((select jsonb_agg(item||jsonb_build_object('status',t.status) order by t.position,t.id) from jsonb_array_elements(result->'titles') item join learning_private.course_titles t on t.id=(item->>'id')::uuid),'[]'));
end $$;
revoke all on function public.admin_state() from public,anon,authenticated;grant execute on function public.admin_state() to authenticated;

create or replace function public.portal_course(course uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c public.courses;
begin
 select * into c from public.courses where id=course and status='published';if not found then raise exception 'This course is not available.';end if;
 return jsonb_build_object('course',to_jsonb(c),'mode',case when exists(select 1 from learning_private.course_titles where course_id=course) or not exists(select 1 from public.lessons where course_id=course) then 'titles' else 'legacy' end,'titles',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'position',t.position,'progress',case when auth.uid() is not null then learning_private.portal_progress(auth.uid(),t.id) else null end) order by t.position,t.id) from learning_private.course_titles t where t.course_id=course and t.status='published'),'[]'));
end $$;
revoke all on function public.portal_course(uuid) from public,anon,authenticated;grant execute on function public.portal_course(uuid) to anon,authenticated;

create or replace function public.portal_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare learner uuid:=auth.uid();result jsonb;
begin
 if learner is null then raise exception 'Sign in to continue learning.' using errcode='42501';end if;
 with title_progress as materialized (
 select t.id,t.course_id,t.title,t.position,learning_private.portal_progress(learner,t.id) progress,exists(select 1 from learning_private.portal_visits v where v.user_id=learner and v.title_id=t.id) started
 from learning_private.course_titles t join public.courses c on c.id=t.course_id join learning_private.portal_starts s on s.course_id=c.id and s.user_id=learner where c.status='published' and t.status='published'),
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
 'latest_attempts',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title_id',a.title_id,'title_name',a.title_name,'state',a.state,'score',case when a.state='submitted' then round(100.0*a.correct_count/a.question_count,2) else null end,'passed',case when a.state='submitted' then a.correct_count*100>a.question_count*80 else null end,'created_at',a.created_at,'submitted_at',a.submitted_at,'available',exists(select 1 from learning_private.course_titles t join public.courses c on c.id=t.course_id where t.id=a.title_id and t.status='published' and c.status='published')) order by a.created_at desc,a.id) from(select * from learning_private.portal_attempts where user_id=learner order by created_at desc,id limit 20) a),'[]')) into result from practical p;
 return result;
end $$;
revoke all on function public.portal_dashboard() from public,anon,authenticated;grant execute on function public.portal_dashboard() to authenticated;
