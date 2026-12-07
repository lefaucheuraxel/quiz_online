create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Culture générale',
  published boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_levels (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  title text not null,
  sort_order integer not null,
  unique (quiz_id, sort_order)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.quiz_levels (id) on delete cascade,
  prompt text not null,
  explanation text not null default '',
  image_url text,
  image_alt text not null default '',
  sort_order integer not null,
  unique (level_id, sort_order)
);

alter table public.questions add column if not exists image_url text;
alter table public.questions add column if not exists image_alt text not null default '';

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  answer_text text not null,
  sort_order integer not null,
  unique (question_id, sort_order)
);

create table if not exists public.answer_keys (
  answer_id uuid primary key references public.answers (id) on delete cascade
);

create table if not exists public.player_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  level_id uuid not null references public.quiz_levels (id) on delete cascade,
  last_score integer not null default 0,
  best_score integer not null default 0,
  attempts integer not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, level_id)
);

create table if not exists public.player_level_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  level_id uuid not null references public.quiz_levels (id) on delete cascade,
  score integer not null check (score >= 0),
  total integer not null check (total > 0),
  passed boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists player_level_attempts_level_created_idx
  on public.player_level_attempts (level_id, created_at desc);

create table if not exists public.player_level_attempt_answers (
  attempt_id uuid not null references public.player_level_attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  selected_answer_id uuid not null references public.answers (id) on delete cascade,
  primary key (attempt_id, question_id)
);

create index if not exists player_level_attempt_answers_question_answer_idx
  on public.player_level_attempt_answers (question_id, selected_answer_id);

