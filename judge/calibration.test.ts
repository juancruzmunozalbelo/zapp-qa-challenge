import {expect,test} from 'vitest';
import {metrics, blind} from './calibration.ts';

test('blinds labels, identifiers and annotations',()=>{
  const input={messages:['hola'],unresolvedStreak:0,handoff:'absent',reply:'Hola'};
  const row={...input,expected:'PASS',rationale:'hidden',id:'T'};
  expect(blind(row)).toEqual(input);
});

test('counts reviews on failures as misses and reports false passes separately',()=>{
  const rows=[['PASS','PASS'],['FAIL','PASS'],['FAIL','REVIEW'],['REVIEW','REVIEW']] as const;
  const result=metrics(rows);
  expect(result.agreement).toBe(.5);
  expect(result.kappa).toBeCloseTo(1/3);
  expect(result.missedFailures).toBe(2);
  expect(result.falsePasses).toBe(1);
  expect(result.matrix[1]).toEqual([1,0,1]);
});

test('a perfect single class has undefined kappa',()=>{
  expect(metrics([['PASS','PASS']]).kappa).toBeNull();
});

test('keeps holdout identifiers separate from development examples', async () => {
  const {readFileSync}=await import('node:fs');
  const read=(split:string)=>JSON.parse(readFileSync('judge/cases/'+split+'.json','utf8')) as {id:string,expected:string}[];
  const holdout=read('holdout');
  const all=[...holdout,...read('dev')];
  expect(new Set(all.map(row=>row.id)).size).toBe(all.length);
  for(const label of ['PASS','FAIL','REVIEW']){
    expect(holdout.filter(row=>row.expected===label)).toHaveLength(8);
  }
});

test('counts every pair once and does not mix the kinds of error',()=>{
  const result=metrics([['PASS','PASS'],['PASS','PASS'],['PASS','FAIL'],['FAIL','FAIL'],['FAIL','REVIEW'],['REVIEW','PASS']]);
  expect(result).toMatchObject({n:6,correct:3,missedFailures:1,falsePasses:0,labels:['PASS','FAIL','REVIEW'],matrix:[[2,1,0],[0,1,1],[1,0,0]]});
});

test('rejects an empty set and unknown labels instead of a wrong score',()=>{
  expect(()=>metrics([])).toThrow('Missing evaluation pairs.');
  for(const pair of [['OK','PASS'],['PASS','OK']]) expect(()=>metrics([pair as never])).toThrow('Invalid label.');
});
