-- Live-game code lookups spend the same failure budget as live-game joins.
--
-- live_room_game_for_code(code) answers which live game (if any) holds an open
-- room code. /join?code= and the Bingo and Race join routes call it before any
-- join function runs, and their responses differ by its answer, so on its own
-- it is an uncounted oracle for which six-digit codes are live rooms.
--
-- This adds a counted lookup over the store the three join functions already
-- share, public.bingo_join_failures: keyed by a server-side HMAC of the
-- caller's network, it counts FAILED code entries only, and refuses a network
-- with 40 failures inside 10 minutes. A classroom behind one school address is
-- therefore never throttled by students who type the right code, however many.
--
-- p_count_miss: the join routes pass false, because a missed lookup there falls
-- through to the game's own join function, which counts that same miss; counting
-- it here too would halve a classroom's budget. /join passes true, because no
-- join function runs after it.
--
-- Additive only: the one-argument function is unchanged and still granted to
-- service_role, so an application deployed before this migration keeps working.

create or replace function public.live_room_lookup(p_code text, p_subject_hash text, p_count_miss boolean)
returns text language plpgsql security definer set search_path=''
as $$
declare
  failure_row public.bingo_join_failures;
  owner text;
begin
  if p_subject_hash is null or p_subject_hash !~ '^[0-9a-f]{64}$' or p_count_miss is null then
    raise exception 'Invalid live room lookup';
  end if;
  select * into failure_row from public.bingo_join_failures where subject_hash=p_subject_hash for update;
  if failure_row.subject_hash is not null and failure_row.window_started_at > statement_timestamp() - interval '10 minutes'
     and failure_row.failures >= 40 then
    return 'rate-limited';
  end if;
  owner := public.live_room_game_for_code(p_code);
  if owner is not null or not p_count_miss then
    return owner;
  end if;
  insert into public.bingo_join_failures(subject_hash,window_started_at,failures) values(p_subject_hash,statement_timestamp(),1)
    on conflict(subject_hash) do update set
      failures=case when public.bingo_join_failures.window_started_at > statement_timestamp() - interval '10 minutes'
        then public.bingo_join_failures.failures+1 else 1 end,
      window_started_at=case when public.bingo_join_failures.window_started_at > statement_timestamp() - interval '10 minutes'
        then public.bingo_join_failures.window_started_at else statement_timestamp() end;
  return null;
end
$$;
revoke all on function public.live_room_lookup(text,text,boolean) from public,anon,authenticated;
grant execute on function public.live_room_lookup(text,text,boolean) to service_role;
