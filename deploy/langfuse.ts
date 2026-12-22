import {createHash, randomUUID} from 'node:crypto';

type Config = {baseUrl:string; publicKey:string; secretKey:string};
type Row = Record<string,unknown>;
type Score = {name:string; value:string|number; comment?:string};
type Step = {key:string; type:'generation-create'|'span-create'; body:Row};
type Trace = {input:Row; expected?:string; tags:string[]; output:Row[]; steps:Step[]; scores:Score[]};
type Origin = {synthetic?:boolean; relayRun?:string};

const missing='not recorded';

function row(value:unknown):Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a report object.');
  return value as Row;
}

function label(value:unknown):string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing report label.');
  return value;
}

function items(value:unknown) {
  if (!Array.isArray(value)) throw new Error('Expected report rows.');
  return value.map(row);
}

function decision(value:unknown) {
  const verdict=label(value);
  if (!['PASS','FAIL','REVIEW'].includes(verdict)) throw new Error('Invalid judge verdict.');
  return verdict;
}

function generation(report:Row, rubric:string, input:Row, result:Row):Step {
  const {verdict,reason,usage}=result;
  const body:Row={name:'judge-'+rubric,input,output:{verdict,reason},
    metadata:{rubric,rubricHash:report.hashes==null ? missing : row(report.hashes)[rubric] ?? missing}};
  if (report.model!=null) body.model=label(report.model);
  if (usage!=null) {
    const {prompt_tokens:promptTokens,completion_tokens:completionTokens}=row(usage);
    const count=(n:unknown):n is number=>typeof n==='number' && Number.isSafeInteger(n) && n>=0;
    if (!count(promptTokens) || !count(completionTokens)) throw new Error('Invalid token usage.');
    body.usageDetails={input:promptTokens,output:completionTokens,total:promptTokens+completionTokens};
  }
  return {key:rubric,type:'generation-create',body};
}

function collect(report:Row) {
  const traces=new Map<string,Trace>();
  if (report.synthetic===true && ['dev','holdout'].includes(String(report.split))) {
    for (const item of items(report.results)) {
      const id=label(item.id);
      if (traces.has(id)) throw new Error('Duplicate calibration ID.');
      const expected=decision(item.expected);
      const scores:Score[]=[{name:'expected',value:expected}];
      const steps:Step[]=[];
      for (const name of ['general','handoff']) {
        const result=row(item[name]);
        const value=decision(result.verdict);
        steps.push(generation(report,name,{id},result));
        scores.push({name,value,comment:label(result.reason)}, {name:name+'-agreement',value:Number(value===expected)});
      }
      traces.set(id,{input:{id},expected,tags:['judge:general','judge:handoff'],output:[item],steps,scores});
    }
  } else {
    if (report.mode!=='offline' && report.mode!=='deepseek') throw new Error('Unknown report mode.');
    for (const key of ['findings','judgments']) {
      for (const item of items(report[key])) {
        const id=label(item.id);
        const turn=item.turn;
        if (typeof turn!=='number' || !Number.isSafeInteger(turn) || turn<1) throw new Error('Invalid report turn.');
        const identity=JSON.stringify([id,turn]);
        const trace:Trace=traces.get(identity) ?? {input:{id,turn},tags:[],output:[],steps:[],scores:[]};
        if (key==='findings') {
          const value=label(item.verdict);
          if (!['MISMATCH','MATCH','UNVERIFIABLE','NO_CLAIM','REJECTED_QUOTE'].includes(value)) throw new Error('Invalid financial verdict.');
          const score:Score={name:'financial-'+label(item.field),value};
          if (item.observed!=null || item.expected!=null) {
            score.comment='Observed: '+(item.observed ?? 'none')+'. Expected: '+(item.expected ?? 'none')+'.';
          }
          trace.scores.push(score);
          const step=trace.steps.find(({key})=>key==='validator');
          if (step) (step.body.output as Row[]).push(item);
          else {
            trace.steps.push({key:'validator',type:'span-create',body:{name:'financial-validator',input:{id,turn},output:[item]}});
            trace.tags.push('validator');
          }
        } else {
          if (trace.steps.some(({key})=>key==='general')) throw new Error('Duplicate judgment.');
          trace.steps.push(generation(report,'general',{id,turn},item));
          trace.tags.push('judge:general');
          trace.scores.push({name:'judge',value:decision(item.verdict),comment:label(item.reason)});
        }
        trace.output.push(item);
        traces.set(identity,trace);
      }
    }
  }
  if (!traces.size) throw new Error('Empty report.');
  return traces;
}

