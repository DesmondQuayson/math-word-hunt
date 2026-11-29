import test from 'node:test';
import assert from 'node:assert/strict';
import { SCOPES, validateGrant, validCallback, businessCoverage } from './google-oauth.mjs';

test('GSC and Analytics grants remain separate and reject broader scopes', () => {
  validateGrant('gsc', [SCOPES.gsc]); validateGrant('ga4', [SCOPES.ga4]);
  for (const scopes of [[], [SCOPES.gsc, SCOPES.ga4], ['https://www.googleapis.com/auth/webmasters']]) assert.throws(() => validateGrant('gsc', scopes), /UNEXPECTED/);
});
test('loopback callback requires exact path, state and a single code', () => {
  assert.equal(validCallback('/oauth2callback?state=expected&code=test', 'expected'), true);
  for (const url of ['/other?state=expected&code=test', '/oauth2callback?state=bad&code=test', '/oauth2callback?state=expected&state=expected&code=test', '/oauth2callback?state=expected&code=a&code=b']) assert.equal(validCallback(url, 'expected'), false);
});
test('new GA4 coverage and paid subscriptions do not become zero measurements', () => {
  const coverage = businessCoverage('2026-11-28');
  assert.equal(coverage.ga4Sessions.status, 'unavailable');
  assert.equal(coverage.paidSubscriptions.status, 'unavailable');
  assert.deepEqual(coverage.qaExcludedDates, ['2026-11-28']);
});
