import {afterEach,expect,test,vi} from 'vitest';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const report=JSON.parse(readFileSync('judge/results/calibration-holdout.json','utf8'));
afterEach(()=>vi.unstubAllGlobals());

test('keeps scores outside the dashboard contract from blocking its metrics',async()=>{
  const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  const data=[{id:'1',name:'handoff',stringValue:'PASS'},{id:'2',name:'handoff-agreement',value:1},
    {id:'3',name:'Human review',stringValue:'PASS'},{id:'4',name:'quality',value:0.5}];
  vi.stubGlobal('fetch',async(url:string)=>Response.json(url.includes('/traces')
    ?{meta:{totalItems:1}}:{data,meta:{totalItems:4,totalPages:1}}));
  const path='./metrics.mjs';
  const {snapshot}=await import(path);
  expect(await snapshot({baseUrl:'http://localhost:3000',publicKey:'pk',secretKey:'sk'})).toMatchObject({traces:1,scores:4,
    breakdown:[{name:'handoff',values:{PASS:1}},{name:'handoff-agreement',values:{1:1}}]});
  expect(warn).toHaveBeenCalledWith('Left out of the dashboard: Human review, quality');
  warn.mockRestore();
});

// Run a deployment script in a copy of its flat server folder with a fake network.
function script(name:string,args:string[],fake:string,env:Record<string,string>,reports:Record<string,unknown>={}){
  const cwd=mkdtempSync(join(tmpdir(),'zapp-'));
  try{
    for(const file of ['sync.mjs','metrics.mjs','publish.mjs']) copyFileSync(resolve('deploy',file),join(cwd,file));
    copyFileSync(resolve('deploy/langfuse.ts'),join(cwd,'langfuse.ts'));
    writeFileSync(join(cwd,'package.json'),'{"type":"module"}');
    writeFileSync(join(cwd,'fake.mjs'),fake);
    mkdirSync(join(cwd,'reports'));
    for(const [file,data] of Object.entries(reports)) writeFileSync(join(cwd,'reports',file),typeof data==='string'?data:JSON.stringify(data));
    const {status,stdout,stderr}=spawnSync(process.execPath,['--import','./fake.mjs',name,...args],
      {cwd,env:{PATH:process.env.PATH,...env},encoding:'utf8',timeout:20000});
    const processed=existsSync(join(cwd,'processed'))?readFileSync(join(cwd,'processed'),'utf8'):'';
    return {status,stdout,stderr,processed};
  }finally{rmSync(cwd,{recursive:true,force:true})}
}
const keys={LANGFUSE_INIT_PROJECT_PUBLIC_KEY:'pk',LANGFUSE_INIT_PROJECT_SECRET_KEY:'sk',QA_URL:'http://relay',READ_KEY:'r',METRICS_KEY:'m'};

test('continues after a bad relay run, publishes metrics and exits with an error',()=>{
  const demo={generatedAt:report.generatedAt,mode:'offline',judgments:[],findings:[{id:'C1',turn:1,field:'fee',verdict:'MATCH'}]};
  const fake=`globalThis.fetch=async(url,init={})=>{
    const {pathname}=new URL(url);
    if(pathname==='/runs') return Response.json(['run-1-1','run-2-1']);
    if(pathname==='/run-1-1') return Response.json([{}]);
    if(pathname==='/run-2-1') return Response.json([${JSON.stringify(demo)}]);
    if(pathname==='/metrics'){console.log('PUT metrics');return new Response(null,{status:204});}
    if(pathname.endsWith('/ingestion')){
      const {batch}=JSON.parse(init.body);
      console.log(JSON.stringify(batch[0].body.metadata));
      return Response.json({successes:batch,errors:[]},{status:207});
    }
    return Response.json({data:[],meta:{totalItems:0,totalPages:0}});
  };`;
  const result=script('sync.mjs',[],fake,keys);
  expect(result.stderr).toContain('run-1-1 Missing report label.');
  expect(result.stdout).toContain('"relayRun":"run-2-1"');
  expect(result.stdout).toContain('"synthetic":true');
  expect(result.stdout).toContain('PUT metrics');
  expect(result.processed).toBe('run-2-1');
  expect(result.status).toBe(1);
});

