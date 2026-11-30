import test from 'node:test';
import assert from 'node:assert/strict';
import {aiProbeRequested} from './ai-probe.mjs';
import {dispatchPrivate} from './private-dispatch.mjs';
const env={MATHNEXA_AI_PROBE:'true',GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_ACTOR_ID:'302344764',GITHUB_REPOSITORY:'DesmondQuayson/math-word-hunt',GITHUB_REPOSITORY_ID:'1311657819',GITHUB_REPOSITORY_OWNER_ID:'302344764',GITHUB_REF:'refs/heads/main',GITHUB_WORKFLOW_REF:'DesmondQuayson/math-word-hunt/.github/workflows/mathnexa-seo.yml@refs/heads/main',GITHUB_RUN_ID:'123',GITHUB_SHA:'a'.repeat(40),MATHNEXA_PRIVATE_REPORTING_ENABLED:'true',MATHNEXA_PRIVATE_DISPATCH_TOKEN:'synthetic'};
test('one-shot input is default-off and strictly owner/manual/main only',()=>{
  assert.equal(aiProbeRequested({}),false);assert.equal(aiProbeRequested(env),true);
  for(const edit of [{GITHUB_EVENT_NAME:'schedule'},{GITHUB_ACTOR_ID:'1'},{GITHUB_REF:'refs/heads/other'},{GITHUB_ACTIONS:'false'}])assert.throws(()=>aiProbeRequested({...env,...edit}));
});
test('probe dispatch forwards only the exact manual parent and true one-shot flag',async()=>{
  let sent;const fetchImpl=async(url,opts)=>{
    if(url.includes('math-word-hunt'))return Response.json({workflow_id:432326706,head_branch:'main',head_sha:env.GITHUB_SHA,event:'workflow_dispatch',actor:{id:302344764},repository:{id:1311657819,private:false}});
    if(url.endsWith('mathnexa-private-reports'))return Response.json({full_name:'DesmondQuayson/mathnexa-private-reports',id:1476226720,private:true,owner:{id:302344764}});
    if(url.includes('/contents/'))return new Response('{}',{status:403});
    if(url.endsWith('/dispatches')){sent=JSON.parse(opts.body);return new Response(null,{status:204})}
    return Response.json({path:'.github/workflows/private-report.yml',state:'active'});
  };
  await dispatchPrivate({env,fetchImpl});assert.deepEqual(sent,{ref:'main',inputs:{mode:'scheduled',public_run_id:'123',ai_probe:'true'}});
});
