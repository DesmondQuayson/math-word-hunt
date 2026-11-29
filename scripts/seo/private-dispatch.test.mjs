import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchPrivate } from './private-dispatch.mjs';

const env = { GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: 'DesmondQuayson/math-word-hunt', GITHUB_REPOSITORY_ID: '1311657819', GITHUB_REPOSITORY_OWNER_ID: '302344764', GITHUB_REF: 'refs/heads/main', GITHUB_WORKFLOW_REF: 'DesmondQuayson/math-word-hunt/.github/workflows/mathnexa-seo.yml@refs/heads/main', GITHUB_EVENT_NAME: 'schedule', GITHUB_RUN_ID: '123', GITHUB_SHA: 'a'.repeat(40), MATHNEXA_PRIVATE_REPORTING_ENABLED: 'true', MATHNEXA_PRIVATE_DISPATCH_TOKEN: 'test-only-synthetic' };
function fixture({ contentsReadable = false, privateRepo = true, dispatchStatus = 200, ack = { workflow_run_id: 987, run_url: 'https://api.github.com/repos/DesmondQuayson/mathnexa-private-reports/actions/runs/987', html_url: 'https://github.com/DesmondQuayson/mathnexa-private-reports/actions/runs/987' } } = {}) {
  const calls = [];
  return { calls, fetchImpl: async (url, options) => {
    calls.push({ url, options });
    if (url.includes('math-word-hunt')) return Response.json({ workflow_id: 432326706, head_branch: 'main', head_sha: env.GITHUB_SHA, event: 'schedule', repository: { id: 1311657819, private: false } });
    if (url.endsWith('mathnexa-private-reports')) return Response.json({ full_name: 'DesmondQuayson/mathnexa-private-reports', id: 1476226720, private: privateRepo, owner: { id: 302344764 } });
    if (url.includes('/contents/')) return contentsReadable ? Response.json({ content: 'must-not-escape' }) : Response.json({ message: 'unavailable' }, { status: 403 });
    if (url.endsWith('/dispatches')) return dispatchStatus === 204 ? new Response(null, { status: 204 }) : Response.json(ack, { status: dispatchStatus });
    return Response.json({ path: '.github/workflows/private-report.yml', state: 'active' });
  } };
}
test('dispatch sends only a public run ID to the fixed private main workflow', async () => {
  const f = fixture(); assert.deepEqual(await dispatchPrivate({ env, fetchImpl: f.fetchImpl }), { status: 'PRIVATE_REPORT_REQUEST_ACCEPTED' });
  assert.equal(f.calls[0].options.headers.Authorization, undefined);
  assert.ok(f.calls.slice(1).every(c => c.options.headers.Authorization === 'Bearer test-only-synthetic' && c.options.redirect === 'error'));
  assert.deepEqual(JSON.parse(f.calls.at(-1).options.body), { ref: 'main', inputs: { mode: 'scheduled', public_run_id: '123' } });
});
test('forks, another branch, disabled integration and missing credentials fail before network', async () => {
  for (const change of [{ GITHUB_REF: 'refs/heads/other' }, { GITHUB_EVENT_NAME: 'pull_request' }, { GITHUB_REPOSITORY_ID: '9' }, { MATHNEXA_PRIVATE_REPORTING_ENABLED: 'false' }, { MATHNEXA_PRIVATE_DISPATCH_TOKEN: '' }]) {
    const f = fixture(); await assert.rejects(dispatchPrivate({ env: { ...env, ...change }, fetchImpl: f.fetchImpl })); assert.equal(f.calls.length, 0);
  }
});
test('public destinations and credentials with private contents access never dispatch', async () => {
  for (const option of [{ privateRepo: false }, { contentsReadable: true }]) {
    const f = fixture(option); await assert.rejects(dispatchPrivate({ env, fetchImpl: f.fetchImpl })); assert.ok(f.calls.every(c => !c.url.endsWith('/dispatches')));
  }
});
test('current run-detail acknowledgements are validated without exposing private identifiers', async () => {
  for (const ack of [{}, { workflow_run_id: 0 }, { workflow_run_id: 987, run_url: 'https://untrusted.invalid/run', html_url: 'https://github.com/DesmondQuayson/mathnexa-private-reports/actions/runs/987' }]) {
    const f = fixture({ ack }); await assert.rejects(dispatchPrivate({ env, fetchImpl: f.fetchImpl }), /ACK_INVALID/);
  }
  const legacy = fixture({ dispatchStatus: 204 }); assert.deepEqual(await dispatchPrivate({ env, fetchImpl: legacy.fetchImpl }), { status: 'PRIVATE_REPORT_REQUEST_ACCEPTED' });
  const unexpected = fixture({ dispatchStatus: 202 }); await assert.rejects(dispatchPrivate({ env, fetchImpl: unexpected.fetchImpl }), /NOT_ACCEPTED/);
});
