// Polish version: separate storage namespace
try{const _ls=window.localStorage;const _wrap={getItem:k=>_ls.getItem('pl:'+k),setItem:(k,v)=>_ls.setItem('pl:'+k,v),removeItem:k=>_ls.removeItem('pl:'+k)};Object.defineProperty(window,'localStorage',{value:_wrap});}catch(e){}
const $ = (id) => document.getElementById(id);
const fields = ['exercise','prep','work','shortRest','cycles','longRest','sets','voice'];
const defaultSettings = { exercise:'Deska', prep:10, work:30, shortRest:15, cycles:4, longRest:60, sets:3, voice:true };
let workouts = [], editingId = null;
let programs = [], editingProgramId = null, programDraft = [];
let timer = { id:null, settings:null, phase:'ready', set:1, cycle:1, remaining:0, duration:0, endAt:0, interval:null, running:false, halfway:false, lastCountdown:Infinity, lastWorkCountdown:Infinity, readyWarning:false };
let audioContext = null;

const personalProgram = [
  { exercise:'Bird dog', note:'Ustaw się w klęku podpartym. Przeciwna ręka do przodu i noga do tyłu, przytrzymaj 10 sekund. Łącznie 6 razy na każdą stronę.', restCue:'Zmieniamy stronę', prep:30, work:10, shortRest:3, cycles:12, longRest:0, sets:1, voice:true },
  { exercise:'Dotykanie pięt w leżeniu', note:'Połóż się na plecach, kolana ugięte. Lekko unieś głowę, łopatki i klatkę piersiową. Dotykaj pięt w rytmie sygnałów: lewa, prawa, po 15 razy na stronę.', prep:30, work:60, shortRest:0, cycles:1, longRest:30, sets:3, voice:true, rhythm:2 },
  { exercise:'Martwy robak z dotknięciem piętą', note:'Połóż się na plecach, nogi ugięte pod kątem prostym. Lekko unieś głowę i łopatki. W rytmie sygnałów opuszczaj piętę do podłogi, po 15 razy na stronę. Odcinek lędźwiowy dociśnięty do podłogi.', prep:30, work:70, shortRest:0, cycles:1, longRest:30, sets:3, voice:true, rhythm:2 },
  { exercise:'Głębokie przysiady z hantlą', note:'Stań i trzymaj jedną hantlę 5 kilogramów przy klatce piersiowej. 10 głębokich przysiadów, powoli, bez odbicia na dole.', prep:40, work:45, shortRest:0, cycles:1, longRest:60, sets:2, voice:true },
  { exercise:'Martwy ciąg rumuński z hantlami', note:'Weź dwie hantle po 5 kilogramów. Kolana lekko ugięte, biodra do tyłu, hantle wzdłuż nóg w dół. 10 powtórzeń.', prep:35, work:45, shortRest:0, cycles:1, longRest:45, sets:2, voice:true },
  { exercise:'Most biodrowy z unoszeniem nogi', note:'Połóż się na plecach i unieś biodra. Trzymaj biodra w górze, prostuj nogę do góry w rytmie sygnałów, po 8 razy na stronę.', prep:35, work:48, shortRest:0, cycles:1, longRest:40, sets:3, voice:true, rhythm:3 },
  { exercise:'Unoszenie nogi w leżeniu na brzuchu', note:'Połóż się na brzuchu, czoło na dłoniach. W rytmie sygnałów unoś prostą nogę niezbyt wysoko, po 15 razy na stronę. Biodra dociśnięte do podłogi.', prep:35, work:58, shortRest:0, cycles:1, longRest:40, sets:3, voice:true, rhythm:2 },
  { exercise:'Deska boczna na łokciu', note:'Połóż się na boku z podporem na łokciu. Trzymaj 20 sekund, potem zmień stronę. Łącznie 5 razy na każdą stronę.', restCue:'Stop. Zmieniamy stronę', prep:35, work:20, shortRest:8, cycles:10, longRest:0, sets:1, voice:true },
  { exercise:'Pompki', note:'Przyjmij pozycję podporu przodem. 10 pompek, ciało w jednej linii, nie wyginaj odcinka lędźwiowego.', prep:35, work:35, shortRest:0, cycles:1, longRest:45, sets:2, voice:true },
  { exercise:'Deska na łokciach', note:'Podpór na łokciach i palcach stóp. Trzymaj 45 sekund, ciało w jednej linii, biodra nie opadają.', prep:35, work:45, shortRest:0, cycles:1, longRest:45, sets:3, voice:true, cue15:'Trzymaj się! Zostało piętnaście sekund.' }
];
const personalBackProgramMeta = Object.freeze({ id:'personal-back-program', version:'original-restored', isPersonalProgram:true });
personalProgram.forEach((e)=>Object.freeze(e)); Object.freeze(personalProgram);
// ===== Program rehabilitacyjny na odcinek lędźwiowy: poziomy obciążenia (poziom 2 = dokładny oryginał powyżej) =====
const BACK_ID='personal-back-program';
// Per level: [sets, reps, workSec, kg] ; reps = per side where applicable, kg null = no weight
const backLevels=[
 [[1,5,8,null],[1,6,10,null],[1,6,12,null],[1,6,14,null],[1,6,15,null]],
 [[2,12,48,null],[3,15,60,null],[3,16,64,null],[3,17,68,null],[3,18,72,null]],
 [[2,12,58,null],[3,15,70,null],[3,16,74,null],[3,17,78,null],[3,18,82,null]],
 [[2,8,36,0],[2,10,45,5],[2,11,50,5],[2,12,54,5],[2,12,54,6]],
 [[2,8,36,3],[2,10,45,5],[2,11,50,5],[2,12,54,5],[2,12,54,6]],
 [[2,8,48,null],[3,8,48,null],[3,9,54,null],[3,10,60,null],[3,10,60,null]],
 [[2,12,48,null],[3,15,58,null],[3,16,61,null],[3,17,64,null],[3,18,68,null]],
 [[1,3,15,null],[1,5,20,null],[1,5,22,null],[1,5,25,null],[1,5,30,null]],
 [[2,6,25,null],[2,10,35,null],[2,11,39,null],[2,12,42,null],[2,12,42,null]],
 [[2,30,30,null],[3,45,45,null],[3,50,50,null],[3,55,55,null],[3,60,60,null]]
];
const backPerSide=[true,true,true,false,false,true,true,true,false,false];
const backHold=[true,false,false,false,false,false,false,true,false,true];
function backProgramLevel(){ const v=Number(localStorage.getItem('myProgramLevel:'+BACK_ID)||2); return Math.max(1,Math.min(5,v||2)); }
function backAdj(i){ return Math.max(-4,Math.min(4,Number(localStorage.getItem(`myAdj:${BACK_ID}:${i}`)||0))); }
function backEffLevel(i){ return Math.max(1,Math.min(5,backProgramLevel()+backAdj(i))); }
function backManual(i){ try{return JSON.parse(localStorage.getItem('backManual:'+i)||'{}');}catch(e){return {};} }
function backParams(i){
  const lvl=backEffLevel(i); const [sets,reps,work,kg]=backLevels[i][lvl-1];
  const m=backManual(i);
  return {lvl,sets:m.sets||sets,reps:m.reps||reps,work:m.work||work,rest:(m.rest!==undefined?m.rest:null),
    kg:(kg===null?null:(m.kg!==undefined&&m.kg!==null&&m.kg!==''?Number(m.kg):kg)),
    auto:{sets,reps,work,kg},manual:m};
}
function backNote(i,pr){
  let note=personalProgram[i].note;
  const kgTxt=pr.kg===0?'bez obciążenia':pr.kg;
  if(i===0) note=note.replace(/przytrzymaj \d+ sekund\. Łącznie \d+ razy/,`przytrzymaj ${pr.work} sekund. Łącznie ${pr.reps} razy`);
  if(i===1||i===2||i===6) note=note.replace(/po \d+ razy na stronę/,`po ${pr.reps} razy na stronę`);
  if(i===3) note=pr.kg>0?note.replace(/jedną hantlę [\d.,]+ kilogramów/,`jedną hantlę ${pr.kg} kilogramów`).replace(/\d+ głębokich przysiadów/,`${pr.reps} głębokich przysiadów`)
    :note.replace('trzymaj jedną hantlę 5 kilogramów przy klatce piersiowej','wyciągnij ręce przed siebie, bez obciążenia').replace(/\d+ głębokich przysiadów/,`${pr.reps} głębokich przysiadów`);
  if(i===4) note=note.replace(/dwie hantle po [\d.,]+ kilogramów/,`dwie hantle po ${pr.kg} kilogramów`).replace(/\d+ powtórzeń/,`${pr.reps} powtórzeń`);
  if(i===5) note=note.replace(/po \d+ razy na stronę/,`po ${pr.reps} razy na stronę`);
  if(i===7) note=note.replace(/Trzymaj \d+ sekund/,`Trzymaj ${pr.work} sekund`).replace(/Łącznie \d+ razy/,`Łącznie ${pr.reps} razy`);
  if(i===8) note=note.replace(/\d+ pompek/,`${pr.reps} pompek`);
  if(i===9) note=note.replace(/Trzymaj \d+ sekund/,`Trzymaj ${pr.work} sekund`);
  return note;
}
function setsWord(n){ return n===1?'seria':(n>=2&&n<=4?'serie':'serii'); }
function backSummary(i,pr,base){
  if(backHold[i]&&i!==9) return base.shortRest?`Na zmianę strony — ${base.shortRest} ${base.shortRest===3?'sekundy':'sekund'}.`:'';
  const parts=[`${pr.sets} ${setsWord(pr.sets)}`];
  if(base.longRest) parts.push(`odpoczynek między seriami ${base.longRest} sekund`);
  return parts.join(', ')+'.';
}
function buildBackQueue(){
  return personalProgram.map((base,i)=>{
    const pr=backParams(i);
    const isExactL2 = pr.lvl===2 && !Object.keys(pr.manual).length;
    const e={...base,prep:i>0?60:base.prep,sets:pr.sets,work:pr.work,longRest:(pr.rest!==null&&pr.rest!==undefined?pr.rest:base.longRest),art:['back-01-bird-dog','back-02-heel-touches','back-03-dead-bug','back-04-goblet-squat','back-05-romanian-deadlift','back-06-glute-bridge','back-07-prone-leg-lift','back-08-side-plank','back-09-push-ups','back-10-elbow-plank'][i]};
    if(i===0||i===7) e.cycles=pr.reps*2;
    e.note=backNote(i,pr);
    e.shortLine=`Poziom ${pr.lvl} • ${i===9?`${pr.sets} × ${pr.work} sek`:backHold[i]?`${pr.reps}/stronę × ${pr.work} sek`:`${pr.sets} × ${pr.reps}${backPerSide[i]?'/stronę':''}`}${pr.kg?` • ${pr.kg} kg${i===4?'/rękę':''}`:''}`;
    e.backVoice=true; e.backSummary=backSummary(i,pr,{...base,longRest:e.longRest});
    return e;
  });
}

function stepRow(label,value,unit,attr){return `<div class="step-row"><span>${label}</span><button type="button" data-step="${attr}|-1" aria-label="Mniej">−</button><strong>${value}${unit?' '+unit:''}</strong><button type="button" data-step="${attr}|1" aria-label="Więcej">+</button></div>`;}
let openExercise=sessionStorage.getItem('openExercise')||'';
function backCardHtml(p,q){
  const lvl=backProgramLevel();
  const rows=personalProgram.map((base,i)=>{
    const pr=backParams(i); const adj=backAdj(i);
    const restVal=pr.rest!==null&&pr.rest!==undefined?pr.rest:base.longRest;
    const sum=i===9?`${pr.sets}×${pr.work} sek`:backHold[i]?`${pr.reps}/str. × ${pr.work} sek`:`${pr.sets}×${pr.reps}${backPerSide[i]?'/str.':''} · ${pr.work} sek`;
    return `<details class="ex-row" data-exrow="${BACK_ID}|${i}" ${openExercise===BACK_ID+'|'+i?'open':''}>
    <summary><span>${base.exercise}</span><small>${sum}${pr.kg?` · ${pr.kg} kg`:''}</small></summary>
    <div class="ex-body">
    ${stepRow('Korekta poziomu',(adj>0?'+':'')+adj,'',`adj|${BACK_ID}|${i}|1`)}
    ${stepRow('Serie',pr.sets,'',`b|${i}|sets|1`)}
    ${stepRow(backHold[i]?'Powtórzeń na stronę':'Powtórzenia',pr.reps,'',`b|${i}|reps|1`)}
    ${stepRow(backHold[i]?'Przytrzymanie':'Praca',pr.work,'sek',`b|${i}|work|5`)}
    ${base.longRest?stepRow('Odpoczynek',restVal,'sek',`b|${i}|rest|5`):''}
    ${pr.auto.kg!==null?stepRow(i===4?'Masa, kg/rękę':'Masa hantli, kg',pr.kg,'',`b|${i}|kg|0.5`):''}
    <button type="button" class="reset-btn" data-mreset="${BACK_ID}|${i}">Resetuj do automatycznych</button>
    </div></details>`;
  }).join('');
  return `<p class="card-info">Poziom programu:<span class="level-selector">${[1,2,3,4,5].map((l)=>`<button type="button" class="${lvl===l?'active-level':''}" data-mprog="${BACK_ID}|${l}">${l}</button>`).join('')}</span></p>
  <details ${openMySettings===BACK_ID?'open':''} data-mdetails="${BACK_ID}"><summary>Ustawienia ćwiczeń</summary>${rows}</details>
  <details><summary>Skład programu</summary>${q.map((e,i)=>`<p class="card-info">${i+1}. ${e.exercise} — ${e.shortLine} · przygotowanie ${e.prep} sek${e.longRest?`, odpoczynek ${e.longRest} sek`:''}${e.shortRest?`, zmiana strony ${e.shortRest} sek`:''}</p>`).join('')}</details>`;
}

