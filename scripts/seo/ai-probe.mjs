// Manual-only test request. Does not enable recurring reservations or execution.
export function aiProbeRequested(env) {
  if (env.MATHNEXA_AI_PROBE !== 'true') return false;
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || env.GITHUB_ACTOR_ID !== '302344764' || env.GITHUB_REPOSITORY !== 'DesmondQuayson/math-word-hunt' || env.GITHUB_REPOSITORY_ID !== '1311657819' || env.GITHUB_REPOSITORY_OWNER_ID !== '302344764' || env.GITHUB_REF !== 'refs/heads/main' || env.GITHUB_WORKFLOW_REF !== 'DesmondQuayson/math-word-hunt/.github/workflows/mathnexa-seo.yml@refs/heads/main' || !/^\d+$/.test(env.GITHUB_RUN_ID ?? '')) throw Error('Owner manual main probe required');
  return true;
}
