import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {afterAll,expect,test} from 'vitest';
import {rubric} from './judge.ts';

const cwd=mkdtempSync(join(tmpdir(),'calibrate-'));
afterAll(()=>rmSync(cwd,{recursive:true}));
mkdirSync(join(cwd,'judge'));
for(const path of ['judge/cases','judge/prompt.md']) cpSync(path,join(cwd,path),{recursive:true});
// The fake general judge always gives PASS and the fake handoff judge always gives FAIL. Only the first one reports tokens.
writeFileSync(join(cwd,'fake.mjs'),`import {appendFileSync} from 'node:fs';
globalThis.fetch=async(url,init)=>{
  const [system,user]=JSON.parse(init.body).messages;
  appendFileSync('calls',init.headers.Authorization+' '+user.content+'\\n');
  const general=system.content.startsWith('Evaluate the bot reply');
  const content=JSON.stringify({verdict:general?'PASS':'FAIL',reason:'Motivo.'});
  return Response.json({choices:[{finish_reason:'stop',message:{content}}],...general?{usage:{prompt_tokens:10,completion_tokens:3}}:{}});
};`);
const run=(args:string[],key='test-key')=>spawnSync(process.execPath,['--import','./fake.mjs',resolve('judge/calibrate.ts'),...args],
  {cwd,encoding:'utf8',env:{...process.env,DEEPSEEK_API_KEY:key}});

test.each([[[],'test-key'],[['other'],'test-key'],[['dev'],'']])('stops before any call for the arguments %j and the key "%s"',(args,key)=>{
  expect(run(args,key).status).not.toBe(0);
  expect(existsSync(join(cwd,'calls'))).toBe(false);
});

// The fake judge misses the targets, so only the holdout run ends with an error.
test.each([['dev',0],['holdout',1]] as const)('compares both judges on the %s cases without showing them the answer',(split,status)=>{
  rmSync(join(cwd,'calls'),{force:true});
  expect(run([split]).status).toBe(status);
  const source=readFileSync('judge/cases/'+split+'.json','utf8');
  const cases=JSON.parse(source) as {id:string,expected:string,messages:string[]}[];
  const calls=readFileSync(join(cwd,'calls'),'utf8').trim().split('\n');
  expect(calls).toHaveLength(2*cases.length);
  for(const call of calls) expect(call).toMatch(/^Bearer test-key \{"messages":(?!.*"(?:expected|id)":)/);

  const report=JSON.parse(readFileSync(join(cwd,'reports/calibration-'+split+'.json'),'utf8'));
  const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
  expect(Date.parse(report.generatedAt)).not.toBeNaN();
  expect(report).toMatchObject({split,synthetic:true,model:'deepseek-flash',
    hashes:{general:sha(rubric),handoff:sha(readFileSync('judge/prompt.md','utf8')),dataset:sha(JSON.stringify(cases))}});
  expect(report.results).toEqual(cases.map(({id,expected})=>({id,expected,
    general:{verdict:'PASS',reason:'Motivo.',usage:{prompt_tokens:10,completion_tokens:3}},handoff:{verdict:'FAIL',reason:'Motivo.'}})));
  const count=(label:string)=>cases.filter(row=>row.expected===label).length;
  expect(report.summary.general).toMatchObject({n:cases.length,correct:count('PASS'),falsePasses:count('FAIL'),
    inputTokens:10*cases.length,outputTokens:3*cases.length});
  expect(report.summary.handoff).toMatchObject({correct:count('FAIL'),falsePasses:0,inputTokens:0,outputTokens:0});
});
