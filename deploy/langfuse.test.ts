import {afterEach,expect,test,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {runId,upload} from './langfuse.ts';

const config={baseUrl:'http://localhost:3000/',publicKey:'pk',secretKey:'sk'};
const report=JSON.parse(readFileSync('judge/results/calibration-holdout.json','utf8'));
afterEach(()=>vi.unstubAllGlobals());

function capture(){
  const calls: Array<Array<{type:string,timestamp:string,body:Record<string,any>}>>=[];
  vi.stubGlobal('fetch',async (url:string,init:RequestInit)=>{
    expect(String(url)).toBe('http://localhost:3000/api/public/ingestion');
    const {batch}=JSON.parse(String(init.body));
    calls.push(batch);
    return Response.json({successes:batch.map(({id}:{id:string})=>({id,status:201})),errors:[]},{status:207});
  });
  return calls;
}

test('uploads one trace per paired case with stable entity IDs',async()=>{
  const calls=capture();
  expect(await upload(report,config)).toEqual({traces:24,observations:48,scores:120});
  await upload(report,config);
  const ids=calls.flat().map(e=>e.body.id);
  expect(new Set(ids).size).toBe(192);
  expect(calls.flat().map(e=>e.body.name)).toContain('handoff-agreement');
});

test('groups financial and semantic scores by turn',async()=>{
  const calls=capture();
  const row={id:'C1',turn:1};
  const demo={generatedAt:report.generatedAt, mode:'deepseek',findings:[
    {...row,field:'fee',verdict:'MISMATCH'}, {...row,field:'rate',verdict:'MATCH'}
  ],judgments:[{...row,verdict:'PASS',reason:'OK'}]};
  expect(await upload(demo,config)).toEqual({traces:1,observations:2,scores:3});
  expect(calls.flat().map(e=>e.body.value)).toContain('MISMATCH');
});

test('rejects invalid reports and insecure remote URLs before transmission',async()=>{
  const calls=capture();
  await expect(upload({},config)).rejects.toThrow();
  await expect(upload(report,{...config,baseUrl:'http://example.com'})).rejects.toThrow();
  expect(calls).toHaveLength(0);
});

test.each([207,403])('rejects batch errors without exposing response data (%d)',async status=>{
  vi.stubGlobal('fetch', async()=>Response.json({errors:['sensitive']},{status}));
  await expect(upload(report,config)).rejects.toThrow(/^Langfuse ingestion failed \(HTTP \d+\)\.$/);
});

test('keeps the entity IDs of the history that is already stored',async()=>{
  const calls=capture();
  await upload(report,config);
  const events=calls.flat();
  const trace=events.find(e=>e.type==='trace-create')!.body;
  const score=events.find(e=>e.type==='score-create')!.body;
  expect([runId(report),trace.sessionId,trace.id,score.id]).toEqual(['1f368081d530afed1721cc37cf04ecb7','1f368081d530afed1721cc37cf04ecb7','f6da2a025ab9a39db0e439b35b0664c5','e2b848d512a60e952a67b928d1545715']);
  expect(runId({...report,source:'calibration-holdout'})).toBe('1f368081d530afed1721cc37cf04ecb7');
});

test('dates scores with the report so that a later import replaces them',async()=>{
  const calls=capture();
  await upload(report,config);
  const dates=calls.flat().filter(e=>e.type==='score-create').map(e=>e.timestamp);
  expect(new Set(dates)).toEqual(new Set([report.generatedAt]));
});

test('separates both judges and records tokens, model and rubric hash',async()=>{
  const calls=capture();
  await upload(report,config,{relayRun:'run-1-1'});
  const events=calls.flat();
  const trace=events.find(e=>e.type==='trace-create')!.body;
  expect(trace.name).toBe('handoff-calibration');
  expect(trace.input).toEqual({id:'H01'});
  expect(trace.tags).toEqual(['synthetic','case:H01','split:holdout','judge:general','judge:handoff']);
  expect(trace.metadata).toMatchObject({synthetic:true,expected:'PASS',model:'deepseek-flash',
    split:'holdout',hashes:report.hashes,runId:runId(report),relayRun:'run-1-1'});
  const [general,handoff]=events.filter(e=>e.type==='generation-create').map(e=>e.body);
  expect(general).toMatchObject({name:'judge-general',traceId:trace.id,model:'deepseek-flash',
    startTime:report.generatedAt,endTime:report.generatedAt,
    usageDetails:{input:214,output:27,total:241},metadata:{synthetic:true,rubricHash:report.hashes.general}});
  expect(handoff).toMatchObject({name:'judge-handoff',usageDetails:{input:844,output:36,total:880},
    metadata:{rubricHash:report.hashes.handoff}});
  expect(JSON.stringify([general,handoff])).not.toContain('expected');
});

test('labels the validator and does not invent missing provenance',async()=>{
  const calls=capture();
  const demo={generatedAt:report.generatedAt,mode:'offline',source:'mutations',judgments:[],
    findings:[{id:'M1',turn:1,field:'fee',verdict:'MISMATCH',observed:'2.99',expected:'0'}]};
  await upload(demo,config);
  await upload(demo,config,{synthetic:true});
  const events=calls.flat();
  const [unknown,known]=events.filter(e=>e.type==='trace-create').map(e=>e.body);
  expect(unknown).toMatchObject({name:'offline-validation',tags:['case:M1','source:mutations','validator'],
    metadata:{synthetic:'not declared',model:'not used'}});
  expect(known).toMatchObject({tags:['synthetic','case:M1','source:mutations','validator'],metadata:{synthetic:true}});
  expect(events.find(e=>e.type==='span-create')!.body).toMatchObject({name:'financial-validator',output:demo.findings});
  expect(events.find(e=>e.type==='score-create')!.body.comment).toBe('Observed: 2.99. Expected: 0.');
});

test('rejects invalid token usage before transmission',async()=>{
  const calls=capture();
  const demo={generatedAt:report.generatedAt,mode:'deepseek',findings:[],
    judgments:[{id:'C1',turn:1,verdict:'PASS',reason:'OK',usage:{prompt_tokens:-1,completion_tokens:2}}]};
  await expect(upload(demo,config)).rejects.toThrow('Invalid token usage.');
  expect(calls).toHaveLength(0);
});

const turn={id:'C1',turn:1};
const demo=(change:object={})=>({generatedAt:report.generatedAt,mode:'deepseek',judgments:[],
  findings:[{...turn,field:'fee',verdict:'MISMATCH',observed:'2.99',expected:'0'}],...change});
const calibration=(change:object={},row:object={})=>({generatedAt:report.generatedAt,synthetic:true,split:'dev',
  results:[{...report.results[0],...row}],...change});

test('sends each event once, with the credentials and in small batches',async()=>{
  const requests:{init:RequestInit,batch:{id:string,timestamp:string}[]}[]=[];
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    const {batch}=JSON.parse(String(init.body));
    requests.push({init,batch});
    return Response.json({successes:batch,errors:[]},{status:207});
  });
  await upload(report,config);
  expect(requests[0].init).toMatchObject({method:'POST',redirect:'error',
    headers:{Authorization:'Basic '+btoa('pk:sk'),'Content-Type':'application/json'}});
  expect(requests[0].init.signal).toBeInstanceOf(AbortSignal);
  const events=requests.flatMap(item=>item.batch);
  expect(events).toHaveLength(192);
  expect(new Set(events.map(item=>item.id)).size).toBe(192);
  expect(events.every(item=>Number.isFinite(Date.parse(item.timestamp)))).toBe(true);
  expect(Math.min(...requests.map(item=>item.batch.length))).toBeGreaterThan(0);
  expect(Math.max(...requests.map(item=>item.batch.length))).toBeLessThan(100);
});

