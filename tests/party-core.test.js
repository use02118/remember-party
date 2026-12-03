// 실행: node --test tests/party-core.test.js
const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../party-core.js');

const NAMES=['애빙','파이','희주','린성','텨니921','훈','소마','서엉','온도','스토미','오진','조정우','호락'];

test('팀 짜기: 13명을 5·4·4로, 빠지거나 겹치는 사람 없이',()=>{
  for(let i=0;i<300;i++){
    const t=P.splitTeams(NAMES,[5,4,4]);
    assert.deepEqual(t.map(x=>x.length),[5,4,4]);
    assert.deepEqual(t.flat().sort(),NAMES.slice().sort());
  }
});

test('팀 짜기: 돌릴 때마다 결과가 달라진다',()=>{
  const seen=new Set();
  for(let i=0;i<50;i++) seen.add(P.splitTeams(NAMES,[5,4,4]).map(t=>t.join()).join('|'));
  assert.ok(seen.size>40);
});

test('딱 10초: 가까운 순서로 3·2·1점',()=>{
  const r=P.scoreTen([7.40,6.90,7.20],7);
  assert.deepEqual(r.map(x=>x.rank),[3,1,2]);
  assert.deepEqual(r.map(x=>x.points),[1,3,2]);
  assert.deepEqual(r.map(x=>x.bonus),[0,0,0]);
  assert.deepEqual(r.map(x=>x.diff),[0.4,-0.1,0.2]);
});

test('딱 10초: 오차 ±0.05초 안이면 +2점 (경계 포함)',()=>{
  const r=P.scoreTen([10.05,9.95,10.06],10);
  assert.deepEqual(r.map(x=>x.bonus),[2,2,0]);
  assert.deepEqual(r.map(x=>x.rank),[1,1,3]);       // 같은 오차는 같은 순위
  assert.deepEqual(r.map(x=>x.points),[3,3,1]);
});

test('딱 10초: 누르지 않은 팀은 0점이고 순위에서 빠진다',()=>{
  const r=P.scoreTen([null,5.5,4.0],5);
  assert.deepEqual(r.map(x=>x.points),[0,3,2]);
  assert.equal(r[0].rank,null);
  assert.deepEqual(P.scoreTen([null,null,null],5).map(x=>x.points),[0,0,0]);
});