function hash(...parts:unknown[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32);
}

// Keep this hash stable. Every stored trace and score ID depends on it.
export function runId(value:unknown) {
  const {source,...content}=row(value);
  return hash(content);
}

export async function upload(value:unknown, config:Config, origin:Origin={}) {
  const report=row(value);
  const timestamp=label(report.generatedAt);
  if (!Number.isFinite(Date.parse(timestamp))) throw new Error('Invalid report date.');
  const traces=collect(report);
  const url=new URL(config.baseUrl);
  const loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash ||
      !(url.protocol==='https:' || (loopback && url.protocol==='http:'))) {
    throw new Error('Use HTTPS or a local tunnel for Langfuse.');
  }
  url.pathname=url.pathname.replace(/\/$/,'')+'/api/public/ingestion';
  const credentials=Buffer.from(label(config.publicKey)+':'+label(config.secretKey)).toString('base64');
  const run=runId(report);
  const calibration=report.mode==null;
  const name=calibration ? 'handoff-calibration' : report.mode==='offline' ? 'offline-validation' : 'conversation-review';
  const synthetic=report.synthetic===true || origin.synthetic===true;
  const source=report.source==null ? undefined : label(report.source);
  const provenance={synthetic:synthetic || 'not declared',runId:run,relayRun:origin.relayRun,source,
    split:calibration ? report.split : undefined};
  const events:Row[]=[];
  let observations=0;
  const now=new Date().toISOString();
  for (const [identity,trace] of traces) {
    const traceId=hash(run,identity);
    events.push({id:randomUUID(),timestamp:now,type:'trace-create',body:{
      id:traceId,name,sessionId:run,timestamp,input:trace.input,output:trace.output,
      tags:[...synthetic?['synthetic']:[],'case:'+trace.input.id,...calibration?['split:'+report.split]:[],
        ...source?['source:'+source]:[],...trace.tags],
      metadata:{...provenance,expected:trace.expected,model:report.model ?? (report.mode==='offline' ? 'not used' : missing),
        hashes:report.hashes ?? missing,generatedAt:timestamp}
    }});
    for (const {key,type,body} of trace.steps) {
      // The report has no call duration, so each step starts and ends at the report time.
      events.push({id:randomUUID(),timestamp:now,type,body:{
        ...body,id:hash(traceId,key),traceId,startTime:timestamp,endTime:timestamp,
        metadata:{...provenance,...body.metadata as Row}
      }});
      observations++;
    }
    trace.scores.forEach((score,index)=>{
      // Langfuse replaces a score only when ID, name and day match. The event time sets the day.
      events.push({id:randomUUID(),timestamp,type:'score-create',body:{
        id:hash(traceId,index),traceId,...score,dataType:typeof score.value==='number'?'NUMERIC':'CATEGORICAL'
      }});
    });
  }
  for (let i=0;i<events.length;i+=48) {
    const batch=events.slice(i,i+48);
    const response=await fetch(url.toString(),{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{Authorization:'Basic '+credentials,'Content-Type':'application/json'},
      body:JSON.stringify({batch})
    });
    const failed=new Error('Langfuse ingestion failed (HTTP '+response.status+').');
    if (!response.ok) throw failed;
    const result=await response.json().catch(()=>{throw failed;});
    if (!Array.isArray(result?.errors) || result.errors.length || !Array.isArray(result.successes) ||
        result.successes.length!==batch.length) throw failed;
  }
  return {traces:traces.size,observations,scores:events.length-traces.size-observations};
}