test('stores the complete evidence of one reviewed turn',async()=>{
  const calls=capture();
  const findings=[{...turn,field:'fee',verdict:'MISMATCH',observed:'2.99',expected:'0'},{...turn,field:'quote',verdict:'REJECTED_QUOTE',expected:'LIMIT'},
    {...turn,field:'amount',verdict:'UNVERIFIABLE',observed:'5',expected:null},{...turn,field:'none',verdict:'NO_CLAIM',observed:null,expected:null}];
  const judgment={...turn,verdict:'FAIL',reason:'Motivo.',usage:{prompt_tokens:0,completion_tokens:4}};
  expect(await upload(demo({findings,judgments:[judgment],source:'deepseek'}),config)).toEqual({traces:1,observations:2,scores:5});
  const events=calls.flat();
  const body=(type:string)=>events.filter(e=>e.type===type).map(e=>e.body);
  const [trace]=body('trace-create');
  expect(trace).toMatchObject({name:'conversation-review',timestamp:report.generatedAt,input:turn,output:[...findings,judgment],
    tags:['case:C1','source:deepseek','validator','judge:general'],
    metadata:{source:'deepseek',model:'not recorded',hashes:'not recorded',generatedAt:report.generatedAt}});
  expect(trace.metadata).not.toHaveProperty('split');
  expect(body('span-create')).toMatchObject([{name:'financial-validator',traceId:trace.id,input:turn,output:findings}]);
  expect(body('generation-create')).toMatchObject([{name:'judge-general',traceId:trace.id,input:turn,output:{verdict:'FAIL',reason:'Motivo.'},
    usageDetails:{input:0,output:4,total:4},metadata:{rubric:'general',rubricHash:'not recorded'}}]);
  const scores=body('score-create');
  expect(scores.map(({name,value,comment,dataType})=>[name,value,comment,dataType])).toEqual([
    ['financial-fee','MISMATCH','Observed: 2.99. Expected: 0.','CATEGORICAL'],
    ['financial-quote','REJECTED_QUOTE','Observed: none. Expected: LIMIT.','CATEGORICAL'],
    ['financial-amount','UNVERIFIABLE','Observed: 5. Expected: none.','CATEGORICAL'],
    ['financial-none','NO_CLAIM',undefined,'CATEGORICAL'],
    ['judge','FAIL','Motivo.','CATEGORICAL']]);
  expect(scores.every(item=>item.traceId===trace.id)).toBe(true);
});

