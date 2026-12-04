/* ============================================================
   8박자 단어 리듬 게임 — 화면 · 비트 · 키보드
   흐름: 문제 4개 중 하나 선택 → 음원에 맞춰 5라운드 플레이 → 선택 화면
   단어 묶음·배열 생성은 rhythm-core.js (RhythmCore), 음원은 beat-track.js
   index.html 의 go(), FS 를 사용합니다.
   ============================================================ */
const Rhythm=(function(){
  const C=RhythmCore;
  const root=document.getElementById('rhythm');
  const PREVIEW_SEC=3;   // 어려움·최고: 시작 전 단어 미리보기 시간(초)
  const ROUNDS=5, PREP=8;                       // 영상과 같은 구성: 라운드마다 준비 8박 + 말하기 8박
  const HAS_TRACK=!!window.RHYTHM_TRACK;
  const SHOW_TEXT={easy:true,normal:true,hard:false,expert:false};   // 어려움·최고는 카드에 그림만

  /* ============================================================
     BEAT — 음원 재생(없으면 Web Audio 합성 드럼) + lookahead 스케줄러
     박자의 기준 시계는 AudioContext.currentTime
     ============================================================ */
  const Beat={
    ctx:null, master:null, noise:null, timer:null, t0:0, spb:.6, next:0, total:0, cue:null, token:0,
    src:null, srcGain:null, trackP:null,
    ensure(){
      if(this.ctx) return this.ctx;
      const AC=window.AudioContext||window.webkitAudioContext;
      const ctx=this.ctx=new AC();
      this.master=ctx.createGain(); this.master.gain.value=.85; this.master.connect(ctx.destination);
      const buf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate), d=buf.getChannelData(0);
      for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      this.noise=buf;
      return ctx;
    },
    env(t,peak,dur){ const g=this.ctx.createGain(); g.gain.setValueAtTime(peak,t); g.gain.exponentialRampToValueAtTime(.001,t+dur); g.connect(this.master); return g; },
    kick(t){ const o=this.ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(165,t); o.frequency.exponentialRampToValueAtTime(45,t+.12);
      o.connect(this.env(t,1,.26)); o.start(t); o.stop(t+.28); },
    burst(t,type,freq,peak,dur){ const s=this.ctx.createBufferSource(); s.buffer=this.noise;
      const f=this.ctx.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=.8;
      s.connect(f); f.connect(this.env(t,peak,dur)); s.start(t); s.stop(t+dur+.02); },
    clap(t){ this.burst(t,'bandpass',1400,.7,.16); },
    hat(t){ this.burst(t,'highpass',7000,.22,.05); },
    tone(t,freq,dur,peak){ const o=this.ctx.createOscillator(); o.type='triangle'; o.frequency.value=freq;
      o.connect(this.env(t,peak||.35,dur)); o.start(t); o.stop(t+dur+.02); },
    schedule(b,t){
      if(b>=this.total){                                     // 마무리: 효과음 + 음원 페이드아웃
        [523,659,784,1047].forEach((f,i)=>this.tone(t+i*.09,f,.5,.3));
        if(this.src){ this.srcGain.gain.setValueAtTime(1,t); this.srcGain.gain.linearRampToValueAtTime(0,t+.35); this.src.stop(t+.4); }
        return;
      }
      if(this.src) return;                                   // 음원 모드: 드럼을 합성하지 않는다
      this.kick(t);
      if(b%4===1||b%4===3) this.clap(t);
      this.hat(t+this.spb/2);
      const c=this.cue?this.cue(b):null;
      if(c==='count') this.tone(t,660,.12);
      else if(c==='go') this.tone(t,990,.25);
      else if(c==='speak'){ this.tone(t,1320,.14,.3); this.tone(t+.07,1760,.2,.25); }
    },
    tick(){
      const ctx=this.ctx;
      while(this.next<=this.total && this.t0+this.next*this.spb<ctx.currentTime+.1){
        this.schedule(this.next,this.t0+this.next*this.spb); this.next++;
      }
    },
    async start(o){
      this.stop();
      const my=++this.token, ctx=this.ensure();
      if(ctx.state!=='running'){ try{ await ctx.resume(); }catch(e){} }
      const buf=await this.loadTrack();
      if(my!==this.token) return false;
      this.total=o.total; this.cue=o.cue||null; this.next=0;
      const when=ctx.currentTime+.25;
      if(buf){
        /* 음원: 인트로 8박(0~7) 뒤로 16박짜리 한 바퀴가 반복된다 (8~23, 24~39 …).
           원본 영상을 프레임 단위로 재면 카드 공개는 8~15박, 강조(말하기)는 16~23박에 정확히 맞는다.
           → 게임 0박 = 음원 4박: 인트로 끝 4박이 카운트인, 이후 앞 8박=준비, 뒤 8박=말하기 */
        const K=window.RHYTHM_TRACK, T=60/K.bpm;
        const src=ctx.createBufferSource(), g=ctx.createGain();
        src.buffer=buf; src.loop=true; src.loopStart=K.loopStart; src.loopEnd=K.loopEnd;
        src.connect(g); g.connect(this.master); src.start(when,0);
        this.src=src; this.srcGain=g;
        this.spb=T; this.t0=when+K.beat0+4*T;
      }else{ this.spb=60/o.bpm; this.t0=when; }
      this.timer=setInterval(()=>this.tick(),25); this.tick();
      return true;
    },
    stop(){
      this.token++;
      if(this.timer){ clearInterval(this.timer); this.timer=null; }
      if(this.src){ try{ this.src.stop(); }catch(e){} this.src.disconnect(); this.src=null; }
    },
    /* beat-track.js 의 base64 WAV → AudioBuffer (한 번만 디코드). 없거나 실패하면 null → 합성 드럼 */
    loadTrack(){
      if(this.trackP) return this.trackP;
      const K=window.RHYTHM_TRACK;
      if(!K) return Promise.resolve(null);
      const bin=atob(K.wav), u=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
      return this.trackP=this.ensure().decodeAudioData(u.buffer).catch(()=>null);
    },
    /* 지금 "들리는" 박 위치(소수). nudge: 플레이 중 [ ] 키로 맞추는 화면 미세 조정(ms, +면 화면이 늦게) */
    nudge:0,
    pos(){
      if(!this.ctx||!this.timer) return -1;
      return (this.ctx.currentTime-(this.ctx.outputLatency||0)-this.nudge/1000-this.t0)/this.spb;
    }
  };

  /* ============================================================
     STATE
     ============================================================ */
  let view='select';
  let ui={};            // 플레이 중 임시 상태
  let picks=[];         // 선택 화면의 문제 4개 (난이도별 1개)
  let used=[];          // 이미 플레이한 묶음 — 같은 난이도에서 다 돌 때까지 다시 안 나온다
  let cur=null;         // 플레이 중인 문제 {set, patterns}
  let pvTimer=0;        // 단어 미리보기 타이머
  const SYNC='rp-rhythm-sync';
  try{ Beat.nudge=+localStorage.getItem(SYNC)||0; }catch(e){}
  const syncLabel=()=>'싱크 '+(Beat.nudge>0?'+':'')+Beat.nudge+'ms';
  function nudge(d){
    Beat.nudge=Math.max(-300,Math.min(300,Beat.nudge+d));
    try{ localStorage.setItem(SYNC,Beat.nudge); }catch(e){}
    const el=document.getElementById('rgSync'); if(el) el.textContent=syncLabel();
  }

  function roll(){
    picks=C.DIFFS.map(d=>{
      let s=C.pickWordSet(d,used);
      if(!s){ used=used.filter(id=>C.setById(id).difficulty!==d); s=C.pickWordSet(d,used); }
      return s;
    });
  }
  function show(v){
    Beat.stop(); cancelAnimationFrame(ui.raf); clearTimeout(pvTimer);
    view=v; ui={};
    (v==='play'?renderPlay:v==='preview'?renderPreview:renderSelect)();
  }
  /* 난이도별 성공 점수 — 문제 선택 화면에 안내만 합니다(점수 집계는 진행자가). 숫자는 여기서 바꾸세요 */
  const POINTS={easy:1,normal:2,hard:3,expert:4};
  const hint=keys=>'<div class="rg-hint">'+keys.map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join('')+'</div>';
  const wordsHtml=set=>set.words.map(w=>'<span class="rg-w"><i>'+w.emoji+'</i><b>'+w.text+'</b></span>').join('');

  /* ============================================================
     1. 문제 선택
     ============================================================ */
  function renderSelect(){
    root.innerHTML=
    '<div class="rg-view rg-select">'+
      '<header class="rg-head"><h2 class="rg-strip">8박자 단어 리듬 게임</h2>'+
        '<div class="top-actions"><button class="btn sm indigo" data-act="fs">⛶ 전체화면 (F)</button><button class="btn sm cream" data-act="hub">← 게임 목록</button></div></header>'+
      '<p class="rg-sub">난이도를 고르면 바로 시작해요 · 어떤 단어가 나올지는 비밀! · 5라운드를 끝까지 성공하면 <b>난이도에 따라 점수가 달라요</b> — 어려울수록 높은 점수!</p>'+
      '<div class="rg-picks">'+picks.map((s,i)=>
        '<button class="rg-pick d-'+s.difficulty+'" data-act="pick" data-i="'+i+'">'+
          '<span class="rg-pick-top"><i>'+(i+1)+'</i><b>'+C.DIFF_LABEL[s.difficulty]+'</b></span>'+
          '<span class="rg-pick-mid"><em>'+'🔥'.repeat(i+1)+'</em><b>+'+POINTS[s.difficulty]+'점</b><small>성공하면 받는 점수</small></span>'+
          '<span class="rg-pick-foot">단어 '+s.words.length+'개'+(SHOW_TEXT[s.difficulty]?'':' · 카드는 그림만')+'</span>'+
        '</button>').join('')+'</div>'+
      hint([['1~4','난이도 선택'],['F','전체화면']])+
    '</div>';
  }

  /* ============================================================
     1.5 단어 미리보기 — 카드에 글자가 안 나오는 난이도(어려움·최고)는
         시작 전에 PREVIEW_SEC 초 동안 그림과 단어를 크게 보여준다
     ============================================================ */
  function renderPreview(){
    const set=cur.set, diff=set.difficulty;
    root.innerHTML=
    '<div class="rg-view rg-preview d-'+diff+'">'+
      '<div class="rg-pv-top"><h2 class="rg-strip">'+C.DIFF_LABEL[diff]+'</h2><p>이 단어들이 나와요 · 그림을 잘 기억하세요!</p></div>'+
      '<div class="rg-pv-words">'+set.words.map(w=>'<div class="rg-pv-card"><i>'+w.emoji+'</i><b>'+w.text+'</b></div>').join('')+'</div>'+
      '<div class="rg-pv-bar"><i style="animation-duration:'+PREVIEW_SEC+'s"></i></div>'+
      hint([['Enter','바로 시작'],['Esc / Q','난이도 선택으로']])+
    '</div>';
    pvTimer=setTimeout(()=>{ if(view==='preview') show('play'); },PREVIEW_SEC*1000);
  }

  /* ============================================================
     2. 플레이
     ============================================================ */
  function renderPlay(){
    const set=cur.set, diff=set.difficulty, withText=SHOW_TEXT[diff];
    cur.patterns=C.generatePatterns(set.words.length,ROUNDS);
    ui={b:null,set:-1,total:C.totalBeats(PREP,ROUNDS)};
    let cards=''; for(let i=0;i<8;i++) cards+='<div class="rg-card hid"><span class="em"></span>'+(withText?'<span class="tx"></span>':'')+'</div>';
    let dots=''; for(let i=0;i<ROUNDS;i++) dots+='<i data-i="'+i+'"></i>';
    root.innerHTML=
    '<div class="rg-view rg-play seg-wait'+(withText?'':' notext')+'" id="rgPlay">'+
      '<div class="rg-play-top"><div class="rg-who"><b>'+C.DIFF_LABEL[diff]+'</b></div>'+
        '<div class="rg-round"><span id="rgRound">ROUND 1 / '+ROUNDS+'</span><span class="rg-dots">'+dots+'</span></div></div>'+
      '<div class="rg-grid">'+cards+'</div>'+
      '<div class="rg-play-bot"><div class="rg-legend">'+wordsHtml(set)+'</div>'+
        '<span class="rg-segpill" id="rgSeg">준비</span></div>'+
      '<div class="rg-count" id="rgCount"></div>'+
      hint([['[ ]','<em id="rgSync">'+syncLabel()+'</em>'],['R','다시'],['Esc / Q','문제 선택으로']])+
    '</div>';
    const cue=b=>{ const l=C.locate(b,PREP,ROUNDS); return l.seg==='count'?(l.idx===3?'go':'count'):(l.seg==='speak'&&l.idx===0?'speak':null); };
    Beat.start({bpm:C.DEFAULT_BPM[diff],total:ui.total,cue}).then(ok=>{ if(ok&&view==='play') frame(); });
  }
  function frame(){
    if(view!=='play') return;
    const p=Beat.pos(), b=Math.floor(p);
    if(b!==ui.b){ ui.b=b; applyBeat(b); }
    if((p-ui.total)*Beat.spb>=1.4){ endPlay(); return; }      // 마지막 박 뒤 1.4초: 마무리 효과음이 끝난 뒤 선택 화면으로
    ui.raf=requestAnimationFrame(frame);
  }
  function applyBeat(b){
    const l=C.locate(b,PREP,ROUNDS);
    const el=document.getElementById('rgPlay'); if(!el) return;
    el.className=el.className.replace(/seg-\w+/,'seg-'+l.seg);
    const count=document.getElementById('rgCount'), cards=[...el.querySelectorAll('.rg-card')];
    count.textContent=l.seg==='count'?['3','2','1','시작!'][l.idx]:l.seg==='done'?'끝!':l.seg==='wait'&&HAS_TRACK?'준비':'';
    if(l.seg==='count'||l.seg==='done'){ count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop'); }
    if(l.seg!=='prep'&&l.seg!=='speak'){ if(l.seg==='done') cards.forEach(x=>x.classList.remove('on')); return; }
    if(l.set!==ui.set){                                   // 새 라운드: 카드 내용 교체
      ui.set=l.set;
      const words=cur.set.words, pat=cur.patterns[l.set];
      cards.forEach((x,i)=>{ x.className='rg-card hid'; x.children[0].textContent=words[pat[i]].emoji; if(x.children[1]) x.children[1].textContent=words[pat[i]].text; });
      document.getElementById('rgRound').textContent='ROUND '+(l.set+1)+' / '+ROUNDS;
      el.querySelectorAll('.rg-dots i').forEach((d,i)=>{ d.classList.toggle('cur',i===l.set); d.classList.toggle('past',i<l.set); });
    }
    document.getElementById('rgSeg').textContent=l.seg==='prep'?'준비 · 눈으로 읽기':'말하기!';
    if(l.seg==='prep'){
      /* 영상과 같게: 1라운드는 박자마다 한 장씩 공개, 2라운드부터는 준비 시작에 8장을 한꺼번에 */
      const shown=l.set===0?l.idx+1:8;
      cards.forEach((x,i)=>x.classList.toggle('hid',i>=shown));
    }else{
      cards.forEach((x,i)=>{ x.classList.remove('hid'); x.classList.toggle('past',i<l.idx); x.classList.toggle('on',i===l.idx); });
    }
  }
  function startPlay(i){
    if(!picks[i]) return;
    cur={set:picks[i]};
    try{ Beat.ensure(); }catch(e){}                       // 미리보기 뒤에 소리가 막히지 않게, 누른 순간에 오디오를 깨워 둔다
    show(SHOW_TEXT[cur.set.difficulty]?'play':'preview');
  }
  function endPlay(){
    if(!used.includes(cur.set.id)) used.push(cur.set.id);
    cur=null; roll(); show('select');
  }

  /* ============================================================
     입력 — 클릭 위임 + 키보드
     ============================================================ */
  root.addEventListener('click',e=>{
    const el=e.target.closest('[data-act]'); if(!el) return;
    const a=el.dataset.act;
    if(a==='fs'){ FS.active()?FS.off():FS.on(); }
    else if(a==='hub') close();
    else if(a==='pick') startPlay(+el.dataset.i);
  });
  document.addEventListener('keydown',e=>{
    if(root.hidden||e.metaKey||e.ctrlKey||e.altKey||e.repeat) return;
    const k=e.code, d=/^(Digit|Numpad)([1-9])$/.exec(k), num=d?+d[2]-1:-1;   // e.code: 한글 입력 상태에서도 동작
    if(k==='KeyF'){ FS.active()?FS.off():FS.on(); return; }
    if(view==='select'){ if(num>=0&&num<picks.length) startPlay(num); }
    else if(view==='preview'){
      if(k==='Enter'||k==='NumpadEnter'||k==='Space'){ e.preventDefault(); show('play'); }
      else if(k==='Escape'||k==='KeyQ'){ cur=null; show('select'); }
    }
    else if(view==='play'){
      if(k==='KeyR') show('play');
      else if(k==='Escape'||k==='KeyQ'){ cur=null; show('select'); }
      else if(k==='BracketLeft') nudge(-10);              // 화면을 10ms 빠르게
      else if(k==='BracketRight') nudge(10);              // 화면을 10ms 느리게
    }
  });

  /* ============================================================
     열기 / 닫기
     ============================================================ */
  function open(auto){
    go('rhythm');
    try{ history.replaceState(null,'','#rhythm'); }catch(e){}
    if(!auto) FS.on();
    roll(); show('select');
  }
  function close(){
    Beat.stop(); cancelAnimationFrame(ui.raf); clearTimeout(pvTimer); ui={}; cur=null; view='select';
    try{ history.replaceState(null,'',location.pathname); }catch(e){}
    go('hub');
  }
  if(location.hash==='#rhythm') open(true);

  /* _로 시작하는 것은 점검용: 콘솔에서 Rhythm._beat(20) 처럼 특정 박의 화면을 볼 수 있습니다 */
  return {open,close,Beat,_view:()=>view,_cur:()=>cur,_picks:()=>picks,
          _beat:b=>{ Beat.stop(); cancelAnimationFrame(ui.raf); ui.b=b; applyBeat(b); },_end:()=>{ if(view==='play') endPlay(); }};
})();
