/* ============================================================
   파티게임 공통 로직 (화면과 무관한 순수 함수)
   브라우저: window.PartyCore / Node: require('./party-core.js')
   ============================================================ */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory();
  else root.PartyCore=factory();
})(typeof self!=='undefined'?self:this,function(){

  function shuffle(a,rng){
    rng=rng||Math.random;
    const b=a.slice();
    for(let i=b.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; }
    return b;
  }
  /* 이름 목록을 섞어 sizes 대로 나눈다. 예: 13명, [5,4,4] */
  function splitTeams(names,sizes,rng){
    const s=shuffle(names,rng), out=[];
    let p=0;
    for(const n of sizes){ out.push(s.slice(p,p+n)); p+=n; }
    return out;
  }

  /* 딱 10초 — 한 라운드 채점
     times: 팀별 멈춘 시각(초). 누르지 않았으면 null
     목표에 가까운 순서로 3·2·1점, 오차가 ±0.05초 안이면 +2점. 기록은 0.01초 단위로 비교(같으면 같은 순위) */
  function scoreTen(times,target){
    const cs=times.map(t=>t==null?null:Math.round(t*100)-Math.round(target*100));   // 오차(1/100초)
    return cs.map((d,i)=>{
      if(d==null) return {time:null,diff:null,rank:null,points:0,bonus:0};
      const rank=1+cs.filter(o=>o!=null&&Math.abs(o)<Math.abs(d)).length;
      return {time:Math.round(times[i]*100)/100,diff:d/100,rank,points:[3,2,1][rank-1]||0,bonus:Math.abs(d)<=5?2:0};
    });
  }

  return {shuffle,splitTeams,scoreTen};
});
