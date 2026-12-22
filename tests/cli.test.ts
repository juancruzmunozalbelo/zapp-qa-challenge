import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, expect } from 'vitest';

const run = (arg: string, input = '') => spawnSync(process.execPath, ['src/cli.ts', arg], {
  encoding:'utf8', input, env:{...process.env, DEEPSEEK_API_KEY:''}
});

test('the strict validator detects the seeded defects in the eight cases', () => {
  const result = run('fixtures/conversations.json');
  expect(result.status).toBe(1);
  expect(JSON.parse(result.stdout).findings.map((f: {verdict:string})=>f.verdict)).toEqual([
    'REJECTED_QUOTE','UNVERIFIABLE','MISMATCH','MISMATCH','NO_CLAIM','NO_CLAIM','NO_CLAIM','NO_CLAIM','MATCH'
  ]);
});

test('stdin distinguishes invalid JSON, missing evidence and a matching reply', () => {
  const turn = {id:'T',turn:1,reply:'Comisión 0',quote:{status:'ok'}};
  expect(run('-', '{').status).toBe(2);
  expect(run('-', '[]').status).toBe(2);
  expect(run('-', JSON.stringify([turn])).status).toBe(1);
  expect(run('-', JSON.stringify([{...turn,quote:{status:'ok',fee:'0'}}])).status).toBe(0);
});

test('live mode rejects missing credentials without a network call', () => {
  const result=run('--deepseek');
  expect(result.status).toBe(2);
  expect(result.stderr).toContain('DEEPSEEK_API_KEY');
});

test('two synthetic mutations isolate the amount and the rate', () => {
  const result = run('fixtures/mutations.json');
  expect(result.status).toBe(1);
  expect(JSON.parse(result.stdout).findings.filter((f:{verdict:string})=>f.verdict==='MISMATCH'))
    .toMatchObject([{field:'amount',expected:'200',observed:'250'}, {field:'rate',expected:'7.65',observed:'7.56'}]);
});

test('the demo explains each case in Spanish, writes the report and exits 0', () => {
  const folder = mkdtempSync(join(tmpdir(), 'demo-'));
  try {
    const result = spawnSync(process.execPath, [resolve('src/cli.ts'), '--demo'], {cwd:folder, encoding:'utf8'});
    const text = result.stdout;
    const lines = text.split('\n');
    expect(result.status).toBe(0);
    expect(lines.every(line => line.length <= 100)).toBe(true);
    expect(text).toContain('Las 8 conversaciones del ejercicio');
    expect(text).toContain('No es el bot real');
    expect(lines.filter(line => /^C\d /.test(line)).map(line => line.slice(0, 14).trim())).toEqual([
      'C1  NO PASA', 'C2  NO PASA', 'C3  NO PASA', 'C4  REVISAR', 'C5  NO PASA', 'C6  NO PASA', 'C7  REVISAR', 'C8  PASA'
    ]);
    expect(text).toMatch(/«La comisión es de \$2\.99»\n +El backend: +comisión \$0\n +Por qué: +la comisión no coincide/);
    // Only the replies that we wrote carry the mark.
    expect(lines.filter(line => line.includes('» (reconstruido)')).map(line => line.slice(0, 2)))
      .toEqual(['C4', 'C5', 'C6', 'C7', 'C8']);
    expect(text).toContain('5 frenan la salida, 2 para revisar, 1 pasa');
    expect(text).toContain('Decisión: NO GO');
    expect(text).toContain('reports/offline.json');
    expect(text).not.toMatch(/null|undefined|FAIL|MISMATCH|NO_CLAIM/);
    const report = JSON.parse(readFileSync(join(folder, 'reports/offline.json'), 'utf8'));
    expect(Object.keys(report)).toEqual(['generatedAt', 'mode', 'findings', 'judgments']);
    expect(report.findings).toEqual(JSON.parse(run('fixtures/conversations.json').stdout).findings);
  } finally {
    rmSync(folder, {recursive:true});
  }
});
