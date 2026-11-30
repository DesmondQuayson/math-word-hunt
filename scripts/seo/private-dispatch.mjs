import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { aiProbeRequested } from './ai-probe.mjs';

const PUBLIC = 'DesmondQuayson/math-word-hunt';
const PRIVATE = 'DesmondQuayson/mathnexa-private-reports';

export async function dispatchPrivate({ env = process.env, fetchImpl = fetch } = {}) {
  const probe = aiProbeRequested(env);
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_REPOSITORY !== PUBLIC || env.GITHUB_REPOSITORY_ID !== '1311657819' || env.GITHUB_REPOSITORY_OWNER_ID !== '302344764' || env.GITHUB_REF !== 'refs/heads/main' || env.GITHUB_WORKFLOW_REF !== `${PUBLIC}/.github/workflows/mathnexa-seo.yml@refs/heads/main` || !['schedule', 'workflow_dispatch'].includes(env.GITHUB_EVENT_NAME) || !/^\d+$/.test(env.GITHUB_RUN_ID ?? '') || !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA ?? '')) throw new Error('TRUSTED_MAIN_COORDINATOR_REQUIRED');
  if (env.MATHNEXA_PRIVATE_REPORTING_ENABLED !== 'true') throw new Error('PRIVATE_DISPATCH_NOT_ENABLED');
  const token = env.MATHNEXA_PRIVATE_DISPATCH_TOKEN;
  if (!token) throw new Error('PRIVATE_DISPATCH_CREDENTIAL_REQUIRED');
  async function request(repository, path, { body, allowed = [] } = {}) {
    let r;
    try { r = await fetchImpl(`https://api.github.com/repos/${repository}${path}`, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(20_000),
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10', ...(repository === PRIVATE ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }); } catch { throw new Error('PRIVATE_DISPATCH_TRANSPORT_FAILED'); }
    if (!r.ok && !allowed.includes(r.status)) throw new Error(`PRIVATE_DISPATCH_HTTP_${r.status}`);
    const text = await r.text(); if (Buffer.byteLength(text) > 1024 * 1024) throw new Error('PRIVATE_DISPATCH_RESPONSE_LIMIT');
    let value; try { value = JSON.parse(text || '{}'); } catch { throw new Error('PRIVATE_DISPATCH_JSON_REQUIRED'); }
    return { status: r.status, value };
  }
  const parent = (await request(PUBLIC, `/actions/runs/${env.GITHUB_RUN_ID}`)).value;
  if (parent.workflow_id !== 432326706 || parent.head_branch !== 'main' || parent.head_sha !== env.GITHUB_SHA || parent.event !== env.GITHUB_EVENT_NAME || parent.repository?.id !== 1311657819 || parent.repository?.private !== false) throw new Error('PUBLIC_RUN_IDENTITY_MISMATCH');
  if(probe && parent.actor?.id !== 302344764)throw Error('OWNER_PROBE_PARENT_REQUIRED');
  const repo = (await request(PRIVATE, '')).value;
  if (repo.private !== true || repo.full_name !== PRIVATE || repo.id !== 1476226720 || repo.owner?.id !== 302344764) throw new Error('PRIVATE_DISPATCH_REPOSITORY_REQUIRED');
  // This known file exists. Actions-only credentials must not read its contents.
  // No private contents are printed even when an overbroad token returns 200.
  const contents = await request(PRIVATE, '/contents/README.md?ref=main', { allowed: [403, 404] });
  if (contents.status === 200) throw new Error('DISPATCH_CREDENTIAL_CONTENTS_ACCESS_FORBIDDEN');
  const workflow = (await request(PRIVATE, '/actions/workflows/private-report.yml')).value;
  if (workflow.path !== '.github/workflows/private-report.yml' || workflow.state !== 'active') throw new Error('FIXED_PRIVATE_WORKFLOW_REQUIRED');
  const sent = await request(PRIVATE, '/actions/workflows/private-report.yml/dispatches', { body: { ref: 'main', inputs: { mode: 'scheduled', public_run_id: env.GITHUB_RUN_ID, ...(probe ? {ai_probe:'true'} : {}) } } });
  // REST 2026-03-10 returns 200 with run details; older versions returned 204.
  // Validate those details but never print private run IDs or URLs publicly.
  if (sent.status === 200) {
    const id = sent.value.workflow_run_id;
    if (!Number.isSafeInteger(id) || id <= 0 || sent.value.run_url !== `https://api.github.com/repos/${PRIVATE}/actions/runs/${id}` || sent.value.html_url !== `https://github.com/${PRIVATE}/actions/runs/${id}`) throw new Error('PRIVATE_DISPATCH_ACK_INVALID');
  } else if (sent.status !== 204) throw new Error('PRIVATE_DISPATCH_NOT_ACCEPTED');
  return { status: 'PRIVATE_REPORT_REQUEST_ACCEPTED' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) dispatchPrivate().then(r => console.log(r.status)).catch(err => { console.error(/^[A-Z][A-Z0-9_]+$/.test(err.message) ? err.message : 'PRIVATE_DISPATCH_FAILED'); process.exitCode = 1; });