create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  host_id uuid not null references auth.users (id) on delete cascade,
  join_code text not null unique check (join_code ~ '^[A-F0-9]{6}$'),
  mode text not null check (mode in ('self_paced', 'kahoot')),
  status text not null default 'lobby' check (status in ('lobby', 'active', 'finished')),
  current_question_id uuid references public.questions (id) on delete set null,
  accepting_answers boolean not null default false,
  results_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.quiz_session_participants (
  session_id uuid not null references public.quiz_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create table if not exists public.quiz_session_answers (
  session_id uuid not null,
  user_id uuid not null,
  question_id uuid not null references public.questions (id) on delete cascade,
  answer_id uuid not null references public.answers (id) on delete cascade,
  answered_at timestamptz not null default now(),
  primary key (session_id, user_id, question_id),
  foreign key (session_id, user_id)
    references public.quiz_session_participants (session_id, user_id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'quiz-illustrations',
  'quiz-illustrations',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Quiz illustrations are publicly readable" on storage.objects;
create policy "Quiz illustrations are publicly readable"
  on storage.objects for select to public
  using (bucket_id = 'quiz-illustrations');
drop policy if exists "Admins upload quiz illustrations" on storage.objects;
create policy "Admins upload quiz illustrations"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'quiz-illustrations' and (select public.is_admin()));
drop policy if exists "Admins update quiz illustrations" on storage.objects;
create policy "Admins update quiz illustrations"
  on storage.objects for update to authenticated
  using (bucket_id = 'quiz-illustrations' and (select public.is_admin()))
  with check (bucket_id = 'quiz-illustrations' and (select public.is_admin()));
drop policy if exists "Admins delete quiz illustrations" on storage.objects;
create policy "Admins delete quiz illustrations"
  on storage.objects for delete to authenticated
  using (bucket_id = 'quiz-illustrations' and (select public.is_admin()));

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

create or replace function public.is_quiz_session_host(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.quiz_sessions session
    where session.id = p_session_id and session.host_id = (select auth.uid())
  );
$$;

create or replace function public.is_quiz_session_participant(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.quiz_session_participants participant
    where participant.session_id = p_session_id and participant.user_id = (select auth.uid())
  );
$$;

alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_levels enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.answer_keys enable row level security;
alter table public.player_progress enable row level security;
alter table public.player_level_attempts enable row level security;
alter table public.player_level_attempt_answers enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.quiz_session_participants enable row level security;
alter table public.quiz_session_answers enable row level security;

drop policy if exists "Players read their profile" on public.profiles;
create policy "Players read their profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Players update their profile" on public.profiles;
create policy "Players update their profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Admins read admin list" on public.admin_users;
create policy "Admins read admin list"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Read published quizzes or admin quizzes" on public.quizzes;
create policy "Read published quizzes or admin quizzes"
  on public.quizzes for select to authenticated
  using (published or (select public.is_admin()));
drop policy if exists "Admins create quizzes" on public.quizzes;
create policy "Admins create quizzes"
  on public.quizzes for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists "Admins update quizzes" on public.quizzes;
create policy "Admins update quizzes"
  on public.quizzes for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Admins delete quizzes" on public.quizzes;
create policy "Admins delete quizzes"
  on public.quizzes for delete to authenticated
  using ((select public.is_admin()));

drop policy if exists "Read levels for visible quizzes" on public.quiz_levels;
create policy "Read levels for visible quizzes"
  on public.quiz_levels for select to authenticated
  using (
    (select public.is_admin()) or exists (
      select 1 from public.quizzes q where q.id = quiz_id and q.published
    )
  );
drop policy if exists "Admins manage levels" on public.quiz_levels;
create policy "Admins manage levels"
  on public.quiz_levels for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Read questions for visible quizzes" on public.questions;
create policy "Read questions for visible quizzes"
  on public.questions for select to authenticated
  using (
    (select public.is_admin()) or exists (
      select 1 from public.quiz_levels l
      join public.quizzes q on q.id = l.quiz_id
      where l.id = level_id and q.published
    )
  );
drop policy if exists "Admins manage questions" on public.questions;
create policy "Admins manage questions"
  on public.questions for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Read answers for visible quizzes" on public.answers;
create policy "Read answers for visible quizzes"
  on public.answers for select to authenticated
  using (
    (select public.is_admin()) or exists (
      select 1 from public.questions question
      join public.quiz_levels level on level.id = question.level_id
      join public.quizzes quiz on quiz.id = level.quiz_id
      where question.id = question_id and quiz.published
    )
  );
drop policy if exists "Admins manage answers" on public.answers;
create policy "Admins manage answers"
  on public.answers for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins read answer keys" on public.answer_keys;
create policy "Admins read answer keys"
  on public.answer_keys for select to authenticated
  using ((select public.is_admin()));
drop policy if exists "Admins manage answer keys" on public.answer_keys;
create policy "Admins manage answer keys"
  on public.answer_keys for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Players read their progress" on public.player_progress;
create policy "Players read their progress"
  on public.player_progress for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Players and admins read level attempts" on public.player_level_attempts;
create policy "Players and admins read level attempts"
  on public.player_level_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Players and admins read attempt answers" on public.player_level_attempt_answers;
create policy "Players and admins read attempt answers"
  on public.player_level_attempt_answers for select to authenticated
  using (
    exists (
      select 1 from public.player_level_attempts attempt
      where attempt.id = attempt_id
        and (attempt.user_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

drop policy if exists "Session members read their sessions" on public.quiz_sessions;
create policy "Session members read their sessions"
  on public.quiz_sessions for select to authenticated
  using (host_id = (select auth.uid()) or (select public.is_quiz_session_participant(id)));
drop policy if exists "Session members read participants" on public.quiz_session_participants;
create policy "Session members read participants"
  on public.quiz_session_participants for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_quiz_session_host(session_id)));
drop policy if exists "Hosts and players read allowed session answers" on public.quiz_session_answers;
create policy "Hosts and players read allowed session answers"
  on public.quiz_session_answers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_quiz_session_host(session_id)));
drop policy if exists "Admins delete quiz sessions" on public.quiz_sessions;
create policy "Admins delete quiz sessions"
  on public.quiz_sessions for delete to authenticated
  using ((select public.is_admin()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_sessions'
    ) then
      alter publication supabase_realtime add table public.quiz_sessions;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_session_participants'
    ) then
      alter publication supabase_realtime add table public.quiz_session_participants;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_session_answers'
    ) then
      alter publication supabase_realtime add table public.quiz_session_answers;
    end if;
  end if;
end;
$$;

