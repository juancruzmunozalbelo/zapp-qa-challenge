import {existsSync,readFileSync} from 'node:fs';
const {GITHUB_RUN_ID,GITHUB_RUN_ATTEMPT,WRITE_KEY}=process.env;
if(!WRITE_KEY || ![GITHUB_RUN_ID,GITHUB_RUN_ATTEMPT].every(value=>/^\d+$/.test(value))) throw Error('Missing run configuration.');
const reports=['offline','mutations','deepseek','calibration-holdout']
  .filter(name=>existsSync('reports/'+name+'.json'))
  .map(name=>({...JSON.parse(readFileSync('reports/'+name+'.json','utf8')),source:name}));
const url='https://zapp-qa-dashboard.juancruzmunozalbelo.workers.dev/run-'+GITHUB_RUN_ID+'-'+GITHUB_RUN_ATTEMPT;
const response=await fetch(url,{method:'PUT',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+WRITE_KEY,'Content-Type':'application/json'},body:JSON.stringify(reports)});
if(!response.ok) throw Error('Report upload failed with HTTP '+response.status);
