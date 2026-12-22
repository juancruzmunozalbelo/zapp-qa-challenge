import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {blind, metrics} from './calibration.ts';
import {evaluate, rubric} from './judge.ts';

const split = process.argv[2];
if (split !== 'dev' && split !== 'holdout') throw new Error('Select dev or holdout.');
const key = process.env.DEEPSEEK_API_KEY;
if (!key) throw new Error('Set DEEPSEEK_API_KEY.');
const cases = JSON.parse(readFileSync('judge/cases/' + split + '.json', 'utf8'));
const prompt = readFileSync('judge/prompt.md', 'utf8');
const sha = (s:string) => createHash('sha256').update(s).digest('hex');
type Decision = Awaited<ReturnType<typeof evaluate>>;
const results: Array<{id:string, expected:Decision['verdict'], general:Decision, handoff:Decision}> = [];
for (const row of cases) {
  const evidence = blind(row);
  const [general, handoff] = await Promise.all([
    evaluate(rubric, evidence, key), evaluate(prompt, evidence, key)
  ]);
  results.push({id:row.id, expected:row.expected, general, handoff});
  console.log(row.id, row.expected, general.verdict, handoff.verdict);
}
function summarize(name:'general'|'handoff') {
  return {
    ...metrics(results.map(r => [r.expected, r[name].verdict])),
    inputTokens:results.reduce((sum,r)=>sum+(r[name].usage?.prompt_tokens ?? 0),0),
    outputTokens:results.reduce((sum,r)=>sum+(r[name].usage?.completion_tokens ?? 0),0)
  };
}
const summary = {general:summarize('general'), handoff:summarize('handoff')};
const report = {
  generatedAt:new Date().toISOString(), model:'deepseek-flash', split, synthetic:true,
  hashes:{general:sha(rubric), handoff:sha(prompt), dataset:sha(JSON.stringify(cases))},
  summary, results
};
mkdirSync('reports',{recursive:true});
writeFileSync('reports/calibration-'+split+'.json', JSON.stringify(report,null,2)+'\n');
console.log(summary);

// The holdout run must meet the targets of judge/README.md. The dev cases only adjust the prompt.
const {agreement,kappa,missedFailures} = summary.handoff;
if (split === 'holdout' && !(agreement >= 0.9 && (kappa ?? 0) >= 0.8 && missedFailures === 0)) {
  console.error('The handoff judge does not meet the targets.');
  process.exitCode = 1;
}