let programQueue = [], programIndex = 0, wakeLock = null, currentProgramName = 'Trening', workoutStartedAt = 0;
const demoProgram=[
 {exercise:'Przysiady',note:'Stopy na szerokość barków, rób przysiady powoli, 10 razy.',prep:25,work:30,shortRest:0,cycles:1,longRest:0,sets:1,voice:true},
 {exercise:'Deska na łokciach',note:'Podpór na łokciach i palcach stóp, ciało w jednej linii.',prep:25,work:30,shortRest:0,cycles:1,longRest:0,sets:1,voice:true},
 {exercise:'Dotykanie pięt w leżeniu',note:'Połóż się na plecach, kolana ugięte, dotykaj pięt w rytmie sygnałów.',prep:25,work:30,shortRest:0,cycles:1,longRest:0,sets:1,voice:true,rhythm:2}
];
const templates=[
 {name:'Poranna rozgrzewka',info:'5 ćwiczeń · około 10 minut',exercises:[
  {exercise:'Skłony głowy',note:'Powoli przechylaj głowę w lewo i w prawo.',prep:10,work:40,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Krążenia barków',note:'Krążenia barków do tyłu.',prep:10,work:40,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Skłony tułowia',note:'Pochylaj się do nóg, plecy proste.',prep:10,work:40,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Przysiady',note:'Powolne przysiady, 12 razy.',prep:15,work:45,shortRest:0,cycles:1,longRest:20,sets:2,voice:true},
  {exercise:'Deska',note:'Trzymaj ciało w jednej linii.',prep:15,work:40,shortRest:0,cycles:1,longRest:0,sets:1,voice:true}]},
 {name:'Plecy i core',info:'5 ćwiczeń · około 15 minut',exercises:[
  {exercise:'Bird dog',note:'Przeciwna ręka i noga, przytrzymaj 10 sekund.',prep:20,work:10,shortRest:3,cycles:12,longRest:0,sets:1,voice:true,restCue:'Zmieniamy stronę'},
  {exercise:'Most biodrowy',note:'Unoś biodra i trzymaj 3 sekundy w górze.',prep:15,work:45,shortRest:0,cycles:1,longRest:30,sets:2,voice:true},
  {exercise:'Martwy robak',note:'Opuszczaj piętę do podłogi w rytmie sygnałów.',prep:15,work:50,shortRest:0,cycles:1,longRest:30,sets:2,voice:true,rhythm:2},
  {exercise:'Deska boczna',note:'Trzymaj 20 sekund, potem zmień stronę.',prep:15,work:20,shortRest:8,cycles:6,longRest:0,sets:1,voice:true,restCue:'Stop. Zmieniamy stronę'},
  {exercise:'Deska na łokciach',note:'Ciało w jednej linii, biodra nie opadają.',prep:15,work:45,shortRest:0,cycles:1,longRest:0,sets:1,voice:true}]},
 {name:'Nogi w domu',info:'4 ćwiczenia · około 15 minut',exercises:[
  {exercise:'Przysiady',note:'15 powolnych przysiadów.',prep:15,work:50,shortRest:0,cycles:1,longRest:40,sets:3,voice:true},
  {exercise:'Wykroki w tył',note:'Po 8 razy na nogę, trzymaj się krzesła, jeśli trzeba.',prep:15,work:50,shortRest:0,cycles:1,longRest:40,sets:2,voice:true},
  {exercise:'Most biodrowy',note:'Unoś biodra, napinaj pośladki w górze.',prep:15,work:45,shortRest:0,cycles:1,longRest:30,sets:3,voice:true},
  {exercise:'Wspięcia na palce',note:'Powoli w górę i w dół, 15 razy.',prep:10,work:40,shortRest:0,cycles:1,longRest:0,sets:2,voice:true}]},
 {name:'Rozciąganie przed snem',info:'4 ćwiczenia · około 8 minut',exercises:[
  {exercise:'Kot-krowa',note:'W klęku podpartym powoli zaokrąglaj i wyginaj plecy.',prep:15,work:60,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Kolana do klatki piersiowej',note:'Połóż się na plecach i delikatnie przyciągnij kolana do klatki piersiowej.',prep:10,work:60,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Rozciąganie tylnej części uda',note:'Noga prosta, sięgaj do palców bez bólu.',prep:10,work:45,shortRest:5,cycles:2,longRest:0,sets:1,voice:true,restCue:'Zmieniamy nogę'},
  {exercise:'Pozycja dziecka',note:'Usiądź na piętach, ręce do przodu, oddychaj spokojnie.',prep:10,work:60,shortRest:0,cycles:1,longRest:0,sets:1,voice:true}]}
];
function renderTemplates(){ $('templateList').innerHTML=templates.map((t,i)=>`<article class="workout-card"><h2 class="card-title">${t.name}</h2><p class="card-info">${t.info}</p><div class="card-actions"><button class="play" data-template="${i}">▶ Start</button></div></article>`).join(''); }
function historyDates(){ return JSON.parse(localStorage.getItem('workoutHistory')||'[]'); }
function renderHistory(){ const dates=new Set(historyDates()); const days=['Pon','Wt','Śr','Czw','Pt','Sob','Niedz']; const now=new Date(); const monday=new Date(now); monday.setDate(now.getDate()-((now.getDay()+6)%7)); let done=0; $('weekDots').innerHTML=days.map((d,i)=>{ const date=new Date(monday); date.setDate(monday.getDate()+i); const key=date.toISOString().slice(0,10); const hit=dates.has(key); if(hit)done++; return `<button type="button" class="week-day${hit?' done':''}${key===now.toISOString().slice(0,10)?' today':''}" data-day="${key}"><span>${d}</span><small>${date.getDate()}</small><i>${hit?'✓':'·'}</i></button>`; }).join(''); let streak=0; const cursor=new Date(); while(dates.has(cursor.toISOString().slice(0,10))){streak++;cursor.setDate(cursor.getDate()-1);} $('historyText').textContent=done?`Treningów w tym tygodniu: ${done}${streak>1?` · seria ${streak} dni`:''}. Tak trzymaj!`:'Na razie pusto. Pierwszy trening — dziś?'; }
function historyEntries(){ return JSON.parse(localStorage.getItem('workoutEntries')||'[]'); }
function recordHistory(){ const dates=historyDates(); const key=new Date().toISOString().slice(0,10); if(!dates.includes(key)){dates.push(key);localStorage.setItem('workoutHistory',JSON.stringify(dates));} const entries=historyEntries(); entries.unshift({date:key,name:currentProgramName,minutes:workoutStartedAt?Math.max(1,Math.round((Date.now()-workoutStartedAt)/60000)):null,exercises:programQueue.map((e)=>e.exercise)}); localStorage.setItem('workoutEntries',JSON.stringify(entries.slice(0,100))); renderHistory(); }
function showHistoryDay(key){ const entries=historyEntries().filter((e)=>e.date===key); $('historyDetail').innerHTML=entries.length?entries.map((e)=>`<p><strong>${escapeHtml(e.name)}</strong><br>${e.exercises.map(escapeHtml).join(' · ')}</p>`).join(''):'<p>Tego dnia nie było treningów.</p>'; }
function startQueue(list,name){ programQueue=structuredClone(list); programIndex=0; currentProgramName=name; workoutStartedAt=Date.now(); $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden')); timer={id:'program',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock(); if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(`Zaczynamy: ${name}. Przygotowanie`)); else enter('work',timer.settings.work,`Start. ${timer.settings.exercise}`,'start'); timer.interval=setInterval(tick,200); updateTimer(); }
async function shareResult(){ const minutes=Math.max(1,Math.round((Date.now()-workoutStartedAt)/60000)); const canvas=document.createElement('canvas'); canvas.width=1080; canvas.height=1920; const c=canvas.getContext('2d'); const g=c.createLinearGradient(0,0,1080,1920); g.addColorStop(0,'#0a1430'); g.addColorStop(.55,'#16264d'); g.addColorStop(1,'#3a2b3f'); c.fillStyle=g; c.fillRect(0,0,1080,1920); c.fillStyle='rgba(255,190,120,.5)'; for(let i=0;i<70;i++){c.beginPath();c.arc(Math.random()*1080,Math.random()*1920,3+Math.random()*16,0,7);c.fill();} c.fillStyle='#fff'; c.textAlign='center'; c.font='800 58px system-ui'; c.fillText('Timer 🎅',540,300); c.font='700 72px system-ui'; c.fillText('TRENING',540,620); c.fillText('UKOŃCZONY',540,710); c.font='600 60px system-ui'; c.fillText(currentProgramName,540,880); c.font='500 52px system-ui'; c.fillText(`${minutes} min · ${programQueue.length} ćwiczeń`,540,1010); c.font='500 44px system-ui'; c.fillText(new Date().toLocaleDateString('pl-PL'),540,1140); c.font='700 54px system-ui'; c.fillText('Świetna robota!',540,1420); const blob=await new Promise((r)=>canvas.toBlob(r,'image/png')); const file=new File([blob],'timer-result.png',{type:'image/png'}); if(navigator.canShare && navigator.canShare({files:[file]})) await navigator.share({files:[file],title:'Mój trening'}); else { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='timer-result.png'; a.click(); } }

async function requestWakeLock() { try { if('wakeLock' in navigator && timer.running) wakeLock=await navigator.wakeLock.request('screen'); } catch(e) {} }
async function releaseWakeLock() { try { await wakeLock?.release(); } catch(e) {} wakeLock=null; }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && timer.running) requestWakeLock(); });


