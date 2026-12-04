/* ============================================================
   파티게임 — 팀 짜기 · 딱 10초 · 3초 순발력 · 탁구 컵스
   각 게임은 index.html 의 빈 <section> 에 화면을 그립니다.
   index.html 의 go(), FS, MEMBERS, PALETTE 와 party-core.js (PartyCore) 를 사용합니다.
   ============================================================ */
const Party=(function(){
  const P=PartyCore;
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const store={
    get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
    set(k,v){ try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
  };
  const hint=keys=>'<div class="rg-hint">'+keys.map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join('')+'</div>';
  const head=(title,extra)=>'<header class="rg-head"><h2 class="rg-strip">'+title+'</h2><div class="top-actions">'+(extra||'')+
    '<button class="btn sm cream" data-act="hub">← 게임 목록</button></div></header>';

  /* 짧은 신호음 */
  let actx=null;
  function beep(freq,dur){
    try{
      actx=actx||new (window.AudioContext||window.webkitAudioContext)();
      if(actx.state!=='running') actx.resume();
      const t=actx.currentTime, o=actx.createOscillator(), g=actx.createGain();
      o.type='triangle'; o.frequency.value=freq; g.gain.setValueAtTime(.3,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t+dur+.02);
    }catch(e){}
  }
  /* 색종이 */
  function confetti(section){
    const cv=document.createElement('canvas'); cv.width=1920; cv.height=1080;
    cv.style.cssText='position:absolute;inset:0;z-index:80;pointer-events:none';
    section.appendChild(cv);
    const ctx=cv.getContext('2d'), Q=[];
    for(let i=0;i<200;i++) Q.push({x:960+(Math.random()-.5)*700,y:420,vx:(Math.random()-.5)*20,vy:-(6+Math.random()*13),
      s:8+Math.random()*10,c:PALETTE[i%PALETTE.length],r:Math.random()*6,vr:(Math.random()-.5)*.4});
    let t=0;
    (function frame(){
      ctx.clearRect(0,0,1920,1080); let alive=false;
      for(const p of Q){ p.vy+=.34;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr; if(p.y<1120)alive=true;
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*1.6);ctx.restore(); }
      if(alive&&++t<300&&cv.isConnected) requestAnimationFrame(frame); else cv.remove();
    })();
  }

  /* ============================================================
     팀 짜기 — MEMBERS 를 세 팀(5·4·4)으로 랜덤하게
     결과는 브라우저에 저장되어 새로고침해도 남고, 딱 10초에서 팀 이름 아래에 표시됩니다.
     ============================================================ */
  const TEAM_SIZES=[5,4,4], TEAMS_KEY='rp-teams';
  const savedTeams=()=>{ const t=store.get(TEAMS_KEY); return Array.isArray(t)&&t.length===TEAM_SIZES.length?t:null; };
  const Teams=(function(){
    const root=$('teams');
    let teams=null, drawing=null;     // drawing: {teams, timer, k}
    function cols(t,revealed){
      return '<div class="pg-cols">'+TEAM_SIZES.map((n,ti)=>
        '<div class="pg-team t'+(ti+1)+'"><h3>'+(ti+1)+'팀 <small>'+n+'명</small></h3>'+
        Array.from({length:n},(_,i)=>{ const on=revealed(ti,i); return '<div class="pg-slot'+(on?' set':'')+'" data-t="'+ti+'" data-i="'+i+'">'+(on?esc(t[ti][i]):'?')+'</div>'; }).join('')+
        '</div>').join('')+'</div>';
    }
    function render(){
      const body=teams
        ?'<p class="rg-sub">오늘의 팀이 정해졌어요!</p>'+cols(teams,()=>true)
        :'<p class="rg-sub">운영진을 뺀 '+MEMBERS.length+'명을 세 팀으로 랜덤하게 나눠요 · 1팀 5명, 2·3팀 4명</p>'+
         '<div class="pg-pool">'+MEMBERS.map(n=>'<span>'+esc(n)+'</span>').join('')+'</div>'+
         '<button class="btn pg-draw" data-act="draw">팀 뽑기!</button>';
      root.innerHTML='<div class="rg-view pg-teams">'+
        head('팀 짜기',teams?'<button class="btn sm" data-act="redo">↺ 다시 섞기</button>':'')+body+
        hint(teams?[['R','다시 섞기']]:[['Enter','팀 뽑기']])+'</div>';
    }
    function draw(){
      if(drawing) return finish();
      const t=P.splitTeams(MEMBERS,TEAM_SIZES);
      const order=[]; for(let i=0;i<Math.max.apply(null,TEAM_SIZES);i++) for(let ti=0;ti<TEAM_SIZES.length;ti++) if(i<TEAM_SIZES[ti]) order.push([ti,i]);
      root.innerHTML='<div class="rg-view pg-teams">'+head('팀 짜기')+'<p class="rg-sub">두구두구두구…</p>'+cols(t,()=>false)+hint([['Enter','바로 공개']])+'</div>';
      drawing={teams:t,k:0,tick:0,order};
      drawing.timer=setInterval(()=>{
        const d=drawing, [ti,i]=d.order[d.k], el=root.querySelector('.pg-slot[data-t="'+ti+'"][data-i="'+i+'"]');
        if(++d.tick<7){ el.textContent=MEMBERS[Math.floor(Math.random()*MEMBERS.length)]; el.classList.add('spin'); return; }
        el.textContent=d.teams[ti][i]; el.classList.remove('spin'); el.classList.add('set'); beep(520+ti*130,.12);
        d.tick=0; if(++d.k>=d.order.length) finish();
      },55);
    }
    function finish(){
      clearInterval(drawing.timer);
      teams=drawing.teams; drawing=null; store.set(TEAMS_KEY,teams);
      render(); confetti(root);
    }
    function redo(){
      if(!confirm('팀을 새로 섞을까요? 지금 팀 구성은 사라집니다.')) return;
      teams=null; store.set(TEAMS_KEY,null); render();
    }
    return {
      open(){ teams=savedTeams(); render(); },
      close(){ if(drawing){ clearInterval(drawing.timer); drawing=null; } },
      act(a){ if(a==='draw') draw(); else if(a==='redo') redo(); },
      key(k,enter){ if(enter&&(!teams||drawing)) draw(); else if(k==='KeyR'&&teams&&!drawing) redo(); }
    };
  })();

  /* ============================================================
     딱 10초 — 안 보이는 스톱워치를 목표 시간에 맞춰 멈추기
     라운드 없이 PLAYERS 명이 한 명씩 도전 → 마지막에 기록을 한꺼번에 공개하고 1·2·3등을 가립니다.
     아무 키(또는 버튼)로 시작 → 멈춤 → 다음 사람. 스톱워치는 SHOW 초 동안만 보이고 그다음은 ??.??
     시작 전에는 ← → 로 목표 시간을 바꿀 수 있습니다.
     ============================================================ */
  const Ten=(function(){
    const root=$('ten');
    const PLAYERS=3, TARGETS=[5,7,10,13], SHOW=3;
    const IGNORE=/^(Escape|Tab|CapsLock|Shift|Control|Alt|Meta|OS|F\d+|Arrow)/;
    let s=null, raf=0;
    const sec=n=>n.toFixed(2);
    const fresh=target=>({phase:'idle',turn:0,times:[],target:target||10,t0:0,lock:0});
    function render(){
      const p=s.phase;
      if(p==='result'){
        const res=P.scoreTen(s.times,s.target);
        const rows=res.map((r,i)=>Object.assign({i},r)).sort((a,b)=>a.rank-b.rank||a.i-b.i);
        const win=rows.filter(r=>r.rank===1);
        root.innerHTML='<div class="rg-view pg-ten final">'+head('딱 '+s.target+'초')+
          '<h3 class="pg-final-title">'+(win.length>1?'공동 1등 · ':'1등 · ')+win.map(r=>(r.i+1)+'번').join(', ')+'</h3>'+
          '<div class="pg-rank">'+rows.map(r=>'<div class="'+(r.rank===1?'first':'')+'"><i>'+r.rank+'등</i><b>'+(r.i+1)+'번</b>'+
            '<em>'+sec(r.time)+'초</em><span>'+(r.diff>0?'+':r.diff<0?'−':'±')+sec(Math.abs(r.diff))+'</span></div>').join('')+'</div>'+
          '<button class="btn yellow pg-go" data-act="press">다시 하기</button>'+hint([['아무 키','다시 하기']])+'</div>';
        return;
      }
      const last=s.turn+1>=PLAYERS;
      const msg=p==='idle'?'아무 키나 누르면 시작! 스톱워치는 '+SHOW+'초 뒤에 숨겨져요'
        :p==='run'?s.target+'초가 됐다고 생각하면 아무 키나 누르세요'
        :'기록 완료! 결과는 마지막에 공개돼요 🤫';
      root.innerHTML='<div class="rg-view pg-ten ph-'+p+'">'+
        '<div class="pg-ten-top"><h2 class="rg-strip">딱 '+s.target+'초</h2>'+
          '<div class="pg-turns">'+Array.from({length:PLAYERS},(_,i)=>'<span class="'+(i<s.turn||(i===s.turn&&p==='done')?'ok':i===s.turn?'cur':'')+'">'+(i+1)+'번'+(i<s.turn||(i===s.turn&&p==='done')?' ✓':'')+'</span>').join('')+'</div>'+
          '<button class="btn sm cream" data-act="hub">← 게임 목록</button></div>'+
        '<div class="pg-ten-mid"><div class="pg-target"><b>'+(s.turn+1)+'</b>번 도전자 · 목표 <b>'+s.target+'</b>초</div>'+
          '<div class="pg-watch'+(p==='done'?' hidden':'')+'" id="pgWatch">'+(p==='done'?'??.??':'0.00')+'</div><p class="pg-msg">'+msg+'</p>'+
          '<button class="btn pg-press'+(p==='run'?'':' yellow')+'" data-act="press">'+(p==='idle'?'시작':p==='run'?'멈춰!':last?'결과 보기 →':'다음 사람 →')+'</button></div>'+
        hint([['아무 키',p==='idle'?'시작':p==='run'?'멈춰!':last?'결과 보기':'다음 사람']].concat(p==='idle'&&s.turn===0?[['← →','목표 시간 바꾸기']]:[],[['F','전체화면']]))+'</div>';
    }
    function press(){
      if(performance.now()<s.lock) return;
      if(s.phase==='idle'){
        s.phase='run'; render(); beep(990,.25);
        s.t0=performance.now();
        const w=$('pgWatch');
        (function tick(){
          if(s.phase!=='run') return;
          const t=(performance.now()-s.t0)/1000;
          if(t<SHOW) w.textContent=sec(t); else if(!w.classList.contains('hidden')){ w.textContent='??.??'; w.classList.add('hidden'); }
          raf=requestAnimationFrame(tick);
        })();
      }else if(s.phase==='run'){
        s.times[s.turn]=(performance.now()-s.t0)/1000; cancelAnimationFrame(raf);
        s.phase='done'; s.lock=performance.now()+700;      // 연타로 바로 넘어가지 않게
        render(); beep(520,.15);
      }else if(s.phase==='done'){
        if(s.turn+1<PLAYERS){ s.turn++; s.phase='idle'; render(); }
        else{ s.phase='result'; s.lock=performance.now()+700; render(); confetti(root); }
      }else{ s=fresh(s.target); render(); }
    }
    function move(d){
      if(s.phase!=='idle'||s.turn>0) return;                // 첫 사람이 시작하기 전에만
      const i=TARGETS.indexOf(s.target); s.target=TARGETS[(i+d+TARGETS.length)%TARGETS.length]; render();
    }
    return {
      fs:true,
      open(){ cancelAnimationFrame(raf); s=fresh(); render(); },
      close(){ cancelAnimationFrame(raf); if(s) s.phase='idle'; },
      act(a){ if(a==='press') press(); },
      key(k){ if(k==='ArrowRight') move(1); else if(k==='ArrowLeft') move(-1); else if(!IGNORE.test(k)) press(); },
      _state:()=>s
    };
  })();

  /* ============================================================
     3초 순발력 게임 — 주제를 고르고, 제시어가 뜨면 3초 안에 외치기
     문제는 「3초 순발력 게임.pptx」 그대로. 사진은 quick/ 폴더.
     항목: img(사진) 또는 q(제시어) + sub(덧붙임) + a(정답, 없으면 공개 단계 없음)
     ============================================================ */
  const Quick=(function(){
    const root=$('quick');
    const LIMIT=3;
    const img=(n,ext)=>'quick/image'+n+'.'+(ext||'jpeg');
    const TOPICS=[
      {name:'인물',guide:'사진을 보고 누구인지 3초 안에 이름을 외치세요',items:[
        {img:img(1),a:'이병헌'},{img:img(2,'png'),a:'최산'},{img:img(3),a:'김채원'},{img:img(4),a:'카리나'},{img:img(5),a:'제나'},
        {img:img(6),a:'젠슨 황'},{img:img(7),a:'조세호'},{img:img(8),a:'김희애'},{img:img(9),a:'손석구'}]},
      {name:'방탈출',guide:'제시어를 보고 3초 안에 답을 외치세요',items:[
        {q:'키이스케이프 메모리컴퍼니'},{q:'제로월드 홍대'},{q:'PLAY33'},{q:'비트포비아 강남던전',sub:'2 · 루나 · 스텔라 포함'},{q:'둠이스케이프 2호점'},
        {q:'오아시스방탈출 홍대'},{q:'포인트나인 강남점'},{q:'넥스트에디션 건대',sub:'1 · 2호점'},{q:'상상의 문'}]},
      {name:'이어 말하기',guide:'네 글자 단어의 앞 두 글자를 보고 뒤 두 글자를 외치세요',items:
        ['삼각김밥','감자튀김','사방팔방','박하사탕','꼬리곰탕','풍수지리','회원가입','임플란트','오밀조밀'].map(w=>({q:w.slice(0,2)+' ? ?',a:w}))},
      {name:'역할',guide:'사진을 보고 배역이나 캐릭터 이름을 외치세요',items:[
        {img:img(10,'png'),a:'링크',from:'젤다의 전설'},{img:img(11),a:'마리오',from:'슈퍼 마리오'},{img:img(12),a:'우영우',from:'이상한 변호사 우영우'},
        {img:img(13),a:'길라임',from:'시크릿 가든'},{img:img(14,'png'),a:'프로도',from:'카카오프렌즈'},{img:img(15,'png'),a:'우사기'},
        {img:img(16),a:'단종',from:'왕과 사는 남자'},{img:img(17,'png'),a:'양관식',from:'폭싹 속았수다'},{img:img(18),a:'소비에슈',from:'재혼 황후'}]}
    ];
    let s=null, timer=0;
    const fresh=()=>({phase:'intro',topic:-1,i:0,shown:false,done:[]});

    function render(){
      clearTimeout(timer);
      const p=s.phase;
      if(p==='intro'){
        root.innerHTML='<div class="rg-view pg-quick intro">'+head('3초 순발력 게임','<button class="btn sm indigo" data-act="fs">⛶ 전체화면 (F)</button>')+
          '<p class="rg-sub">주제를 고르고, 제시어가 뜨면 3초 안에 외치세요!</p>'+
          '<div class="pg-steps">'+
            '<div><i>1</i><b>주제 고르기</b><p>네 가지 주제 가운데 하나를 고릅니다.</p></div>'+
            '<div><i>2</i><b>제시어 확인</b><p>제시어가 뜨는 순간 노란 막대가 줄어들기 시작합니다.</p></div>'+
            '<div><i>3</i><b>3초 안에 정답</b><p>막대가 사라지기 전에 답을 외치세요. 클릭하면 정답이 나옵니다.</p></div>'+
          '</div><button class="btn pg-go" data-act="next">주제 고르러 가기 →</button>'+hint([['Enter','다음'],['F','전체화면']])+'</div>';
      }else if(p==='select'){
        const all=s.done.length===TOPICS.length;
        root.innerHTML='<div class="rg-view pg-quick select">'+head(all?'게임 끝!':'주제를 고르세요')+
          '<p class="rg-sub">'+(all?'모두 수고하셨습니다. 점수를 확인해 주세요.':'숫자 키나 카드를 눌러 주제를 고르세요 · 주제마다 9문제')+'</p>'+
          '<div class="pg-topics">'+TOPICS.map((t,i)=>'<button class="pg-topic'+(s.done.includes(i)?' done':'')+'" data-act="topic" data-i="'+i+'"><i>'+(i+1)+'</i><b>'+t.name+'</b><small>'+(s.done.includes(i)?'완료 ✓':t.items.length+'문제')+'</small></button>').join('')+'</div>'+
          hint([['1~4','주제 선택']])+'</div>';
      }else if(p==='topic'){
        const t=TOPICS[s.topic];
        root.innerHTML='<div class="rg-view pg-quick topic"><span class="pill">주제 '+(s.topic+1)+'</span><h2 class="rg-strip big">'+t.name+'</h2><p class="pg-guide">'+t.guide+'</p>'+
          hint([['Enter','첫 문제'],['Esc','주제 선택으로']])+'</div>';
      }else{
        const t=TOPICS[s.topic], it=s.items[s.i];
        root.innerHTML='<div class="rg-view pg-quick q'+(s.shown?' shown':'')+'">'+
          '<div class="pg-q-top"><span class="pill">'+t.name+' · '+(s.i+1)+' / '+t.items.length+'</span><button class="btn sm cream" data-act="select">← 주제 선택</button></div>'+
          '<div class="pg-q-body" data-act="next">'+
            (it.img?'<img src="'+it.img+'" alt="">':'<div class="pg-q-text">'+esc(it.q)+'</div>')+
            (it.sub?'<div class="pg-q-sub">'+esc(it.sub)+'</div>':'')+
            (it.a?'<div class="pg-q-ans"><b>'+esc(it.a)+'</b>'+(it.from?'<small>〈'+esc(it.from)+'〉</small>':'')+'</div>':'')+
          '</div>'+
          '<div class="pg-bar"><i'+(s.shown?' class="off"':'')+'></i><span>TIME UP</span></div>'+
          hint([['Enter',it.a&&!s.shown?'정답 보기':'다음 문제'],['←','이전'],['Esc','주제 선택으로']])+'</div>';
        if(!s.shown) timer=setTimeout(()=>{ const b=root.querySelector('.pg-bar'); if(b){ b.classList.add('up'); beep(330,.25); } },LIMIT*1000);
      }
    }
    function next(){
      const p=s.phase;
      if(p==='intro'){ s.phase='select'; }
      else if(p==='select') return;
      else if(p==='topic'){ s.phase='q'; s.i=0; s.shown=false; }
      else{
        const t=TOPICS[s.topic], it=s.items[s.i];
        if(it.a&&!s.shown) s.shown=true;
        else if(s.i+1<t.items.length){ s.i++; s.shown=false; }
        else{ if(!s.done.includes(s.topic)) s.done.push(s.topic); s.phase='select'; }
      }
      render();
    }
    function prev(){
      if(s.phase!=='q') return;
      if(s.shown) s.shown=false;
      else if(s.i>0){ s.i--; s.shown=!!s.items[s.i].a; }
      else s.phase='topic';
      render();
    }
    function pick(i){ if(s.phase==='select'&&TOPICS[i]){ s.topic=i; s.items=P.shuffle(TOPICS[i].items); s.phase='topic'; render(); } }   // 주제를 고를 때마다 문제 순서를 새로 섞는다
    return {
      fs:true,
      open(){ s=fresh(); render(); },
      close(){ clearTimeout(timer); },
      act(a,el){ if(a==='next') next(); else if(a==='topic') pick(+el.dataset.i); else if(a==='select'){ s.phase='select'; render(); } },
      key(k,enter,num){
        if(enter||k==='Space'||k==='ArrowRight') next();
        else if(k==='ArrowLeft') prev();
        else if(k==='Escape'||k==='KeyQ'){ if(s.phase==='q'||s.phase==='topic'){ s.phase='select'; render(); } }
        else if(num>=0) pick(num);
      },
      _state:()=>s, TOPICS
    };
  })();

  /* ============================================================
     탁구 컵스 — 오프라인 게임, 안내만
     ============================================================ */
  const Cups=(function(){
    const root=$('cups');
    return {
      fs:true,
      open(){
        root.innerHTML='<div class="rg-view pg-cups">'+head('탁구 컵스','<button class="btn sm indigo" data-act="fs">⛶ 전체화면 (F)</button>')+
          '<p class="rg-sub">테이블에서 진행하는 오프라인 게임이에요 🏓</p>'+
          '<div class="pg-cups-body">'+
            '<section><h3>게임 방법</h3><ol>'+
              '<li>탁구공을 던져서 컵을 뒤로 쓰러트리기</li>'+
              '<li>쓰러진 컵에 탁구공을 던져 넣으면 성공</li></ol></section>'+
            '<section><h3>규칙</h3><ul>'+
              '<li>총 <mark>4개의 컵</mark>에 탁구공을 다 넣으면 성공</li>'+
              '<li>성공하는 데 걸린 <mark>시간</mark>으로 순위 결정</li>'+
              '<li>탁구공은 팀당 <mark>16개</mark>씩 주어짐</li>'+
              '<li>떨어진 공은 직접 주워 와야 함</li>'+
              '<li>금 넘어서 던지면 <mark>10초 추가</mark></li></ul></section>'+
          '</div>'+hint([['F','전체화면']])+'</div>';
      },
      close(){}, act(){}, key(){}
    };
  })();

  /* ============================================================
     열기 / 닫기 / 입력
     ============================================================ */
  const MODS={teams:Teams,ten:Ten,quick:Quick,cups:Cups};
  let current=null;
  function open(id,auto){
    const m=MODS[id]; if(!m) return;
    current=id; go(id);
    try{ history.replaceState(null,'','#'+id); }catch(e){}
    if(m.fs&&!auto) FS.on();
    m.open();
  }
  function close(){
    if(current) MODS[current].close();
    current=null;
    try{ history.replaceState(null,'',location.pathname); }catch(e){}
    go('hub');
  }
  Object.keys(MODS).forEach(id=>$(id).addEventListener('click',e=>{
    const el=e.target.closest('[data-act]'); if(!el) return;
    const a=el.dataset.act;
    if(a==='hub') close();
    else if(a==='fs'){ FS.active()?FS.off():FS.on(); }
    else MODS[id].act(a,el);
  }));
  document.addEventListener('keydown',e=>{
    if(!current||$(current).hidden||e.metaKey||e.ctrlKey||e.altKey||e.repeat) return;
    const k=e.code, d=/^(Digit|Numpad)([1-9])$/.exec(k), num=d?+d[2]-1:-1, enter=k==='Enter'||k==='NumpadEnter';   // e.code: 한글 입력 상태에서도 동작
    if(k==='KeyF'){ FS.active()?FS.off():FS.on(); return; }
    if(enter||k==='Space') e.preventDefault();             // 포커스된 버튼이 대신 눌리지 않게
    MODS[current].key(k,enter,num);
  });
  const h=location.hash.slice(1);
  if(MODS[h]) open(h,true);

  return {open,close,teams:savedTeams,_ten:Ten,_quick:Quick};
})();
