// 실행: node --test tests/
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../rhythm-core.js');

test('단어 묶음: 18개, 난이도별 개수, 같은 단어는 같은 그림',()=>{
  assert.equal(C.WORD_SETS.length,18);
  const count=d=>C.WORD_SETS.filter(s=>s.difficulty===d).length;
  assert.deepEqual(C.DIFFS.map(count),[4,4,4,6]);
  assert.deepEqual(C.DIFFS.map(d=>C.WORD_SETS.find(s=>s.difficulty===d).words.length),[4,4,4,4]);
  const syl=d=>[...new Set(C.WORD_SETS.filter(s=>s.difficulty===d).flatMap(s=>s.words.map(w=>w.text.length)))];
  assert.deepEqual(syl('easy'),[1]);      // 쉬움: 한 음절
  assert.deepEqual(syl('normal'),[2]);    // 보통: 두 음절
  const seen={};
  for(const s of C.WORD_SETS) for(const w of s.words){
    assert.ok(w.text&&w.emoji);
    if(seen[w.text]) assert.equal(seen[w.text],w.emoji,w.text);
    seen[w.text]=w.emoji;
  }
});

test('배열 생성: 규칙 5개를 모두 지킨다',()=>{
  for(const wc of [2,3,4]) for(const sets of [2,4,6]) for(let i=0;i<400;i++){
    const ps=C.generatePatterns(wc,sets);
    assert.equal(ps.length,sets);
    ps.forEach((p,s)=>{
      assert.ok(p,'배열 생성 실패');
      assert.equal(p.length,8);
      assert.equal(new Set(p).size,wc,'규칙 1: 모든 단어 1번 이상');
      let run=1; for(let k=1;k<8;k++){ run=p[k]===p[k-1]?run+1:1; assert.ok(run<4,'규칙 2: 4연속 금지'); }
      if(s===0) assert.deepEqual(p.slice(0,4),p.slice(4),'규칙 3: 1세트는 앞 4칸 반복');
      if(s>0) assert.notDeepEqual(p,ps[s-1],'규칙 5: 앞 세트와 다름');
    });
  }
});

test('배열 생성: 2세트부터는 반복 구조에 묶이지 않는다 (규칙 4)',()=>{
  let free=0;
  for(let i=0;i<200;i++){ const p=C.generatePatterns(3,2)[1]; if(p.slice(0,4).join()!==p.slice(4).join()) free++; }
  assert.ok(free>150);
});

test('isValidPattern: 잘못된 배열을 걸러낸다',()=>{
  assert.equal(C.isValidPattern([0,0,0,0,1,1,0,1],2),false);   // 4연속
  assert.equal(C.isValidPattern([0,1,0,1,0,1,0,1],3),false);   // 단어 누락
  assert.equal(C.isValidPattern([0,0,0,1,0,0,0,1],2),true);
});

test('타임라인: 4 + (준비 + 8) × 세트',()=>{
  assert.equal(C.totalBeats(8,4),68);
  assert.deepEqual(C.locate(-1,8,4),{seg:'wait'});
  assert.deepEqual(C.locate(3,8,4),{seg:'count',idx:3});
  assert.deepEqual(C.locate(4,8,4),{seg:'prep',set:0,idx:0});
  assert.deepEqual(C.locate(12,8,4),{seg:'speak',set:0,idx:0});
  assert.deepEqual(C.locate(67,8,4),{seg:'speak',set:3,idx:7});
  assert.deepEqual(C.locate(68,8,4),{seg:'done'});
  assert.deepEqual(C.locate(4,0,4),{seg:'speak',set:0,idx:0});
  assert.deepEqual(C.locate(12,0,4),{seg:'speak',set:1,idx:0});
});

test('문제 뽑기: 쓴 묶음은 다시 나오지 않는다',()=>{
  const used=[];
  for(let i=0;i<4;i++){ const s=C.pickWordSet('easy',used); assert.ok(s&&!used.includes(s.id)); used.push(s.id); }
  assert.equal(C.pickWordSet('easy',used),null);
});

test('5라운드 타임라인: 영상과 같은 4 + 16 × 5 = 84박',()=>{
  assert.equal(C.totalBeats(8,5),84);
  assert.deepEqual(C.locate(83,8,5),{seg:'speak',set:4,idx:7});
  assert.deepEqual(C.locate(84,8,5),{seg:'done'});
});