function makeId() { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function number(id, min) { const value = Number($(id).value); return Number.isFinite(value) ? Math.max(min, Math.floor(value)) : min; }
function readForm() { return { exercise:$('exercise').value.trim() || 'Ćwiczenie', prep:number('prep',0), work:number('work',1), shortRest:number('shortRest',0), cycles:number('cycles',1), longRest:number('longRest',0), sets:number('sets',1), voice:$('voice').checked }; }
function writeForm(s) { fields.forEach((field) => { $(field).type === 'checkbox' ? $(field).checked=!!s[field] : $(field).value=s[field]; }); }
function save() { localStorage.setItem('myIntervalWorkouts', JSON.stringify(workouts)); }
function savePrograms() { localStorage.setItem('myPrograms', JSON.stringify(programs)); }
function escapeHtml(text) { const e=document.createElement('span'); e.textContent=text; return e.innerHTML; }
function restore() {
  const stored = JSON.parse(localStorage.getItem('myIntervalWorkouts') || 'null');
  if (Array.isArray(stored) && stored.length) workouts=stored;
  else {
    const old = JSON.parse(localStorage.getItem('intervalTimerPresets') || 'null');
    if (old?.presets?.length) workouts=old.presets.map((p) => ({ id:p.id || makeId(), settings:{...defaultSettings,...p.settings} }));
    else workouts=[{ id:makeId(), settings:{...defaultSettings} }];
    save();
  }
  programs = JSON.parse(localStorage.getItem('myPrograms') || '[]');
  renderLibrary(); renderPrograms(); renderHistory(); if(localStorage.getItem('howHidden')){ $('howItWorks').classList.add('hidden'); $('howButton').classList.remove('hidden'); } else if(!localStorage.getItem('howSeen')){ $('howItWorks').open=true; localStorage.setItem('howSeen','1'); }
}
function show(view) { ['libraryView','editorView','programEditorView','ideaView','timerView'].forEach((id) => $(id).classList.toggle('hidden', id !== view)); document.body.classList.toggle('timer-open', view==='timerView'); }
function renderLibrary() {
  $('workoutList').innerHTML=workouts.map((item) => {
    const s=item.settings, minutes=Math.ceil((s.prep+s.sets*(s.cycles*s.work+Math.max(0,s.cycles-1)*s.shortRest)+Math.max(0,s.sets-1)*s.longRest)/60);
    return `<article class="workout-card"><h2 class="card-title">${escapeHtml(s.exercise)}</h2><p class="card-info">${s.work} sek praca · ${s.cycles} powt. × ${s.sets} serii · około ${minutes} min</p><div class="card-actions"><button class="play" data-action="play" data-id="${item.id}">▶ Start</button><button class="edit" data-action="edit" data-id="${item.id}">Zmień</button><button class="delete" data-action="delete" data-id="${item.id}" aria-label="Usuń ${escapeHtml(s.exercise)}">Usuń</button></div></article>`;
  }).join('');
}
function programMinutes(list) { return Math.ceil(list.reduce((sum,s)=>sum+s.prep+s.sets*(s.cycles*s.work+Math.max(0,s.cycles-1)*s.shortRest)+Math.max(0,s.sets-1)*s.longRest,0)/60); }
function renderPrograms() {
  $('programList').innerHTML=programs.length ? programs.map((item)=>`<article class="workout-card"><h2 class="card-title">${escapeHtml(item.name)}</h2><p class="card-info">${item.exercises.length} ćwiczeń · około ${programMinutes(item.exercises)} min</p><div class="card-actions"><button class="play" data-paction="play" data-id="${item.id}">▶ Start</button><button class="edit" data-paction="edit" data-id="${item.id}">Zmień</button><button class="edit" data-paction="copy" data-id="${item.id}">Kopia</button><button class="delete" data-paction="delete" data-id="${item.id}">Usuń</button></div></article>`).join('') : '<button type="button" class="intro intro-add" id="emptyAddProgram">Na razie pusto. Naciśnij +, aby złożyć pierwszy trening.</button>';
}
document.addEventListener('click',(e)=>{if(e.target.closest('#emptyAddProgram'))openProgramEditor(null);});
function renderProgramDraft() {
  $('programExercises').innerHTML=programDraft.map((s,i)=>`<fieldset class="program-exercise"><legend>${i+1}. ${escapeHtml(s.exercise || 'Ćwiczenie')}</legend>
  <label>Nazwa<input data-idx="${i}" data-field="exercise" type="text" maxlength="40" value="${escapeHtml(s.exercise)}"></label>
  <div class="grid">
  <label>Przygotowanie, sek.<input data-idx="${i}" data-field="prep" type="number" min="0" max="600" inputmode="numeric" value="${s.prep}"></label>
  <label>Praca, sek.<input data-idx="${i}" data-field="work" type="number" min="1" max="3600" inputmode="numeric" value="${s.work}"></label>
  <label>Odpoczynek między powtórzeniami, sek.<input data-idx="${i}" data-field="shortRest" type="number" min="0" max="3600" inputmode="numeric" value="${s.shortRest}"></label>
  <label>Powtórzeń w serii<input data-idx="${i}" data-field="cycles" type="number" min="1" max="100" inputmode="numeric" value="${s.cycles}"></label>
  <label>Serie<input data-idx="${i}" data-field="sets" type="number" min="1" max="50" inputmode="numeric" value="${s.sets}"></label>
  <label>Przerwa do następnego ćwiczenia, sek.<input data-idx="${i}" data-field="longRest" type="number" min="0" max="3600" inputmode="numeric" value="${s.longRest}"></label>
  </div>
  <div class="card-actions"><button type="button" class="edit" data-move="-1" data-idx="${i}">↑ Wyżej</button><button type="button" class="edit" data-move="1" data-idx="${i}">↓ Niżej</button><button type="button" class="delete" data-remove="${i}">Usuń</button></div></fieldset>`).join('');
}
function syncProgramDraft() { document.querySelectorAll('#programExercises input[data-field]').forEach((input)=>{ const s=programDraft[Number(input.dataset.idx)]; if(!s) return; s[input.dataset.field]=input.dataset.field==='exercise' ? input.value.trim() : Math.max(input.dataset.field==='work'||input.dataset.field==='cycles'||input.dataset.field==='sets'?1:0, Math.floor(Number(input.value)||0)); }); }
function openProgramEditor(item) { editingProgramId=item?.id || null; $('programName').value=item?.name || ''; programDraft=item ? structuredClone(item.exercises) : [{...defaultSettings,exercise:'',voice:true}]; $('programEditorTitle').textContent=item ? 'Zmień trening' : 'Nowy trening'; renderProgramDraft(); show('programEditorView'); }
function submitProgram(event) { event.preventDefault(); syncProgramDraft(); const exercises=programDraft.filter((s)=>s.exercise).map((s)=>({...s,voice:true})); if(!exercises.length) return alert('Dodaj co najmniej jedno ćwiczenie z nazwą.'); const name=$('programName').value.trim() || 'Mój trening'; if(editingProgramId) programs=programs.map((p)=>p.id===editingProgramId?{...p,name,exercises}:p); else programs.push({id:makeId(),name,exercises}); savePrograms(); renderPrograms(); show('libraryView'); }
function startProgram(id) { const item=programs.find((p)=>p.id===id); if(!item) return; programQueue=structuredClone(item.exercises); programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden')); timer={id:'program',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock(); if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(`Zaczynamy trening: ${item.name}. Przygotowanie`)); else enter('work',timer.settings.work,`Start. ${timer.settings.exercise}`,'start'); timer.interval=setInterval(tick,200); updateTimer(); }
function editWorkout(id) { const item=workouts.find((workout) => workout.id===id); if(!item) return; editingId=id; writeForm(item.settings); $('editorTitle').textContent='Zmień ćwiczenie'; show('editorView'); }
function addWorkout() { editingId=null; writeForm({...defaultSettings,exercise:''}); $('editorTitle').textContent='Nowe ćwiczenie'; show('editorView'); $('exercise').focus(); }
function submitEditor(event) { event.preventDefault(); const settings=readForm(); if(editingId) workouts=workouts.map((workout) => workout.id===editingId ? {...workout,settings} : workout); else workouts.push({id:makeId(),settings}); save(); renderLibrary(); show('libraryView'); }
function deleteWorkout(id) { const item=workouts.find((workout)=>workout.id===id); if(!item || !confirm(`Usunąć „${item.settings.exercise}»?`)) return; workouts=workouts.filter((workout)=>workout.id!==id); save(); renderLibrary(); }
function format(seconds) { return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
function phaseText() { return ({ prep:'Przygotowanie', work:'Praca', short:'Odpoczynek', long:'Przerwa', done:'Ćwiczenie zakończone', stopped:'Trening zatrzymany' })[timer.phase] || ''; }
function statusText() { return ({ prep:'Przygotuj się', work:'Pracujemy', short:'Odpoczywamy', long:'Odpoczywamy między seriami', done:'Świetna robota!', stopped:'Bez fanfar. Odpocznij.' })[timer.phase] || ''; }
function updateTimer() {
  const s=timer.settings; if(!s) return;
  $('timerName').textContent=s.exercise; const tp=$('timerProgram'); if(tp)tp.textContent=currentProgramName||''; const tc=$('timerCounter'); if(tc)tc.textContent=programQueue.length?`${programIndex+1} / ${programQueue.length}`:''; $('phase').textContent=phaseText(); $('time').textContent=format(timer.remaining); $('status').textContent=statusText(); $('instruction').textContent=timer.settings.shortLine || timer.settings.note || ''; const artEl=$('exerciseArt'); if(artEl){ if(timer.settings.art){artEl.src=((window.BACK_ART&&window.BACK_ART[timer.settings.art])||(window.ALPHA_ART&&window.ALPHA_ART[timer.settings.art]))||timer.settings.art;artEl.alt=timer.settings.exercise;artEl.classList.remove('hidden');}else artEl.classList.add('hidden'); }
  $('progress').textContent=(timer.phase==='done'||timer.phase==='stopped') ? (programQueue.length ? `Ćwiczenie ${programIndex+1} z ${programQueue.length}` : `Serie: ${s.sets}`) : (s.cycles>1 ? `Powtórzenie ${timer.cycle} z ${s.cycles}${s.sets>1?` · seria ${timer.set} z ${s.sets}`:''}` : `Seria ${timer.set} z ${s.sets}`);
  const prevBtn=$('prevExercise'), nextBtn=$('nextExercise');
  if(prevBtn) prevBtn.disabled=!programQueue.length||programIndex<=0;
  if(nextBtn) nextBtn.disabled=!programQueue.length||programIndex>=programQueue.length-1;
  $('barFill').style.width=`${timer.duration ? Math.max(0,Math.min(100,100*(timer.duration-timer.remaining)/timer.duration)) : 100}%`;
  $('barFill').style.background=timer.phase==='work'?'var(--accent)':'var(--rest)'; document.body.dataset.phase=timer.phase; $('nextUp').textContent=programQueue.length && programIndex<programQueue.length-1 ? `Dalej: ${programQueue[programIndex+1].exercise}` : (programQueue.length ? 'To ostatnie ćwiczenie' : ''); $('pause').textContent=timer.running?'Pauza':'Kontynuuj';
}
function ensureAudio() {
  const Audio=window.AudioContext || window.webkitAudioContext;
  if(!Audio) return null;
  if(!audioContext || audioContext.state==='closed') audioContext=new Audio();
  if(audioContext.state!=='running') { const p=audioContext.resume(); if(p&&p.catch)p.catch(()=>{}); }
  return audioContext;
}
let lastAudioCheck=0;
function audioWatchdog(){ const now=Date.now(); if(now-lastAudioCheck<1500) return; lastAudioCheck=now;
  if(timer.running && (!audioContext || audioContext.state!=='running')) ensureAudio();
  if(timer.running && !wakeLock) requestWakeLock();
}
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && timer.running){ ensureAudio(); requestWakeLock(); } });
function tone(frequency, delay=0, duration=.16, volume=.12) { const v=coachSettings().volume; volume*=Math.max(v,.55); if(v<=0) return;
  const schedule=(context)=>{
    const start=context.currentTime+delay;
    const oscillator=context.createOscillator(), gain=context.createGain();
    oscillator.type='triangle'; oscillator.frequency.setValueAtTime(frequency,start);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.015);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start); oscillator.stop(start+duration+.02);
  };
  let context=ensureAudio(); if(!context) return;
  if(context.state==='running'){ schedule(context); return; }
  // iOS can leave the context 'interrupted' mid-workout (voice, lock, call):
  // resume first, then schedule; if resume fails, rebuild the context once.
  const p=context.resume();
  if(p&&p.then){ p.then(()=>schedule(context)).catch(()=>{ try{context.close();}catch(e){} audioContext=null; const c2=ensureAudio(); if(c2){ const p2=c2.resume(); if(p2&&p2.then)p2.then(()=>schedule(c2)).catch(()=>{}); else schedule(c2);} }); }
  else schedule(context);
}
function soundCue(kind) {
  if(kind==='countUp') return; // osobne sygnały 3-2-1 brzmią w tick()
  if(kind==='start') { tone(880,0,.16,.3); tone(1320,.17,.28,.34); }
  else if(kind==='stop') { tone(660,0,.18,.3); tone(440,.19,.3,.32); }
  else if(kind==='ready') { tone(740,0,.16,.28); tone(740,.22,.16,.28); }
  else if(kind==='final') { tone(660,0,.18,.3); tone(880,.18,.18,.3); tone(1320,.36,.36,.34); }
}
function voice(text, sound='none') {
  if(navigator.vibrate) navigator.vibrate(sound==='final'?[150,70,150]:80);
  soundCue(sound);
  if(timer.settings?.voice && coachSettings().mode!=='off' && 'speechSynthesis' in window) { speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(text); utterance.lang='pl-PL'; utterance.rate=.92; const voices=speechSynthesis.getVoices().filter((v)=>v.lang && v.lang.toLowerCase().startsWith('pl')); const preferred=['Zosia','Ewa','Google polski','Maja','Krzysztof']; const russian=preferred.map((name)=>voices.find((v)=>v.name.includes(name))).find(Boolean) || voices.find((v)=>/enhanced|premium|natural/i.test(v.name)) || voices[0]; if(russian) utterance.voice=russian; utterance.pitch=1.05; speechSynthesis.speak(utterance); }
}
function isRest() { return timer.phase==='prep' || timer.phase==='short' || timer.phase==='long'; }
function enter(phase, seconds, cue, sound='none') { timer.phase=phase; timer.duration=seconds; timer.remaining=seconds; timer.endAt=Date.now()+seconds*1000; timer.halfway=false; timer.cue15Done=false; timer.lastRhythm=Infinity; timer.rhythmCount=0; timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; timer.readyWarning=false; if(cue) voice(cue,sound); updateTimer(); }
const restPhrases=['Odpoczywamy. Wyrównaj oddech','Zachowaj technikę i kontroluj ruch','Odpoczywamy spokojnie','Odpoczywamy. Hantle nigdzie nie uciekną'];
const restPhraseQueues={dumb:[],plain:[]};
function nextRestPhrase() { const st=timer.settings||{}; const dumb=/hantl/i.test(st.exercise||'')||/hantl/i.test(st.note||''); const key=dumb?'dumb':'plain'; if(!restPhraseQueues[key].length) restPhraseQueues[key]=restPhrases.filter((p)=>dumb||!/hantl/i.test(p)).sort(()=>Math.random()-.5); return restPhraseQueues[key].pop(); }
const jokes=['Jeszcze trochę. Nie negocjuj z grawitacją.','Trzymamy się. Podłoga jest już wystarczająco blisko.','Technika jest ważniejsza niż bohaterstwo.','Sam wybrałeś to ćwiczenie.','Odpoczywaj. To też część treningu.','Regenerujemy się. Następna runda nie ucieknie.'];
let lastJokeAt=0;
function coachSettings(){ return {mode:localStorage.getItem('voiceMode')||'friendly',freq:localStorage.getItem('jokeFreq')||'rare',volume:Number(localStorage.getItem('soundVolume')??80)/100}; }
function maybeJoke(){ const c=coachSettings(); if(c.mode==='off'||c.mode==='standard') return; const chance=c.freq==='often'?.6:c.freq==='normal'?.35:.15; if(Math.random()>chance||Date.now()-lastJokeAt<90000) return; lastJokeAt=Date.now(); setTimeout(()=>{if(timer.phase==='long'&&timer.running&&timer.remaining>14&&!('speechSynthesis' in window&&speechSynthesis.speaking))voice(jokes[Math.floor(Math.random()*jokes.length)])},7000); }
const setNames=['Pierwsza','Druga','Trzecia','Czwarta','Piąta'];
function restCueText(set) { const total=timer.settings?.sets||set; const left=Math.max(0,total-set); const leftText=left===1?'Została jeszcze jedna seria.':`Zostały jeszcze ${left} ${setsWord(left)}.`; const rest=timer.settings?.longRest?` Odpoczynek ${timer.settings.longRest} sekund.`:''; return `${setNames[set-1] || set} seria zakończona. ${leftText}${rest} ${nextRestPhrase()}.`; }
const prepPhrases=['Rozruszaj się, napij się wody.','Nie spiesz się, przyjmij wygodną pozycję.','Oddychaj spokojnie, zaraz zaczynamy.','Sprawdź pozycję i jedziemy.','Potrząśnij rękami, wypuść powietrze.','Skup się, następne ćwiczenie jest blisko.','Nigdzie się nie spieszymy, wszystko pod kontrolą.','Wygodnie ci? To do przodu.','Kilka sekund ciszy przed pracą.','Gotowy? To zaczynamy.'];
let prepPhraseQueue=[];
function nextPrepPhrase() { if(!prepPhraseQueue.length) prepPhraseQueue=[...prepPhrases].sort(()=>Math.random()-.5); return prepPhraseQueue.pop(); }
function prepCue(prefix='Przygotowanie') { const s=timer.settings; if(s.backVoice){ const first=programIndex===0; const head=first?`Zaczynamy trening pleców. Pierwsze ćwiczenie — ${s.exercise}.`:`Następne ćwiczenie — ${s.exercise}. Masz minutę: odpocznij i przygotuj się.`; return `${head} ${s.note} ${s.backSummary||''}`.trim(); } if(s.voiceNote) return s.voiceNote; return `${prefix}. ${s.exercise}.${s.note ? ' '+s.note : ''} ${Math.random()<.2 ? '' : nextPrepPhrase()}`; }
function nextPhase() {
  const s=timer.settings;
  if(timer.phase==='prep') return enter('work',s.work,'Start','start');
  if(timer.phase==='work') {
    if(timer.cycle<s.cycles) { if(s.shortRest>0) return enter('short',s.shortRest,s.restCue || 'Stop. Odpoczynek','stop'); timer.cycle++; return enter('work',s.work,'Start','start'); }
    if(timer.set<s.sets) { if(s.longRest>0) maybeJoke(); return enter('long',s.longRest,restCueText(timer.set),'stop'); timer.set++; timer.cycle=1; return enter('work',s.work,'Start','start'); }
    return finish();
  }
  if(timer.phase==='short') { timer.cycle++; return enter('work',s.work,'Start','start'); }
  if(timer.phase==='long') { timer.set++; timer.cycle=1; return enter('work',s.work,s.reminder?`Start. ${s.reminder}`:'Start','start'); }
}
function tick() {
  audioWatchdog();
  timer.remaining=Math.max(0,Math.ceil((timer.endAt-Date.now())/1000));
  if(timer.phase==='work' && timer.duration>30 && !timer.halfway && timer.remaining<=Math.floor(timer.duration/2) && timer.remaining>3){timer.halfway=true;voice('Połowa');} if(timer.phase==='work' && timer.settings.cue15 && !timer.cue15Done && timer.remaining<=15 && timer.remaining>3) { timer.cue15Done=true; voice(timer.settings.cue15); }
  if(timer.phase==='work' && timer.settings.rhythm && timer.remaining>3 && timer.remaining<timer.duration && (timer.duration-timer.remaining)%timer.settings.rhythm===0 && timer.remaining!==timer.lastRhythm) { timer.lastRhythm=timer.remaining; timer.rhythmCount++; tone(timer.rhythmCount%2 ? 780 : 980,0,.09,.16); }
  if(timer.phase==='work' && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastWorkCountdown) { timer.lastWorkCountdown=timer.remaining; tone({3:920,2:760,1:620}[timer.remaining],0,.18,.3); }
  if((timer.phase==='long'||timer.phase==='prep') && !timer.readyWarning && timer.duration>10 && timer.remaining>3 && timer.remaining<=10) { timer.readyWarning=true; voice('Przygotuj się','ready'); }
  if(isRest() && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastCountdown) { timer.lastCountdown=timer.remaining; tone({3:620,2:760,1:920}[timer.remaining],0,.18,.3); }
  updateTimer(); if(timer.remaining===0) nextPhase();
}
function startWorkout(id) {
  const item=workouts.find((workout)=>workout.id===id); if(!item) return;
  programQueue=[]; programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden')); timer={id,settings:structuredClone(item.settings),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue()); else enter('work',timer.settings.work,'Start','start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function startPersonal() {
  programQueue=buildBackQueue(); programIndex=0; currentProgramName='Program rehabilitacyjny na odcinek lędźwiowy'; $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden'));
  timer={id:'personal',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false};
  ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue('Zaczynamy trening pleców. Przygotowanie')); else enter('work',timer.settings.work,`Start. ${timer.settings.exercise}`,'start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function pauseResume() { if(timer.phase==='done' || timer.phase==='stopped') return; if(timer.running) { timer.remaining=Math.max(0,Math.ceil((timer.endAt-Date.now())/1000)); timer.running=false; clearInterval(timer.interval); timer.interval=null; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); } else { timer.running=true; ensureAudio(); requestWakeLock(); timer.endAt=Date.now()+timer.remaining*1000; timer.interval=setInterval(tick,200); } updateTimer(); }
function finish() {
  if(programQueue.length && programIndex<programQueue.length-1) { programIndex++; timer.settings=structuredClone(programQueue[programIndex]); timer.set=1; timer.cycle=1; if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue('Następne ćwiczenie'),'stop'); else enter('work',timer.settings.work,`Start. ${timer.settings.exercise}`,'start'); return; }
  clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='done'; timer.remaining=0; releaseWakeLock(); if(currentProgramName!=='Sprawdzenie aplikacji') recordHistory(); voice(programQueue.length ? 'Gotowe! Świetnie, jesteś gwiazdą rocka. Trening zakończony.' : 'Ćwiczenie zakończone','final'); updateTimer(); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.add('hidden')); const mins=Math.max(1,Math.round((Date.now()-workoutStartedAt)/60000)); $('finishPanel').querySelector('.finish-title').textContent='Trening zakończony'; $('finishPanel').querySelector('.finish-text').textContent=`${currentProgramName} · ćwiczeń: ${programQueue.length||1} · serii: ${programQueue.reduce((a,e)=>a+(e.sets||1),0)||timer.settings.sets} · czas około ${mins} min. Odpocznij i napij się wody.`; $('finishPanel').classList.remove('hidden');
}
function stopWorkout() { if(timer.phase==='done' || timer.phase==='stopped') return; if(!confirm('Zatrzymać trening?')) return; clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='stopped'; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); voice('Trening zatrzymany'); updateTimer(); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.add('hidden')); $('finishPanel').classList.remove('hidden'); }
function skipPhase() { if( timer.phase==='done' || timer.phase==='stopped') return; ensureAudio(); nextPhase(); }
function jumpExercise(dir) {
  if(!programQueue.length || timer.phase==='done' || timer.phase==='stopped') return;
  const target=programIndex+dir;
  if(target<0 || target>=programQueue.length) return;
  ensureAudio();
  const wasRunning=timer.running;
  programIndex=target; timer.settings=structuredClone(programQueue[programIndex]); timer.set=1; timer.cycle=1;
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(dir>0?'Następne ćwiczenie':'Poprzednie ćwiczenie'));
  else enter('work',timer.settings.work,`Start. ${timer.settings.exercise}`,'start');
  if(!wasRunning){ timer.running=false; timer.remaining=timer.duration; if('speechSynthesis' in window) speechSynthesis.cancel(); updateTimer(); }
}
function addTenSeconds() { if(!timer.running || timer.phase==='done' || timer.phase==='stopped') return; timer.remaining+=10; timer.duration+=10; timer.endAt+=10000; if(timer.remaining>3) { timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; } updateTimer(); }
function exitTimer() { clearInterval(timer.interval); timer.interval=null; timer.running=false; releaseWakeLock(); programQueue=[]; programIndex=0; if('speechSynthesis' in window) speechSynthesis.cancel(); renderLibrary(); show('libraryView'); }

