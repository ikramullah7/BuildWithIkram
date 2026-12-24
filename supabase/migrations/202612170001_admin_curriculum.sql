alter table public.lessons add column practice_body text not null default '' check(length(practice_body)<=100000);

create or replace function public.admin_save_lesson(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid()); course uuid; i jsonb; iid uuid; kept uuid[]:='{}'; p jsonb; l public.lessons;
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 perform pg_advisory_xact_lock(781240);
 select course_id into course from public.modules where id=(payload->>'module_id')::uuid;
 if course is null then raise exception 'Module unavailable'; end if;
 if exists(select 1 from public.lessons where id=target and course_id<>course) then raise exception 'Cannot move lesson between courses'; end if;
 if jsonb_typeof(payload->'checklist') is distinct from 'array' or jsonb_typeof(payload->'prerequisites') is distinct from 'array' then raise exception 'Checklist and prerequisites must be arrays'; end if;
 insert into public.lessons(id,module_id,course_id,title,body,practice_body,objectives,prerequisites_text,video_id,position,required,quiz_required)
 values(target,(payload->>'module_id')::uuid,course,payload->>'title',payload->>'body',coalesce(payload->>'practice_body',''),payload->>'objectives',coalesce(payload->>'prerequisites_text',''),nullif(payload->>'video_id',''),(payload->>'position')::integer,(payload->>'required')::boolean,(payload->>'quiz_required')::boolean)
 on conflict(id) do update set module_id=excluded.module_id,title=excluded.title,body=excluded.body,practice_body=excluded.practice_body,objectives=excluded.objectives,prerequisites_text=excluded.prerequisites_text,video_id=excluded.video_id,position=excluded.position,required=excluded.required,quiz_required=excluded.quiz_required,revision=public.lessons.revision+1;
 for i in select value from jsonb_array_elements(payload->'checklist') loop
 iid:=coalesce(nullif(i->>'id','')::uuid,gen_random_uuid());
 if iid=any(kept) then raise exception 'Duplicate checklist item'; end if;
 if exists(select 1 from public.checklist_items where id=iid and lesson_id<>target) then raise exception 'Checklist item belongs to another lesson'; end if;
 insert into public.checklist_items(id,lesson_id,label,required,position) values(iid,target,i->>'label',coalesce((i->>'required')::boolean,true),cardinality(kept))
 on conflict(id) do update set label=excluded.label,required=excluded.required,position=excluded.position;
 kept:=kept||iid;
 end loop;
 delete from public.checklist_items where lesson_id=target and not(id=any(kept));
 delete from public.lesson_prerequisites where lesson_id=target;
 for p in select value from jsonb_array_elements(payload->'prerequisites') loop
 insert into public.lesson_prerequisites values(target,(p#>>'{}')::uuid,course);
 end loop;
 select * into l from public.lessons where id=target;
 if l.status='published' then perform learning_private.validate_lesson(target); end if;
 perform learning_private.audit('save_lesson',target,jsonb_build_object('revision',l.revision)); return target;
end $$;

create function public.admin_reorder(kind text,parent uuid,ordered uuid[]) returns void language plpgsql security definer set search_path='' as $$
declare expected integer;
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 if ordered is null or array_position(ordered,null) is not null or cardinality(ordered)<>(select count(distinct id) from unnest(ordered) id) then raise exception 'Provide each item exactly once'; end if;
 if kind='modules' then
 if not exists(select 1 from public.courses where id=parent) then raise exception 'Course unavailable'; end if;
 select count(*) into expected from public.modules where course_id=parent;
 if cardinality(ordered)<>expected or exists(select 1 from unnest(ordered) as requested(item_id) where not exists(select 1 from public.modules m where m.id=requested.item_id and m.course_id=parent)) then raise exception 'Curriculum changed. Reload before reordering'; end if;
 update public.modules m set position=s.ordinality-1 from unnest(ordered) with ordinality s(id,ordinality) where m.id=s.id;
 elsif kind='lessons' then
 if not exists(select 1 from public.modules where id=parent) then raise exception 'Module unavailable'; end if;
 select count(*) into expected from public.lessons where module_id=parent;
 if cardinality(ordered)<>expected or exists(select 1 from unnest(ordered) as requested(item_id) where not exists(select 1 from public.lessons l where l.id=requested.item_id and l.module_id=parent)) then raise exception 'Curriculum changed. Reload before reordering'; end if;
 update public.lessons l set position=s.ordinality-1 from unnest(ordered) with ordinality s(id,ordinality) where l.id=s.id;
 else raise exception 'Unsupported ordering target'; end if;
 perform learning_private.audit('reorder_'||kind,parent,jsonb_build_object('order',ordered));
end $$;
revoke all on function public.admin_reorder(text,uuid,uuid[]) from public,anon;
grant execute on function public.admin_reorder(text,uuid,uuid[]) to authenticated;

create or replace function public.admin_save_module(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid());
begin
 perform learning_private.require_admin();
 perform pg_advisory_xact_lock(781239);
 if payload->>'title' is null or btrim(payload->>'title')='' then raise exception 'Module title required'; end if;
 if exists(select 1 from public.modules where id=target and course_id<>(payload->>'course_id')::uuid) then raise exception 'Cannot move module between courses'; end if;
 insert into public.modules(id,course_id,title,position) values(target,(payload->>'course_id')::uuid,payload->>'title',(payload->>'position')::integer)
 on conflict(id) do update set title=excluded.title,position=excluded.position;
 perform learning_private.audit('save_module',target); return target;
end $$;

