-- ---------- Fun features (December 2026) ----------
-- Reactions and trash talk, a training log for streaks, secret predictions,
-- results hidden until everyone is in, and ideas for next month's challenge.

create function public.event_started(p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = p_event and starts_at <= now());
$$;

-- Results unlock once every member has sent one, or 15 minutes after the end
-- (the same grace a slow upload gets), so nobody sees scores before their own try.
create function public.results_revealed(p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e where e.id = p_event and (
      e.ends_at + interval '15 minutes' <= now()
      or (select count(*) from public.results r where r.event_id = e.id)
         >= (select count(*) from public.event_members m where m.event_id = e.id)
    )
  );
$$;

create function public.attempts_in(p_event bigint) returns table (done int, total int)
language sql stable security definer set search_path = '' as $$
  select (select count(*)::int from public.results where event_id = p_event),
         (select count(*)::int from public.event_members where event_id = p_event)
  where public.is_member(p_event);
$$;

create function public.clip_in_event(p_clip bigint, p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clips where id = p_clip and event_id = p_event);
$$;

-- A training day must fall between the day the event was made and the day it starts
-- (one day of slack on each side for time zones), and can't be in the future.
create function public.valid_training_day(p_event bigint, p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e where e.id = p_event
      and p_day between (e.created_at at time zone 'UTC')::date - 1 and (e.starts_at at time zone 'UTC')::date + 1
      and p_day <= (now() at time zone 'UTC')::date + 1
  );
$$;

create table public.reactions (
  clip_id bigint not null references public.clips (id) on delete cascade,
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('fire', 'laugh', 'strong')),
  primary key (clip_id, user_id, emoji)
);
create index reactions_event_idx on public.reactions (event_id);
create index reactions_user_idx on public.reactions (user_id);

