-- Public discovery exposes names and navigation only, never private solutions,
-- instructions, answer keys, assignment snapshots or learner progress.
create function public.published_challenges(page_size integer default 20, page_offset integer default 0)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',x.id,'title',x.title,'title_id',x.title_id,'title_name',x.title_name,
   'course_id',x.course_id,'course_title',x.course_title,'demonstration',x.demonstration
 ) order by x.course_created_at,x.course_id,x.title_position,x.title_id,x.position,x.id),'[]'::jsonb)
 from (
   select ch.id,ch.title,t.id as title_id,t.title as title_name,
          c.id as course_id,c.title as course_title,
          c.created_at as course_created_at,t.position as title_position,ch.position,
          c.demonstration
   from learning_private.course_title_challenges ch
   join learning_private.course_titles t on t.id=ch.title_id
   join public.courses c on c.id=t.course_id
   where c.status='published' and t.status='published'
   order by c.created_at,c.id,t.position,t.id,ch.position,ch.id
   limit greatest(1,least(coalesce(page_size,20),100))
   offset greatest(0,coalesce(page_offset,0))
 ) x;
$$;
revoke all on function public.published_challenges(integer,integer) from public,anon,authenticated;
grant execute on function public.published_challenges(integer,integer) to anon,authenticated;
