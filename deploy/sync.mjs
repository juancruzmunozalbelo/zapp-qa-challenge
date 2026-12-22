import {snapshot} from './metrics.mjs';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {runId,upload} from './langfuse.ts';
const config={baseUrl:'http://127.0.0.1:3035',publicKey:process.env.LANGFUSE_INIT_PROJECT_PUBLIC_KEY,secretKey:process.env.LANGFUSE_INIT_PROJECT_SECRET_KEY};
async function read(path){
  const response=await fetch(process.env.QA_URL+'/'+path,{headers:{Authorization:'Bearer '+process.env.READ_KEY},redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('Report service HTTP '+response.status);
  return response.json();
}
if(process.argv[2]==='--check'){
  for(const file of process.argv.slice(3)) console.log(file,'session',runId(JSON.parse(readFileSync(file))));
}else if(process.argv.length>2){
  for(const file of process.argv.slice(2)) console.log(file,await upload(JSON.parse(readFileSync(file)),config));
}else{
  const done = new Set(existsSync('processed') ? readFileSync('processed','utf8').split('\n') : []);
  const runs = await read('runs');
  for(const name of runs){
    if(done.has(name)||!/^run-[0-9]+-[0-9]+$/.test(name))continue;
    try{
      // The workflow sends only synthetic fixtures to this relay.
      for(const report of await read(name)) console.log(name,await upload(report,config,{synthetic:true,relayRun:name}));
      done.add(name);
      writeFileSync('processed',runs.filter(n=>done.has(n)).join('\n'));
    }catch(error){
      // Keep the run pending. Stable IDs make the next attempt safe.
      console.error(name,error.message);
      process.exitCode=1;
    }
  }
  const metrics = await snapshot(config);
  const response = await fetch(process.env.QA_URL+'/metrics',{
    method:'PUT',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+process.env.METRICS_KEY,'Content-Type':'application/json'},
    body:JSON.stringify(metrics)
  });
  if (!response.ok) throw Error('Metrics HTTP '+response.status);
  console.log('Published metrics',metrics.traces,metrics.scores);
}
