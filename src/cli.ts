import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { caseLines, VERDICTS } from './print.ts';
import { replay } from './replay.ts';
import { validate } from './validator.ts';
import { judge } from '../judge/judge.ts';

async function run(arg: string | undefined) {
  if (!arg || process.argv.length !== 3) throw new Error('Supply one JSON path, -, --demo or --deepseek.');
  const live = arg === '--deepseek';
  const demo = live || arg === '--demo';
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (live && !key) throw new Error('Set DEEPSEEK_API_KEY to run the DeepSeek evaluation.');
  const source = demo ? new URL('../fixtures/conversations.json', import.meta.url) : arg === '-' ? 0 : arg;
  const raw = readFileSync(source, 'utf8');
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON. Supply a JSON array of conversation turns.');
  }
  if (!Array.isArray(input) || !input.length) throw new Error('Supply at least one conversation turn.');
  const findings = validate(input);
  const judgments = [];
  if (live && key) {
    for (const turn of input) {
      const decision = await judge(turn, key);
      judgments.push({id:turn.id, turn:turn.turn, ...decision});
    }
  }
  const report = JSON.stringify({
    generatedAt:new Date().toISOString(), mode:live ? 'deepseek' : 'offline',
    findings, judgments
  }, null, 2) + '\n';
  if (demo) {
    const path = live ? 'reports/deepseek.json' : 'reports/offline.json';
    mkdirSync('reports', {recursive:true});
    writeFileSync(path, report);
    // The report holds the money checks. The replay covers every rule, so it gives the verdict of each case.
    const scenarios = readFileSync(new URL('../fixtures/scenarios.json', import.meta.url), 'utf8');
    console.log(caseLines(replay(JSON.parse(scenarios)), 'del ejercicio').join('\n'));
    if (live) console.log('\nOpinión del modelo DeepSeek (no cambia la decisión):');
    for (const j of judgments) console.log(j.id + '  ' + VERDICTS[j.verdict]);
    console.log(`Detalle:  ${path} (control de montos${live ? ' y modelo' : ''}); todas las reglas: npm run replay`);
    return 0;
  }
  process.stdout.write(report);
  return findings.some(f => !['NO_CLAIM', 'MATCH'].includes(f.verdict)) ? 1 : 0;
}

try {
  process.exitCode = await run(process.argv[2]);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Evaluation failed.');
  process.exitCode = 2;
}
