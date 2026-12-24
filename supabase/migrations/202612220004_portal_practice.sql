create function public.portal_practice(assignment uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a learning_private.portal_assignments;
begin
 select * into a from learning_private.portal_assignments where id=assignment and user_id=auth.uid();if not found then raise exception 'This practical assignment is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 return jsonb_build_object('id',a.id,'title_id',a.title_id,'title_name',a.title_name,'course_id',a.course_id,'created_at',a.created_at,'progress',learning_private.portal_progress(auth.uid(),a.title_id),'challenges',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'instructions',c.instructions,'expected_outcomes',c.expected_outcomes,'completed',c.completed_at is not null,'revealed',c.revealed_at is not null) order by c.position) from learning_private.portal_challenges c where assignment_id=a.id),'[]'));
end $$;
revoke all on function public.portal_practice(uuid) from public,anon,authenticated;grant execute on function public.portal_practice(uuid) to authenticated;
create function public.portal_start_practice(target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t learning_private.course_titles;a learning_private.portal_assignments;n integer;k integer;pos integer:=0;c learning_private.course_title_challenges;
begin
 perform pg_advisory_xact_lock(781239);t:=learning_private.portal_require_title(target);
 perform pg_advisory_xact_lock(hashtextextended('portal-user:'||auth.uid()::text,0));
 select * into a from learning_private.portal_assignments where user_id=auth.uid() and title_id=target for update;
 if found then return public.portal_practice(a.id);end if;
 select count(*) into n from learning_private.course_title_challenges where title_id=target;if n=0 then raise exception 'This title has no practical challenges yet';end if;
 k:=least(n,3+floor(random()*2)::integer);
 insert into learning_private.portal_assignments(user_id,title_id,course_id,title_name,title_revision) values(auth.uid(),target,t.course_id,t.title,t.revision) returning * into a;
 for c in select * from(select * from learning_private.course_title_challenges where title_id=target order by random() limit k) chosen order by position loop
 insert into learning_private.portal_challenges(assignment_id,source_id,position,title,instructions,expected_outcomes,solution) values(a.id,c.id,pos,c.title,c.instructions,c.expected_outcomes,c.solution);pos:=pos+1;
 end loop;
 insert into learning_private.portal_starts(user_id,course_id) values(auth.uid(),t.course_id) on conflict do nothing;
 insert into learning_private.portal_visits(user_id,title_id,course_id,title_name) values(auth.uid(),target,t.course_id,t.title) on conflict do nothing;
 return public.portal_practice(a.id);
end $$;
revoke all on function public.portal_start_practice(uuid) from public,anon,authenticated;grant execute on function public.portal_start_practice(uuid) to authenticated;
create function public.portal_complete_challenge(challenge uuid,completed boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare a learning_private.portal_assignments;
begin
 perform pg_advisory_xact_lock(781239);
 if completed is null then raise exception 'Choose a completion state';end if;
 select x.* into a from learning_private.portal_assignments x join learning_private.portal_challenges c on c.assignment_id=x.id where c.id=challenge and x.user_id=auth.uid() for update of x;
 if not found then raise exception 'This challenge is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 update learning_private.portal_challenges set completed_at=case when completed then coalesce(completed_at,now()) else null end where id=challenge;
 return public.portal_practice(a.id);
end $$;
revoke all on function public.portal_complete_challenge(uuid,boolean) from public,anon,authenticated;grant execute on function public.portal_complete_challenge(uuid,boolean) to authenticated;
create function public.portal_reveal_solution(challenge uuid) returns text language plpgsql security definer set search_path='' as $$
declare a learning_private.portal_assignments;c learning_private.portal_challenges;
begin
 perform pg_advisory_xact_lock(781239);
 select * into c from learning_private.portal_challenges where id=challenge;
 select * into a from learning_private.portal_assignments where id=c.assignment_id and user_id=auth.uid();
 if not found then raise exception 'This challenge is not available.';end if;
 perform learning_private.portal_require_title(a.title_id);
 if c.completed_at is null then raise exception 'Record challenge completion before revealing the solution';end if;
 update learning_private.portal_challenges set revealed_at=coalesce(revealed_at,now()) where id=c.id;
 return c.solution;
end $$;
revoke all on function public.portal_reveal_solution(uuid) from public,anon,authenticated;grant execute on function public.portal_reveal_solution(uuid) to authenticated;
