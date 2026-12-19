-- Prove It database (Supabase / Postgres). Run once in a fresh project.
-- Row level security limits every phone to the events its user has joined.

-- ---------- Tables ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40)
);

create table public.events (
  id bigint generated always as identity primary key,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  rules text not null default '' check (char_length(rules) <= 1000),
  score_type text not null check (score_type in ('reps', 'distance', 'longest', 'fastest')),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_at timestamptz not null default now()
);
create index events_created_by_idx on public.events (created_by);

create table public.event_members (
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (event_id, user_id)
);
create index event_members_user_idx on public.event_members (user_id);

-- Training clips: only for sharing, never part of the score.
create table public.clips (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  path text not null unique,
  caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now()
);
create index clips_event_idx on public.clips (event_id, created_at desc);
create index clips_user_idx on public.clips (user_id);

-- One final result per person. It counts once it has a video or the witness confirmed it.
create table public.results (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  score numeric not null check (score between 0 and 1000000),
  video_path text,
  witness_id uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz,
  unique (event_id, user_id)
);
create index results_user_idx on public.results (user_id);
create index results_witness_idx on public.results (witness_id);

-- ---------- Helpers ----------

create function public.is_member(p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_members where event_id = p_event and user_id = (select auth.uid()));
$$;

create function public.shares_event(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.event_members mine
    join public.event_members theirs using (event_id)
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user
  );
$$;

-- Training clips may be cleaned up by any member a week after the event.
create function public.clips_expired(p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = p_event and ends_at < now() - interval '7 days');
$$;

-- Files are stored as {event id}/{training|final}/{user id}/{file name}.
create function public.path_event(p_path text) returns bigint
language sql immutable set search_path = '' as $$
  select case when p_path ~ '^[0-9]{1,15}/' then split_part(p_path, '/', 1)::bigint end;
$$;

-- ---------- Triggers ----------

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Player'), 40));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.add_creator() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.event_members (event_id, user_id) values (new.id, new.created_by);
  return new;
end;
$$;
create trigger on_event_created after insert on public.events
  for each row execute function public.add_creator();

-- ---------- Actions ----------

create function public.join_event(p_code text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_event bigint;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  select id into v_event from public.events where invite_code = upper(trim(p_code));
  if v_event is null then raise exception 'No event has that code'; end if;
  insert into public.event_members (event_id, user_id) values (v_event, auth.uid()) on conflict do nothing;
  return v_event;
end;
$$;

-- Sending again replaces the old result, and the witness has to confirm the new one.
create function public.submit_result(p_event bigint, p_score numeric, p_video text, p_witness uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_event public.events;
begin
  if not public.is_member(p_event) then raise exception 'You are not in this event'; end if;
  select * into v_event from public.events where id = p_event;
  if now() < v_event.starts_at then raise exception 'The event has not started yet'; end if;
  -- 15 extra minutes so a slow video upload doesn't cost someone their attempt.
  if now() > v_event.ends_at + interval '15 minutes' then raise exception 'The event is over'; end if;
  if p_video is null and p_witness is null then raise exception 'Add a video or pick a witness'; end if;
  if p_video is not null and not (
    starts_with(p_video, p_event || '/final/' || auth.uid() || '/')
    and exists (select 1 from storage.objects where bucket_id = 'clips' and name = p_video)
  ) then raise exception 'That video was not uploaded'; end if;
  if p_witness is not null and (p_witness = auth.uid() or not exists (
    select 1 from public.event_members where event_id = p_event and user_id = p_witness
  )) then raise exception 'The witness must be someone else in the event'; end if;

  insert into public.results (event_id, user_id, score, video_path, witness_id)
  values (p_event, auth.uid(), p_score, p_video, p_witness)
  on conflict (event_id, user_id) do update
    set score = excluded.score, video_path = excluded.video_path, witness_id = excluded.witness_id, confirmed_at = null;
end;
$$;

-- The score is sent too, so a witness never confirms a number that changed under them.
create function public.confirm_result(p_result bigint, p_score numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.results set confirmed_at = now()
  where id = p_result and witness_id = auth.uid() and score = p_score;
  if not found then raise exception 'This result changed. Refresh and check it again.'; end if;
end;
$$;

-- ---------- Who can do what ----------

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_members enable row level security;
alter table public.clips enable row level security;
alter table public.results enable row level security;

revoke all on public.profiles, public.events, public.event_members, public.clips, public.results from anon, authenticated;
grant select on public.profiles, public.events, public.event_members, public.clips, public.results to authenticated;
grant insert (name, rules, score_type, starts_at, ends_at), update (name, rules, score_type, starts_at, ends_at) on public.events to authenticated;
grant insert (event_id, path, caption), delete on public.clips to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_member, public.shares_event, public.clips_expired, public.path_event,
  public.join_event, public.submit_result, public.confirm_result to authenticated;
revoke execute on function public.handle_new_user, public.add_creator from authenticated;

create policy "me and people in my events" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_event(id));

create policy "events I'm in" on public.events for select to authenticated
  using (created_by = (select auth.uid()) or public.is_member(id));
create policy "create events" on public.events for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "creator edits until it starts" on public.events for update to authenticated
  using (created_by = (select auth.uid()) and starts_at > now())
  with check (created_by = (select auth.uid()));

create policy "members of my events" on public.event_members for select to authenticated using (public.is_member(event_id));
create policy "results of my events" on public.results for select to authenticated using (public.is_member(event_id));

create policy "clips of my events" on public.clips for select to authenticated using (public.is_member(event_id));
create policy "post my clips" on public.clips for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_member(event_id)
    and starts_with(path, event_id || '/training/' || (select auth.uid()) || '/')
  );
create policy "delete my clips or old ones" on public.clips for delete to authenticated
  using (user_id = (select auth.uid()) or (public.is_member(event_id) and public.clips_expired(event_id)));

-- ---------- Video files ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clips', 'clips', false, 52428800, array['video/*']);

create policy "watch clips of my events" on storage.objects for select to authenticated
  using (bucket_id = 'clips' and public.is_member(public.path_event(name)));
create policy "upload my clips" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'clips' and public.is_member(public.path_event(name))
    and split_part(name, '/', 2) in ('training', 'final')
    and split_part(name, '/', 3) = (select auth.uid())::text
  );
-- A final video that backs a result can't be deleted: it is the proof.
create policy "delete my clips or old training" on storage.objects for delete to authenticated
  using (
    bucket_id = 'clips' and public.is_member(public.path_event(name))
    and (
      (split_part(name, '/', 3) = (select auth.uid())::text
        and not exists (select 1 from public.results r where r.video_path = objects.name))
      or (split_part(name, '/', 2) = 'training' and public.clips_expired(public.path_event(name)))
    )
  );

-- Asked once a day by .github/workflows/keep-awake.yml so the free project never pauses.
create function public.ping() returns int language sql stable set search_path = '' as 'select 1';
revoke execute on function public.ping from public;
grant execute on function public.ping to anon;
