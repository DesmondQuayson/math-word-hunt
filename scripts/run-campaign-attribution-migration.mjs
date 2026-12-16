/**
 * Social campaign attribution migration (20261213100000) — database activation for
 * ONE target per run: --target=staging or --target=production.
 *
 * The migration is additive: two new tables (social_campaign_attributions,
 * campaign_landing_counts), three service-role functions and one trigger on
 * consumer_accounts. The application uses none of it unless the deployment sets
 * MVH_CAMPAIGN_ATTRIBUTION=enabled, so it can be applied before the app deploy.
 *
 * Launched by scripts/invoke-campaign-attribution-staging.ps1 or
 * scripts/invoke-campaign-attribution-production.ps1, which load only that
 * target's vault entries. Stages:
 *
 *   --stage=identify  READ ONLY: target identity, pending migrations, baseline.
 *   --stage=migrate   dry run must list exactly 20261213100000, then push, then the
 *                     history, the objects and the privileges are checked and the
 *                     catalog and other history rows must not move.
 *   --stage=verify    READ ONLY: RLS, grants, function security, trigger.
 *   --stage=smoke     STAGING ONLY: every rule through the service and browser keys
 *                     with one synthetic account; everything created is deleted and
 *                     the deletion is checked.
 *   --stage=clean     STAGING ONLY: deletes landing rows under the synthetic review_ and
 *                     smoke_ prefixes (the service role may not delete them) and checks
 *                     that no synthetic row or account is left.
 *   --stage=check     non-mutating behaviour (production): invalid input refused
 *                     before any write, the browser key refused, row counts unchanged.
 *
 * The database is reached through the Supabase session pooler with the target's
 * project ref in the user name, so a run can only reach its own target. Prints
 * redacted JSON evidence; secrets never reach stdout. Mirrors
 * scripts/run-audit-closeout-migrations-staging.mjs and -production.mjs.
 */
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";

const STAGING_PROJECT_REF = "gcmuhzxkwvfireyrearl";
const MIGRATION = "20261213100000";
const POOLER_HOSTS = ["aws-0-us-east-2.pooler.supabase.com", "aws-1-us-east-2.pooler.supabase.com"];
const TABLES = ["social_campaign_attributions", "campaign_landing_counts"];
const FUNCTIONS = [
  "public.store_campaign_attribution(uuid,text,text,text,text,timestamptz,text)",
  "public.count_campaign_landing(date,text,text,text)",
  "public.erase_campaign_attribution(uuid)"
];

const supabaseCli = resolve("node_modules/supabase/dist/supabase.js");
const argument = (name) => (process.argv.find((value) => value.startsWith(`--${name}=`)) ?? "").slice(name.length + 3);
const stage = argument("stage");
const target = argument("target");
const secrets = [];
const evidence = { target, stage, migration: MIGRATION, startedAt: new Date().toISOString() };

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

check(target === "staging" || target === "production", "refusing: --target must be staging or production");
const names = Object.keys(process.env);
let ref;
let passwordName;
let secretKeyName;
let publishableKeyName;
if (target === "staging") {
  for (const name of names) check(!/_LIVE_|_PRODUCTION_|_READONLY_/.test(name), `refusing: ${name} is present in this process`);
  ref = STAGING_PROJECT_REF;
  [passwordName, secretKeyName, publishableKeyName] = ["SUPABASE_DB_PASSWORD", "SUPABASE_SECRET_KEY", "SUPABASE_PUBLISHABLE_KEY"];
  evidence.project = STAGING_PROJECT_REF;
} else {
  for (const name of names) check(!/^MVH_STAGING|^STAGING_|_STAGING$|^SUPABASE_DB_PASSWORD$|^SUPABASE_SECRET_KEY$|^SUPABASE_PUBLISHABLE_KEY$|^VERCEL_AUTOMATION_BYPASS_SECRET$/.test(name), `refusing: staging variable ${name} is present in this process`);
  ref = required("SUPABASE_PRODUCTION_PROJECT_REF", /^[A-Za-z]{20}$/).toLowerCase();
  check(ref !== STAGING_PROJECT_REF, "refusing: the production project ref is the staging project");
  secrets.push(ref);
  [passwordName, secretKeyName, publishableKeyName] = ["SUPABASE_PRODUCTION_DB_PASSWORD", "SUPABASE_PRODUCTION_SECRET_KEY", "SUPABASE_PRODUCTION_PUBLISHABLE_KEY"];
  evidence.project = "[production ref]";
  check(stage !== "smoke" && stage !== "clean", `refusing: the ${stage} stage runs on staging only`);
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
  const password = required(passwordName, /^.{12,}$/);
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
  throw new Error(`${target}-database-unreachable`);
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
  const remote = sql("select version, name from supabase_migrations.schema_migrations order by version");
  const remoteVersions = remote.map((row) => String(row.version));
  const pending = local.filter((version) => !remoteVersions.includes(version));
  const remoteOnly = remote.filter((row) => !local.includes(String(row.version))).map((row) => ({ version: String(row.version), name: row.name }));
  evidence.history = { remoteCount: remote.length, remoteTail: remoteVersions.slice(-4), localCount: local.length, pending, remoteOnly: remoteOnly.map((row) => row.version) };
  return { pending, remoteOnly };
}

