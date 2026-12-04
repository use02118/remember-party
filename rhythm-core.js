/* ============================================================
   8박자 단어 리듬 게임 — 단어 묶음 · 배열 생성 · 타임라인 (화면·소리와 무관한 순수 함수)
   브라우저: window.RhythmCore / Node: require('./rhythm-core.js')
   ============================================================ */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory();
  else root.RhythmCore=factory();
})(typeof self!=='undefined'?self:this,function(){

  const DIFFS=['normal','hard','expert'];
  const DIFF_LABEL={normal:'보통',hard:'어려움',expert:'최고'};
  const DEFAULT_BPM={easy:100,normal:110,hard:120,expert:120};

  /* ---- 단어 묶음: 여기만 고치면 문제를 추가·교체할 수 있어요 ----
     형식: '단어그림 단어그림 …'  (같은 단어에는 항상 같은 그림) */
  const RAW=[
    ['normal','밥🍚 빵🍞 밤🌰 배🍐'],          // 보통: 한 음절 단어 4개 (글자도 함께 표시)
    ['normal','차🚗 책📕 창🪟 초🕯️'],
    ['normal','달🌙 딸👧 탈🎭 닭🐔'],
    ['normal','불🔥 물💧 풀🌿 굴🦪'],
    ['normal','나비🦋 나무🌳 바지👖 바다🌊'],  // 보통: 두 음절 단어 4개 (글자도 함께 표시)
    ['normal','우유🥛 우산☂️ 오이🥒 오리🦆'],
    ['normal','포도🍇 포크🍴 피자🍕 파리🪰'],
    ['normal','모자🧢 모기🦟 과자🍪 감자🥔'],
    ['hard',  '곰🐻 공⚽ 콩🫘 꿀🍯'],
    ['hard',  '말🐴 발🦶 달🌙 닭🐔'],
    ['hard',  '눈👁️ 문🚪 물💧 불🔥'],
    ['hard',  '개🐶 새🐦 배🍐 해☀️'],
    ['expert','사과🍎 사자🦁 사탕🍬 사슴🦌'],
    ['expert','고기🍖 고래🐋 고추🌶️ 구두👞'],
    ['expert','나비🦋 나무🌳 냄비🍲 나사🔩'],
    ['expert','토끼🐰 도끼🪓 조끼🦺 고기🍖'],
    ['expert','기차🚂 기린🦒 김밥🍙 김치🥬'],
    ['expert','바지👖 반지💍 바다🌊 바람🌬️']
  ];
  const WORD_SETS=RAW.map(([difficulty,str],i)=>({
    id:difficulty+'-'+(i+1),
    difficulty,
    words:str.split(' ').map(w=>{ const m=w.match(/^([가-힣]+)(.+)$/u); return {text:m[1],emoji:m[2]}; })
  }));
  const setById=id=>WORD_SETS.find(s=>s.id===id)||null;
  const unusedSets=(used,difficulty)=>WORD_SETS.filter(s=>s.difficulty===difficulty&&!used.includes(s.id));
  function pickWordSet(difficulty,used,rng){
    rng=rng||Math.random;
    const pool=unusedSets(used,difficulty);
    return pool.length?pool[Math.floor(rng()*pool.length)]:null;
  }

  /* ---- 8칸 배열 생성 ---- */
  function isValidPattern(p,wordCount){
    if(p.length!==8) return false;
    if(new Set(p).size!==wordCount) return false;            // 규칙 1: 모든 단어 1번 이상
    let run=1;
    for(let i=1;i<p.length;i++){ run=p[i]===p[i-1]?run+1:1; if(run>=4) return false; }  // 규칙 2
    return true;
  }
  function randCells(len,n,rng){
    const a=[]; for(let i=0;i<n;i++) a.push(i);
    while(a.length<len) a.push(Math.floor(rng()*n));
    for(let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
  const samePattern=(a,b)=>a.every((v,i)=>v===b[i]);
  function generatePatterns(wordCount,setCount,rng){
    rng=rng||Math.random;
    const out=[];
    for(let s=0;s<setCount;s++){
      let p=null;
      for(let t=0;t<2000;t++){
        let c;
        if(s===0){ const h=randCells(4,wordCount,rng); c=h.concat(h); }   // 규칙 3: 1세트는 앞 4칸 반복
        else c=randCells(8,wordCount,rng);                                  // 규칙 4
        if(isValidPattern(c,wordCount)&&(s===0||!samePattern(c,out[s-1]))){ p=c; break; }  // 규칙 5
      }
      out.push(p);
    }
    return out;
  }

  /* ---- 타임라인: 박 번호 → 구간 ----
     카운트인 4박, 이후 라운드마다 [준비 prep박 + 말하기 8박] */
  const totalBeats=(prep,sets)=>4+(prep+8)*sets;
  function locate(beat,prep,sets){
    if(beat<0) return {seg:'wait'};
    if(beat<4) return {seg:'count',idx:beat};
    const q=beat-4, len=prep+8, set=Math.floor(q/len);
    if(set>=sets) return {seg:'done'};
    const k=q%len;
    return k<prep?{seg:'prep',set,idx:k}:{seg:'speak',set,idx:k-prep};
  }

  return {DIFFS,DIFF_LABEL,DEFAULT_BPM,WORD_SETS,setById,unusedSets,pickWordSet,
          isValidPattern,generatePatterns,totalBeats,locate};
});
