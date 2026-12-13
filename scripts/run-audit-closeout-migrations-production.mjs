/**
 * 2026-12-12 audit closeout migrations — PRODUCTION database activation
 * (owner-approved 2026-12-12, after the staging run of
 * scripts/run-audit-closeout-migrations-staging.mjs passed).
 *
 *   20261212100000  F-4  public.live_room_lookup(code, subject_hash, count_miss)
 *   20261212110000  B4   public.billing_confirmation_emails
 *
 * Both are additive (a new function and a new table); nothing existing changes,
 * and the running application does not use either until the v1.2.76 deploy.
 *
 * Launched by scripts/invoke-audit-closeout-migrations-production.ps1, which loads
 * only the production project ref, database password and (check stage) service
 * and publishable keys. One stage per run:
 *
 *   --stage=identify  READ ONLY: target is production, pending is exactly the next
 *                     closeout migration(s) in order, no remote-only versions,
 *                     baseline counts.
 *   --stage=migrate   applies ONLY the next pending closeout migration: dry run must
 *                     list exactly that file, then push, then the history and the
 *                     new object are checked. Run once per migration.
 *   --stage=verify    READ ONLY: function and table privileges, RLS.
 *   --stage=check     non-mutating behaviour: malformed hash refused (raises before
 *                     any write), an UNCOUNTED lookup of a non-numeric code returns
 *                     no game and stores nothing, the browser key cannot call the
 *                     function or read or write the ledger (write is only tried if
 *                     the privilege check already shows it is refused). No counted
 *                     miss and no ledger row is ever created here; the write-path
 *                     smoke ran on staging.
 *
 * Unrelated-row check: the migration history and the catalog must not move.
 * Accounts, rooms and join failures are recorded before and after but only
 * reported, because real players and sign-ups can change them during the run.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";

const STAGING_PROJECT_REF = "gcmuhzxkwvfireyrearl";
const MIGRATIONS = Object.freeze(["20261212100000", "20261212110000"]);
const POOLER_HOSTS = ["aws-0-us-east-2.pooler.supabase.com", "aws-1-us-east-2.pooler.supabase.com"];

const supabaseCli = resolve("node_modules/supabase/dist/supabase.js");
const stage = (process.argv.find((argument) => argument.startsWith("--stage=")) ?? "").slice("--stage=".length);
const secrets = [];
const evidence = { stage, startedAt: new Date().toISOString() };

function redact(text) {
  let value = String(text ?? "");
  for (const secret of secrets) if (secret) value = value.split(secret).join("[redacted]");
  return value.replace(/postgresql:\/\/\S+/g, "postgresql://[redacted]").replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[sbkey]");
}
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function required(name, pattern) {
  const value = (process.env[name] ?? "").trim();
  check(pattern.test(value), `missing-or-malformed-${name}`);
  secrets.push(value, encodeURIComponent(value));
  return value;
}
for (const name of Object.keys(process.env)) {
  check(!/^MVH_STAGING|^STAGING_|_STAGING$|^SUPABASE_DB_PASSWORD$|^SUPABASE_SECRET_KEY$|^SUPABASE_PUBLISHABLE_KEY$|^VERCEL_AUTOMATION_BYPASS_SECRET$/.test(name), `refusing: staging variable ${name} is present in this process`);
}
const ref = required("SUPABASE_PRODUCTION_PROJECT_REF", /^[A-Za-z]{20}$/).toLowerCase();
check(ref !== STAGING_PROJECT_REF, "refusing: the production project ref is the staging project");
secrets.push(ref);
evidence.projectRef = "[production ref]";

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
  const password = required("SUPABASE_PRODUCTION_DB_PASSWORD", /^.{12,}$/);
  for (const host of POOLER_HOSTS) {
    const url = `postgresql://postgres.${ref}:${encodeURIComponent(password)}@${host}:5432/postgres`;
    const probe = cli(["db", "query", "--db-url", url, "-o", "json", "select current_database() as database"]);
    if (probe.ok) {
      secrets.push(url);
      evidence.pooler = host;
      return url;
    }
    evidence[`probe_${host}`] = redact(probe.output).split("\n").filter(Boolean).slice(-2);
  }
  throw new Error("production-database-unreachable");
}
function querier(url) {
  return (query) => {
    const result = cli(["db", "query", "--db-url", url, "-o", "json", query]);
    check(result.ok, `query-failed:${redact(result.output).slice(-400)}`);
    return parseRows(result.output);
  };
}

const localFiles = () => readdirSync(resolve("supabase/migrations")).filter((file) => /^\d{14}_.+\.sql$/.test(file)).sort();

function plan(sql) {
  const local = localFiles().map((file) => file.slice(0, 14));
  const remote = sql("select version from supabase_migrations.schema_migrations order by version").map((row) => String(row.version));
  const pending = local.filter((version) => !remote.includes(version));
  const remoteOnly = remote.filter((version) => !local.includes(version));
  evidence.history = { remoteCount: remote.length, remoteTail: remote.slice(-4), localCount: local.length, pending, remoteOnly };
  return { pending, remoteOnly };
}
function pendingIsNextClosure(pending) {
  const next = pending[0];
  return pending.length > 0 && MIGRATIONS.includes(next) && JSON.stringify(pending) === JSON.stringify(MIGRATIONS.slice(MIGRATIONS.indexOf(next)));
}

const snapshot = (sql) => sql(`select
  (select count(*) from supabase_migrations.schema_migrations)::int as history,
  (select string_agg(version || ':' || coalesce(array_length(statements,1),0), ',' order by version) from supabase_migrations.schema_migrations where version not in (${MIGRATIONS.map((version) => `'${version}'`).join(",")})) as history_digest,
  (select count(*) from public.game_catalog_entries)::int as catalog,
  (select count(*) from public.consumer_accounts)::int as accounts,
  (select count(*) from public.consumer_game_entitlements)::int as entitlements,
  (select count(*) from public.billing_subscriptions)::int as subscriptions,
  (select count(*) from auth.users)::int as auth_users,
  (select count(*) from public.bingo_rooms)::int as bingo_rooms,
  (select count(*) from public.polygon_rooms)::int as polygon_rooms,
  (select count(*) from public.race_rooms)::int as race_rooms,
  (select count(*) from public.bingo_join_failures)::int as join_failures`)[0];
const reportable = (row) => {
  const { history_digest: digest, ...rest } = row;
  return { ...rest, history_digest_length: String(digest ?? "").length };
};

function objectState(sql) {
  return sql(`select
    (to_regprocedure('public.live_room_lookup(text,text,boolean)') is not null) as lookup_function,
    (to_regprocedure('public.live_room_game_for_code(text)') is not null) as router_function,
    (to_regclass('public.billing_confirmation_emails') is not null) as email_ledger`)[0];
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

async function identify() {
  const sql = querier(connect());
  const { pending, remoteOnly } = plan(sql);
  evidence.objects = objectState(sql);
  evidence.baseline = reportable(snapshot(sql));
  evidence.ready = { pendingIsNextClosure: pendingIsNextClosure(pending), noRemoteOnly: remoteOnly.length === 0, routerPresent: evidence.objects.router_function };
  check(Object.values(evidence.ready).every(Boolean), "refusing: production is not in the expected state");
}

async function migrate() {
  const url = connect();
  const sql = querier(url);
  const { pending, remoteOnly } = plan(sql);
  check(pendingIsNextClosure(pending) && remoteOnly.length === 0, `refusing: pending ${JSON.stringify(pending)}, remote-only ${JSON.stringify(remoteOnly)}`);
  const next = pending[0];
  evidence.applying = next;
  const before = snapshot(sql);

  const workRoot = mkdtempSync(join(tmpdir(), "mathnexa-closeout-production-"));
  try {
    cpSync(resolve("supabase"), join(workRoot, "supabase"), { recursive: true });
    // Only the next file is visible to the CLI, so one run can never apply two.
    for (const later of pending.slice(1)) {
      const file = localFiles().find((name) => name.startsWith(later));
      if (file) rmSync(join(workRoot, "supabase", "migrations", file), { force: true });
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

  const after = snapshot(sql);
  evidence.before = reportable(before);
  evidence.after = reportable(after);
  evidence.recorded = sql(`select version from supabase_migrations.schema_migrations where version in (${MIGRATIONS.map((version) => `'${version}'`).join(",")}) order by version`).map((row) => String(row.version));
  check(evidence.recorded.includes(next), "migration-version-not-recorded");
  check(after.history === before.history + 1 && after.history_digest === before.history_digest, "other-history-rows-changed");
  check(after.catalog === before.catalog, "catalog-changed");
  evidence.movedDuringRun = Object.keys(before).filter((key) => !["history", "history_digest"].includes(key) && before[key] !== after[key]);
  if (next === MIGRATIONS[0]) verifyLookup(sql);
  else verifyLedger(sql);
}

async function verify() {
  const sql = querier(connect());
  const objects = objectState(sql);
  evidence.objects = objects;
  check(objects.lookup_function && objects.email_ledger && objects.router_function, "objects-missing");
  verifyLookup(sql);
  verifyLedger(sql);
  const { pending, remoteOnly } = plan(sql);
  check(pending.length === 0 && remoteOnly.length === 0, "history-not-aligned");
}

async function checkStage() {
  const sql = querier(connect());
  const objects = objectState(sql);
  check(objects.lookup_function && objects.email_ledger, "objects-missing");
  verifyLookup(sql);
  verifyLedger(sql);
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const base = `https://${ref}.supabase.co`;
  const server = createClient(base, required("SUPABASE_PRODUCTION_SECRET_KEY", /^(sb_secret_|eyJ).{16,}/), options);
  const publishable = (process.env.SUPABASE_PRODUCTION_PUBLISHABLE_KEY ?? "").trim();
  const results = {};
  const hash = randomBytes(32).toString("hex");
  const ledgerBefore = sql("select count(*)::int as n from public.billing_confirmation_emails")[0].n;

  // Raises before any read or write.
  const malformed = await server.rpc("live_room_lookup", { p_code: "AUDIT-CHECK", p_subject_hash: "not-a-hash", p_count_miss: false });
  results.malformedHashRefused = Boolean(malformed.error);
  // Uncounted: a miss returns no game and stores nothing. Non-numeric code, never a live room.
  const uncounted = await server.rpc("live_room_lookup", { p_code: "AUDIT-CHECK", p_subject_hash: hash, p_count_miss: false });
  results.uncountedLookup = uncounted.error ? `error:${uncounted.error.message}` : uncounted.data;
  results.uncountedStoredRows = sql(`select count(*)::int as n from public.bingo_join_failures where subject_hash = '${hash}'`)[0].n;

  if (publishable) {
    secrets.push(publishable);
    const browser = createClient(base, publishable, options);
    const fromBrowser = await browser.rpc("live_room_lookup", { p_code: "AUDIT-CHECK", p_subject_hash: hash, p_count_miss: false });
    results.browserLookupRefused = Boolean(fromBrowser.error);
    const browserRead = await browser.from("billing_confirmation_emails").select("stripe_subscription_id").limit(1);
    results.browserReadRefused = Boolean(browserRead.error) || (browserRead.data ?? []).length === 0;
    // verifyLedger above already proved anon has no INSERT, so this cannot create a row.
    const browserWrite = await browser.from("billing_confirmation_emails").insert({ stripe_environment: "test", stripe_subscription_id: `sub_AuditCheck${randomBytes(6).toString("hex")}` });
    results.browserWriteRefused = Boolean(browserWrite.error);
  } else {
    results.browserChecks = "skipped: no production publishable key in the vault (privileges verified above)";
  }
  results.ledgerRowsUnchanged = sql("select count(*)::int as n from public.billing_confirmation_emails")[0].n === ledgerBefore;
  evidence.check = results;
  check(results.malformedHashRefused && results.uncountedLookup === null && results.uncountedStoredRows === 0 && results.ledgerRowsUnchanged, "lookup-check-wrong");
  if (publishable) check(results.browserLookupRefused && results.browserReadRefused && results.browserWriteRefused, "browser-check-wrong");
}

const stages = { identify, migrate, verify, check: checkStage };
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