test('shows the session ID of a file without a network call',()=>{
  const result=script('sync.mjs',['--check','reports/a.json'],"globalThis.fetch=()=>{throw Error('network')};",{}, {'a.json':report});
  expect(result.stdout).toBe('reports/a.json session 1f368081d530afed1721cc37cf04ecb7\n');
  expect(result.status).toBe(0);
});

test('publishes the source name of each report',()=>{
  const fake="globalThis.fetch=async(url,init)=>{console.log(JSON.parse(init.body).map(r=>r.source).join());return new Response(null,{status:201});};";
  const result=script('publish.mjs',[],fake,{GITHUB_RUN_ID:'1',GITHUB_RUN_ATTEMPT:'1',WRITE_KEY:'w'},
    {'offline.json':{mode:'offline'},'mutations.json':{mode:'offline'}});
  expect(result.stdout.trim()).toBe('offline,mutations');
});

const read=async(respond:(path:string,init:RequestInit)=>Response)=>{
  vi.stubGlobal('fetch',async(url:string,init:RequestInit)=>respond(url.replace('http://localhost:3000/api/public/',''),init));
  const path='./metrics.mjs';
  const {snapshot}=await import(path);
  return snapshot({baseUrl:'http://localhost:3000',publicKey:'pk',secretKey:'sk'});
};
const scorePage=(data:object[],totalItems:number,totalPages:number)=>Response.json({data,meta:{totalItems,totalPages}});
const pass=(id:string,change={})=>({id,name:'judge',stringValue:'PASS',...change});

