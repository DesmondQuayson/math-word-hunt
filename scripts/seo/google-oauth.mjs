import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { assertPrivateDestination, collect, googleRead } from './google-readonly.mjs';

export const SCOPES = Object.freeze({
  gsc: 'https://www.googleapis.com/auth/webmasters.readonly',
  ga4: 'https://www.googleapis.com/auth/analytics.readonly',
});
const vault = fileURLToPath(new URL('./google-private-vault.ps1', import.meta.url));
export function validateGrant(kind, scopes) {
  if (!SCOPES[kind] || !Array.isArray(scopes) || !scopes.length || scopes.some(s => s !== SCOPES[kind])) throw new Error('UNEXPECTED_OAUTH_SCOPE');
}
export function validCallback(requestUrl, expectedState) {
  try {
  const u = new URL(requestUrl, 'http://127.0.0.1');
  const got = Buffer.from(u.searchParams.get('state') ?? '');
  const wanted = Buffer.from(expectedState);
  return u.origin === 'http://127.0.0.1' && u.pathname === '/oauth2callback' && u.searchParams.getAll('state').length === 1 &&
    u.searchParams.getAll('code').length === 1 && !!u.searchParams.get('code') && got.length === wanted.length && timingSafeEqual(got, wanted);
  } catch { return false; }
}
export function businessCoverage(today) {
  return {
    qaExcludedDates: ['2026-11-28'], firstEligibleChicagoDate: '2026-11-29',
    ga4Sessions: { status: today <= '2026-11-29' ? 'unavailable' : 'pending-processed-data-verification', reason: 'New tracking; no preceding GA4 baseline. Exclude QA dates and check processing before reporting.' },
    paidSubscriptions: { status: 'unavailable', reason: 'No authoritative private aggregate billing source connected; a pageview/session is not payment.' },
    gscClicks: { status: 'pending-api', timeZone: 'America/Los_Angeles', reason: 'Use final-data comparison separately from GA4 sessions.' },
  };
}
function dpapi(mode, input = '', root) {
  if (process.platform !== 'win32') throw new Error('WINDOWS_PRIVATE_VAULT_REQUIRED');
  const result = spawnSync('pwsh.exe', ['-NoProfile', '-NonInteractive', '-File', vault, '-Mode', mode, ...(root ? ['-Root', root] : [])], { input, encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0) throw new Error('PRIVATE_VAULT_FAILED');
  return result.stdout.trim();
}
async function save(root, filename, value) {
  const target = join(root, filename);
  const temporary = `${target}.${process.pid}.${randomBytes(5).toString('hex')}.tmp`;
  await writeFile(temporary, typeof value === 'string' ? value : JSON.stringify(value, null, 2), { flag: 'wx', mode: 0o600 });
  await rename(temporary, target);
}
async function loadClient(root) {
  const protectedFile = join(root, 'google-client.dpapi');
  if (existsSync(protectedFile)) return JSON.parse(dpapi('Unprotect', await readFile(protectedFile, 'utf8')));
  const raw = JSON.parse(await readFile(join(root, 'google-client.json'), 'utf8'));
  const c = raw.installed;
  if (!c || !/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(c.client_id ?? '') || !c.client_secret ||
    c.auth_uri !== 'https://accounts.google.com/o/oauth2/auth' || c.token_uri !== 'https://oauth2.googleapis.com/token') throw new Error('DESKTOP_GOOGLE_CLIENT_REQUIRED');
  await save(root, 'google-client.dpapi', dpapi('Protect', JSON.stringify(c)));
  return c;
}
function authLibrary(root) {
  const require = createRequire(join(root, 'tools', 'package.json'));
  if (require('google-auth-library/package.json').version !== '11.3.4') throw new Error('PINNED_GOOGLE_LIBRARY_REQUIRED');
  return require('google-auth-library');
}
async function verifyAndReport(root, kind, OAuth2Client) {
  const c = await loadClient(root);
  const stored = JSON.parse(dpapi('Unprotect', await readFile(join(root, `${kind}-tokens.dpapi`), 'utf8')));
  if (!stored.refresh_token) throw new Error('OFFLINE_REFRESH_TOKEN_REQUIRED');
  // Fresh client receives ONLY the refresh token: a real refresh exchange, without
  // replaying a cached access token, changing clocks, or obtaining new consent.
  const client = new OAuth2Client({ clientId: c.client_id, clientSecret: c.client_secret });
  client.setCredentials({ refresh_token: stored.refresh_token });
  const result = await client.getAccessToken();
  if (!result.token) throw new Error('REFRESH_EXCHANGE_FAILED');
  const info = await client.getTokenInfo(result.token);
  validateGrant(kind, info.scopes);
  await save(root, `${kind}-tokens.dpapi`, dpapi('Protect', JSON.stringify({ ...stored, ...client.credentials })));
  await save(root, `${kind}-connection-status.json`, { observedAt: new Date().toISOString(), refreshOnlyExchangeVerified: true, scopes: info.scopes, apiAccessVerified: false, hostedExecutionVerified: false, sevenDayTestingExpiryRisk: true });
  const read = (url, body) => googleRead(url, result.token, body);
  let evidence;
  if (kind === 'gsc') {
    const discovery = await collect({ mode: 'gsc-discover' }, read);
    const site = discovery.sources[0].data.siteEntry?.find(s => s.siteUrl === 'sc-domain:mathnexa.com');
    if (!site || !['siteOwner', 'siteFullUser', 'siteRestrictedUser'].includes(site.permissionLevel)) throw new Error('MATHNEXA_GSC_ACCESS_REQUIRED');
    evidence = { discovery, baseline: await collect({ mode: 'gsc-baseline', site: site.siteUrl, endDate: '2026-11-24', days: 28 }, read), weekly: await collect({ mode: 'gsc-baseline', site: site.siteUrl, endDate: '2026-11-24', days: 7 }, read) };
  } else {
    const privateSelection = JSON.parse(await readFile(join(root, 'report-selection.json'), 'utf8'));
    if (!/^\d+$/.test(privateSelection.ga4Property ?? '')) throw new Error('VERIFIED_PROPERTY_SELECTION_REQUIRED');
    const property = await read(`https://analyticsadmin.googleapis.com/v1beta/properties/${privateSelection.ga4Property}`);
    const streams = await read(`https://analyticsadmin.googleapis.com/v1beta/properties/${privateSelection.ga4Property}/dataStreams`);
    if (property.timeZone !== 'America/Chicago' || property.currencyCode !== 'USD' ||
      !streams.dataStreams?.some(s => { try { const uri = new URL(s.webStreamData?.defaultUri); return uri.origin === 'https://mathnexa.com' && uri.pathname === '/' && !uri.search && !uri.hash && s.webStreamData?.measurementId === privateSelection.measurementId; } catch { return false; } })) throw new Error('MATHNEXA_STREAM_NOT_VERIFIED');
    const apiProbe = await read(`https://analyticsdata.googleapis.com/v1beta/properties/${privateSelection.ga4Property}:runReport`, {
      dateRanges: [{ startDate: '2026-11-27', endDate: '2026-11-27' }], dimensions: [{ name: 'date' }],
      metrics: [{ name: 'sessions' }], dimensionFilter: { filter: { fieldName: 'hostName', stringFilter: { matchType: 'EXACT', value: 'mathnexa.com' } } }, limit: '10',
    });
    evidence = { property, streams, apiProbe, apiProbeOnly: 'Pre-instrumentation date; verifies API access only. No business baseline or zero-history claim.', reportStatus: 'unavailable-no-complete-post-QA-day' };
  }
  const observedAt = new Date().toISOString();
  await save(root, `${kind}-private-report-${Date.now()}.json`, { observedAt, ...evidence });
  await save(root, `${kind}-connection-status.json`, { observedAt, refreshOnlyExchangeVerified: true, scopes: info.scopes, apiAccessVerified: true, accessTokenExpiry: info.expiry_date, hostedExecutionVerified: false, sevenDayTestingExpiryRisk: true });
  console.log(`${kind.toUpperCase()}_REFRESH_AND_PRIVATE_API_REPORT_VERIFIED`);
}
async function main() {
  const a = process.argv.slice(2);
  if (a.length % 2) throw new Error('EXPECTED_NAMED_ARGUMENT_PAIRS');
  const opts = Object.fromEntries(Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i].replace(/^--/, ''), a[2 * i + 1]]));
  const root = assertPrivateDestination(opts.private);
  if (!existsSync(root) || dpapi('Check', '', root) !== 'OK') throw new Error('PRIVATE_ACL_REQUIRED');
  const { OAuth2Client } = authLibrary(root);
  if (opts.mode === 'storage-check') {
    const canary = randomBytes(32).toString('hex');
    if (dpapi('Unprotect', dpapi('Protect', canary)) !== canary) throw new Error('PRIVATE_VAULT_FAILED');
    await save(root, 'storage-check.json', { checkedAt: new Date().toISOString(), aclVerified: true, dpapiRoundTripVerified: true, hostedStorageVerified: false });
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    await save(root, 'baseline-preparation.json', { preparedAt: new Date().toISOString(), ...businessCoverage(today) });
    console.log('PRIVATE_ACL_AND_DPAPI_VERIFIED'); return;
  }
  const kind = opts.source;
  if (!SCOPES[kind]) throw new Error('EXPLICIT_READONLY_SOURCE_REQUIRED');
  if (opts.mode === 'verify') return verifyAndReport(root, kind, OAuth2Client);
  if (opts.mode !== 'authorize') throw new Error('INVALID_MODE');
  if (!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(opts['client-id'] ?? '')) throw new Error('DESKTOP_GOOGLE_CLIENT_REQUIRED');
  const state = randomBytes(32).toString('base64url');
  const waiting = new OAuth2Client({ clientId: opts['client-id'] });
  const pkce = await waiting.generateCodeVerifierAsync();
  const server = createServer();
  await new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); });
  // Snapshot the bound host: address() becomes null after close, while queued
  // keep-alive/favicon requests may still reach this handler.
  const callbackHost = `127.0.0.1:${server.address().port}`;
  const redirectUri = `http://${callbackHost}/oauth2callback`;
  const url = waiting.generateAuthUrl({ redirect_uri: redirectUri, scope: [SCOPES[kind]], access_type: 'offline', prompt: 'consent', include_granted_scopes: false, state, code_challenge: pkce.codeChallenge, code_challenge_method: 'S256' });
  await save(root, `${kind}-authorization-request.json`, { url, expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(), source: kind });
  console.log(`OWNER_${kind.toUpperCase()}_CONSENT_REQUIRED http://${callbackHost}/start`);
  let used = false;
  let finished = false;
  let completionOk = false;
  let completionTimeout;
  const timeout = setTimeout(() => { server.close(); console.error('AUTHORIZATION_WINDOW_EXPIRED'); process.exitCode = 1; }, 30 * 60_000);
  server.on('request', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method === 'GET' && req.headers.host === callbackHost && req.url === '/complete' && finished) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(completionOk ? 'Read-only authorization and private verification completed. Return control to Codex.' : 'Private verification incomplete. Return control to Codex; do not paste credentials.');
      clearTimeout(completionTimeout); server.close(); return;
    }
    if (req.method === 'GET' && req.headers.host === callbackHost && req.url === '/start' && !used) { res.writeHead(302, { Location: url }); res.end(); return; }
    if (req.method !== 'GET' || req.headers.host !== callbackHost || used || !validCallback(req.url, state)) { res.writeHead(400);res.end('Invalid authorization callback.');return; }
    used = true; clearTimeout(timeout);
    try {
      const c = await loadClient(root);
      if (c.client_id !== opts['client-id']) throw new Error('GOOGLE_CLIENT_MISMATCH');
      const client = new OAuth2Client({ clientId: c.client_id, clientSecret: c.client_secret, redirectUri });
      const result = await client.getToken({ code: new URL(req.url, redirectUri).searchParams.get('code'), codeVerifier: pkce.codeVerifier, redirect_uri: redirectUri });
      if (!result.tokens.refresh_token) throw new Error('OFFLINE_REFRESH_TOKEN_REQUIRED');
      const info = await client.getTokenInfo(result.tokens.access_token);
      validateGrant(kind, info.scopes);
      await save(root, `${kind}-tokens.dpapi`, dpapi('Protect', JSON.stringify(result.tokens)));
      await verifyAndReport(root, kind, OAuth2Client);
      completionOk = true;
    } catch (error) {
      await save(root, `${kind}-connection-error.json`, { observedAt: new Date().toISOString(), errorCode: /^[A-Z_0-9]+$/.test(error.message ?? '') ? error.message : 'PRIVATE_AUTHORIZATION_OR_VERIFICATION_FAILED' });
      console.error('PRIVATE_AUTHORIZATION_OR_VERIFICATION_FAILED'); process.exitCode = 1;
    } finally {
      finished = true;
      // Keep one-time OAuth codes out of the completed tab's address/title.
      res.writeHead(303, { Location: '/complete' }); res.end();
      completionTimeout = setTimeout(() => server.close(), 30_000);
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch(error => { console.error(/^[A-Z_0-9]+$/.test(error.message ?? '') ? error.message : 'PRIVATE_GOOGLE_SETUP_FAILED'); process.exitCode = 1; });