const snapshot = (sql) => sql(`select
  (select count(*) from supabase_migrations.schema_migrations)::int as history,
  (select string_agg(version || ':' || coalesce(array_length(statements,1),0), ',' order by version) from supabase_migrations.schema_migrations where version <> '${MIGRATION}') as history_digest,
  (select count(*) from public.game_catalog_entries)::int as catalog,
  (select count(*) from public.consumer_accounts)::int as accounts,
  (select count(*) from public.billing_subscriptions)::int as subscriptions,
  (select count(*) from public.ads_conversion_events)::int as conversions,
  (select count(*) from public.ad_click_attributions)::int as ad_clicks,
  (select count(*) from auth.users)::int as auth_users`)[0];
const reportable = (row) => {
  const { history_digest: digest, ...rest } = row;
  return { ...rest, history_digest_length: String(digest ?? "").length };
};

function objectState(sql) {
  return sql(`select
    (to_regclass('public.social_campaign_attributions') is not null) as attributions_table,
    (to_regclass('public.campaign_landing_counts') is not null) as landing_table,
    (to_regprocedure('${FUNCTIONS[0]}') is not null) as store_function,
    (to_regprocedure('${FUNCTIONS[1]}') is not null) as count_function,
    (to_regprocedure('${FUNCTIONS[2]}') is not null) as erase_function,
    exists (select 1 from pg_trigger where tgname = 'erase_campaign_on_deletion_request' and tgrelid = 'public.consumer_accounts'::regclass and not tgisinternal) as deletion_trigger`)[0];
}

function verifyObjects(sql) {
  const tables = sql(`select c.relname, c.relrowsecurity, c.relforcerowsecurity,
      (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)::int as policies,
      has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as anon_any,
      has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as browser_any,
      has_table_privilege('service_role', c.oid, 'SELECT') as server_select,
      has_table_privilege('service_role', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE') as server_write
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in (${TABLES.map((name) => `'${name}'`).join(",")}) order by c.relname`);
  evidence.tables = tables;
  check(tables.length === 2 && tables.every((row) => row.relrowsecurity && row.relforcerowsecurity && row.policies === 0 && !row.anon_any && !row.browser_any && row.server_select && !row.server_write), "tables-not-locked-down");
  const functions = sql(`select p.proname, p.prosecdef, coalesce(array_to_string(p.proconfig, ','), '') as config,
      has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
      has_function_privilege('authenticated', p.oid, 'EXECUTE') as browser_execute,
      has_function_privilege('service_role', p.oid, 'EXECUTE') as server_execute
    from pg_proc p where p.oid in (${FUNCTIONS.map((signature) => `'${signature}'::regprocedure`).join(",")}) order by p.proname`);
  evidence.functions = functions;
  check(functions.length === 3 && functions.every((row) => row.prosecdef && /search_path=("")?$/.test(row.config) && !row.anon_execute && !row.browser_execute && row.server_execute), "functions-not-locked-down");
  const trigger = sql(`select p.prosecdef, coalesce(array_to_string(p.proconfig, ','), '') as config,
      has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute, has_function_privilege('authenticated', p.oid, 'EXECUTE') as browser_execute
    from pg_proc p where p.oid = 'private.erase_campaign_on_deletion_request()'::regprocedure`)[0];
  evidence.trigger = trigger;
  check(trigger && trigger.prosecdef && /search_path=("")?$/.test(trigger.config) && !trigger.anon_execute && !trigger.browser_execute && objectState(sql).deletion_trigger, "trigger-not-locked-down");
  evidence.rows = sql(`select (select count(*) from public.social_campaign_attributions)::int as attributions, (select count(*) from public.campaign_landing_counts)::int as landings`)[0];
}