$('addWorkout').addEventListener('click',addWorkout);
$('addProgram').addEventListener('click',()=>openProgramEditor(null));
$('backFromProgram').addEventListener('click',()=>{renderPrograms();show('libraryView')});
$('programForm').addEventListener('submit',submitProgram);
$('addProgramExercise').addEventListener('click',()=>{syncProgramDraft();programDraft.push({...defaultSettings,exercise:'',voice:true});renderProgramDraft();});
$('programExercises').addEventListener('click',(event)=>{ const remove=event.target.closest('button[data-remove]'); const move=event.target.closest('button[data-move]'); if(remove){syncProgramDraft();programDraft.splice(Number(remove.dataset.remove),1);renderProgramDraft();} if(move){syncProgramDraft();const i=Number(move.dataset.idx),j=i+Number(move.dataset.move);if(j<0||j>=programDraft.length)return;[programDraft[i],programDraft[j]]=[programDraft[j],programDraft[i]];renderProgramDraft();} });
$('programList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-paction]'); if(!button) return; const {paction,id}=button.dataset; if(paction==='play') startProgram(id); if(paction==='edit') openProgramEditor(programs.find((p)=>p.id===id)); if(paction==='copy'){const src=programs.find((p)=>p.id===id); if(src){programs.push({id:makeId(),name:src.name+' (kopia)',exercises:structuredClone(src.exercises)});savePrograms();renderPrograms();}} if(paction==='delete'){ const item=programs.find((p)=>p.id===id); if(item && confirm(`Usunąć trening „${item.name}»?`)){programs=programs.filter((p)=>p.id!==id);savePrograms();renderPrograms();} } }); $('backToLibrary').addEventListener('click',()=>{renderLibrary();show('libraryView')}); $('editorForm').addEventListener('submit',submitEditor);
$('workoutList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-action]'); if(!button) return; const {action,id}=button.dataset; if(action==='play') startWorkout(id); if(action==='edit') editWorkout(id); if(action==='delete') deleteWorkout(id); });
$('closeFinish').addEventListener('click',exitTimer); $('hideHow').addEventListener('click',()=>{localStorage.setItem('howHidden','1');$('howItWorks').classList.add('hidden');$('howButton').classList.remove('hidden');}); $('howButton').addEventListener('click',()=>{$('howItWorks').classList.remove('hidden');$('howItWorks').open=true;$('howButton').classList.add('hidden');}); $('weekDots').addEventListener('click',(e)=>{const b=e.target.closest('button[data-day]');if(b)showHistoryDay(b.dataset.day);}); $('playDemo').addEventListener('click',()=>startQueue(demoProgram,'Sprawdzenie aplikacji')); $('shareResult').addEventListener('click',shareResult); $('pause').addEventListener('click',pauseResume); $('skip').addEventListener('click',skipPhase); $('prevExercise')?.addEventListener('click',()=>jumpExercise(-1)); $('nextExercise')?.addEventListener('click',()=>jumpExercise(1)); $('exitTimer').addEventListener('click',exitTimer); restore();


document.querySelectorAll('.bottom-nav button').forEach((b)=>b.addEventListener('click',()=>{document.querySelectorAll('.bottom-nav button').forEach((x)=>x.classList.toggle('active',x===b)); const target=b.dataset.nav==='top'?document.body:document.getElementById(b.dataset.nav); target?.scrollIntoView({behavior:'smooth',block:'start'});}));

['voiceMode','jokeFreq','soundVolume'].forEach((id)=>{ const el=$(id); if(!el) return; el.value=localStorage.getItem(id) ?? el.value; el.addEventListener('change',()=>localStorage.setItem(id,el.value)); });
$('previewVoice')?.addEventListener('click',()=>{ ensureAudio(); const keep=timer.settings; timer.settings={voice:true}; voice(`Przygotowanie. ${$('exercise').value||'Ćwiczenie'}. Praca ${$('work').value} sekund, serii ${$('sets').value}.`,'ready'); timer.settings=keep; });

