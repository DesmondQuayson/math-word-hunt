-- The live-game code router is never an uncounted oracle: a lookup spends the
-- same failures-only budget as a live-game join, a network that has spent it
-- learns nothing about any code, and a classroom typing the right code never
-- spends it at all.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = extensions, public;
select no_plan();

create or replace function pg_temp.hash(p text) returns text language sql immutable as $$ select md5(p)||md5(p||'x') $$;

-- Privileges: the counted lookup is a server function only.
select ok(not has_function_privilege('anon', 'public.live_room_lookup(text,text,boolean)', 'EXECUTE'), 'anon cannot run the lookup');
select ok(not has_function_privilege('authenticated', 'public.live_room_lookup(text,text,boolean)', 'EXECUTE'), 'a signed-in browser cannot run the lookup');
select ok(has_function_privilege('service_role', 'public.live_room_lookup(text,text,boolean)', 'EXECUTE'), 'the server can run the lookup');
select throws_ok($$ select public.live_room_lookup('100001', 'not-a-hash', true) $$, 'P0001', 'Invalid live room lookup', 'a malformed subject is refused');

select is((public.bingo_create_room('613579',pg_temp.hash('bingo-owner'),pg_temp.hash('bingo-host'),'{"mode":"addition","level":"facts-20","questionSeconds":15,"revealSeconds":3,"patterns":{"rows":true,"columns":true,"diagonals":false},"winners":1,"freeSpace":false,"equivalentFractions":false,"music":"host","celebration":"host"}'::jsonb))->>'result', 'created', 'a Bingo room is open');

-- A classroom: 60 correct lookups from one school network spend nothing.
select is((select count(*)::int from generate_series(1,60) where public.live_room_lookup('613579', pg_temp.hash('school'), true) = 'math_bingo_live'), 60, 'sixty correct lookups all succeed');
select is((select count(*)::int from public.bingo_join_failures where subject_hash=pg_temp.hash('school')), 0, 'and none of them is counted');

-- A join route's lookup does not count its miss (the join function does).
select is(public.live_room_lookup('100002', pg_temp.hash('route'), false), null, 'a join-route miss answers nothing');
select is((select count(*)::int from public.bingo_join_failures where subject_hash=pg_temp.hash('route')), 0, 'and is left for the join function to count');

-- /join counts every miss.
select is((select count(*)::int from generate_series(1,39) g where public.live_room_lookup((100100+g)::text, pg_temp.hash('guesser'), true) is null), 39, 'misses answer nothing');
select is((select failures from public.bingo_join_failures where subject_hash=pg_temp.hash('guesser')), 39, 'each miss is counted');
select is(public.live_room_lookup('613579', pg_temp.hash('guesser'), true), 'math_bingo_live', 'under the budget a real code still resolves');
select is(public.live_room_lookup('100999', pg_temp.hash('guesser'), true), null, 'the fortieth miss is counted too');

-- Spent: the network learns nothing about any code, real or not.
select is(public.live_room_lookup('613579', pg_temp.hash('guesser'), true), 'rate-limited', 'a spent network cannot confirm a real code');
select is(public.live_room_lookup('613579', pg_temp.hash('guesser'), false), 'rate-limited', 'nor through a join route');
select is(public.live_room_lookup('100998', pg_temp.hash('guesser'), true), 'rate-limited', 'and gets the same answer for a code that is nothing');
select is((public.bingo_join_room('613579','Ava',pg_temp.hash('seat-ava'),pg_temp.hash('guesser'),null))->>'result', 'rate-limited', 'the lookup and the join share one budget');
select is(public.live_room_lookup('613579', pg_temp.hash('school'), true), 'math_bingo_live', 'another network is unaffected');

-- The budget is the join functions' budget: their misses spend it too.
select is((select count(*)::int from generate_series(1,40) g where (public.bingo_join_room((200100+g)::text,'Bo',pg_temp.hash('seat-bo-'||g),pg_temp.hash('joiner'),null))->>'result' = 'not-found'), 40, 'forty failed joins');
select is(public.live_room_lookup('613579', pg_temp.hash('joiner'), false), 'rate-limited', 'then the lookup refuses that network too');

-- The window rolls: after ten minutes the network may try again.
update public.bingo_join_failures set window_started_at = statement_timestamp() - interval '11 minutes' where subject_hash = pg_temp.hash('guesser');
select is(public.live_room_lookup('613579', pg_temp.hash('guesser'), true), 'math_bingo_live', 'an expired window no longer refuses');

-- The one-argument router is unchanged for the scripts that read it.
select is(public.live_room_game_for_code('613579'), 'math_bingo_live', 'the uncounted router is unchanged');
select ok(not has_function_privilege('anon', 'public.live_room_game_for_code(text)', 'EXECUTE'), 'and still not a browser function');

select * from finish();
rollback;
