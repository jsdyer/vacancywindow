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
