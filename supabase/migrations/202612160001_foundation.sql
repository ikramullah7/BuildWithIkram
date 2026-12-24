-- Private answer material and internal helpers are never exposed through PostgREST.
create schema learning_private;
revoke all on schema learning_private from public, anon, authenticated;
grant usage on schema learning_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table learning_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create function learning_private.is_admin() returns boolean language sql stable security definer
set search_path = '' as $$ select exists(select 1 from learning_private.admins where user_id = auth.uid()) $$;
revoke all on function learning_private.is_admin() from public;
grant execute on function learning_private.is_admin() to authenticated;
create function public.is_learning_admin() returns boolean language sql stable security invoker
set search_path = '' as $$ select learning_private.is_admin() $$;
revoke all on function public.is_learning_admin() from public;
grant execute on function public.is_learning_admin() to authenticated;

create function learning_private.new_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id) values(new.id); return new; end $$;
create trigger learning_profile after insert on auth.users for each row execute function learning_private.new_profile();
revoke all on function learning_private.new_profile() from public;

create table public.courses (
 id uuid primary key default gen_random_uuid(), title text not null check(length(title) between 1 and 200),
 description text not null default '', status text not null default 'draft' check(status in ('draft','published')),
 demonstration boolean not null default false, created_at timestamptz not null default now()
);
create table public.modules (
 id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses on delete cascade,
 title text not null check(length(title) between 1 and 200), position integer not null default 0 check(position >= 0),
 unique(id,course_id)
);
create index modules_course on public.modules(course_id,position);
create table public.lessons (
 id uuid primary key default gen_random_uuid(), module_id uuid not null, course_id uuid not null,
 title text not null check(length(title) between 1 and 200), body text not null default '' check(length(body) <= 100000),
 objectives text not null default '', prerequisites_text text not null default '',
 video_id text check(video_id ~ '^[A-Za-z0-9_-]{11}$'),
 position integer not null default 0 check(position >= 0), required boolean not null default true,
 quiz_required boolean not null default true, revision integer not null default 1 check(revision > 0),
 status text not null default 'draft' check(status in ('draft','published')),
 foreign key(module_id,course_id) references public.modules(id,course_id) on delete cascade,
 unique(id,course_id)
);
create index lessons_course on public.lessons(course_id,module_id,position);
create table public.lesson_prerequisites (
 lesson_id uuid not null, prerequisite_id uuid not null, course_id uuid not null,
 primary key(lesson_id,prerequisite_id), check(lesson_id <> prerequisite_id),
 foreign key(lesson_id,course_id) references public.lessons(id,course_id) on delete cascade,
 foreign key(prerequisite_id,course_id) references public.lessons(id,course_id) on delete cascade
);
create index prerequisite_reverse on public.lesson_prerequisites(prerequisite_id);
create function learning_private.check_graph() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 -- Serialise graph mutations to prevent concurrent inserts forming a cycle.
 perform pg_advisory_xact_lock(781239);
 if exists(with recursive reach(id) as (
 select new.prerequisite_id union select p.prerequisite_id from public.lesson_prerequisites p join reach r on p.lesson_id=r.id
 ) select 1 from reach where id=new.lesson_id) then raise exception 'Circular prerequisite'; end if;
 return new;
end $$;
create trigger no_prerequisite_cycles before insert or update on public.lesson_prerequisites for each row execute function learning_private.check_graph();
revoke all on function learning_private.check_graph() from public;