test('adds the scores of every page',async()=>{
  const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  const long={name:'a'.repeat(64),stringValue:'A'.repeat(32)};
  const pages=[[pass('1'),pass('2',{stringValue:'NO_CLAIM'})],[pass('3'),pass('4',{name:'a',value:0,stringValue:undefined})],[pass('5',long)]];
  const paths:string[]=[];
  const result=await read((path,init)=>{
    expect(init).toMatchObject({redirect:'error',headers:{Authorization:'Basic '+btoa('pk:sk')}});
    expect(init.signal).toBeInstanceOf(AbortSignal);
    paths.push(path);
    const page=Number(new URLSearchParams(path.split('?')[1]).get('page'));
    // The total can change while the pages are read. The first page decides.
    return path.startsWith('traces')?scorePage([],7,7):scorePage(pages[page-1],page===1?5:9,3);
  });
  expect(result).toMatchObject({traces:7,scores:5,breakdown:[{name:'judge',values:{PASS:2,NO_CLAIM:1}},{name:'a',values:{0:1}},
    {name:long.name,values:{[long.stringValue]:1}}]});
  expect(Date.parse(result.updatedAt)).not.toBeNaN();
  expect(paths).toHaveLength(4);
  expect(paths.slice(1).every(path=>path.startsWith('scores?'))).toBe(true);
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

test('leaves out names and values that are not in the dashboard contract',async()=>{
  const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  const bad=[{name:''},{name:'a'.repeat(65)},{name:'judge2'},{name:'b',stringValue:'A'.repeat(33)},{name:'c',stringValue:'xPASS'},{name:'d',stringValue:''}];
  const data=[...bad.map((change,n)=>pass(String(n),change)),pass('8',{name:'mixed'}),pass('9',{name:'mixed',stringValue:'bad'})];
  expect(await read(()=>scorePage(data,data.length,1))).toMatchObject({scores:8,breakdown:[]});
  warn.mockRestore();
});

test('rejects an incomplete, repeated or failed read instead of a wrong total',async()=>{
  await expect(read(()=>scorePage([pass('1')],2,1))).rejects.toThrow('Incomplete score page.');
  await expect(read(()=>scorePage([pass('1')],1,2))).rejects.toThrow('Scores changed during pagination.');
  await expect(read(()=>Response.json({data:[],meta:{totalItems:0,totalPages:0}},{status:500}))).rejects.toThrow('Langfuse HTTP 500');
});

const offline={generatedAt:report.generatedAt,mode:'offline',judgments:[],findings:[{id:'C1',turn:1,field:'fee',verdict:'MATCH'}]};
// A fake relay and Langfuse. They print each accepted request and refuse a wrong method or credential.
const server=(runs:string[],failing='')=>`globalThis.fetch=async(url,init={})=>{
  const {pathname,port}=new URL(url);
  const method=init.method??'GET';
  const need=port==='3035'?'Basic '+btoa('pk:sk'):method==='PUT'?'Bearer m':'Bearer r';
  if(init.headers.Authorization!==need||init.redirect!=='error'||!init.signal) return new Response(null,{status:403});
  if(pathname===${JSON.stringify(failing)}) return Response.json([],{status:500});
  if(pathname.endsWith('/ingestion')){
    const {batch}=JSON.parse(init.body);
    console.log('INGEST '+batch[0].body.metadata.relayRun);
    return Response.json({successes:batch,errors:[]});
  }
  if(port==='3035') return Response.json({data:[],meta:{totalItems:0,totalPages:0}});
  if(method==='PUT'){ console.log('METRICS '+pathname+' '+init.headers['Content-Type']+' '+JSON.parse(init.body).scores); return new Response(null,{status:204}); }
  console.log('READ '+pathname);
  return Response.json(pathname==='/runs'?${JSON.stringify(runs)}:[${JSON.stringify(offline)}]);
};`;
const lines=(stdout:string)=>stdout.split('\n').filter(line=>/^(READ|INGEST|METRICS)/.test(line));

test('imports only new runs with a valid name and remembers the runs that still exist',()=>{
  const runs=['run-1-1','run-10-12','metrics','xrun-3-1','run-3-1x','run-3','run--1','run-3-'];
  const result=script('sync.mjs',[],server(runs),keys,{'../processed':'run-0-1\nrun-1-1'});
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  expect(lines(result.stdout)).toEqual(['READ /runs','READ /run-10-12','INGEST run-10-12','METRICS /metrics application/json 0']);
  expect(result.processed).toBe('run-1-1\nrun-10-12');
});

test.each(['/runs','/run-1-1','/api/public/ingestion','/api/public/scores','/metrics'])('exits with an error when %s fails',path=>{
  const result=script('sync.mjs',[],server(['run-1-1'],path),keys);
  expect(result.status).toBe(1);
  expect(result.processed).toBe(path==='/api/public/scores'||path==='/metrics'?'run-1-1':'');
});

test('uploads the named files only',()=>{
  const result=script('sync.mjs',['reports/a.json','reports/b.json'],server([]),keys,{'a.json':offline,'b.json':offline,'c.json':offline});
  expect(result.status).toBe(0);
  expect(lines(result.stdout)).toEqual(['INGEST undefined','INGEST undefined']);
});

test('one file is enough for an upload',()=>{
  expect(lines(script('sync.mjs',['reports/a.json'],server([]),keys,{'a.json':offline}).stdout)).toEqual(['INGEST undefined']);
});

const publish=(env:object,status=201,reports:Record<string,unknown>={'offline.json':{mode:'offline'}})=>script('publish.mjs',[],
  `globalThis.fetch=async(url,{method,redirect,signal,headers,body})=>{
    console.log(JSON.stringify({url,method,redirect,limit:signal instanceof AbortSignal,headers,body:JSON.parse(body)}));
    return new Response(null,{status:${status}});
  };`,{GITHUB_RUN_ID:'12',GITHUB_RUN_ATTEMPT:'3',WRITE_KEY:'w',...env},reports);

test('publishes the four known reports to the address of the run',()=>{
  const names=['offline','mutations','deepseek','calibration-holdout'];
  const result=publish({},201,Object.fromEntries([...names,'replay'].map(name=>[name+'.json',{mode:name}])));
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual({url:'https://zapp-qa-dashboard.juancruzmunozalbelo.workers.dev/run-12-3',method:'PUT',redirect:'error',
    limit:true,headers:{Authorization:'Bearer w','Content-Type':'application/json'},body:names.map(name=>({mode:name,source:name}))});
});

test('fails when the relay refuses the reports',()=>{
  expect(publish({},403).status).toBe(1);
});

test.each([{WRITE_KEY:''},{GITHUB_RUN_ID:''},{GITHUB_RUN_ID:'x12'},{GITHUB_RUN_ATTEMPT:'3/x'},{GITHUB_RUN_ATTEMPT:''}])('does not publish with the configuration %j',env=>{
  const result=publish(env);
  expect(result.status).toBe(1);
  expect(result.stdout).toBe('');
});