test('keeps other turns and other conversations in separate traces',async()=>{
  capture();
  const finding=demo().findings[0];
  expect(await upload(demo({findings:[finding,{...finding,turn:2},{...finding,id:'C2'}]}),config)).toMatchObject({traces:3});
});

test('scores whether each judge agrees with the expected label',async()=>{
  const calls=capture();
  const row={id:'D1',expected:'FAIL',general:{verdict:'PASS',reason:'A'},handoff:{verdict:'FAIL',reason:'B'}};
  await upload(calibration({hashes:{general:'h'},results:[row]}),config);
  const events=calls.flat();
  expect(events.filter(e=>e.type==='score-create').map(({body})=>[body.name,body.value,body.comment,body.dataType])).toEqual([
    ['expected','FAIL',undefined,'CATEGORICAL'],['general','PASS','A','CATEGORICAL'],['general-agreement',0,undefined,'NUMERIC'],
    ['handoff','FAIL','B','CATEGORICAL'],['handoff-agreement',1,undefined,'NUMERIC']]);
  expect(events[0].body).toMatchObject({output:[row],tags:expect.arrayContaining(['split:dev'])});
  expect(events.filter(e=>e.type==='generation-create').map(({body})=>[body.input,body.metadata.rubricHash])).toEqual([[{id:'D1'},'h'],[{id:'D1'},'not recorded']]);
});

const finding=(change:object)=>demo({findings:[{...turn,field:'fee',verdict:'MATCH',...change}]});
const judged=(change:object)=>demo({judgments:[{...turn,verdict:'PASS',reason:'OK',...change}]});
test.each<[string,unknown]>([
  ['no report',null],['text report','report'],['report list',[report]],['invalid date',demo({generatedAt:'today'})],['unknown mode',demo({mode:'other'})],
  ['calibration that is not synthetic',calibration({synthetic:false})],['unknown split',calibration({split:'test'})],
  ['no findings list',demo({findings:undefined})],['empty finding',demo({findings:[null]})],['no evidence',demo({findings:[]})],
  ['text turn',finding({turn:'1'})],['fractional turn',finding({turn:1.5})],['turn zero',finding({turn:0})],['blank ID',finding({id:' '})],
  ['unknown financial verdict',finding({verdict:'OK'})],['no field',finding({field:undefined})],
  ['unknown judge verdict',judged({verdict:'OK'})],['no reason',judged({reason:undefined})],
  ['two judgments for one turn',demo({judgments:[1,2].map(()=>({...turn,verdict:'PASS',reason:'OK'}))})],
  ['fractional tokens',judged({usage:{prompt_tokens:1.5,completion_tokens:2}})],['no completion tokens',judged({usage:{prompt_tokens:1}})],
  ['duplicate calibration case',calibration({results:[report.results[0],report.results[0]]})],['unknown expected label',calibration({},{expected:'OK'})],
])('rejects a report with %s before transmission',async(_name,value)=>{
  const send=vi.fn();
  vi.stubGlobal('fetch',send);
  await expect(upload(value,config)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});

test.each(['http://example.com','ftp://localhost','https://user@example.com','https://:password@example.com','https://example.com/?a=1',
  'https://example.com/#a','http://localhost.example.com'])('does not send credentials to %s',async baseUrl=>{
  const send=vi.fn();
  vi.stubGlobal('fetch',send);
  await expect(upload(demo(),{...config,baseUrl})).rejects.toThrow('Use HTTPS or a local tunnel for Langfuse.');
  expect(send).not.toHaveBeenCalled();
});

test.each([['https://example.com','https://example.com/api/public/ingestion'],['https://example.com/a/b/','https://example.com/a/b/api/public/ingestion'],
  ['http://127.0.0.1:3035','http://127.0.0.1:3035/api/public/ingestion'],['http://[::1]:3035','http://[::1]:3035/api/public/ingestion']])('uploads to %s',async(baseUrl,expected)=>{
  const send=vi.fn(async(_url:string,init:RequestInit)=>Response.json({successes:JSON.parse(String(init.body)).batch,errors:[]}));
  vi.stubGlobal('fetch',send);
  await upload(demo(),{...config,baseUrl});
  expect(send.mock.calls[0][0]).toBe(expected);
});

test('fails when Langfuse does not confirm every event',async()=>{
  const sent=(size:number)=>Array.from({length:size},()=>({}));
  // The demo report has three events: one trace, one validator step and one score.
  for(const [body,status] of [[{successes:sent(3),errors:[]},500],[{successes:sent(2),errors:[]},207],[{successes:sent(3),errors:[{}]},207],
    [{successes:sent(3)},207],[{errors:[]},207],[null,207],['private',207]] as const){
    vi.stubGlobal('fetch',async()=>Response.json(body,{status}));
    await expect(upload(demo(),config)).rejects.toThrow('Langfuse ingestion failed (HTTP '+status+').');
  }
  vi.stubGlobal('fetch',async()=>new Response('private data',{status:200}));
  await expect(upload(demo(),config)).rejects.toThrow('Langfuse ingestion failed (HTTP 200).');
});
