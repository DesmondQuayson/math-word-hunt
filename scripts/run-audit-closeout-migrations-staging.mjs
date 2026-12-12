/**
 * 2026-12-12 audit closeout migrations — STAGING database activation (never production).
 *
 *   20261212100000  F-4  public.live_room_lookup(code, subject_hash, count_miss):
 *                        live-room code lookups spend the join failure budget.
 *   20261212110000  B4   public.billing_confirmation_emails: sent-once ledger for
 *                        the subscription confirmation email.
 *
 * Launched by scripts/invoke-audit-closeout-migrations-staging.ps1, which loads
 * only the staging entries of the credential vault into this process.
 *
 *   --stage=identify  read-only: the pooler database is the staging project, which
 *                     local migrations it has not applied, row counts.
 *   --stage=migrate   applies the ONE next pending closeout migration after a dry
 *                     run, refuses if anything else is pending, verifies it and
 *                     confirms unrelated rows did not move.
 *   --stage=verify    read-only: function and table privileges, RLS.
 *   --stage=smoke     synthetic calls with the service key and the browser key.
 *                     Codes are non-numeric (never a live room); every row it
 *                     creates is deleted and the deletion is checked.
 *
 * The database is reached through the Supabase session pooler; the pooler user
 * carries the staging project ref, so this can only reach staging. Prints redacted
 * JSON evidence; secrets never reach stdout. Mirrors
 * scripts/run-math-race-champions-staging.mjs.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";

const STAGING_PROJECT_REF = "gcmuhzxkwvfireyrearl";
// In order; `migrate` applies whichever single one is next.
const MIGRATIONS = Object.freeze(["20261212100000", "20261212110000"]);
const POOLER_HOSTS = ["aws-0-us-east-2.pooler.supabase.com", "aws-1-us-east-2.pooler.supabase.com"];
const FAILURE_LIMIT = 40;

const supabaseCli = resolve("node_modules/supabase/dist/supabase.js");
const stage = (process.argv.find((argument) => argument.startsWith("--stage=")) ?? "").slice("--stage=".length);
const secrets = [];
const evidence = { stage, project: STAGING_PROJECT_REF, startedAt: new Date().toISOString() };

function redact(text) {
  let value = String(text ?? "");
  for (const secret of secrets) if (secret) value = value.split(secret).join("[redacted]");
  return value.replace(/postgresql:\/\/\S+/g, "postgresql://[redacted]").replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[sbkey]");
}
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function required(name, pattern) {
  const value = process.env[name] ?? "";
  check(pattern.test(value), `missing-or-malformed-${name}`);
  secrets.push(value, encodeURIComponent(value));
  return value;
}
for (const name of Object.keys(process.env)) {
  check(!/_LIVE_|_PRODUCTION_|_READONLY_/.test(name), `refusing: ${name} is present in this process`);
}

function cli(commandArgs, workdir) {
  const result = spawnSync(process.execPath, [supabaseCli, ...commandArgs, ...(workdir ? ["--workdir", workdir] : []), "--yes"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" }
  });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}\n${result.stderr ?? ""}` };
}

function parseRows(output) {
  const starts = [output.indexOf("["), output.indexOf("{")].filter((index) => index !== -1);
  check(starts.length > 0, `query-output-unreadable:${redact(output).slice(-300)}`);
  const from = Math.min(...starts);
  const to = Math.max(output.lastIndexOf("]"), output.lastIndexOf("}"));
  const parsed = JSON.parse(output.slice(from, to + 1));
  return Array.isArray(parsed) ? parsed : parsed.rows ?? parsed.result ?? parsed.data ?? [];
}

function connect() {
  const password = required("SUPABASE_DB_PASSWORD", /^.{16,}$/);
  for (const host of POOLER_HOSTS) {
    const url = `postgresql://postgres.${STAGING_PROJECT_REF}:${encodeURIComponent(password)}@${host}:5432/postgres`;
    const probe = cli(["db", "query", "--db-url", url, "-o", "json", "select current_database() as database"]);
    if (probe.ok) {
      secrets.push(url);
      evidence.pooler = host;
      return url;
    }
    evidence[`probe_${host}`] = redact(probe.output).split("\n").filter(Boolean).slice(-2);
  }
  throw new Error("staging-database-unreachable");
}

function querier(url) {
  return (query) => {
    const result = cli(["db", "query", "--db-url", url, "-o", "json", query]);
    check(result.ok, `query-failed:${redact(result.output).slice(-400)}`);
    return parseRows(result.output);
  };
}

const localFiles = () => readdirSync(resolve("supabase/migrations")).filter((file) => /^\d{14}_.+\.sql$/.test(file)).sort();

function pendingMigrations(sql) {
  const local = localFiles().map((file) => file.slice(0, 14));
  const remote = sql("select version, name from supabase_migrations.schema_migrations order by version");
  const remoteVersions = remote.map((row) => String(row.version));
  return {
    pending: local.filter((version) => !remoteVersions.includes(version)),
    remoteOnly: remote.filter((row) => !local.includes(String(row.version))).map((row) => ({ version: String(row.version), name: row.name })),
    remoteCount: remote.length
  };
}

const counts = (sql) => sql(`select
  (select count(*) from public.game_catalog_entries)::int as catalog,
  (select count(*) from public.consumer_accounts)::int as accounts,
  (select count(*) from public.consumer_game_entitlements)::int as entitlements,
  (select count(*) from public.billing_subscriptions)::int as subscriptions,
  (select count(*) from auth.users)::int as auth_users,
  (select count(*) from public.bingo_rooms)::int as bingo_rooms,
  (select count(*) from public.polygon_rooms)::int as polygon_rooms,
  (select count(*) from public.race_rooms)::int as race_rooms,
  (select count(*) from public.bingo_join_failures)::int as join_failures`)[0];

function objectState(sql) {
  return sql(`select
    (to_regprocedure('public.live_room_lookup(text,text,boolean)') is not null) as lookup_function,
    (to_regprocedure('public.live_room_game_for_code(text)') is not null) as router_function,
    (to_regclass('public.billing_confirmation_emails') is not null) as email_ledger`)[0];
}

async function identify() {
  const sql = querier(connect());
  const plan = pendingMigrations(sql);
  Object.assign(evidence, { pending: plan.pending, remoteOnly: plan.remoteOnly, remoteCount: plan.remoteCount });
  evidence.latestRemote = sql("select version from supabase_migrations.schema_migrations order by version desc limit 4").map((row) => String(row.version));
  evidence.rowCounts = counts(sql);
  evidence.objects = objectState(sql);
}

function verifyLookup(sql) {
  const row = sql(`select p.prosecdef,
      coalesce(array_to_string(p.proconfig, ','), '') as config,
      has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
      has_function_privilege('authenticated', p.oid, 'EXECUTE') as browser_execute,
      has_function_privilege('service_role', p.oid, 'EXECUTE') as server_execute,
      has_function_privilege('service_role', 'public.live_room_game_for_code(text)'::regprocedure, 'EXECUTE') as router_still_granted
    from pg_proc p where p.oid = 'public.live_room_lookup(text,text,boolean)'::regprocedure`)[0];
  evidence.lookupFunction = row;
  check(row && row.prosecdef && /search_path=("")?$/.test(row.config) && !row.anon_execute && !row.browser_execute && row.server_execute && row.router_still_granted, "lookup-function-not-locked-down");
}

function verifyLedger(sql) {
  const row = sql(`select c.relrowsecurity, c.relforcerowsecurity,
      has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') as anon_any,
      has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') as browser_any,
      has_table_privilege('service_role', c.oid, 'SELECT') as server_select,
      has_table_privilege('service_role', c.oid, 'INSERT') as server_insert,
      has_table_privilege('service_role', c.oid, 'DELETE') as server_delete,
      has_table_privilege('service_role', c.oid, 'UPDATE') as server_update,
      (select count(*) from public.billing_confirmation_emails)::int as rows
    from pg_class c where c.oid = 'public.billing_confirmation_emails'::regclass`)[0];
  evidence.emailLedger = row;
  check(row && row.relrowsecurity && row.relforcerowsecurity && !row.anon_any && !row.browser_any && row.server_select && row.server_insert && row.server_delete && !row.server_update, "email-ledger-not-locked-down");
}

async function verify() {
  const sql = querier(connect());
  const objects = objectState(sql);
  evidence.objects = objects;
  if (objects.lookup_function) verifyLookup(sql);
  if (objects.email_ledger) verifyLedger(sql);
  check(objects.lookup_function || objects.email_ledger, "nothing-to-verify");
}

async function migrate() {
  const url = connect();
  const sql = querier(url);
  const { pending, remoteOnly } = pendingMigrations(sql);
  evidence.pendingBefore = pending;
  evidence.remoteOnly = remoteOnly;
  // Everything pending must be one of these, in order; nothing else is ever applied from here.
  const next = pending[0];
  check(pending.length > 0 && pending.every((version) => MIGRATIONS.includes(version)) && JSON.stringify(pending) === JSON.stringify(MIGRATIONS.slice(MIGRATIONS.indexOf(next))), `refusing: pending migrations are ${JSON.stringify(pending)}`);
  evidence.applying = next;
  const before = counts(sql);

  const workRoot = mkdtempSync(join(tmpdir(), "mathnexa-closeout-staging-"));
  try {
    cpSync(resolve("supabase"), join(workRoot, "supabase"), { recursive: true });
    // Staging may hold versions from branches that are not in this one. The CLI
    // refuses to push while the remote has a version the local folder lacks, so
    // each gets a placeholder file in the temporary folder only. A placeholder is
    // never run: its version is already recorded as applied.
    for (const { version, name } of remoteOnly) {
      writeFileSync(join(workRoot, "supabase", "migrations", `${version}_${String(name ?? "staging_only").replace(/[^a-z0-9_]/gi, "_")}.sql`), "-- Applied to staging by another branch; recorded here only so the history lines up.\n");
    }
    // Only the next file is visible to the CLI, so one run can never apply two.
    for (const later of pending.slice(1)) {
      const file = localFiles().find((name) => name.startsWith(later));
      if (file && existsSync(join(workRoot, "supabase", "migrations", file))) rmSync(join(workRoot, "supabase", "migrations", file));
    }
    const dry = cli(["db", "push", "--db-url", url, "--include-all", "--dry-run"], workRoot);
    check(dry.ok, `dry-run-failed:${redact(dry.output).slice(-500)}`);
    evidence.dryRun = [...new Set([...dry.output.matchAll(/\b(20\d{12})_/g)].map((match) => match[1]))];
    check(evidence.dryRun.length === 1 && evidence.dryRun[0] === next, `refusing: dry run would apply ${JSON.stringify(evidence.dryRun)}`);
    const pushed = cli(["db", "push", "--db-url", url, "--include-all"], workRoot);
    evidence.pushOutput = redact(pushed.output).split("\n").map((line) => line.trim()).filter((line) => /2026121|Applying|Finished|up to date|error/i.test(line)).slice(-8);
    check(pushed.ok, `push-failed:${redact(pushed.output).slice(-800)}`);
  } finally {
    rmSync(workRoot, { recursive: true, force: true });
  }

  const recorded = sql(`select version from supabase_migrations.schema_migrations where version in (${MIGRATIONS.map((version) => `'${version}'`).join(",")}) order by version`).map((row) => String(row.version));
  evidence.recorded = recorded;
  check(recorded.includes(next), "migration-version-not-recorded");
  const after = counts(sql);
  evidence.rowCountsBefore = before;
  evidence.rowCountsAfter = after;
  for (const key of Object.keys(before)) check(after[key] === before[key], `unrelated-rows-changed:${key}`);
  if (next === MIGRATIONS[0]) verifyLookup(sql);
  else verifyLedger(sql);
}

async function smoke() {
  const sql = querier(connect());
  const objects = objectState(sql);
  evidence.objects = objects;
  const secretKey = required("SUPABASE_SECRET_KEY", /^.{20,}$/);
  const publishableKey = required("SUPABASE_PUBLISHABLE_KEY", /^.{20,}$/);
  const base = `https://${STAGING_PROJECT_REF}.supabase.co`;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const server = createClient(base, secretKey, options);
  const browser = createClient(base, publishableKey, options);
  const results = {};
  const hashes = [randomBytes(32).toString("hex"), randomBytes(32).toString("hex")];
  const subscriptionId = `sub_SmokeAudit${randomBytes(8).toString("hex")}`;
  const code = (n) => `SMOKE-${n}`; // never a live room: live codes are six digits

  try {
    if (objects.lookup_function) {
      const [counted, uncounted] = hashes;
      const answers = [];
      for (let n = 0; n < FAILURE_LIMIT; n += 1) {
        const { data, error } = await server.rpc("live_room_lookup", { p_code: code(n), p_subject_hash: counted, p_count_miss: true });
        check(!error, `lookup-error:${error?.message}`);
        answers.push(data);
      }
      results.missesBeforeLimit = answers.filter((value) => value === null).length;
      const limited = await server.rpc("live_room_lookup", { p_code: code(99), p_subject_hash: counted, p_count_miss: true });
      results.afterLimit = limited.data;
      const stored = sql(`select failures from public.bingo_join_failures where subject_hash = '${counted}'`)[0];
      results.storedFailures = stored?.failures ?? null;
      for (let n = 0; n < 5; n += 1) {
        const { error } = await server.rpc("live_room_lookup", { p_code: code(n), p_subject_hash: uncounted, p_count_miss: false });
        check(!error, `uncounted-lookup-error:${error?.message}`);
      }
      results.uncountedRowExists = sql(`select count(*)::int as n from public.bingo_join_failures where subject_hash = '${uncounted}'`)[0].n > 0;
      const malformed = await server.rpc("live_room_lookup", { p_code: code(1), p_subject_hash: "not-a-hash", p_count_miss: true });
      results.malformedHashRefused = Boolean(malformed.error);
      const fromBrowser = await browser.rpc("live_room_lookup", { p_code: code(1), p_subject_hash: hashes[1], p_count_miss: true });
      results.browserLookupRefused = Boolean(fromBrowser.error);
      check(results.missesBeforeLimit === FAILURE_LIMIT && results.afterLimit === "rate-limited" && results.storedFailures === FAILURE_LIMIT, "lookup-budget-wrong");
      check(!results.uncountedRowExists && results.malformedHashRefused && results.browserLookupRefused, "lookup-guards-wrong");
    }

    if (objects.email_ledger) {
      const first = await server.from("billing_confirmation_emails").insert({ stripe_environment: "test", stripe_subscription_id: subscriptionId });
      results.firstClaim = first.error ? `error:${first.error.code}` : "claimed";
      const second = await server.from("billing_confirmation_emails").insert({ stripe_environment: "test", stripe_subscription_id: subscriptionId });
      results.secondClaim = second.error ? `error:${second.error.code}` : "claimed";
      const malformed = await server.from("billing_confirmation_emails").insert({ stripe_environment: "test", stripe_subscription_id: "not-a-subscription" });
      results.malformedIdRefused = Boolean(malformed.error);
      const browserRead = await browser.from("billing_confirmation_emails").select("stripe_subscription_id").limit(1);
      results.browserReadRefused = Boolean(browserRead.error) || (browserRead.data ?? []).length === 0;
      const browserWrite = await browser.from("billing_confirmation_emails").insert({ stripe_environment: "test", stripe_subscription_id: `${subscriptionId}x` });
      results.browserWriteRefused = Boolean(browserWrite.error);
      const released = await server.from("billing_confirmation_emails").delete().eq("stripe_environment", "test").eq("stripe_subscription_id", subscriptionId);
      results.releaseAllowed = !released.error;
      const reclaim = await server.from("billing_confirmation_emails").insert({ stripe_environment: "test", stripe_subscription_id: subscriptionId });
      results.reclaimAfterRelease = reclaim.error ? `error:${reclaim.error.code}` : "claimed";
      check(results.firstClaim === "claimed" && results.secondClaim === "error:23505" && results.malformedIdRefused, "email-ledger-claim-wrong");
      check(results.browserReadRefused && results.browserWriteRefused && results.releaseAllowed && results.reclaimAfterRelease === "claimed", "email-ledger-guards-wrong");
    }
  } finally {
    // A bare DELETE prints no rows for the CLI's JSON output; return a count instead.
    results.deletedJoinFailures = sql(`with gone as (delete from public.bingo_join_failures where subject_hash in ('${hashes[0]}', '${hashes[1]}') returning 1) select count(*)::int as n from gone`)[0].n;
    if (objects.email_ledger) results.deletedLedgerRows = sql(`with gone as (delete from public.billing_confirmation_emails where stripe_subscription_id like 'sub_SmokeAudit%' returning 1) select count(*)::int as n from gone`)[0].n;
    const left = sql(`select
      (select count(*) from public.bingo_join_failures where subject_hash in ('${hashes[0]}', '${hashes[1]}'))::int as join_failures
      ${objects.email_ledger ? ", (select count(*) from public.billing_confirmation_emails where stripe_subscription_id like 'sub_SmokeAudit%')::int as ledger" : ""}`)[0];
    results.leftAfterCleanup = left;
    evidence.smoke = results;
  }
  check(Object.values(results.leftAfterCleanup).every((value) => value === 0), "smoke-cleanup-incomplete");
}

const stages = { identify, migrate, verify, smoke };
try {
  check(stages[stage], `unknown-stage:${stage}`);
  await stages[stage]();
  evidence.finishedAt = new Date().toISOString();
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`PASS ${stage}`);
} catch (error) {
  evidence.error = redact(error instanceof Error ? error.message : String(error));
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`FAIL ${stage}`);
  process.exitCode = 1;
}