async function identify() {
  const sql = querier(connect());
  const { pending, remoteOnly } = plan(sql);
  evidence.objects = objectState(sql);
  evidence.baseline = reportable(snapshot(sql));
  evidence.ready = {
    pendingIsOnlyThis: JSON.stringify(pending) === JSON.stringify([MIGRATION]),
    noRemoteOnly: target === "staging" || remoteOnly.length === 0,
    objectsAbsent: !Object.values(evidence.objects).some(Boolean)
  };
  if (target === "production") check(Object.values(evidence.ready).every(Boolean), "refusing: production is not in the expected state");
}

async function migrate() {
  const url = connect();
  const sql = querier(url);
  const { pending, remoteOnly } = plan(sql);
  check(JSON.stringify(pending) === JSON.stringify([MIGRATION]), `refusing: pending migrations are ${JSON.stringify(pending)}`);
  if (target === "production") check(remoteOnly.length === 0, `refusing: remote-only versions ${JSON.stringify(remoteOnly)}`);
  const before = snapshot(sql);
  const workRoot = mkdtempSync(join(tmpdir(), `mathnexa-campaign-${target}-`));
  try {
    cpSync(resolve("supabase"), join(workRoot, "supabase"), { recursive: true });
    // Staging may hold versions from branches that are not in this one; the CLI refuses to
    // push while the remote has a version the folder lacks, so each gets a placeholder that
    // is never run (its version is already recorded as applied). Production must have none.
    for (const { version, name } of remoteOnly) {
      writeFileSync(join(workRoot, "supabase", "migrations", `${version}_${String(name ?? "staging_only").replace(/[^a-z0-9_]/gi, "_")}.sql`), "-- Applied to staging by another branch; recorded here only so the history lines up.\n");
    }
    const dry = cli(["db", "push", "--db-url", url, "--include-all", "--dry-run"], workRoot);
    check(dry.ok, `dry-run-failed:${redact(dry.output).slice(-500)}`);
    evidence.dryRun = [...new Set([...dry.output.matchAll(/\b(20\d{12})_/g)].map((match) => match[1]))];
    check(evidence.dryRun.length === 1 && evidence.dryRun[0] === MIGRATION, `refusing: dry run would apply ${JSON.stringify(evidence.dryRun)}`);
    const pushed = cli(["db", "push", "--db-url", url, "--include-all"], workRoot);
    evidence.pushOutput = redact(pushed.output).split("\n").map((line) => line.trim()).filter((line) => /20261213|Applying|Finished|up to date|error/i.test(line)).slice(-8);
    check(pushed.ok, `push-failed:${redact(pushed.output).slice(-800)}`);
  } finally {
    rmSync(workRoot, { recursive: true, force: true });
  }
  const after = snapshot(sql);
  evidence.before = reportable(before);
  evidence.after = reportable(after);
  check(sql(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${MIGRATION}'`)[0].n === 1, "migration-version-not-recorded");
  check(after.history === before.history + 1 && after.history_digest === before.history_digest, "other-history-rows-changed");
  check(after.catalog === before.catalog, "catalog-changed");
  evidence.movedDuringRun = Object.keys(before).filter((key) => !["history", "history_digest"].includes(key) && before[key] !== after[key]);
  verifyObjects(sql);
}

async function verify() {
  const sql = querier(connect());
  evidence.objects = objectState(sql);
  check(Object.values(evidence.objects).every(Boolean), "objects-missing");
  verifyObjects(sql);
  const { pending } = plan(sql);
  check(!pending.includes(MIGRATION), "migration-still-pending");
}

const clients = () => {
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const base = `https://${ref}.supabase.co`;
  const server = createClient(base, required(secretKeyName, /^(sb_secret_|eyJ).{16,}/), options);
  const publishable = (process.env[publishableKeyName] ?? "").trim();
  if (publishable) secrets.push(publishable);
  return { server, browser: publishable ? createClient(base, publishable, options) : null };
};
const centralToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

async function browserRefused(browser, results) {
  const read = await Promise.all(TABLES.map((table) => browser.from(table).select("*").limit(1)));
  results.browserReadRefused = read.every((reply) => Boolean(reply.error) || (reply.data ?? []).length === 0);
  const calls = await Promise.all([
    browser.rpc("count_campaign_landing", { p_day: centralToday(), p_source: "facebook", p_campaign: "browser_check", p_content: "" }),
    browser.rpc("erase_campaign_attribution", { p_user_id: randomUUID() })
  ]);
  results.browserCallsRefused = calls.every((reply) => Boolean(reply.error));
}

async function smoke() {
  const sql = querier(connect());
  check(Object.values(objectState(sql)).every(Boolean), "objects-missing");
  const { server, browser } = clients();
  check(browser, "missing-or-malformed-SUPABASE_PUBLISHABLE_KEY");
  const run = randomBytes(4).toString("hex");
  const campaign = `smoke_${run}`;
  const results = {};
  let userId = null;
  try {
    const created = await server.auth.admin.createUser({ email: `campaign-smoke-${run}@example.invalid`, password: `${randomBytes(18).toString("base64url")}Aa1!`, email_confirm: true, user_metadata: { synthetic_run_id: run, purpose: "campaign-attribution-staging-smoke" } });
    check(!created.error && created.data.user, "synthetic-user-failed");
    userId = created.data.user.id;
    results.consumerAccount = sql(`select count(*)::int as n from public.consumer_accounts where user_id = '${userId}' and account_status = 'active'`)[0].n === 1;
    const store = (overrides = {}) => server.rpc("store_campaign_attribution", { p_user_id: userId, p_source: "facebook", p_medium: "social", p_campaign: campaign, p_content: "037-turnaround-multiplication", p_landed_at: new Date(Date.now() - 60_000).toISOString(), p_capture_point: "sign-up", ...overrides });
    results.firstStore = (await store()).data;
    results.laterStore = (await store({ p_source: "instagram", p_campaign: `${campaign}_later`, p_capture_point: "checkout" })).data;
    results.personalCampaign = (await store({ p_campaign: "jane@example.com" })).data;
    results.unknownAccount = (await store({ p_user_id: randomUUID() })).data;
    results.kept = sql(`select source_class, campaign, capture_point from public.social_campaign_attributions where user_id = '${userId}'`);
    const count = (overrides = {}) => server.rpc("count_campaign_landing", { p_day: centralToday(), p_source: "facebook", p_campaign: campaign, p_content: "037-turnaround-multiplication", ...overrides });
    results.counts = [(await count()).data, (await count()).data, (await count({ p_day: "2026-01-01" })).data, (await count({ p_campaign: "jane@example.com" })).data];
    results.landings = sql(`select landings from public.campaign_landing_counts where campaign = '${campaign}'`).map((row) => row.landings);
    await browserRefused(browser, results);
    results.erased = (await server.rpc("erase_campaign_attribution", { p_user_id: userId })).data;
    results.erasedAgain = (await server.rpc("erase_campaign_attribution", { p_user_id: userId })).data;
    check(results.consumerAccount && results.firstStore === "stored" && results.laterStore === "exists" && results.personalCampaign === "invalid" && results.unknownAccount === "ineligible", "store-rules-wrong");
    check(results.kept.length === 1 && results.kept[0].source_class === "facebook" && results.kept[0].capture_point === "sign-up", "first-campaign-not-kept");
    check(JSON.stringify(results.counts) === JSON.stringify(["counted", "counted", "invalid", "invalid"]) && JSON.stringify(results.landings) === JSON.stringify([2]), "count-rules-wrong");
    check(results.browserReadRefused && results.browserCallsRefused && results.erased === true && results.erasedAgain === false, "guards-wrong");
  } finally {
    results.deletedLandingRows = sql(`with gone as (delete from public.campaign_landing_counts where campaign like 'smoke\\_%' escape '\\' returning 1) select count(*)::int as n from gone`)[0].n;
    if (userId) {
      const deleted = await server.auth.admin.deleteUser(userId);
      results.syntheticUserDeleted = !deleted.error;
    }
    results.leftAfterCleanup = sql(`select
      (select count(*) from public.campaign_landing_counts where campaign like 'smoke\\_%' escape '\\')::int as landings,
      (select count(*) from public.social_campaign_attributions where campaign like 'smoke\\_%' escape '\\')::int as attributions,
      (select count(*) from auth.users where email like 'campaign-smoke-%@example.invalid')::int as users`)[0];
    evidence.smoke = results;
  }
  check(Object.values(results.leftAfterCleanup).every((value) => value === 0), "smoke-cleanup-incomplete");
}

// STAGING ONLY: removes what the smoke and browser review created. The service role
// may not delete these rows (by design), so this goes through the database
// connection, and only rows under the synthetic prefixes are touched.
async function clean() {
  const sql = querier(connect());
  const removed = sql(`with gone as (delete from public.campaign_landing_counts where campaign like 'review\\_%' escape '\\' or campaign like 'smoke\\_%' escape '\\' returning 1) select count(*)::int as n from gone`)[0].n;
  const left = sql(`select
    (select count(*) from public.campaign_landing_counts where campaign like 'review\\_%' escape '\\' or campaign like 'smoke\\_%' escape '\\')::int as landings,
    (select count(*) from public.social_campaign_attributions where campaign like 'review\\_%' escape '\\' or campaign like 'smoke\\_%' escape '\\')::int as attributions,
    (select count(*) from auth.users where email like 'campaign-review-%@example.invalid' or email like 'campaign-smoke-%@example.invalid')::int as users`)[0];
  evidence.clean = { removedLandingRows: removed, left };
  check(Object.values(left).every((value) => value === 0), "synthetic-rows-left");
}

async function checkStage() {
  const sql = querier(connect());
  check(Object.values(objectState(sql)).every(Boolean), "objects-missing");
  verifyObjects(sql);
  const before = evidence.rows;
  const { server, browser } = clients();
  const results = {};
  // Each of these is refused by the function before any insert, update or delete.
  results.invalidCapturePoint = (await server.rpc("store_campaign_attribution", { p_user_id: randomUUID(), p_source: "facebook", p_medium: null, p_campaign: "check", p_content: null, p_landed_at: new Date().toISOString(), p_capture_point: "homepage" })).data;
  results.oldDay = (await server.rpc("count_campaign_landing", { p_day: "2026-01-01", p_source: "facebook", p_campaign: "check", p_content: "" })).data;
  results.eraseUnknown = (await server.rpc("erase_campaign_attribution", { p_user_id: randomUUID() })).data;
  if (browser) await browserRefused(browser, results);
  else results.browserChecks = "skipped: no publishable key in the vault (privileges verified above)";
  const after = sql(`select (select count(*) from public.social_campaign_attributions)::int as attributions, (select count(*) from public.campaign_landing_counts)::int as landings`)[0];
  results.rowsUnchanged = after.attributions === before.attributions && after.landings === before.landings;
  evidence.check = results;
  check(results.invalidCapturePoint === "invalid" && results.oldDay === "invalid" && results.eraseUnknown === false && results.rowsUnchanged, "check-wrong");
  if (browser) check(results.browserReadRefused && results.browserCallsRefused, "browser-check-wrong");
}

const stages = { identify, migrate, verify, smoke, clean, check: checkStage };
try {
  check(stages[stage], `unknown-stage:${stage}`);
  await stages[stage]();
  evidence.finishedAt = new Date().toISOString();
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`PASS ${target} ${stage}`);
} catch (error) {
  evidence.error = redact(error instanceof Error ? error.message : String(error));
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`FAIL ${target} ${stage}`);
  process.exitCode = 1;
}