function renderProgress(){ const entries=historyEntries(); const week=historyDates().filter((d)=>(Date.now()-new Date(d))/864e5<7).length; const weights=JSON.parse(localStorage.getItem('weightLog')||'[]'); const last=weights[weights.length-1]; $('progressMain').textContent=last?`${last.kg} kg`:`${week} tren. w tygodniu`; $('progressSub').textContent=`Łącznie treningów: ${entries.length} · w tygodniu: ${week}`; const cv=$('weightSpark'); if(cv&&weights.length>1){const c=cv.getContext('2d');c.clearRect(0,0,120,36);const vals=weights.slice(-14).map((w)=>w.kg);const min=Math.min(...vals),max=Math.max(...vals),span=(max-min)||1;c.strokeStyle='#ffb066';c.lineWidth=2.5;c.beginPath();vals.forEach((v,i)=>{const x=4+i*(112/(vals.length-1)),y=32-((v-min)/span)*28;i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();} }
$('saveWeight')?.addEventListener('click',()=>{const kg=Number($('weightInput').value); if(!(kg>0))return; const weights=JSON.parse(localStorage.getItem('weightLog')||'[]'); weights.push({date:new Date().toISOString().slice(0,10),kg}); localStorage.setItem('weightLog',JSON.stringify(weights)); $('weightInput').value=''; renderProgress();});
renderProgress();

// Separate screens v9
const screenMap={home:['myPrograms','progressWidget','howItWorks','workoutsSection','programList','ideasSection'],exercises:['exercisesSection','workoutList'],progress:['historySection','progressWidget'],settings:['settingsSection']};
function showScreen(name){ const show=new Set(screenMap[name]||screenMap.home); ['progressWidget','howItWorks','workoutsSection','programList','exercisesSection','workoutList','historySection','settingsSection','ideasSection'].forEach((id)=>{const el=document.getElementById(id); if(el) el.style.display=show.has(id)?'':'none';}); document.querySelectorAll('.bottom-nav button').forEach((b)=>b.classList.toggle('active',b.dataset.screen===name)); window.scrollTo({top:0}); }
document.querySelectorAll('.bottom-nav button').forEach((b)=>{ b.dataset.screen={top:'home',exercisesSection:'exercises',workoutsSection:'home',historySection:'progress'}[b.dataset.nav]||'home'; b.onclick=()=>showScreen(b.dataset.screen); });
showScreen('home');

const ideas=[
{name:'Klatka piersiowa i triceps',level:'Początkujący',equip:'Ściana / podpora',icon:'◎',exercises:[['Pompki przy podporze',40,'Dłonie na stabilnej powierzchni nieco szerzej niż barki, ciało proste od głowy do pięt. Ugnij łokcie, opuść klatkę piersiową do podpory i odepchnij się z powrotem. Nie zapadaj odcinka lędźwiowego. Wdech w dół, wydech w górę.'],['Pompki przy ścianie',40,'Stań twarzą do ściany w odległości wyciągniętych rąk, dłonie nieco szerzej niż barki na wysokości klatki piersiowej. Uginaj łokcie, zbliżaj klatkę piersiową do ściany, potem się odepchnij. Tułów prosty.'],['Łopatki w klęku',35,'Uklęknij, dłonie pod barkami, łokcie proste. Delikatnie rozsuń łopatki, plecy lekko się zaokrąglą, potem wróć łopatkami. Ruch mały i powolny.'],['Wyciskanie leżąc z butelkami',40,'Połóż się na plecach, kolana ugięte, stopy na podłodze. Trzymaj lekkie butelki lub hantle nad klatką piersiową. Powoli opuszczaj łokcie na boki do komfortu i wyciskaj w górę, nie zderzając ciężaru. Wydech przy unoszeniu.'],['Otwarcie klatki piersiowej',30,'Stań prosto, delikatnie odsuń ręce do tyłu i otwórz klatkę piersiową. Nie wyginaj odcinka lędźwiowego, oddychaj spokojnie i utrzymuj lekkie rozciągnięcie.']]},
{name:'Plecy',level:'Początkujący',equip:'Guma — opcjonalnie',icon:'◐',exercises:[['Przyciąganie gumy',40,'Zamocuj gumę pewnie na wysokości klatki piersiowej, chwyć końce, odejdź do lekkiego napięcia. Ciągnij łokcie do tyłu wzdłuż tułowia, łącz łopatki, potem powoli wracaj rękami. Nie kołysz się.'],['Ściąganie łopatek',35,'Stań prosto, ręce wzdłuż ciała. Delikatnie łącz łopatki do tyłu i w dół, jakbyś chciał ścisnąć między nimi ołówek. Nie unoś barków do uszu, potem się rozluźnij.'],['Bird dog',40,'Ustaw się w klęku podpartym: dłonie pod barkami, kolana pod biodrami. Wyciągnij prawą rękę do przodu i lewą nogę do tyłu, zatrzymaj się na sekundę i wróć. Zmień strony, nie obracaj bioder.'],['Ślizgi przy ścianie',40,'Stań plecami do ściany, ręce ugięte i dociśnięte do ściany na tyle, na ile to wygodne. Powoli ślizgaj rękami w górę i w dół, nie unoś barków do uszu.'],['Kot-krowa',35,'W klęku podpartym. Na wydechu zaokrąglij plecy i opuść głowę. Na wdechu płynnie wróć plecami, delikatnie otwierając klatkę piersiową. Bez gwałtownych ruchów.']]},
{name:'Barki',level:'Początkujący',equip:'Lekkie hantle / butelki',icon:'△',exercises:[['Krążenia barków',35,'Stań prosto, ręce swobodnie opuszczone. Powoli unoś barki do uszu, odsuwaj do tyłu i opuszczaj w dół, zataczając koło. Potem zmień kierunek.'],['Unoszenie bokiem',35,'Weź bardzo lekkie hantle lub butelki, nogi na szerokość bioder, łokcie lekko ugięte. Unoś ręce bokiem do poziomu barków, jakbyś rozwijał skrzydła. Nie kołysz się i nie wzruszaj barkami, opuszczaj powoli.'],['Unoszenie przodem',35,'Trzymaj lekkie hantle przed udami, łokcie lekko ugięte. Powoli unoś ręce przed siebie do poziomu barków, nie kołysząc tułowiem. Płynnie opuść z powrotem. Wydech przy unoszeniu.'],['Ślizgi przy ścianie',35,'Stań plecami do ściany, ręce ugięte i dociśnięte do ściany na tyle, na ile to wygodne. Powoli ślizgaj rękami w górę i w dół, nie unoś barków do uszu.'],['Wyciskanie nad głowę',35,'Trzymaj lekkie hantle przy barkach, nogi na szerokość barków, brzuch napięty. Wyciskaj ciężar w górę, nie zderzając hantli i nie wyginając odcinka lędźwiowego. Powoli opuść do barków.']]},
{name:'Ramiona',level:'Początkujący',equip:'Hantle / butelki',icon:'✦',exercises:[['Uginanie na biceps',40,'Stań prosto, lekkie hantle wzdłuż ciała, łokcie przy tułowiu. Uginaj ręce do barków, nie przesuwając łokci do przodu, i powoli opuszczaj. Nie kołysz tułowiem.'],['Uginanie młotkowe',35,'Trzymaj hantle dłońmi do siebie, łokcie przy tułowiu. Unoś ciężar do barków, zachowując ustawienie nadgarstków, i powoli opuszczaj. Bez kołysania.'],['Prostowanie do tyłu',35,'Weź lekką hantlę, pochyl tułów do przodu z prostymi plecami. Dociśnij łokieć do tułowia i prostuj przedramię do tyłu do prostej ręki, potem powoli wracaj. Nie ruszaj barkiem.'],['Pompki przy ścianie wąsko',35,'Dłonie na ścianie nieco węziej niż barki, tułów prosty. Uginaj łokcie do tyłu wzdłuż ciała, zbliżaj się do ściany i prostuj ręce. Pracuje tylna część ramienia.'],['Przytrzymanie rąk',30,'Weź lekkie hantle, ugnij ręce pod kątem prostym, łokcie przy tułowiu. Utrzymuj pozycję nieruchomo i oddychaj spokojnie, nie unoś barków.']]},
{name:'Core i stabilność',level:'Początkujący',equip:'Mata',icon:'⬢',exercises:[['Martwy robak',40,'Połóż się na plecach, unieś ręce do góry i ugnij nogi pod kątem prostym. Powoli opuszczaj prawą rękę i lewą nogę, trzymając odcinek lędźwiowy na podłodze, potem wróć i zmień strony.'],['Bird dog',40,'Ustaw się w klęku podpartym: dłonie pod barkami, kolana pod biodrami. Wyciągnij prawą rękę do przodu i lewą nogę do tyłu, zatrzymaj się na sekundę i wróć. Zmień strony, nie obracaj bioder.'],['Deska w klęku',30,'Oprzyj przedramiona na podłodze, kolana na podłodze, ciało proste od głowy do kolan. Napnij brzuch i pośladki, nie zapadaj odcinka lędźwiowego, oddychaj spokojnie.'],['Most biodrowy',40,'Połóż się na plecach, kolana ugięte, stopy na podłodze na szerokość bioder, ręce wzdłuż ciała. Napnij pośladki i unieś biodra do prostej linii tułowia i ud. Nie naciskaj na szyję, zatrzymaj się i opuść.'],['Deska boczna w klęku',50,'Połóż się na boku, łokieć dokładnie pod barkiem, kolana ugięte. Unieś biodra i trzymaj tułów prosto, nie zapadaj barku. Połowa czasu — druga strona.']]},
{name:'Pośladki',level:'Początkujący',equip:'Mata',icon:'❋',exercises:[['Most biodrowy',40,'Połóż się na plecach, kolana ugięte, stopy na podłodze na szerokość bioder, ręce wzdłuż ciała. Napnij pośladki i unieś biodra do prostej linii tułowia i ud. Nie naciskaj na szyję, zatrzymaj się i opuść.'],['Muszla na boku',70,'Połóż się na boku, kolana ugięte, stopy razem, głowa na ręce. Nie obracając bioder do tyłu, unoś górne kolano, jakbyś otwierał muszlę, i powoli opuszczaj. Połowa czasu — druga strona.'],['Unoszenie nogi w klęku podpartym',70,'Ustaw się w klęku podpartym, ugnij jedną nogę pod kątem prostym. Unoś stopę do tyłu i lekko w górę, nie wyginając odcinka lędźwiowego i nie obracając bioder. Powoli wróć kolanem. Połowa czasu — druga noga.'],['Unoszenie nogi na boku',70,'Połóż się na boku, ciało proste, górna ręka jako podpora. Unoś prostą górną nogę do wygodnej wysokości, nie kołysz tułowiem i powoli opuszczaj. Połowa czasu — druga strona.'],['Przysiady',40,'Stopy mniej więcej na szerokość barków, palce lekko na zewnątrz. Cofaj biodra i uginaj kolana, jakbyś siadał na krześle, do wygodnej głębokości. Odepchnij się stopami i wstań, kolana w linii palców.']]},
{name:'Nogi',level:'Początkujący',equip:'Krzesło lub ściana',icon:'⬣',exercises:[['Przysiady do krzesła',40,'Stań przed stabilnym krzesłem, stopy na szerokość barków. Cofnij biodra, lekko dotknij siedziska i od razu się unieś, nie opadając na krzesło.'],['Wykroki w tył z podporą',70,'Trzymaj się stabilnej podpory. Zrób krok do tyłu, lekko ugnij oba kolana do komfortu i wróć do pozycji wyjściowej. Tułów prosty. Połowa czasu — druga noga.'],['Wspięcia na palce',40,'Stań prosto, w razie potrzeby trzymaj się podpory. Wespnij się na palce jak najwyżej bez utraty równowagi, zatrzymaj się na sekundę i powoli opuść. Nie sprężynuj.'],['Krzesełko przy ścianie',30,'Dociśnij plecy do ściany, stopy z przodu, ugnij kolana do wygodnego kąta. Utrzymuj pozycję, oddychaj spokojnie, nie łącz kolan do środka.'],['Wstawanie z krzesła',40,'Usiądź na stabilnym krześle, stopy pod kolanami. Pochyl się lekko do przodu, odepchnij się stopami i wstań, potem powoli usiądź z powrotem, nie opadając.']]},
{name:'Całe ciało',level:'Średni',equip:'Bez sprzętu',icon:'✧',exercises:[['Marsz w miejscu',40,'Maszeruj w miejscu w spokojnym rytmie, unoś kolana do wygodnej wysokości i ruszaj rękami jak przy chodzeniu. Oddychaj równo.'],['Przysiady',40,'Stopy mniej więcej na szerokość barków, palce lekko na zewnątrz. Cofaj biodra i uginaj kolana, jakbyś siadał na krześle, do wygodnej głębokości. Odepchnij się stopami i wstań, kolana w linii palców.'],['Pompki przy podporze',40,'Dłonie na stabilnej powierzchni nieco szerzej niż barki, ciało proste od głowy do pięt. Ugnij łokcie, opuść klatkę piersiową do podpory i odepchnij się z powrotem. Nie zapadaj odcinka lędźwiowego. Wdech w dół, wydech w górę.'],['Most biodrowy',40,'Połóż się na plecach, kolana ugięte, stopy na podłodze na szerokość bioder, ręce wzdłuż ciała. Napnij pośladki i unieś biodra do prostej linii tułowia i ud. Nie naciskaj na szyję, zatrzymaj się i opuść.'],['Bird dog',40,'Ustaw się w klęku podpartym: dłonie pod barkami, kolana pod biodrami. Wyciągnij prawą rękę do przodu i lewą nogę do tyłu, zatrzymaj się na sekundę i wróć. Zmień strony, nie obracaj bioder.']]}];
function ideaExercises(idea){ return idea.exercises.map(([name,work,note])=>({exercise:name,note:note||'',prep:30,work,shortRest:15,cycles:1,longRest:15,sets:2,voice:true})); }
function renderIdeas(){ $('ideaCarousel').innerHTML=ideas.map((idea,i)=>{const mins=programMinutes(ideaExercises(idea));return `<button type="button" class="idea-card" data-idea="${i}"><span class="idea-icon">${idea.icon}</span><strong>${idea.name}</strong><small>≈${mins} min · ${idea.level}</small><small>${idea.equip}</small></button>`;}).join(''); }
$('ideaCarousel')?.addEventListener('click',(e)=>{const b=e.target.closest('button[data-idea]'); if(!b)return; const idea=ideas[Number(b.dataset.idea)]; const list=ideaExercises(idea); $('ideaTitle').textContent=idea.name; show('ideaView'); $('ideaPreview').innerHTML=`<h3>${idea.name}</h3><p class="card-info">${idea.level} · ${idea.equip} · ≈${programMinutes(list)} min · 2 serie, odpoczynek 15/30 sek</p><ol>${list.map((x)=>`<li>${x.exercise} — ${x.work} sek × ${x.sets}</li>`).join('')}</ol><div class="card-actions"><button class="play" id="ideaStart" type="button">▶ Start</button><button class="edit" id="ideaSave" type="button">Zapisz dla siebie</button><button class="delete" id="ideaBack" type="button">Wstecz</button></div>`; $('ideaStart').onclick=()=>startQueue(list,idea.name); $('ideaSave').onclick=()=>{programs.push({id:makeId(),name:idea.name,exercises:structuredClone(list)});savePrograms();renderPrograms();alert('Zapisano w „Moje treningi”');}; $('ideaBack').onclick=()=>show('libraryView'); });
renderIdeas();

$('backFromIdea')?.addEventListener('click',()=>show('libraryView'));

const myPrograms=[
{id:personalBackProgramMeta.id,version:personalBackProgramMeta.version,isPersonalProgram:true,name:'Program rehabilitacyjny na odcinek lędźwiowy',desc:'Oryginalny program osobisty, bez zmian',exercises:personalProgram,fixed:true},
{id:'A',name:'Alfa',desc:'Klatka piersiowa, barki, triceps',exercises:[
['Wyciskanie hantli leżąc na podłodze',[[5,3,12],[5,3,12],[6,3,12],[6,3,12],[7,3,12]],'Teraz pracujemy nad mięśniami klatki piersiowej. Dodatkowo pracują tricepsy i przednia część barków. Połóż się na plecach, ugnij nogi i postaw stopy na podłodze. Trzymaj hantle nad klatką piersiową. Opuszczaj łokcie w dół pod kontrolą, nie rozsuwaǰ ich dokładnie na boki i nie przyciskaj zbyt blisko tułowia. Opuszczaj do dotknięcia rękami podłogi lub prawie do podłogi, potem płynnie wyciskaj hantle w górę. Nie rzucaj rąk w dół i nie wyciskaj ciężaru szarpnięciem.',{art:'alpha-01-floor-press',muscle:'Klatka piersiowa',repsLabel:'8–12',rest:60,after:75,perArm:true,reminder:'Kontynuujemy pracę nad klatką piersiową. Zachowaj ustawienie łokci i opuszczaj hantle pod kontrolą.'}],
['Wyciskanie hantli siedząc',[[3,3,12],[3,3,12],[4,3,12],[4,3,12],[5,3,12]],'Teraz pracujemy nad barkami. Główne obciążenie przypada na mięśnie naramienne, dodatkowo pracuje triceps. Usiądź na stabilnym krześle, postaw stopy całkowicie na podłodze. Trzymaj plecy prosto, nie wyginaj odcinka lędźwiowego. Unieś hantle do poziomu barków, łokcie skieruj lekko do przodu i na boki. Wyciskaj hantle w górę, nie zderzając ich ze sobą. Potem powoli opuszczaj do poziomu barków. Nie kołysz tułowiem i nie pomagaj sobie odcinkiem lędźwiowym.',{art:'alpha-02-seated-shoulder-press',muscle:'Barki',repsLabel:'8–12',rest:60,after:75,perArm:true,reminder:'Kontynuujemy barki. Plecy proste, wyciskaj w górę bez wyginania odcinka lędźwiowego.'}],
['Unoszenie hantli bokiem',[[2,3,15],[2,3,15],[3,3,15],[3,3,15],[4,3,15]],'Teraz pracujemy nad środkową częścią barków. To ona odpowiada za wizualną szerokość barków. Stań prosto, lekko ugnij łokcie i trzymaj hantle po bokach. Unoś ręce na boki mniej więcej do poziomu barków, potem płynnie opuszczaj w dół. Ruch spokojny, bez szarpnięć. Nie unoś barków do uszu i nie kołysz tułowiem.',{art:'alpha-03-lateral-raise',muscle:'Środkowa część barków',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Kontynuujemy środkową część barków. Bez szarpnięć, nie unoś barków do uszu.'}],
['Rozpiętki z hantlami leżąc na podłodze',[[3,2,15],[3,2,15],[4,2,15],[4,2,15],[5,2,15]],'Teraz znowu pracujemy nad mięśniami klatki piersiowej. Połóż się na plecach, ugnij nogi i postaw stopy na podłodze. Unieś hantle nad klatką piersiową, lekko ugnij łokcie i zachowaj ten kąt. Rozsuwaǰ ręce na boki szerokim łukiem na tyle, na ile pozwala podłoga i komfort w barkach, potem łącz je z powrotem nad klatką piersiową. Nie zamieniaj ruchu w wyciskanie i nie zmieniaj mocno kąta w łokciach.',{art:'alpha-04-floor-fly',muscle:'Klatka piersiowa',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Kontynuujemy klatkę piersiową. Nie zmieniaj kąta w łokciach, ruch szerokim łukiem.'}],
['Wyciskanie francuskie leżąc na podłodze',[[6,3,12],[6,3,12],[7,3,12],[7,3,12],[8,3,12]],'Teraz pracujemy nad tricepsem — mięśniem na tylnej stronie ramienia. Połóż się na plecach, ugnij nogi i postaw stopy na podłodze. Weź jedną hantlę dwiema rękami i trzymaj ją nad klatką piersiową. Uginaj ręce w łokciach, opuszczając hantlę pod kontrolą w stronę głowy. Potem prostuj ręce i wracaj hantlą w górę. Staraj się trzymać barki nieruchomo, główny ruch odbywa się w łokciach. Nie rozsuwaǰ łokci mocno na boki i nie rzucaj ciężaru w dół.',{art:'alpha-05-french-press',muscle:'Triceps',repsLabel:'10–12',rest:60,after:75,perArm:false,reminder:'Kontynuujemy triceps. Barki spokojnie, ruch tylko w łokciach.'}],
]},
{id:'B',name:'Beta',desc:'Plecy, tylna część barków, biceps',exercises:[
['Podciąganie na drążku',[[0,3,2],[0,3,3],[0,3,4],[0,4,4],[0,4,5]],'Teraz pracujemy nad mięśniami pleców, przede wszystkim nad najszerszymi. Dodatkowo pomagają bicepsy i mięśnie przedramion. Chwyć drążek na szerokość barków lub nieco szerzej, dłonie skierowane od siebie. Zawiśnij, ręce wyprostowane, ale nie zapadaj się gwałtownie w barkach. Ustabilizuj tułów i podciągaj się w górę, kierując łokcie w dół i lekko do tyłu, staraj się zbliżyć górną część klatki piersiowej do drążka. Nie kołysz się i nie podrzucaj nóg. Opuszczaj się pod kontrolą, prawie do pełnego wyprostowania rąk, nie opadaj w dół. Wydech przy podciąganiu, wdech przy opuszczaniu. Nie próbuj za wszelką cenę wykonać powtórzenia, jeśli musisz się kołysać.',{art:'beta-01-pull-ups',muscle:'Mięśnie najszersze grzbietu',repsLabel:'1–2',repsLabels:['1–2','2–3','3–4','3–4','4–5'],rest:90,after:75,perArm:false,bodyweight:true,reminder:'Kontynuujemy plecy. Bez kołysania, łokcie w dół i lekko do tyłu.'}],
['Przyciąganie hantli do pasa na piłce',[[3.2,3,12],[4.2,3,12],[5.2,3,12],[6.2,3,12],[7.2,3,12]],'Teraz pracujemy nad mięśniami najszerszymi i środkową częścią pleców. Uklęknij przed piłką gimnastyczną i oprzyj na niej klatkę piersiową oraz górną część brzucha, kolana na podłodze. Znajdź stabilną pozycję, aby piłka się nie toczyła. Weź hantle chwytem neutralnym, ręce swobodnie opuszczone w dół. Zachowaj naturalne ustawienie kręgosłupa, nie wyginaj odcinka lędźwiowego i nie unoś głowy zbyt wysoko. Na wydechu przyciągaj hantle do pasa, kierując łokcie do tyłu i bliżej tułowia, w górnym punkcie lekko ściągnij łopatki, nie unoś barków do uszu. Powoli opuść hantle w dół, nie rzucaj ciężaru i nie kołysz tułowiem. Wdech przy opuszczaniu, wydech przy przyciąganiu.',{art:'beta-02-fitball-row',muscle:'Mięśnie najszersze i środkowa część pleców',repsLabel:'10–12',rest:90,after:75,perArm:true,reminder:'Kontynuujemy plecy. Łokcie do tyłu do pasa, tułów nieruchomy.'}],
['Przyciąganie hantli z łokciami na boki na piłce',[[1.2,2,12],[1.2,3,12],[2.2,2,12],[2.2,3,12],[3.2,2,12]],'Teraz pracujemy nad tylną częścią barków i górną częścią pleców: tylne aktony mięśni naramiennych, mięśnie równoległoboczne i środkowa część czworobocznych. Zostań w klęku, klatka piersiowa oparta na piłce, tułów stabilny, odcinek lędźwiowy w naturalnej pozycji. Weź hantle chwytem neutralnym, ręce opuszczone w dół. Przyciągaj hantle w górę, rozsuwaǰąc łokcie na boki: łokcie oddalają się od tułowia, a nie idą wzdłuż niego jak w poprzednim ćwiczeniu. Unoś do wygodnego poziomu, mniej więcej do linii górnej części tułowia, nie wyżej. Nie wzruszaj barkami i nie unoś ich do uszu. Powoli opuszczaj, bez bezwładności i kołysania. Wydech przy unoszeniu, wdech przy opuszczaniu.',{art:'beta-03-fitball-elbows-out',muscle:'Tylna część barków',repsLabel:'10–12',rest:60,after:75,perArm:true,reminder:'Kontynuujemy tylną część barków. Łokcie na boki, nie unoś barków do uszu.'}],
['Uginanie ramion z gryfem łamanym',[[4.65,3,12],[6.65,3,12],[8.65,3,12],[10.65,3,12],[12.65,3,12]],'Teraz główne obciążenie przypada na bicepsy. Weź gryf łamany wygodnym podchwytem. Stań prosto, stopy mniej więcej na szerokość barków, kolana lekko rozluźnione, tułów nieruchomy, plecy w naturalnej pozycji. Opuść ręce w dół, łokcie przy tułowiu i nie wysuwaj ich do przodu podczas unoszenia. Na wydechu płynnie uginaj ręce i unoś gryf do górnej części brzucha lub klatki piersiowej, nie za wysoko, w górnym punkcie napnij bicepsy. Potem powoli opuszczaj gryf, nie rzucając go w dół. Nie kołysz tułowiem, nie pomagaj sobie odcinkiem lędźwiowym i nie używaj bezwładności. Wydech przy unoszeniu, wdech przy opuszczaniu.',{art:'beta-04-ez-curl',muscle:'Biceps',repsLabel:'10–12',rest:60,after:75,perArm:false,barbell:true,reminder:'Kontynuujemy biceps. Łokcie przy tułowiu, bez kołysania.'}],
['Uginanie młotkowe z hantlami',[[3.2,2,12],[3.2,3,12],[4.2,2,12],[4.2,3,12],[5.2,3,12]],'Teraz pracujemy nad mięśniem ramiennym i ramienno-promieniowym, bicepsy też biorą udział. Usiądź na stabilnym krześle, stopy całkowicie na podłodze, trzymaj plecy prosto, nie wyginaj odcinka lędźwiowego. Weź hantle chwytem neutralnym: dłonie skierowane do siebie. Opuść ręce po bokach, łokcie przy tułowiu. Na wydechu uginaj ręce i unoś hantle do barków, zachowując neutralne ustawienie nadgarstków, nie obracaj dłoni w górę. Unoś bez szarpnięć, nie wysuwaj łokci do przodu. Powoli opuszczaj hantle, nie rzucaj ich i nie kołysz tułowiem. Wydech przy unoszeniu, wdech przy opuszczaniu.',{art:'beta-05-hammer-curl',muscle:'Mięsień ramienny i biceps',repsLabel:'10–12',rest:60,after:75,perArm:true,reminder:'Kontynuujemy ramiona. Dłonie do siebie, łokcie przy tułowiu.'}],
]},
{id:'C',name:'Gamma',desc:'Barki, triceps, przedramiona, łydki',exercises:[
['Uginanie ramion z gryfem łamanym nachwytem',[[4.65,2,12],[6.65,2,12],[8.65,3,12],[10.65,3,12],[12.65,3,12]],'Teraz pracujemy nad przedramionami, mięśniem ramienno-promieniowym i ramiennym, biceps też bierze udział w uginaniu ramion. Weź gryf łamany nachwytem: dłonie skierowane w dół, nadgarstki zachowują to ustawienie przez całe ćwiczenie. Stań prosto, stopy mniej więcej na szerokość barków, łokcie trzymaj przy tułowiu, ręce opuszczone w dół. Płynnie uginaj ręce i unoś gryf do górnej części brzucha lub klatki piersiowej. Nie obracaj nadgarstków dłońmi w górę, nie wysuwaj łokci do przodu i nie kołysz tułowiem. Potem powoli opuść gryf, zachowując kontrolę. Wydech przy unoszeniu, wdech przy opuszczaniu.',{art:'gamma-01-reverse-ez-curl',muscle:'Przedramiona i biceps',repsLabel:'10–12',rest:60,after:75,perArm:false,barbell:true,reminder:'Kontynuujemy przedramiona. Dłonie w dół, łokcie przy tułowiu, bez kołysania.'}],
['Prostowanie ramion z hantlą zza głowy siedząc',[[3.2,2,12],[4.2,2,12],[5.2,3,12],[6.2,3,12],[7.2,3,12]],'Teraz pracujemy nad tricepsem, główne obciążenie przypada na głowę długą. Usiądź na stabilnym krześle, stopy całkowicie na podłodze, trzymaj plecy prosto, nie wyginaj odcinka lędźwiowego. Weź jedną hantlę dwiema rękami i unieś ją nad głowę, łokcie skierowane w górę. Powoli ugnij ręce i opuść hantlę za głowę tylko tak głęboko, na ile pozwala wygodne ustawienie barków i kontrola ruchu. Potem płynnie wyprostuj ręce i wróć hantlą w górę. Nie rozsuwaǰ łokci nadmiernie na boki i nie pomagaj sobie tułowiem. Wydech przy prostowaniu, wdech przy opuszczaniu.',{art:'gamma-02-overhead-extension',muscle:'Triceps',repsLabel:'10–12',rest:60,after:75,perArm:false,reminder:'Kontynuujemy triceps. Łokcie w górę, nie wyginaj odcinka lędźwiowego.'}],
['Wyciskanie hantli siedząc nad głowę',[[3,2,12],[3,3,12],[4,2,12],[4,3,12],[5,3,12]],'Teraz pracujemy nad barkami, główne obciążenie przypada na mięśnie naramienne, dodatkowo pracuje triceps. Usiądź na stabilnym krześle, stopy całkowicie na podłodze, trzymaj plecy prosto, nie wyginaj odcinka lędźwiowego. Unieś hantle do poziomu barków, łokcie skieruj lekko do przodu i na boki. Wyciskaj hantle w górę, nie zderzając ich ze sobą, potem powoli opuszczaj do poziomu barków. Nie kołysz tułowiem, nie unoś barków do uszu i nie pomagaj sobie odcinkiem lędźwiowym. Wydech przy unoszeniu, wdech przy opuszczaniu.',{art:'gamma-03-seated-press',muscle:'Barki',repsLabel:'8–12',rest:90,after:75,perArm:true,reminder:'Kontynuujemy barki. Plecy proste, wyciskaj w górę bez wyginania odcinka lędźwiowego.'}],
['Unoszenie hantli bokiem siedząc',[[2,2,15],[2,3,15],[3,2,15],[3,3,15],[4,3,15]],'Teraz pracujemy nad środkową częścią mięśni naramiennych, to ona w znacznej mierze odpowiada za szerokość barków. Usiądź na stabilnym krześle, stopy całkowicie na podłodze, plecy proste, tułów nieruchomy. Weź hantle, opuść ręce po bokach, łokcie lekko ugięte. Płynnie unoś ręce na boki mniej więcej do poziomu barków, wyżej nie trzeba. Nie wzruszaj barkami i nie kołysz tułowiem. Powoli opuść ręce do pozycji wyjściowej. Wydech przy unoszeniu, wdech przy opuszczaniu.',{art:'gamma-04-seated-lateral-raise',muscle:'Środkowa część barków',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Kontynuujemy środkową część barków. Bez szarpnięć, nie unoś barków do uszu.'}],
['Wspięcia na palce z hantlami',[[3.2,3,15],[4.2,3,15],[5.2,3,15],[6.2,4,15],[7.2,4,15]],'Teraz pracujemy nad mięśniami łydek. Stań prosto, stopy mniej więcej na szerokość bioder, weź hantle i opuść ręce po bokach, zachowaj stabilne ustawienie tułowia. Płynnie wespnij się na palce, starając się unieść pięty jak najwyżej bez utraty równowagi. W górnym punkcie na chwilę napnij mięśnie łydek, potem powoli opuść się w dół. Nie sprężynuj, nie kołysz się i nie pomagaj sobie gwałtownymi ruchami tułowia. Oddychaj spokojnie i równomiernie.',{art:'gamma-05-calf-raise',muscle:'Łydki',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Kontynuujemy łydki. Pełny zakres, powoli w dół, bez sprężynowania.'}],
]}];
function myLevel(pid,i){return Number(localStorage.getItem('myProgramLevel:'+pid)||1)}
function myQueue(p){ if(p.fixed||p.isPersonalProgram) return buildBackQueue();
 if(p.exercises[0]&&p.exercises[0][3]) return p.exercises.map(([exercise,levels,tech,meta],i)=>{const adj=Number(localStorage.getItem(`myAdj:${p.id}:${i}`)||0);const lvl=Math.max(1,myLevel(p.id,i)+adj);const [baseKg,baseSets,baseReps]=levels[Math.min(5,lvl)-1];let man={};try{man=JSON.parse(localStorage.getItem(`myManual:${p.id}:${i}`)||'{}')}catch(_){} const sets=man.sets||baseSets; const reps=man.reps||baseReps; const rest=man.rest!==undefined?man.rest:meta.rest; const workSec=man.work||Math.max(30,reps*4); const kg=Number(localStorage.getItem(`myKg:${p.id}:${i}`)||0)||baseKg;const repsLabel=(meta.repsLabels&&meta.repsLabels[Math.min(5,lvl)-1])||meta.repsLabel;const weightVoice=meta.bodyweight?'Aktualne obciążenie: masa własnego ciała.':meta.barbell?`Masa gryfu — ${kg} kilogramów.`:meta.perArm?`Masa — po ${kg} kilogramów w każdej ręce.`:`Masa — ${kg} kilogramów.`;const weightLine=meta.bodyweight?'własna masa':`${kg} kg${meta.perArm?'/rękę':''}`;const shortLine=`${meta.muscle} • ${sets} × ${repsLabel} • ${weightLine}`;return {exercise,note:shortLine,voiceNote:`${tech} ${weightVoice} ${sets} serie po ${repsLabel} powtórzeń. Odpoczynek między seriami — ${rest} sekund. Przygotuj się.`,art:meta.art,reminder:meta.reminder,shortLine,prep:i===0?55:75,work:workSec,shortRest:0,cycles:1,longRest:rest,sets,voice:true};}); return p.exercises.map(([exercise,levels,tech],i)=>{const adj=Number(localStorage.getItem(`myAdj:${p.id}:${i}`)||0); const lvl=Math.max(1,myLevel(p.id,i)+adj); const [kg,sets,reps]=levels[Math.min(5,lvl)-1]; const pct=0; const manualKg=Number(localStorage.getItem(`myKg:${p.id}:${i}`)||0); const adjKg=manualKg||(kg?Math.max(1,Math.round(kg*(1+pct/100)*2)/2):0); const adjReps=Math.max(4,Math.round(reps*(1+pct/200))); const weightText=adjKg?`Weź hantle po ${adjKg} kilogramów. `:'Bez obciążenia. '; return {exercise,note:`${tech} ${weightText}${sets} serie po ${adjReps} powtórzeń.`,prep:40,work:Math.max(35,adjReps*4),shortRest:90,cycles:1,longRest:60,sets,voice:true};}); }
let openMySettings=sessionStorage.getItem('openMySettings')||''; function renderMyPrograms(){ $('myPrograms').innerHTML='<p class="eyebrow">GŁÓWNE TRENINGI</p><h2>Moje programy</h2>'+myPrograms.map((p)=>{const q=myQueue(p); return `<article class="workout-card"><div class="card-actions"><button class="play" data-mstart="${p.id}" aria-label="Start ${p.name}">▶ Start</button></div><h3 class="card-title">${p.name}</h3><p class="card-info">${p.desc} · ${p.exercises.length} ćwiczeń · ≈${programMinutes(q)} min</p>${p.fixed?backCardHtml(p,q):`<p class="card-info">Poziom programu:<span class="level-selector">${[1,2,3,4,5].map((l)=>`<button type="button" class="${Number(localStorage.getItem('myProgramLevel:'+p.id)||1)===l?'active-level':''}" data-mprog="${p.id}|${l}">${l}</button>`).join('')}</span></p><details ${openMySettings===p.id?'open':''} data-mdetails="${p.id}"><summary>Ustawienia ćwiczeń</summary>${p.exercises.map(([name,levels,tech,meta],i)=>{const adj=Number(localStorage.getItem(`myAdj:${p.id}:${i}`)||0); const lvl=Math.max(1,myLevel(p.id,i)+adj);const [baseKg,baseSets,baseReps]=levels[Math.min(5,lvl)-1];let man={};try{man=JSON.parse(localStorage.getItem(`myManual:${p.id}:${i}`)||'{}')}catch(_){} const sets=man.sets||baseSets, reps=man.reps||baseReps, rest=man.rest!==undefined?man.rest:(meta?meta.rest:60), workSec=man.work||Math.max(30,reps*4);const kg=(meta?(Number(localStorage.getItem(`myKg:${p.id}:${i}`)||0)||baseKg):baseKg);return `<details class="ex-row" data-exrow="${p.id}|${i}" ${openExercise===p.id+'|'+i?'open':''}><summary><span>${name}</span><small>${sets}×${reps}${kg?` · ${kg} kg${meta&&meta.perArm?'/rękę':''}`:''} · ${workSec} sek</small></summary><div class="ex-body">${stepRow('Korekta poziomu',(adj>0?'+':'')+adj,'',`adj|${p.id}|${i}|1`)}${stepRow('Serie',sets,'',`m|${p.id}|${i}|sets|1`)}${stepRow('Powtórzenia',reps,'',`m|${p.id}|${i}|reps|1`)}${stepRow('Praca',workSec,'sek',`m|${p.id}|${i}|work|5`)}${stepRow('Odpoczynek',rest,'sek',`m|${p.id}|${i}|rest|5`)}${kg?stepRow(meta&&meta.barbell?'Masa gryfu, kg':meta&&!meta.perArm?'Masa hantli, kg':'Masa, kg/rękę',kg,'',`kg|${p.id}|${i}|0.5`):''}<button type="button" class="reset-btn" data-mreset="${p.id}|${i}">Resetuj do automatycznych</button></div></details>`;}).join('')}</details>`}</article>`;}).join(''); }
$('myPrograms')?.addEventListener('toggle',(e)=>{if(e.target.dataset?.mdetails){openMySettings=e.target.open?e.target.dataset.mdetails:'';sessionStorage.setItem('openMySettings',openMySettings);} if(e.target.dataset?.exrow){openExercise=e.target.open?e.target.dataset.exrow:'';sessionStorage.setItem('openExercise',openExercise);}},true); $('myPrograms')?.addEventListener('click',(e)=>{const sb=e.target.closest('button[data-step]'); if(sb){const parts=sb.dataset.step.split('|'); const dir=Number(parts.pop()); const kind=parts[0];
 if(kind==='adj'){const pid=parts[1],i=parts[2]; const v=Number(localStorage.getItem(`myAdj:${pid}:${i}`)||0)+dir; localStorage.setItem(`myAdj:${pid}:${i}`,pid===BACK_ID?Math.max(-4,Math.min(4,v)):Math.max(-3,Math.min(10,v)));}
 else if(kind==='b'){const i=Number(parts[1]),field=parts[2],step=Number(parts[3]); const pr=backParams(i); const cur=field==='rest'?(pr.rest!==null&&pr.rest!==undefined?pr.rest:personalProgram[i].longRest):pr[field]; const lim={sets:[1,10],reps:[1,60],work:[5,600],rest:[0,300],kg:[0,50]}[field]; const m=backManual(i); m[field]=Math.max(lim[0],Math.min(lim[1],Math.round((cur+dir*step)*100)/100)); localStorage.setItem('backManual:'+i,JSON.stringify(m));}
 else if(kind==='kg'){const pid=parts[1],i=parts[2],step=Number(parts[3]); const prog=myPrograms.find(x=>x.id===pid); const lvl=Math.max(1,myLevel(pid,i)+Number(localStorage.getItem(`myAdj:${pid}:${i}`)||0)); const baseKg=prog.exercises[Number(i)][1][Math.min(5,lvl)-1][0]; const cur=Number(localStorage.getItem(`myKg:${pid}:${i}`)||0)||baseKg; localStorage.setItem(`myKg:${pid}:${i}`,Math.max(0,Math.round((cur+dir*step)*100)/100));}
 else if(kind==='m'){const pid=parts[1],i=Number(parts[2]),field=parts[3],step=Number(parts[4]); const prog=myPrograms.find(x=>x.id===pid); const [name,levels,tech,meta]=prog.exercises[i]; const lvl=Math.max(1,myLevel(pid,i)+Number(localStorage.getItem(`myAdj:${pid}:${i}`)||0)); const [baseKg,baseSets,baseReps]=levels[Math.min(5,lvl)-1]; let man={};try{man=JSON.parse(localStorage.getItem(`myManual:${pid}:${i}`)||'{}')}catch(_){} const cur=field==='sets'?(man.sets||baseSets):field==='reps'?(man.reps||baseReps):field==='rest'?(man.rest!==undefined?man.rest:(meta?meta.rest:60)):(man.work||Math.max(30,(man.reps||baseReps)*4)); const lim={sets:[1,10],reps:[1,60],work:[5,600],rest:[0,300]}[field]; man[field]=Math.max(lim[0],Math.min(lim[1],cur+dir*step)); localStorage.setItem(`myManual:${pid}:${i}`,JSON.stringify(man));}
 renderMyPrograms(); return;}
 const pr=e.target.closest('button[data-mprog]'); if(pr){const [pid,l]=pr.dataset.mprog.split('|'); localStorage.setItem('myProgramLevel:'+pid,l); const p=myPrograms.find((x)=>x.id===pid); p.exercises.forEach((_,i)=>localStorage.removeItem(`myLevel:${pid}:${i}`)); renderMyPrograms(); return;} const ex=e.target.closest('button[data-mex]'); if(ex){const [pid,i,l]=ex.dataset.mex.split('|'); localStorage.setItem(`myLevel:${pid}:${i}`,l); renderMyPrograms(); return;} const ad=e.target.closest('button[data-madj]'); if(ad){const [pid,i,d]=ad.dataset.madj.split('|'); const v=Number(localStorage.getItem(`myAdj:${pid}:${i}`)||0)+Number(d); localStorage.setItem(`myAdj:${pid}:${i}`,pid===BACK_ID?Math.max(-4,Math.min(4,v)):Math.max(-3,Math.min(10,v))); renderMyPrograms(); return;} const rs=e.target.closest('button[data-mreset]'); if(rs){const [pid,i]=rs.dataset.mreset.split('|'); localStorage.removeItem(`myKg:${pid}:${i}`); localStorage.removeItem(`myPct:${pid}:${i}`); localStorage.removeItem(`myAdj:${pid}:${i}`); localStorage.removeItem(`myManual:${pid}:${i}`); if(pid===BACK_ID)localStorage.removeItem('backManual:'+i); renderMyPrograms(); return;} const st=e.target.closest('button[data-mstart]'); if(st){const p=myPrograms.find((x)=>x.id===st.dataset.mstart); startQueue(myQueue(p),p.name);}});
$('myPrograms')?.addEventListener('input',(e)=>{const r=e.target.closest('input[type=range][data-mpct]'); if(r){const [pid,i]=r.dataset.mpct.split('|'); localStorage.setItem(`myPct:${pid}:${i}`,r.value); const lbl=r.nextElementSibling; if(lbl) lbl.textContent=r.value+'%'; const row=r.closest('p'); const tot=row?.querySelector('[data-mtotal]'); if(tot) tot.textContent=Math.max(4,Math.round(Number(tot.dataset.baseReps)*(1+Number(r.value)/200))); const kgIn=row?.querySelector('input[data-mkg]'); const prog=myPrograms.find((x)=>x.id===pid); const baseKg=prog?.exercises[Number(i)]?.[1]?.[myLevel(pid,Number(i))-1]?.[0]; if(kgIn && baseKg && !localStorage.getItem(`myKg:${pid}:${i}`)) kgIn.value=Math.max(1,Math.round(baseKg*(1+Number(r.value)/100)*2)/2);}}); $('myPrograms')?.addEventListener('change',(e)=>{const bm=e.target.closest('input[data-bmanual]'); if(bm){const [i,field]=bm.dataset.bmanual.split('|'); const m=backManual(Number(i)); if(bm.value==='')delete m[field]; else m[field]=Number(bm.value); localStorage.setItem('backManual:'+i,JSON.stringify(m)); renderMyPrograms(); return;} const kgIn=e.target.closest('input[data-mkg]'); if(kgIn){const [pid,i]=kgIn.dataset.mkg.split('|'); if(kgIn.value) localStorage.setItem(`myKg:${pid}:${i}`,kgIn.value); else localStorage.removeItem(`myKg:${pid}:${i}`); renderMyPrograms(); return;} const sel=e.target.closest('select[data-mpct]'); if(sel){const [pid,i]=sel.dataset.mpct.split('|'); localStorage.setItem(`myPct:${pid}:${i}`,sel.value); renderMyPrograms();}});
renderMyPrograms();

function renderProgressModule(){
  const host=document.getElementById('progressWidget'); if(!host)return;
  document.querySelectorAll('#progressExtra').forEach((e,i)=>{if(i>0)e.remove();}); let extra=document.getElementById('progressExtra');
  if(!extra){extra=document.createElement('div');extra.id='progressExtra';host.appendChild(extra);}
  const entries=historyEntries(); const dates=new Set(historyDates());
  const weights=JSON.parse(localStorage.getItem('weightLog')||'[]');
  const now=new Date(); const view=window.__calView||(window.__calView=new Date(now.getFullYear(),now.getMonth(),1)); const y=view.getFullYear(),m=view.getMonth();
  const first=new Date(y,m,1); const startOffset=(first.getDay()+6)%7; const daysIn=new Date(y,m+1,0).getDate();
  let cells=''; const wd=['Pon','Wt','Śr','Czw','Pt','Sob','Niedz'].map(d=>`<span class="cal-wd">${d}</span>`).join('');
  for(let i=0;i<startOffset;i++)cells+='<span></span>';
  for(let d=1;d<=daysIn;d++){const key=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    cells+=`<button type="button" class="cal-day${dates.has(key)?' done':''}${y===now.getFullYear()&&m===now.getMonth()&&d===now.getDate()?' today':''}" data-cal="${key}">${d}</button>`;}
  const monthName=view.toLocaleDateString('pl-PL',{month:'long',year:'numeric'});
  // weekly activity last 8 weeks
  let bars=''; for(let w=7;w>=0;w--){const end=Date.now()-w*7*864e5,start=end-7*864e5;
    const n=entries.filter(e=>{const t=new Date(e.date).getTime();return t>start&&t<=end;}).length;
    bars+=`<div class="act-bar"><i style="height:${8+n*14}px"></i><small>${n}</small></div>`;}
  const lastW=weights[weights.length-1], prevW=weights[weights.length-2];
  const delta=lastW&&prevW?` (${lastW.kg-prevW.kg>0?'+':''}${(lastW.kg-prevW.kg).toFixed(1)} kg)`:'';
  const recent=entries.slice(0,5).map(e=>`<p class="recent-row"><strong>${escapeHtml(e.name)}</strong> · ${e.date}</p>`).join('')||'<p class="card-info">Nie ma jeszcze ukończonych treningów.</p>';
  let weightChart='<p class="card-info">Potrzebny jest jeszcze jeden pomiar, aby widzieć dynamikę.</p>';
  if(weights.length>1){const pts=weights.slice(-30);const vals=pts.map(w=>w.kg);const mn=Math.min(...vals),mx=Math.max(...vals),sp=(mx-mn)||1;
    const X=i=>14+i*(292/(pts.length-1)),Y=v=>86-((v-mn)/sp)*68;
    weightChart=`<svg class="weight-chart" viewBox="0 0 320 104" role="img" aria-label="Wykres masy"><polyline points="${pts.map((w,i)=>X(i)+','+Y(w.kg)).join(' ')}" fill="none" stroke="#ffb066" stroke-width="2.5"/>${pts.map((w,i)=>`<circle cx="${X(i)}" cy="${Y(w.kg)}" r="7" fill="#ffb066" data-wpoint="${w.date}|${w.kg}"><title>${w.date}: ${w.kg} kg</title></circle>`).join('')}<text x="14" y="102" fill="currentColor" font-size="10">${pts[0].date}</text><text x="306" y="102" fill="currentColor" font-size="10" text-anchor="end">${pts[pts.length-1].date}</text></svg><div id="weightPoint"></div>`;}
  const wd2=['Pon','Wt','Śr','Czw','Pt','Sob','Niedz'];const mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));
  const strip=wd2.map((d,i)=>{const dt=new Date(mon);dt.setDate(mon.getDate()+i);const key=dt.toISOString().slice(0,10);return `<span class="${dates.has(key)?'done':''}">${d}<br>${dates.has(key)?'✓':'·'}</span>`;}).join('');
  let line='<p class="card-info">Dodaj jeszcze jeden pomiar masy — tutaj pojawi się linia postępu.</p>';
  if(weights.length>1){const vals=weights.slice(-12).map(w=>w.kg);const mn=Math.min(...vals),mx=Math.max(...vals),sp=(mx-mn)||1;
    const pts=vals.map((v,i)=>`${10+i*(280/(vals.length-1))},${80-((v-mn)/sp)*65}`).join(' ');
    line=`<svg class="weight-line" viewBox="0 0 300 90" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#ffb066" stroke-width="3"/>${vals.map((v,i)=>`<circle cx="${10+i*(280/(vals.length-1))}" cy="${80-((v-mn)/sp)*65}" r="4" fill="#ffb066"/>`).join('')}</svg>`;}
  extra.innerHTML=`<p class="card-info">Masa: ${lastW?lastW.kg+' kg'+delta:'nie zapisana'} · Ostatni trening: ${entries[0]?entries[0].date:'—'}</p>
  <p class="card-info">Treningi siłowe w tygodniu<br>Cel: Alfa · Beta · Gamma</p></div>
  <div class="metric-switch"><button type="button" data-metric="weight">Masa</button><button type="button" data-metric="activity">Aktywność</button></div>
  <div id="metricChart">${line}</div><div class="week-strip">${strip}</div>
  <h3>Aktywność tygodniowa</h3><div class="act-bars">${bars}</div>
`;
  extra.querySelectorAll('[data-cal]').forEach(b=>b.addEventListener('click',()=>{
    const day=entries.filter(e=>e.date===b.dataset.cal);
    document.getElementById('calDetail').innerHTML=day.length?day.map(e=>`<p><strong>${escapeHtml(e.name)}</strong><br>${e.exercises.map(escapeHtml).join(' · ')}</p>`).join(''):'<p>Tego dnia nie było treningów.</p>';
  }));
  extra.querySelectorAll('[data-calnav]').forEach(b=>b.addEventListener('click',()=>{
    window.__calView=new Date(y,m+Number(b.dataset.calnav),1); renderProgressModule();
  }));
  extra.querySelectorAll('[data-wpoint]').forEach(c=>c.addEventListener('click',()=>{
    const [d,kg]=c.dataset.wpoint.split('|');
    document.getElementById('weightPoint').innerHTML=`<p>${d}: <strong>${kg} kg</strong></p>`;
  }));
}
renderProgressModule();
const _origRecord=recordHistory;

document.addEventListener('click',e=>{const b=e.target.closest('[data-metric]');if(!b)return;
 const host=document.getElementById('metricChart');if(!host)return;
 if(b.dataset.metric==='activity'){const entries=historyEntries();let bars='';
  for(let w=7;w>=0;w--){const end=Date.now()-w*7*864e5,start=end-7*864e5;const n=entries.filter(x=>{const t=new Date(x.date).getTime();return t>start&&t<=end;}).length;
  bars+=`<div class="act-bar"><i style="height:${8+n*14}px"></i><small>${n}</small></div>`;}
  host.innerHTML=`<div class="act-bars">${bars}</div>`;}
 else renderProgressModule();});


/* ===== v53 Futuristic dashboard redesign (navigation only) ===== */
(function(){
 const lib=document.getElementById('libraryView'); if(!lib) return;
 const mk=(id,cls)=>{const d=document.createElement('div');d.id=id;d.className=cls;return d;};
 const home=mk('tabHome','tab-panel'), train=mk('tabTrain','tab-panel hidden'), prog=home;
 const logo=lib.querySelector('.logo');
 const dash=mk('dashboard','dashboard');
 home.appendChild(dash);
 const move=(panel,id)=>{const el=document.getElementById(id); if(el) panel.appendChild(el);};
 // Trainings: programmes, constructor, templates, library
 const th=document.createElement('h2'); th.className='tab-title'; th.textContent='Treningi'; train.appendChild(th);
 move(train,'myPrograms'); move(train,'workoutsSection'); move(train,'programList');
 move(train,'ideasSection'); move(train,'exercisesSection'); move(train,'workoutList');
 // Progress: existing progress widget + history/calendar + stats
 move(prog,'progressWidget'); move(prog,'historySection');
 const stats=mk('progStats','personal'); prog.appendChild(stats);
 const how=document.getElementById('howItWorks'); if(how) home.appendChild(how);
 lib.appendChild(home); lib.appendChild(train);
 const settings=document.getElementById('settingsSection'); if(settings) prog.appendChild(settings);
 // Bottom navigation: 3 sections
 const nav=document.querySelector('.bottom-nav');
 nav.innerHTML='<button data-tab="tabHome" class="active"><span>⌂</span>Główna</button><button data-tab="tabTrain"><span>🏋</span>Treningi</button>';
 const panels={tabHome:home,tabTrain:train};
 function show(id){Object.entries(panels).forEach(([k,p])=>p.classList.toggle('hidden',k!==id));
   nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));
   localStorage.setItem('timerTab',id); window.scrollTo({top:0}); renderDash();}
 nav.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.tab));
 function data(){let e=[],w=[],k=[];try{e=JSON.parse(localStorage.getItem('workoutEntries')||'[]')}catch(_){}
   try{w=JSON.parse(localStorage.getItem('weightLog')||'[]')}catch(_){}
   try{k=JSON.parse(localStorage.getItem('kcalLog')||'[]')}catch(_){} return{e,w,k};}
 const today=()=>new Date().toISOString().slice(0,10);
 function renderDash(){
  const {e,w,k}=data(); const now=Date.now();
  const week=e.filter(x=>(now-new Date(x.date))/864e5<7).length;
  const todayN=e.filter(x=>x.date===today()).length;
  const lastW=w[w.length-1], prevW=w[w.length-2];
  const delta=lastW&&prevW?((lastW.kg-prevW.kg)>=0?'+':'')+(lastW.kg-prevW.kg).toFixed(1)+' kg':'';
  const ring=(val,max,label,sub)=>{const p=Math.min(1,max?val/max:0);const c=2*Math.PI*34;
   return `<div class="ring-box"><svg viewBox="0 0 84 84"><circle class="ring-bg" cx="42" cy="42" r="34"/><circle class="ring-fg" cx="42" cy="42" r="34" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}"/></svg><div class="ring-val">${val}</div><div class="ring-label">${label}</div><div class="ring-sub">${sub}</div></div>`;};
  let bars=''; for(let d=6;d>=0;d--){const dt=new Date(now-d*864e5).toISOString().slice(0,10);
   const n=e.filter(x=>x.date===dt).length; const day='Niedz Pon Wt Śr Czw Pt Sob'.split(' ')[new Date(dt).getDay()];
   bars+=`<button type="button" class="dash-bar" data-day="${dt}"><i style="height:${8+n*26}px" class="${n?'on':''}"></i><span>${day}</span></button>`;}
  const nextName=week>=3?'Program rehabilitacyjny na odcinek lędźwiowy':(e[0]&&/Alfa/.test(e[0].name)?'Beta':(e[0]&&/Beta/.test(e[0].name)?'Gamma':'Alfa'));
  dash.innerHTML=`
   <div class="dash-head"><div><p class="eyebrow">TIMER</p><h2>Mój dzień</h2></div><p class="dash-date">${new Date().toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'})}</p></div>
   <section class="personal dash-hero"><div class="rings">
     ${ring(e.filter(x=>(now-new Date(x.date))/864e5<7).reduce((s,x)=>s+(x.minutes||0),0),180,'minut','w tygodniu')}
     ${ring(week,3,'tydzień','cel 3 siłowe')}
     ${ring(lastW?lastW.kg:'—',100,'masa, kg',delta||'brak danych')}
   </div></section>
   <div class="bento">
    <section class="personal bento-card"><h3>Aktywność tygodnia</h3><div class="dash-bars">${bars}</div>
      <p class="card-info">${week?week+' tren. w 7 dni':'Pierwszy trening jeszcze przed tobą'}</p></section>
    <section class="personal bento-card"><h3>Masa</h3>${lastW?`<p class="big-num">${lastW.kg} <small>kg</small></p><p class="card-info">${delta?'Zmiana: '+delta:'Dodaj następny pomiar, aby zobaczyć dynamikę'}</p>`:'<p class="card-info">Nie ma jeszcze zapisów masy. Dodaj w sekcji „Postęp”.</p>'}</section>
    <section class="personal bento-card"><h3>Programy</h3>${['Program rehabilitacyjny na odcinek lędźwiowy','Alfa','Beta','Gamma'].map(n=>{const c=e.filter(x=>x.name&&x.name.includes(n)).length;const mx=Math.max(1,...['Program rehabilitacyjny na odcinek lędźwiowy','Alfa','Beta','Gamma'].map(m=>e.filter(x=>x.name&&x.name.includes(m)).length));return `<p class="dist-row"><span>${n}</span><i><b style="width:${c/mx*100}%"></b></i><strong>${c}</strong></p>`;}).join('')}</section>
    <section class="personal bento-card"><h3>Ostatnie treningi</h3>${e.slice(0,5).map(x=>`<p class="recent-row"><strong>${x.name||'Trening'}</strong> · ${x.date}${x.minutes?' · '+x.minutes+' min':''}</p>`).join('')||'<p class="card-info">Pierwszy trening jeszcze przed tobą</p>'}</section>
    <section class="personal bento-card next-card"><h3>Następny trening</h3><p class="big-num small">${nextName}</p>
      <button class="primary wide" id="goTrain" type="button">Do treningów</button></section>
   </div>`;
  const go=document.getElementById('goTrain'); if(go) go.onclick=()=>show('tabTrain');
  dash.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const day=e.filter(x=>x.date===b.dataset.day);alert(day.length?day.map(x=>x.name).join('\n'):'Tego dnia nie było treningów');});
  // Progress stats
  const names=['Program rehabilitacyjny na odcinek lędźwiowy','Alfa','Beta','Gamma'];
  stats.innerHTML='<h3>Statystyki programów</h3>'+(e.length?names.map(n=>`<p class="recent-row"><strong>${n}</strong> · ${e.filter(x=>x.name&&x.name.includes(n)).length} razy</p>`).join('')+`<p class="card-info">Łącznie ukończono: ${e.length}</p>`:'<p class="card-info">Tutaj pojawi się twoja historia aktywności.</p>');
 }
 show(panels[localStorage.getItem('timerTab')]?(localStorage.getItem('timerTab')):'tabHome');
})();

/* ===== v55 final architecture: Treningi + Dane ===== */
(function(){
 const train=document.getElementById('tabTrain'), data=document.getElementById('tabHome');
 if(!train||!data) return;
 const nav=document.querySelector('.bottom-nav');
 nav.innerHTML='<button data-tab="tabTrain" class="active"><span>🏋</span>Treningi</button><button data-tab="tabHome"><span>▦</span>Dane</button>';
 const panels={tabTrain:train,tabHome:data};
 function show(id){Object.entries(panels).forEach(([k,p])=>p.classList.toggle('hidden',k!==id));
  nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab===id)); window.scrollTo({top:0});}
 nav.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.tab));
 // Remove stats/templates/rings from UI (data kept)
 ['dashboard','progressWidget','historySection','ideasSection','howItWorks','progStats'].forEach(id=>{const e=document.getElementById(id); if(e)e.style.display='none';});
 const tt=train.querySelector('.tab-title'); if(tt)tt.textContent='Moje treningi';
 // Custom workouts below main programmes
 const pl=document.getElementById('programList'); if(pl)train.appendChild(pl);
 // Data tab: weight chart + history + constructor
 const wsec=document.createElement('section'); wsec.className='personal weight-section'; data.prepend(wsec);
 const ccard=document.createElement('section'); ccard.className='personal constructor-card';
 ccard.innerHTML='<h3>Utwórz własny trening</h3><p class="card-info">Złóż program z własnych ćwiczeń: serie, powtórzenia, masa i odpoczynek.</p><button class="primary wide" id="createOwn" type="button">+ Utwórz trening</button>';
 wsec.after(ccard);
 ['workoutsSection','exercisesSection','workoutList','settingsSection'].forEach(id=>{const e=document.getElementById(id); if(e)data.appendChild(e);});
 const ws=document.getElementById('workoutsSection'); if(ws)ws.style.display='none';
 document.getElementById('createOwn').onclick=()=>document.getElementById('addProgram')?.click();
 let period='all';
 const fmt=d=>new Date(d+'T12:00').toLocaleDateString('pl-PL',{day:'numeric',month:'short'});
 const getW=()=>{try{return JSON.parse(localStorage.getItem('weightLog')||'[]').slice().sort((a,b)=>a.date<b.date?-1:1)}catch(_){return[]}};
 const setW=w=>localStorage.setItem('weightLog',JSON.stringify(w));
 function chart(w){
  if(!w.length)return '<p class="card-info">Nie ma jeszcze pomiarów. Zapisz pierwszą wartość poniżej.</p>';
  const W=340,H=190,P=34; const vals=w.map(x=>x.kg);
  let min=Math.min(...vals),max=Math.max(...vals); if(min===max){min-=1;max+=1;} const pad=(max-min)*.15; min-=pad;max+=pad;
  const t0=new Date(w[0].date).getTime(),t1=new Date(w[w.length-1].date).getTime(),span=Math.max(1,t1-t0);
  const X=d=>P+(new Date(d).getTime()-t0)/span*(W-P-10), Y=v=>14+(max-v)/(max-min)*(H-48);
  const pts=w.map(x=>`${X(x.date)},${Y(x.kg)}`).join(' ');
  const grid=[0,.5,1].map(f=>{const v=min+(max-min)*f,y=Y(v);return `<line x1="${P}" y1="${y}" x2="${W-10}" y2="${y}" class="wgrid"/><text x="2" y="${y+4}" class="waxis">${v.toFixed(0)}</text>`}).join('');
  return `<svg class="weight-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wykres masy">
   ${grid}
   ${w.length>1?`<polygon points="${P},${H-34} ${pts} ${W-10},${H-34}" class="wfill"/><polyline points="${pts}" class="wline"/>`:''}
   ${w.map((x,i)=>`<circle class="wpoint" data-wi="${i}" cx="${X(x.date)}" cy="${Y(x.kg)}" r="7"><title>${fmt(x.date)} — ${x.kg} kg</title></circle>`).join('')}
   <text x="${P}" y="${H-10}" class="waxis">${fmt(w[0].date)}</text>
   <text x="${W-10}" y="${H-10}" text-anchor="end" class="waxis">${fmt(w[w.length-1].date)}</text></svg>
   ${w.length===1?'<p class="card-info">Dodaj następny pomiar, aby zobaczyć dynamikę.</p>':''}<p class="card-info" id="wPointInfo"></p>`;
 }
 function renderWeight(){
  const all=getW(); const days={'1m':30,'3m':90,'6m':180,'1y':365}[period];
  const w=days?all.filter(x=>(Date.now()-new Date(x.date))/864e5<=days):all;
  const last=all[all.length-1],prev=all[all.length-2];
  const delta=last&&prev?((last.kg-prev.kg)>=0?'+':'')+(last.kg-prev.kg).toFixed(1)+' kg':'';
  wsec.innerHTML=`<p class="eyebrow">DANE</p><h2>Masa</h2>
   ${last?`<p class="big-num">${last.kg} <small>kg</small></p><p class="card-info">${fmt(last.date)}${delta?' · zmiana '+delta:''}</p>`:'<p class="card-info">Zapisz pierwszy pomiar masy.</p>'}
   <div class="period-row">${[['1m','1 mies.'],['3m','3 mies.'],['6m','6 mies.'],['1y','1 rok'],['all','Wszystko']].map(([v,l])=>`<button type="button" data-period="${v}" class="${period===v?'active-level':''}">${l}</button>`).join('')}</div>
   ${chart(w)}
   <div class="weight-add"><input id="wKg" type="number" step="0.1" min="30" max="300" inputmode="decimal" placeholder="Masa, kg">
   <input id="wDate" type="date" value="${new Date().toISOString().slice(0,10)}">
   <button class="primary" id="wAdd" type="button">+ Zapisz masę</button></div>
   <div class="weight-history">${all.slice().reverse().map((x,i)=>{const idx=all.length-1-i;const p=all[idx-1];const d=p?((x.kg-p.kg)>=0?'+':'')+(x.kg-p.kg).toFixed(1)+' kg':'pierwszy pomiar';
    return `<p class="recent-row"><strong>${fmt(x.date)}</strong> · ${x.kg} kg · ${d}
    <button type="button" class="wmini" data-wedit="${idx}">Zmień</button><button type="button" class="wmini" data-wdel="${idx}">Usuń</button></p>`}).join('')}</div>`;
  wsec.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;renderWeight();});
  wsec.querySelectorAll('.wpoint').forEach(c=>c.onclick=()=>{const x=w[Number(c.dataset.wi)];const i=document.getElementById('wPointInfo');if(i)i.textContent=`${fmt(x.date)} — ${x.kg} kg`;});
  document.getElementById('wAdd').onclick=()=>{const kg=Number(document.getElementById('wKg').value);const date=document.getElementById('wDate').value;
   if(!(kg>0)||!date)return alert('Podaj masę i datę.'); const a=getW();a.push({date,kg});setW(a);renderWeight();};
  wsec.querySelectorAll('[data-wdel]').forEach(b=>b.onclick=()=>{if(!confirm('Usunąć ten pomiar?'))return;const a=getW();a.splice(Number(b.dataset.wdel),1);setW(a);renderWeight();});
  wsec.querySelectorAll('[data-wedit]').forEach(b=>b.onclick=()=>{const a=getW();const x=a[Number(b.dataset.wedit)];
   const kg=prompt('Masa, kg',x.kg); if(kg===null)return; const date=prompt('Data (RRRR-MM-DD)',x.date); if(date===null)return;
   if(Number(kg)>0&&/^\d{4}-\d{2}-\d{2}$/.test(date)){a[Number(b.dataset.wedit)]={date,kg:Number(kg)};setW(a);renderWeight();}});
 }
 renderWeight();
 show('tabTrain'); // always open on Treningi
})();
