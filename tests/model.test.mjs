import test from 'node:test';
import assert from 'node:assert/strict';
import {optionsFor, formatCell, previousDates} from '../web/model.mjs';
test('additional areas can be selected; fabricated keys fall back',()=>{
  assert.equal(optionsFor({one:{},two:{},added:{}},'added','two'),'added');
  assert.equal(optionsFor({one:{},two:{}},'toString','two'),'two');
});
test('withheld, publishable zero and caution are distinguishable',()=>{
  assert.equal(formatCell([null,'F'],'%'),'Unavailable [F]');
  assert.equal(formatCell([0,'E'],'%'),'0.0% [E]');
  assert.equal(formatCell([27.1,'A'],'$/hour'),'CA$27.10/h [A]');
});
test('seasonal comparisons select the same month or quarter',()=>{
  assert.deepEqual(previousDates({'2026-04':1,'2026-01':1,'2025-04':1},'2026-04',true),['2025-04']);
});

import {wageRegion,wageLink,surveyPair} from '../web/model.mjs';
test('Labour links use geographic identities and preserve order, not table positions',()=>{
  const halifax={dguid:'2021S05001250'}, bc={dguid:'2021S05005920'};
  const params=new URLSearchParams({region:'ER1250',other:'ER5920'});
  assert.deepEqual(surveyPair({changed:bc,new:halifax},params),['new','changed']);
  assert.equal(surveyPair({a:bc,b:halifax,c:halifax},params),null);
  assert.equal(surveyPair({a:{dguid:''},b:bc},params),null);
  assert.equal(wageLink([halifax,bc],'31301'),'https://coolcode.ca/wagewindow/?via=vacancywindow&region=ER1250&other=ER5920&noc=31301#wage-compare');
  assert.equal(wageLink([halifax,{dguid:''}],'31301'),null);
  assert.equal(wageLink([halifax,halifax]),null);
  assert.equal(wageLink([halifax,bc],'31301&offer=50').includes('noc='),false);
});
test('Monthly provincial and single-region geographies have explicit scope',()=>{
  assert.equal(wageRegion('2016A000235'),'ER35');
  assert.equal(wageRegion('2021A000011124'),'ER00');
  assert.equal(wageRegion('2021S05001110'),'ER1110');
  assert.equal(wageRegion('2016A000211'),'ER1110');
  assert.equal(wageRegion('2021A000211',true),null);
  assert.equal(wageRegion('2021A000211999'),null);
  assert.equal(wageRegion(''),null);
  assert.equal(wageRegion('region1250'),null);
});

import {sameSeasonSeries,yearChange} from '../web/model.mjs';
test('the chart keeps only matching seasons, scales both areas together and preserves missing estimates', () => {
  const periods = {'2025-04':'2025 Q2','2026-04':'2026 Q2','2025-07':'2025 Q3'};
  const a = {rows:{'2025-04':[[null,'F']],'2025-07':[[99,'A']],'2026-04':[[12,'E']]}};
  const b = {rows:{'2026-04':[[0,'A']]}};
  const series = sameSeasonSeries(periods,'2025-04',[a,b],0);
  assert.equal(series.max,12);
  assert.deepEqual(series.rows, [
    {date:'2026-04',label:'2026 Q2',cells:[[12,'E'],[0,'A']]},
    {date:'2025-04',label:'2025 Q2',cells:[[null,'F'],undefined]}
  ]);
  assert.equal(sameSeasonSeries(periods,'2026-04',[b,b],0).max,0);
});

test('year changes use the exact prior year, percentage points and cent precision', () => {
  const area={rows:{
    '2026-07':[[2.8,'C'],[30.65,'A'],[185,'B'],[0,'A']],
    '2025-07':[[2.3,'A'],[31.25,'B'],[185,'B'],[null,'F']],
    '2023-07':[[4.9,'A']]
  }};
  assert.deepEqual(yearChange(area,'2026-07',0,'%'),{delta:'+0.5 percentage points',prior:'2025-07',base:'2.3% [A]'});
  assert.equal(yearChange(area,'2026-07',1,'$/hour').delta,'−CA$0.60/h');
  assert.equal(yearChange(area,'2026-07',2,'jobs').delta,'Unchanged');
  assert.equal(yearChange(area,'2026-07',3,'jobs'),null);
  assert.equal(yearChange(area,'2025-07',0,'%'),null);
});