create table public.enrolments (
 user_id uuid not null references public.profiles on delete cascade, course_id uuid not null references public.courses on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,course_id)
);
create index enrolments_course on public.enrolments(course_id);
create table public.checklist_items (
 id uuid primary key default gen_random_uuid(), lesson_id uuid not null references public.lessons on delete cascade,
 label text not null check(length(label) between 1 and 500), required boolean not null default true,
 position integer not null default 0 check(position >= 0)
);
create index checklist_lesson on public.checklist_items(lesson_id,position);
create table public.checklist_confirmations (
 user_id uuid not null references public.profiles on delete cascade, item_id uuid not null references public.checklist_items on delete cascade,
 confirmed_at timestamptz not null default now(), primary key(user_id,item_id)
);
create index confirmations_item on public.checklist_confirmations(item_id);
create table learning_private.question_banks (
 id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses on delete cascade,
 title text not null check(length(title) between 1 and 200)
);
create index banks_course on learning_private.question_banks(course_id);
create table learning_private.questions (
 id uuid primary key default gen_random_uuid(), bank_id uuid not null references learning_private.question_banks on delete cascade
);
create index questions_bank on learning_private.questions(bank_id);
create table learning_private.question_versions (
 id uuid primary key default gen_random_uuid(), question_id uuid not null references learning_private.questions on delete cascade,
 version integer not null check(version > 0), prompt text not null check(length(prompt) between 1 and 5000),
 topic text not null check(length(topic) between 1 and 100), explanation text not null check(length(explanation) between 1 and 10000),
 status text not null default 'draft' check(status in ('draft','published','retired')),
 unique(question_id,version)
);
create table learning_private.answer_options (
 id uuid primary key default gen_random_uuid(), version_id uuid not null references learning_private.question_versions on delete cascade,
 label text not null check(length(label) between 1 and 2000), correct boolean not null default false, position integer not null check(position >= 0),
 unique(version_id,position)
);
create unique index one_correct_option on learning_private.answer_options(version_id) where correct;
create table learning_private.quiz_configs (
 lesson_id uuid primary key references public.lessons on delete cascade,
 bank_id uuid not null references learning_private.question_banks,
 question_count integer not null check(question_count between 1 and 50), required_correct integer not null,
 topics jsonb not null default '{}' check(jsonb_typeof(topics)='object'),
 shuffle_questions boolean not null default true, shuffle_options boolean not null default true,
 check(required_correct between 1 and question_count)
);
create index configs_bank on learning_private.quiz_configs(bank_id);
create table learning_private.attempts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles on delete cascade,
 lesson_id uuid not null references public.lessons, revision integer not null,
 required_correct integer not null, question_count integer not null,
 state text not null default 'open' check(state in ('open','submitted','cancelled')),
 created_at timestamptz not null default now(), submitted_at timestamptz,
 score integer, passed boolean, invalidated_at timestamptz,
 check(required_correct between 1 and question_count), check(score between 0 and question_count),
 check((state='submitted' and score is not null and passed is not null and submitted_at is not null) or (state<>'submitted' and score is null and passed is null and submitted_at is null))
);
create unique index one_open_attempt on learning_private.attempts(user_id,lesson_id) where state='open';
create index attempts_history on learning_private.attempts(user_id,lesson_id,created_at desc);
create index attempts_lesson on learning_private.attempts(lesson_id);
create table learning_private.attempt_questions (
 id uuid primary key default gen_random_uuid(), attempt_id uuid not null references learning_private.attempts on delete cascade,
 question_id uuid not null, version_id uuid not null, position integer not null,
 prompt text not null, topic text not null, explanation text not null,
 options jsonb not null check(jsonb_typeof(options)='array'), correct_option uuid not null,
 unique(attempt_id,question_id), unique(attempt_id,position)
);
create table learning_private.submitted_answers (
 attempt_question_id uuid primary key references learning_private.attempt_questions on delete cascade,
 option_id uuid not null, correct boolean not null
);
create table public.lesson_completions (
 user_id uuid not null references public.profiles on delete cascade, lesson_id uuid not null references public.lessons on delete cascade,
 revision integer not null, completed_at timestamptz not null default now(), primary key(user_id,lesson_id)
);
create index completions_lesson on public.lesson_completions(lesson_id);
create table learning_private.audit_events (
 id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users on delete set null,
 action text not null, target_id uuid, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create index audit_actor on learning_private.audit_events(actor_id,created_at desc);
create table public.deletion_requests (
 user_id uuid primary key references public.profiles on delete cascade, requested_at timestamptz not null default now()
);

create function learning_private.can_access(target uuid) returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and (learning_private.is_admin() or exists(
 select 1 from public.lessons l join public.courses c on c.id=l.course_id
 join public.enrolments e on e.course_id=c.id and e.user_id=auth.uid()
 where l.id=target and l.status='published' and c.status='published'
 and (exists(select 1 from public.lesson_completions x where x.lesson_id=l.id and x.user_id=auth.uid())
 or not exists(select 1 from public.lesson_prerequisites p where p.lesson_id=l.id and not exists(
 select 1 from public.lesson_completions x where x.lesson_id=p.prerequisite_id and x.user_id=auth.uid())))))
$$;
revoke all on function learning_private.can_access(uuid) from public;
grant execute on function learning_private.can_access(uuid) to authenticated;

-- No direct write grants: public RPCs below perform validated mutations.
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_prerequisites enable row level security;
alter table public.enrolments enable row level security;
alter table public.checklist_items enable row level security;
alter table public.checklist_confirmations enable row level security;
alter table public.lesson_completions enable row level security;
alter table public.deletion_requests enable row level security;
create policy own_profile on public.profiles for select to authenticated using(id=auth.uid() or learning_private.is_admin());
create policy catalogue on public.courses for select to anon, authenticated using(status='published');
create policy admin_courses on public.courses for select to authenticated using(learning_private.is_admin());
create policy modules_catalogue on public.modules for select to anon, authenticated using(exists(select 1 from public.courses c where c.id=course_id));
create policy protected_lessons on public.lessons for select to authenticated using(learning_private.can_access(id));
create policy prerequisites_read on public.lesson_prerequisites for select to authenticated using(learning_private.can_access(lesson_id));
create policy enrolments_read on public.enrolments for select to authenticated using(user_id=auth.uid() or learning_private.is_admin());
create policy checklist_read on public.checklist_items for select to authenticated using(learning_private.can_access(lesson_id));
create policy confirmations_read on public.checklist_confirmations for select to authenticated using(user_id=auth.uid() or learning_private.is_admin());
create policy completions_read on public.lesson_completions for select to authenticated using(user_id=auth.uid() or learning_private.is_admin());
create policy deletions_read on public.deletion_requests for select to authenticated using(user_id=auth.uid() or learning_private.is_admin());
revoke all on public.profiles,public.courses,public.modules,public.lessons,public.lesson_prerequisites,public.enrolments,public.checklist_items,public.checklist_confirmations,public.lesson_completions,public.deletion_requests from anon,authenticated;
grant select on public.courses,public.modules to anon,authenticated;
grant select on public.profiles,public.lessons,public.lesson_prerequisites,public.enrolments,public.checklist_items,public.checklist_confirmations,public.lesson_completions,public.deletion_requests to authenticated;
-- Defence in depth for internal tables, even if a future API schema is misconfigured.
do $$ declare t record; begin for t in select tablename from pg_tables where schemaname='learning_private' loop
 execute format('alter table learning_private.%I enable row level security',t.tablename);
 execute format('revoke all on learning_private.%I from public,anon,authenticated',t.tablename);
end loop; end $$;

create function public.enrol(course uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.courses where id=course and status='published') then raise exception 'Course unavailable'; end if;
 insert into public.enrolments(user_id,course_id) values(auth.uid(),course) on conflict do nothing;
end $$;
create function public.request_account_deletion() returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 insert into public.deletion_requests(user_id) values(auth.uid()) on conflict do nothing;
end $$;
revoke all on function public.enrol(uuid),public.request_account_deletion() from public;
grant execute on function public.enrol(uuid),public.request_account_deletion() to authenticated;