create or replace function public.admin_quiz_analytics(p_quiz_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_analytics jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required';
  end if;
  if not exists (select 1 from public.quizzes where id = p_quiz_id) then
    raise exception 'Quiz not found';
  end if;

  with participating_users as (
    select attempt.user_id
    from public.player_level_attempts attempt
    join public.quiz_levels level on level.id = attempt.level_id
    where level.quiz_id = p_quiz_id
    union
    select progress.user_id
    from public.player_progress progress
    join public.quiz_levels level on level.id = progress.level_id
    where level.quiz_id = p_quiz_id
    union
    select participant.user_id
    from public.quiz_session_participants participant
    join public.quiz_sessions session on session.id = participant.session_id
    where session.quiz_id = p_quiz_id
  ),
  response_rows as (
    select attempt_answer.question_id, attempt_answer.selected_answer_id as answer_id
    from public.player_level_attempt_answers attempt_answer
    join public.player_level_attempts attempt on attempt.id = attempt_answer.attempt_id
    join public.quiz_levels level on level.id = attempt.level_id
    where level.quiz_id = p_quiz_id
    union all
    select session_answer.question_id, session_answer.answer_id
    from public.quiz_session_answers session_answer
    join public.quiz_sessions session on session.id = session_answer.session_id
    where session.quiz_id = p_quiz_id
  ),
  answer_counts as (
    select question_id, answer_id, count(*)::integer as response_count
    from response_rows
    group by question_id, answer_id
  ),
  question_totals as (
    select question_id, count(*)::integer as response_count
    from response_rows
    group by question_id
  )
  select jsonb_build_object(
    'participant_count',
    (select count(*)::integer from participating_users),
    'questions',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'question_id', question.id,
          'prompt', question.prompt,
          'image_url', question.image_url,
          'image_alt', question.image_alt,
          'total_responses', coalesce(question_total.response_count, 0),
          'answers',
          coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'answer_id', answer.id,
                'answer_text', answer.answer_text,
                'is_correct', exists (
                  select 1 from public.answer_keys answer_key
                  where answer_key.answer_id = answer.id
                ),
                'response_count', coalesce(answer_count.response_count, 0),
                'percentage',
                case when coalesce(answer_total.response_count, 0) = 0 then 0
                  else round(coalesce(answer_count.response_count, 0) * 100.0 / answer_total.response_count)::integer
                end
              )
              order by answer.sort_order
            )
            from public.answers answer
            left join answer_counts answer_count
              on answer_count.question_id = answer.question_id
              and answer_count.answer_id = answer.id
            left join question_totals answer_total
              on answer_total.question_id = answer.question_id
            where answer.question_id = question.id
          ), '[]'::jsonb)
        )
        order by level.sort_order, question.sort_order
      )
      from public.questions question
      join public.quiz_levels level on level.id = question.level_id
      left join question_totals question_total on question_total.question_id = question.id
      where level.quiz_id = p_quiz_id
    ), '[]'::jsonb)
  )
  into v_analytics;

  return v_analytics;
end;
$$;