-- Trash talk: on the event page (clip_id empty) or under a clip.
create table public.comments (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events (id) on delete cascade,
  clip_id bigint references public.clips (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now()
);
create index comments_event_idx on public.comments (event_id, created_at);
create index comments_clip_idx on public.comments (clip_id);
create index comments_user_idx on public.comments (user_id);

create table public.training_logs (
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  primary key (event_id, user_id, day)
);
create index training_logs_user_idx on public.training_logs (user_id);

-- Who you think will win. Secret until the event starts, locked after.
create table public.predictions (
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  pick_id uuid not null references public.profiles (id) on delete cascade,
  primary key (event_id, user_id)
);
create index predictions_user_idx on public.predictions (user_id);
create index predictions_pick_idx on public.predictions (pick_id);

create table public.challenge_ideas (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  score_type text not null check (score_type in ('reps', 'distance', 'longest', 'fastest')),
  picked boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index challenge_ideas_one_pick on public.challenge_ideas (event_id) where picked;
create index challenge_ideas_event_idx on public.challenge_ideas (event_id);
create index challenge_ideas_user_idx on public.challenge_ideas (user_id);

-- The spin happens on the server so everyone sees the same winner.
create function public.spin_ideas(p_event bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_idea bigint;
begin
  if not public.is_member(p_event) then raise exception 'You are not in this event'; end if;
  select id into v_idea from public.challenge_ideas where event_id = p_event and picked;
  if v_idea is not null then return v_idea; end if;
  if (select count(*) from public.challenge_ideas where event_id = p_event) < 2 then
    raise exception 'Add at least 2 ideas first';
  end if;
  update public.challenge_ideas set picked = true
  where id = (select id from public.challenge_ideas where event_id = p_event order by random() limit 1)
  returning id into v_idea;
  return v_idea;
exception when unique_violation then
  -- Two people spun at once: keep the first pick.
  select id into v_idea from public.challenge_ideas where event_id = p_event and picked;
  return v_idea;
end;
$$;

-- Brings everyone from the old event into the new one its creator just made.
create function public.copy_members(p_from bigint, p_to bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_from)
     or not exists (select 1 from public.events where id = p_to and created_by = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  insert into public.event_members (event_id, user_id)
  select p_to, user_id from public.event_members where event_id = p_from
  on conflict do nothing;
end;
$$;

-- Once results are out, nobody can change theirs.
create or replace function public.submit_result(p_event bigint, p_score numeric, p_video text, p_witness uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_event public.events;
begin
  if not public.is_member(p_event) then raise exception 'You are not in this event'; end if;
  select * into v_event from public.events where id = p_event;
  if now() < v_event.starts_at then raise exception 'The event has not started yet'; end if;
  -- 15 extra minutes so a slow video upload doesn't cost someone their attempt.
  if now() > v_event.ends_at + interval '15 minutes' then raise exception 'The event is over'; end if;
  if public.results_revealed(p_event)
     and exists (select 1 from public.results where event_id = p_event and user_id = auth.uid()) then
    raise exception 'Everyone is in and the results are out, so results can''t change now';
  end if;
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

alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.training_logs enable row level security;
alter table public.predictions enable row level security;
alter table public.challenge_ideas enable row level security;

revoke all on public.reactions, public.comments, public.training_logs, public.predictions, public.challenge_ideas from anon, authenticated;
grant select on public.reactions, public.comments, public.training_logs, public.predictions, public.challenge_ideas to authenticated;
grant insert (clip_id, event_id, emoji), delete on public.reactions to authenticated;
grant insert (event_id, clip_id, body), delete on public.comments to authenticated;
grant insert (event_id, day), delete on public.training_logs to authenticated;
grant insert (event_id, pick_id), update (event_id, pick_id) on public.predictions to authenticated;
grant insert (event_id, name, score_type), delete on public.challenge_ideas to authenticated;

revoke execute on function public.event_started, public.results_revealed, public.attempts_in, public.clip_in_event,
  public.valid_training_day, public.spin_ideas, public.copy_members, public.submit_result from public, anon;
grant execute on function public.event_started, public.results_revealed, public.attempts_in, public.clip_in_event,
  public.valid_training_day, public.spin_ideas, public.copy_members, public.submit_result to authenticated;

-- Your own result and ones you're the witness for are always visible; the rest wait for the reveal.
drop policy "results of my events" on public.results;
create policy "results I may see" on public.results for select to authenticated
  using (public.is_member(event_id) and (
    user_id = (select auth.uid()) or witness_id = (select auth.uid()) or public.results_revealed(event_id)
  ));

-- Same for final videos, so nobody can peek at someone's attempt before the reveal.
drop policy "watch clips of my events" on storage.objects;
create policy "watch clips of my events" on storage.objects for select to authenticated
  using (
    bucket_id = 'clips' and public.is_member(public.path_event(name)) and (
      split_part(name, '/', 2) = 'training'
      or split_part(name, '/', 3) = (select auth.uid())::text
      or public.results_revealed(public.path_event(name))
      or exists (select 1 from public.results r where r.video_path = objects.name and r.witness_id = (select auth.uid()))
    )
  );

create policy "reactions in my events" on public.reactions for select to authenticated using (public.is_member(event_id));
create policy "react to clips" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(event_id) and public.clip_in_event(clip_id, event_id));
create policy "take back my reactions" on public.reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy "comments in my events" on public.comments for select to authenticated using (public.is_member(event_id));
create policy "write comments" on public.comments for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_member(event_id)
    and (clip_id is null or public.clip_in_event(clip_id, event_id))
  );
create policy "delete my comments" on public.comments for delete to authenticated using (user_id = (select auth.uid()));

create policy "training logs in my events" on public.training_logs for select to authenticated using (public.is_member(event_id));
create policy "log my training" on public.training_logs for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(event_id) and public.valid_training_day(event_id, day));
create policy "unlog my training" on public.training_logs for delete to authenticated using (user_id = (select auth.uid()));

create policy "my pick, or everyone's once it starts" on public.predictions for select to authenticated
  using (public.is_member(event_id) and (user_id = (select auth.uid()) or public.event_started(event_id)));
create policy "pick before it starts" on public.predictions for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_member(event_id) and not public.event_started(event_id)
    and exists (select 1 from public.event_members m where m.event_id = predictions.event_id and m.user_id = pick_id)
  );
create policy "change pick before it starts" on public.predictions for update to authenticated
  using (user_id = (select auth.uid()) and not public.event_started(event_id))
  with check (
    user_id = (select auth.uid()) and public.is_member(event_id) and not public.event_started(event_id)
    and exists (select 1 from public.event_members m where m.event_id = predictions.event_id and m.user_id = pick_id)
  );

create policy "ideas in my events" on public.challenge_ideas for select to authenticated using (public.is_member(event_id));
create policy "suggest ideas" on public.challenge_ideas for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(event_id));
create policy "remove my unpicked ideas" on public.challenge_ideas for delete to authenticated
  using (user_id = (select auth.uid()) and not picked);