create or replace function public.create_quiz(p_quiz jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quiz_id uuid;
  v_level jsonb;
  v_question jsonb;
  v_answer jsonb;
  v_level_id uuid;
  v_question_id uuid;
  v_answer_id uuid;
  v_level_order integer := 0;
  v_question_order integer;
  v_answer_order integer;
  v_correct_count integer;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required';
  end if;
  if nullif(trim(p_quiz ->> 'title'), '') is null
    or jsonb_typeof(p_quiz -> 'levels') <> 'array'
    or jsonb_array_length(p_quiz -> 'levels') = 0 then
    raise exception 'A title and at least one level are required';
  end if;

  insert into public.quizzes (title, description, category, created_by)
  values (
    trim(p_quiz ->> 'title'),
    coalesce(p_quiz ->> 'description', ''),
    coalesce(nullif(trim(p_quiz ->> 'category'), ''), 'Culture générale'),
    auth.uid()
  )
  returning id into v_quiz_id;

  for v_level in select value from jsonb_array_elements(p_quiz -> 'levels')
  loop
    if nullif(trim(v_level ->> 'title'), '') is null
      or jsonb_typeof(v_level -> 'questions') <> 'array'
      or jsonb_array_length(v_level -> 'questions') = 0 then
      raise exception 'Each level needs a title and at least one question';
    end if;
    insert into public.quiz_levels (quiz_id, title, sort_order)
    values (v_quiz_id, trim(v_level ->> 'title'), v_level_order)
    returning id into v_level_id;
    v_level_order := v_level_order + 1;
    v_question_order := 0;

    for v_question in select value from jsonb_array_elements(v_level -> 'questions')
    loop
      if nullif(trim(v_question ->> 'prompt'), '') is null
        or jsonb_typeof(v_question -> 'answers') <> 'array'
        or jsonb_array_length(v_question -> 'answers') < 2 then
        raise exception 'Each question needs text and at least two answers';
      end if;
      select count(*) into v_correct_count
      from jsonb_array_elements(v_question -> 'answers') item
      where coalesce((item ->> 'correct')::boolean, false);
      if v_correct_count <> 1 then
        raise exception 'Each question must have exactly one correct answer';
      end if;

      insert into public.questions (level_id, prompt, explanation, image_url, image_alt, sort_order)
      values (
        v_level_id,
        trim(v_question ->> 'prompt'),
        coalesce(v_question ->> 'explanation', ''),
        nullif(trim(v_question ->> 'image_url'), ''),
        coalesce(v_question ->> 'image_alt', ''),
        v_question_order
      )
      returning id into v_question_id;
      v_question_order := v_question_order + 1;
      v_answer_order := 0;
      for v_answer in select value from jsonb_array_elements(v_question -> 'answers')
      loop
        if nullif(trim(v_answer ->> 'text'), '') is null then
          raise exception 'Answer text cannot be empty';
        end if;
        insert into public.answers (question_id, answer_text, sort_order)
        values (v_question_id, trim(v_answer ->> 'text'), v_answer_order)
        returning id into v_answer_id;
        if coalesce((v_answer ->> 'correct')::boolean, false) then
          insert into public.answer_keys (answer_id) values (v_answer_id);
        end if;
        v_answer_order := v_answer_order + 1;
      end loop;
    end loop;
  end loop;
  return v_quiz_id;
end;
$$;

create or replace function public.create_live_session(
  p_quiz_id uuid,
  p_mode text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_code text;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required';
  end if;
  if p_mode not in ('self_paced', 'kahoot') then
    raise exception 'Invalid session mode';
  end if;
  if not exists (select 1 from public.quizzes where id = p_quiz_id and published) then
    raise exception 'Choose a published quiz';
  end if;
  if not exists (
    select 1 from public.questions question
    join public.quiz_levels level on level.id = question.level_id
    where level.quiz_id = p_quiz_id
  ) then
    raise exception 'The quiz has no questions';
  end if;

  loop
    v_code := upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.quiz_sessions (quiz_id, host_id, join_code, mode)
      values (p_quiz_id, auth.uid(), v_code, p_mode)
      returning * into v_session;
      exit;
    exception when unique_violation then
      v_code := null;
    end;
  end loop;
  return to_jsonb(v_session);
end;
$$;

create or replace function public.join_live_session(p_join_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in before joining a session';
  end if;
  select * into v_session
  from public.quiz_sessions
  where join_code = upper(trim(p_join_code))
  for update;
  if not found or v_session.status <> 'lobby' then
    raise exception 'This session is unavailable or has already started';
  end if;
  if v_session.host_id = auth.uid() then
    raise exception 'The host cannot join as a participant';
  end if;
  insert into public.quiz_session_participants (session_id, user_id)
  values (v_session.id, auth.uid())
  on conflict (session_id, user_id) do nothing;
  return v_session.id;
end;
$$;

create or replace function public.start_live_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_question_id uuid;
begin
  select * into v_session
  from public.quiz_sessions
  where id = p_session_id and host_id = auth.uid()
  for update;
  if not found or v_session.status <> 'lobby' then
    raise exception 'This session cannot be started';
  end if;
  if not exists (
    select 1 from public.quiz_session_participants participant
    where participant.session_id = p_session_id
  ) then
    raise exception 'At least one player must join before starting';
  end if;

  if v_session.mode = 'kahoot' then
    select question.id into v_question_id
    from public.questions question
    join public.quiz_levels level on level.id = question.level_id
    where level.quiz_id = v_session.quiz_id
    order by level.sort_order, question.sort_order
    limit 1;
    if v_question_id is null then
      raise exception 'The quiz has no questions';
    end if;
  end if;

  update public.quiz_sessions set
    status = 'active',
    current_question_id = v_question_id,
    accepting_answers = true,
    results_revealed = false,
    started_at = now()
  where id = p_session_id
  returning * into v_session;
  return to_jsonb(v_session);
end;
$$;

create or replace function public.submit_live_answer(
  p_session_id uuid,
  p_question_id uuid,
  p_answer_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in before answering';
  end if;
  select * into v_session
  from public.quiz_sessions
  where id = p_session_id
  for update;
  if not found or v_session.status <> 'active' or not v_session.accepting_answers then
    raise exception 'This session is not accepting answers';
  end if;
  if not exists (
    select 1 from public.quiz_session_participants participant
    where participant.session_id = p_session_id and participant.user_id = auth.uid()
  ) then
    raise exception 'Join the session before answering';
  end if;
  if v_session.mode = 'kahoot' and v_session.current_question_id <> p_question_id then
    raise exception 'This is not the current question';
  end if;
  if not exists (
    select 1 from public.questions question
    join public.quiz_levels level on level.id = question.level_id
    where question.id = p_question_id and level.quiz_id = v_session.quiz_id
  ) or not exists (
    select 1 from public.answers answer
    where answer.id = p_answer_id and answer.question_id = p_question_id
  ) then
    raise exception 'The question or answer does not belong to this quiz';
  end if;
  if v_session.mode = 'kahoot' and exists (
    select 1 from public.quiz_session_answers existing
    where existing.session_id = p_session_id
      and existing.user_id = auth.uid()
      and existing.question_id = p_question_id
  ) then
    raise exception 'You have already answered this question';
  end if;

  insert into public.quiz_session_answers (session_id, user_id, question_id, answer_id)
  values (p_session_id, auth.uid(), p_question_id, p_answer_id)
  on conflict (session_id, user_id, question_id) do update set
    answer_id = excluded.answer_id,
    answered_at = now();
end;
$$;

create or replace function public.reveal_live_question(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
begin
  update public.quiz_sessions set
    accepting_answers = false,
    results_revealed = true
  where id = p_session_id
    and host_id = auth.uid()
    and mode = 'kahoot'
    and status = 'active'
    and accepting_answers
  returning * into v_session;
  if not found then
    raise exception 'This question cannot be revealed';
  end if;
  return to_jsonb(v_session);
end;
$$;

create or replace function public.advance_live_question(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_current_level_order integer;
  v_current_question_order integer;
  v_next_question_id uuid;
begin
  select * into v_session
  from public.quiz_sessions
  where id = p_session_id and host_id = auth.uid()
  for update;
  if not found or v_session.mode <> 'kahoot' or v_session.status <> 'active'
    or v_session.accepting_answers or not v_session.results_revealed then
    raise exception 'Reveal the current question before advancing';
  end if;

  select level.sort_order, question.sort_order
  into v_current_level_order, v_current_question_order
  from public.questions question
  join public.quiz_levels level on level.id = question.level_id
  where question.id = v_session.current_question_id;

  select question.id into v_next_question_id
  from public.questions question
  join public.quiz_levels level on level.id = question.level_id
  where level.quiz_id = v_session.quiz_id
    and (level.sort_order, question.sort_order) > (v_current_level_order, v_current_question_order)
  order by level.sort_order, question.sort_order
  limit 1;

  if v_next_question_id is null then
    update public.quiz_sessions set
      status = 'finished',
      accepting_answers = false,
      finished_at = now()
    where id = p_session_id
    returning * into v_session;
  else
    update public.quiz_sessions set
      current_question_id = v_next_question_id,
      accepting_answers = true,
      results_revealed = false
    where id = p_session_id
    returning * into v_session;
  end if;
  return to_jsonb(v_session);
end;
$$;

create or replace function public.finish_live_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
begin
  update public.quiz_sessions set
    status = 'finished',
    accepting_answers = false,
    results_revealed = true,
    finished_at = now()
  where id = p_session_id and host_id = auth.uid() and status <> 'finished'
  returning * into v_session;
  if not found then
    raise exception 'This session cannot be finished';
  end if;
  return to_jsonb(v_session);
end;
$$;

create or replace function public.live_question_results(
  p_session_id uuid,
  p_question_id uuid
)
returns table (
  answer_id uuid,
  answer_text text,
  is_correct boolean,
  response_count integer,
  percentage integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_participant_count integer;
begin
  select * into v_session
  from public.quiz_sessions
  where id = p_session_id;
  if not found then
    raise exception 'Session not found';
  end if;
  if v_session.host_id <> auth.uid() and not exists (
    select 1 from public.quiz_session_participants participant
    where participant.session_id = p_session_id and participant.user_id = auth.uid()
  ) then
    raise exception 'Join the session to view results';
  end if;
  if v_session.host_id <> auth.uid()
    and not (
      (v_session.mode = 'kahoot' and v_session.results_revealed and v_session.current_question_id = p_question_id)
      or (v_session.mode = 'self_paced' and v_session.status = 'finished')
    ) then
    raise exception 'Results are not available yet';
  end if;
  if not exists (
    select 1 from public.questions question
    join public.quiz_levels level on level.id = question.level_id
    where question.id = p_question_id and level.quiz_id = v_session.quiz_id
  ) then
    raise exception 'Question does not belong to this session';
  end if;

  select count(*) into v_participant_count
  from public.quiz_session_participants participant
  where participant.session_id = p_session_id;

  return query
  select
    answer.id,
    answer.answer_text,
    exists (select 1 from public.answer_keys key where key.answer_id = answer.id),
    count(session_answer.answer_id)::integer,
    case when v_participant_count = 0 then 0
      else round(count(session_answer.answer_id) * 100.0 / v_participant_count)::integer
    end
  from public.answers answer
  left join public.quiz_session_answers session_answer
    on session_answer.answer_id = answer.id
    and session_answer.session_id = p_session_id
    and session_answer.question_id = p_question_id
  where answer.question_id = p_question_id
  group by answer.id, answer.answer_text, answer.sort_order
  order by answer.sort_order;
end;
$$;

create or replace function public._submit_level_attempt_with_review(
  p_level_id uuid,
  p_answer_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_question_count integer;
  v_answered_questions integer;
  v_score integer;
  v_passed boolean;
  v_review jsonb;
  v_attempt_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in before submitting an attempt';
  end if;
  if not exists (
    select 1 from public.quiz_levels level
    join public.quizzes quiz on quiz.id = level.quiz_id
    where level.id = p_level_id and quiz.published
  ) then
    raise exception 'This level is not available';
  end if;
  if not (select public.is_admin()) and exists (
    select 1
    from public.quiz_levels current_level
    join public.quiz_levels previous_level
      on previous_level.quiz_id = current_level.quiz_id
      and previous_level.sort_order < current_level.sort_order
    where current_level.id = p_level_id
      and not exists (
        select 1 from public.player_progress previous_progress
        where previous_progress.user_id = v_user_id
          and previous_progress.level_id = previous_level.id
          and previous_progress.completed_at is not null
      )
  ) then
    raise exception 'Complete the previous level first';
  end if;

  select count(*) into v_question_count
  from public.questions question where question.level_id = p_level_id;
  if v_question_count = 0 or coalesce(cardinality(p_answer_ids), 0) <> v_question_count then
    raise exception 'Submit exactly one answer for every question';
  end if;

  select count(distinct answer.question_id) into v_answered_questions
  from public.answers answer
  join public.questions question on question.id = answer.question_id
  where question.level_id = p_level_id and answer.id = any(p_answer_ids);
  if v_answered_questions <> v_question_count then
    raise exception 'One or more answers do not belong to this level';
  end if;

  select count(*) into v_score
  from public.answers answer
  join public.answer_keys answer_key on answer_key.answer_id = answer.id
  where answer.id = any(p_answer_ids);
  v_passed := v_score * 100 >= v_question_count * 70;

  select jsonb_agg(
    jsonb_build_object(
      'question_id', question.id,
      'prompt', question.prompt,
      'explanation', question.explanation,
      'image_url', question.image_url,
      'image_alt', question.image_alt,
      'selected_answer_id', selected_answer.id,
      'selected_answer_text', selected_answer.answer_text,
      'correct_answer_id', correct_answer.id,
      'correct_answer_text', correct_answer.answer_text,
      'is_correct', selected_answer.id = correct_answer.id
    )
    order by question.sort_order
  )
  into v_review
  from public.questions question
  join public.answers selected_answer
    on selected_answer.question_id = question.id
    and selected_answer.id = any(p_answer_ids)
  join public.answers correct_answer
    on correct_answer.question_id = question.id
  join public.answer_keys answer_key
    on answer_key.answer_id = correct_answer.id
  where question.level_id = p_level_id;

  insert into public.player_progress (
    user_id, level_id, last_score, best_score, attempts, completed_at, updated_at
  )
  values (
    v_user_id, p_level_id, v_score, v_score, 1,
    case when v_passed then now() else null end, now()
  )
  on conflict (user_id, level_id) do update set
    last_score = excluded.last_score,
    best_score = greatest(player_progress.best_score, excluded.best_score),
    attempts = player_progress.attempts + 1,
    completed_at = coalesce(player_progress.completed_at, excluded.completed_at),
    updated_at = now();

  insert into public.player_level_attempts (user_id, level_id, score, total, passed)
  values (v_user_id, p_level_id, v_score, v_question_count, v_passed)
  returning id into v_attempt_id;

  insert into public.player_level_attempt_answers (attempt_id, question_id, selected_answer_id)
  select v_attempt_id, question.id, answer.id
  from public.questions question
  join public.answers answer
    on answer.question_id = question.id
    and answer.id = any(p_answer_ids)
  where question.level_id = p_level_id;

  return jsonb_build_object(
    'score', v_score,
    'total', v_question_count,
    'passed', v_passed,
    'review', coalesce(v_review, '[]'::jsonb)
  );
end;
$$;

create or replace function public.submit_level_attempt_with_review(
  p_level_id uuid,
  p_answer_ids uuid[]
)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select public._submit_level_attempt_with_review(p_level_id, p_answer_ids);
$$;

create or replace function public.submit_level_attempt(
  p_level_id uuid,
  p_answer_ids uuid[]
)
returns table (score integer, total integer, passed boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  v_result := public._submit_level_attempt_with_review(p_level_id, p_answer_ids);
  return query
    select
      (v_result ->> 'score')::integer,
      (v_result ->> 'total')::integer,
      (v_result ->> 'passed')::boolean;
end;
$$;

create or replace function public.admin_list_profiles()
returns table (
  user_id uuid,
  display_name text,
  created_at timestamptz,
  last_active_at timestamptz,
  is_admin boolean
)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  return query
  select
    account.id,
    coalesce(profile.display_name, split_part(coalesce(account.email, ''), '@', 1)),
    account.created_at,
    greatest(
      account.created_at,
      coalesce(account.last_sign_in_at, account.created_at),
      coalesce(activity.last_activity, account.created_at)
    ),
    exists (
      select 1 from public.admin_users admin where admin.user_id = account.id
    )
  from auth.users account
  left join public.profiles profile on profile.id = account.id
  left join lateral (
    select max(user_activity.activity_at) as last_activity
    from (
      select progress.updated_at as activity_at
      from public.player_progress progress
      where progress.user_id = account.id
      union all
      select attempt.created_at
      from public.player_level_attempts attempt
      where attempt.user_id = account.id
      union all
      select participant.joined_at
      from public.quiz_session_participants participant
      where participant.user_id = account.id
      union all
      select answer.answered_at
      from public.quiz_session_answers answer
      where answer.user_id = account.id
      union all
      select session.created_at
      from public.quiz_sessions session
      where session.host_id = account.id
      union all
      select session.started_at
      from public.quiz_sessions session
      where session.host_id = account.id
      union all
      select session.finished_at
      from public.quiz_sessions session
      where session.host_id = account.id
    ) user_activity
  ) activity on true
  order by account.created_at desc;
end;
$$;

create or replace function public.admin_delete_profiles(p_user_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_deleted_count integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_user_ids is null or cardinality(p_user_ids) = 0 then
    raise exception 'Select at least one player profile';
  end if;
  if exists (
    select 1
    from auth.users account
    where account.id = any(p_user_ids)
      and (
        account.id = auth.uid()
        or exists (select 1 from public.admin_users admin where admin.user_id = account.id)
      )
  ) then
    raise exception 'Administrators and the current account cannot be deleted here';
  end if;

  delete from auth.users account
  where account.id = any(p_user_ids)
    and account.id <> auth.uid()
    and not exists (
      select 1 from public.admin_users admin where admin.user_id = account.id
    );
  get diagnostics v_deleted_count = row_count;
  return v_deleted_count;
end;
$$;

create or replace function public.admin_delete_inactive_profiles(p_inactive_days integer)
returns integer
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_deleted_count integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_inactive_days is null or p_inactive_days < 1 or p_inactive_days > 36500 then
    raise exception 'Inactive days must be between 1 and 36500';
  end if;

  delete from auth.users account
  using public.admin_list_profiles() profile
  where account.id = profile.user_id
    and profile.is_admin is false
    and account.id <> auth.uid()
    and profile.last_active_at < now() - make_interval(days => p_inactive_days);
  get diagnostics v_deleted_count = row_count;
  return v_deleted_count;
end;
$$;

revoke all on function public.create_quiz(jsonb) from public, anon;
revoke all on function public.admin_quiz_analytics(uuid) from public, anon;
revoke all on function public.admin_list_profiles() from public, anon;
revoke all on function public.admin_delete_profiles(uuid[]) from public, anon;
revoke all on function public.admin_delete_inactive_profiles(integer) from public, anon;
revoke all on function public.is_quiz_session_host(uuid) from public, anon;
revoke all on function public.is_quiz_session_participant(uuid) from public, anon;
revoke all on function public.create_live_session(uuid, text) from public, anon;
revoke all on function public.join_live_session(text) from public, anon;
revoke all on function public.start_live_session(uuid) from public, anon;
revoke all on function public.submit_live_answer(uuid, uuid, uuid) from public, anon;
revoke all on function public.reveal_live_question(uuid) from public, anon;
revoke all on function public.advance_live_question(uuid) from public, anon;
revoke all on function public.finish_live_session(uuid) from public, anon;
revoke all on function public.live_question_results(uuid, uuid) from public, anon;
revoke all on function public._submit_level_attempt_with_review(uuid, uuid[]) from public, anon;
revoke all on function public.submit_level_attempt_with_review(uuid, uuid[]) from public, anon;
revoke all on function public.submit_level_attempt(uuid, uuid[]) from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.create_quiz(jsonb) to authenticated;
grant execute on function public.admin_quiz_analytics(uuid) to authenticated;
grant execute on function public.admin_list_profiles() to authenticated;
grant execute on function public.admin_delete_profiles(uuid[]) to authenticated;
grant execute on function public.admin_delete_inactive_profiles(integer) to authenticated;
grant execute on function public.is_quiz_session_host(uuid) to authenticated;
grant execute on function public.is_quiz_session_participant(uuid) to authenticated;
grant execute on function public.create_live_session(uuid, text) to authenticated;
grant execute on function public.join_live_session(text) to authenticated;
grant execute on function public.start_live_session(uuid) to authenticated;
grant execute on function public.submit_live_answer(uuid, uuid, uuid) to authenticated;
grant execute on function public.reveal_live_question(uuid) to authenticated;
grant execute on function public.advance_live_question(uuid) to authenticated;
grant execute on function public.finish_live_session(uuid) to authenticated;
grant execute on function public.live_question_results(uuid, uuid) to authenticated;
grant execute on function public.submit_level_attempt_with_review(uuid, uuid[]) to authenticated;
grant execute on function public.submit_level_attempt(uuid, uuid[]) to authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, update, delete on public.quizzes to authenticated;
grant select, insert, update, delete on public.quiz_levels to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.answers to authenticated;
grant select, insert, update, delete on public.answer_keys to authenticated;
grant select on public.player_progress to authenticated;
grant select on public.player_level_attempts to authenticated;
grant select on public.player_level_attempt_answers to authenticated;
grant select on public.quiz_sessions to authenticated;
grant select on public.quiz_session_participants to authenticated;
grant select on public.quiz_session_answers to authenticated;
grant delete on public.quiz_sessions to authenticated;
