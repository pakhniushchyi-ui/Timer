const $ = (id) => document.getElementById(id);
const fields = ['exercise','prep','work','shortRest','cycles','longRest','sets','voice'];
const defaultSettings = { exercise:'Планка', prep:10, work:30, shortRest:15, cycles:4, longRest:60, sets:3, voice:true };
let workouts = [], editingId = null;
let programs = [], editingProgramId = null, programDraft = [];
let timer = { id:null, settings:null, phase:'ready', set:1, cycle:1, remaining:0, duration:0, endAt:0, interval:null, running:false, halfway:false, lastCountdown:Infinity, lastWorkCountdown:Infinity, readyWarning:false };
let audioContext = null;

const personalProgram = [
  { exercise:'Птица-собака', note:'Встань на четвереньки. Противоположные рука и нога вперёд и назад, задержка 10 секунд. Всего 6 раз на каждую сторону.', restCue:'Меняем сторону', prep:30, work:10, shortRest:3, cycles:12, longRest:0, sets:1, voice:true },
  { exercise:'Касания пяток лёжа', note:'Ляг на спину, колени согнуты. Голову, лопатки и грудь чуть приподними. Касайся пяток в ритме сигналов: лево, право, по 15 раз на сторону.', prep:30, work:60, shortRest:0, cycles:1, longRest:30, sets:3, voice:true, rhythm:2 },
  { exercise:'Мёртвый жук с касанием пяткой', note:'Ляг на спину, ноги согнуты под прямым углом. Голову и лопатки чуть приподними. В ритме сигналов опускай пятку к полу, по 15 раз на сторону. Поясница прижата к полу.', prep:30, work:70, shortRest:0, cycles:1, longRest:30, sets:3, voice:true, rhythm:2 },
  { exercise:'Глубокие приседания с гантелью', note:'Встань и возьми одну гантель 5 килограммов у груди. 10 глубоких приседаний, медленно, без отскока внизу.', prep:40, work:45, shortRest:0, cycles:1, longRest:60, sets:2, voice:true },
  { exercise:'Румынская тяга с гантелями', note:'Возьми две гантели по 5 килограммов. Колени чуть согнуты, таз назад, гантели вдоль ног вниз. 10 повторений.', prep:35, work:45, shortRest:0, cycles:1, longRest:45, sets:2, voice:true },
  { exercise:'Ягодичный мост с подъёмом ноги', note:'Ляг на спину и подними таз. Держи таз наверху, выпрямляй ногу вверх в ритме сигналов, по 8 раз на сторону.', prep:35, work:48, shortRest:0, cycles:1, longRest:40, sets:3, voice:true, rhythm:3 },
  { exercise:'Подъём ноги лёжа на животе', note:'Ляг на живот, лоб на руках. В ритме сигналов поднимай прямую ногу невысоко, по 15 раз на сторону. Таз прижат к полу.', prep:35, work:58, shortRest:0, cycles:1, longRest:40, sets:3, voice:true, rhythm:2 },
  { exercise:'Боковая планка на локте', note:'Ляг на бок с опорой на локоть. Держи 20 секунд, затем смена стороны. Всего 5 раз на каждую сторону.', restCue:'Стоп. Меняем сторону', prep:35, work:20, shortRest:8, cycles:10, longRest:0, sets:1, voice:true },
  { exercise:'Отжимания от пола', note:'Прими упор лёжа. 10 отжиманий, тело одной линией, поясницу не прогибать.', prep:35, work:35, shortRest:0, cycles:1, longRest:45, sets:2, voice:true },
  { exercise:'Планка на локтях', note:'Опора на локти и носки. Держи 45 секунд, тело одной линией, таз не проваливается.', prep:35, work:45, shortRest:0, cycles:1, longRest:45, sets:3, voice:true, cue15:'Держись! Осталось пятнадцать секунд.' }
];
const personalBackProgramMeta = Object.freeze({ id:'personal-back-program', version:'original-restored', isPersonalProgram:true });
personalProgram.forEach((e)=>Object.freeze(e)); Object.freeze(personalProgram);
// ===== Моя поясница: уровни нагрузки (уровень 2 = точный оригинал выше) =====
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
  const kgTxt=pr.kg===0?'без веса':pr.kg;
  if(i===0) note=note.replace(/задержка \d+ секунд\. Всего \d+ раз/,`задержка ${pr.work} секунд. Всего ${pr.reps} раз`);
  if(i===1||i===2||i===6) note=note.replace(/по \d+ раз на сторону/,`по ${pr.reps} раз на сторону`);
  if(i===3) note=pr.kg>0?note.replace(/одну гантель [\d.,]+ килограммов/,`одну гантель ${pr.kg} килограммов`).replace(/\d+ глубоких приседаний/,`${pr.reps} глубоких приседаний`)
    :note.replace('возьми одну гантель 5 килограммов у груди','руки вытяни перед собой, без веса').replace(/\d+ глубоких приседаний/,`${pr.reps} глубоких приседаний`);
  if(i===4) note=note.replace(/две гантели по [\d.,]+ килограммов/,`две гантели по ${pr.kg} килограммов`).replace(/\d+ повторений/,`${pr.reps} повторений`);
  if(i===5) note=note.replace(/по \d+ раз на сторону/,`по ${pr.reps} раз на сторону`);
  if(i===7) note=note.replace(/Держи \d+ секунд/,`Держи ${pr.work} секунд`).replace(/Всего \d+ раз/,`Всего ${pr.reps} раз`);
  if(i===8) note=note.replace(/\d+ отжиманий/,`${pr.reps} отжиманий`);
  if(i===9) note=note.replace(/Держи \d+ секунд/,`Держи ${pr.work} секунд`);
  return note;
}
function setsWord(n){ return n===1?'подход':(n>=2&&n<=4?'подхода':'подходов'); }
function backSummary(i,pr,base){
  if(backHold[i]&&i!==9) return base.shortRest?`На смену стороны — ${base.shortRest} ${base.shortRest===3?'секунды':'секунд'}.`:'';
  const parts=[`${pr.sets} ${setsWord(pr.sets)}`];
  if(base.longRest) parts.push(`отдых между подходами ${base.longRest} секунд`);
  return parts.join(', ')+'.';
}
function buildBackQueue(){
  return personalProgram.map((base,i)=>{
    const pr=backParams(i);
    const isExactL2 = pr.lvl===2 && !Object.keys(pr.manual).length;
    const e={...base,prep:i>0?60:base.prep,sets:pr.sets,work:pr.work,longRest:(pr.rest!==null&&pr.rest!==undefined?pr.rest:base.longRest),art:['back-01-bird-dog','back-02-heel-touches','back-03-dead-bug','back-04-goblet-squat','back-05-romanian-deadlift','back-06-glute-bridge','back-07-prone-leg-lift','back-08-side-plank','back-09-push-ups','back-10-elbow-plank'][i]};
    if(i===0||i===7) e.cycles=pr.reps*2;
    e.note=backNote(i,pr);
    e.shortLine=`Уровень ${pr.lvl} • ${i===9?`${pr.sets} × ${pr.work} сек`:backHold[i]?`${pr.reps}/сторона × ${pr.work} сек`:`${pr.sets} × ${pr.reps}${backPerSide[i]?'/сторона':''}`}${pr.kg?` • ${pr.kg} кг${i===4?'/рука':''}`:''}`;
    e.backVoice=true; e.backSummary=backSummary(i,pr,{...base,longRest:e.longRest});
    return e;
  });
}

function stepRow(label,value,unit,attr){return `<div class="step-row"><span>${label}</span><button type="button" data-step="${attr}|-1" aria-label="Меньше">−</button><strong>${value}${unit?' '+unit:''}</strong><button type="button" data-step="${attr}|1" aria-label="Больше">+</button></div>`;}
let openExercise=sessionStorage.getItem('openExercise')||'';
function backCardHtml(p,q){
  const lvl=backProgramLevel();
  const rows=personalProgram.map((base,i)=>{
    const pr=backParams(i); const adj=backAdj(i);
    const restVal=pr.rest!==null&&pr.rest!==undefined?pr.rest:base.longRest;
    const sum=i===9?`${pr.sets}×${pr.work} сек`:backHold[i]?`${pr.reps}/стор × ${pr.work} сек`:`${pr.sets}×${pr.reps}${backPerSide[i]?'/стор':''} · ${pr.work} сек`;
    return `<details class="ex-row" data-exrow="${BACK_ID}|${i}" ${openExercise===BACK_ID+'|'+i?'open':''}>
    <summary><span>${base.exercise}</span><small>${sum}${pr.kg?` · ${pr.kg} кг`:''}</small></summary>
    <div class="ex-body">
    ${stepRow('Поправка уровня',(adj>0?'+':'')+adj,'',`adj|${BACK_ID}|${i}|1`)}
    ${stepRow('Подходов',pr.sets,'',`b|${i}|sets|1`)}
    ${stepRow(backHold[i]?'Повторов на сторону':'Повторений',pr.reps,'',`b|${i}|reps|1`)}
    ${stepRow(backHold[i]?'Удержание':'Работа',pr.work,'сек',`b|${i}|work|5`)}
    ${base.longRest?stepRow('Отдых',restVal,'сек',`b|${i}|rest|5`):''}
    ${pr.auto.kg!==null?stepRow(i===4?'Вес, кг/рука':'Вес гантели, кг',pr.kg,'',`b|${i}|kg|0.5`):''}
    <button type="button" class="reset-btn" data-mreset="${BACK_ID}|${i}">Сбросить к автоматическим</button>
    </div></details>`;
  }).join('');
  return `<p class="card-info">Уровень программы:<span class="level-selector">${[1,2,3,4,5].map((l)=>`<button type="button" class="${lvl===l?'active-level':''}" data-mprog="${BACK_ID}|${l}">${l}</button>`).join('')}</span></p>
  <details ${openMySettings===BACK_ID?'open':''} data-mdetails="${BACK_ID}"><summary>Настройки упражнений</summary>${rows}</details>
  <details><summary>Состав программы</summary>${q.map((e,i)=>`<p class="card-info">${i+1}. ${e.exercise} — ${e.shortLine} · подготовка ${e.prep} сек${e.longRest?`, отдых ${e.longRest} сек`:''}${e.shortRest?`, смена стороны ${e.shortRest} сек`:''}</p>`).join('')}</details>`;
}

let programQueue = [], programIndex = 0, wakeLock = null, currentProgramName = 'Тренировка', workoutStartedAt = 0;
const demoProgram=[
 {exercise:'Приседания',note:'Ноги на ширине плеч, приседай медленно, 10 раз.',prep:25,work:30,shortRest:0,cycles:1,longRest:0,sets:1,voice:true},
 {exercise:'Планка на локтях',note:'Опора на локти и носки, тело одной линией.',prep:25,work:30,shortRest:0,cycles:1,longRest:0,sets:1,voice:true},
 {exercise:'Касания пяток лёжа',note:'Ляг на спину, колени согнуты, касайся пяток в ритме сигналов.',prep:25,work:30,shortRest:0,cycles:1,longRest:0,sets:1,voice:true,rhythm:2}
];
const templates=[
 {name:'Утренняя разминка',info:'5 упражнений · около 10 минут',exercises:[
  {exercise:'Наклоны головы',note:'Медленно наклоняй голову влево и вправо.',prep:10,work:40,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Вращения плечами',note:'Круговые движения плечами назад.',prep:10,work:40,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Наклоны корпуса',note:'Наклоняйся к ногам, спина прямая.',prep:10,work:40,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Приседания',note:'Медленные приседания, 12 раз.',prep:15,work:45,shortRest:0,cycles:1,longRest:20,sets:2,voice:true},
  {exercise:'Планка',note:'Держи тело одной линией.',prep:15,work:40,shortRest:0,cycles:1,longRest:0,sets:1,voice:true}]},
 {name:'Спина и кор',info:'5 упражнений · около 15 минут',exercises:[
  {exercise:'Птица-собака',note:'Противоположные рука и нога, задержка 10 секунд.',prep:20,work:10,shortRest:3,cycles:12,longRest:0,sets:1,voice:true,restCue:'Меняем сторону'},
  {exercise:'Ягодичный мост',note:'Поднимай таз и держи 3 секунды наверху.',prep:15,work:45,shortRest:0,cycles:1,longRest:30,sets:2,voice:true},
  {exercise:'Мёртвый жук',note:'Опускай пятку к полу в ритме сигналов.',prep:15,work:50,shortRest:0,cycles:1,longRest:30,sets:2,voice:true,rhythm:2},
  {exercise:'Боковая планка',note:'Держи 20 секунд, затем смена стороны.',prep:15,work:20,shortRest:8,cycles:6,longRest:0,sets:1,voice:true,restCue:'Стоп. Меняем сторону'},
  {exercise:'Планка на локтях',note:'Тело одной линией, таз не проваливается.',prep:15,work:45,shortRest:0,cycles:1,longRest:0,sets:1,voice:true}]},
 {name:'Ноги дома',info:'4 упражнения · около 15 минут',exercises:[
  {exercise:'Приседания',note:'15 медленных приседаний.',prep:15,work:50,shortRest:0,cycles:1,longRest:40,sets:3,voice:true},
  {exercise:'Выпады назад',note:'По 8 раз на ногу, держись за стул, если нужно.',prep:15,work:50,shortRest:0,cycles:1,longRest:40,sets:2,voice:true},
  {exercise:'Ягодичный мост',note:'Поднимай таз, сжимай ягодицы наверху.',prep:15,work:45,shortRest:0,cycles:1,longRest:30,sets:3,voice:true},
  {exercise:'Подъёмы на носки',note:'Медленно вверх и вниз, 15 раз.',prep:10,work:40,shortRest:0,cycles:1,longRest:0,sets:2,voice:true}]},
 {name:'Растяжка перед сном',info:'4 упражнения · около 8 минут',exercises:[
  {exercise:'Кошка-корова',note:'На четвереньках, медленно округляй и прогибай спину.',prep:15,work:60,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Колени к груди',note:'Ляг на спину и мягко подтяни колени к груди.',prep:10,work:60,shortRest:0,cycles:1,longRest:10,sets:1,voice:true},
  {exercise:'Растяжка задней поверхности бедра',note:'Нога прямая, тянись к носку без боли.',prep:10,work:45,shortRest:5,cycles:2,longRest:0,sets:1,voice:true,restCue:'Меняем ногу'},
  {exercise:'Поза ребёнка',note:'Сядь на пятки, руки вперёд, дыши спокойно.',prep:10,work:60,shortRest:0,cycles:1,longRest:0,sets:1,voice:true}]}
];
function renderTemplates(){ $('templateList').innerHTML=templates.map((t,i)=>`<article class="workout-card"><h2 class="card-title">${t.name}</h2><p class="card-info">${t.info}</p><div class="card-actions"><button class="play" data-template="${i}">▶ Начать</button></div></article>`).join(''); }
function historyDates(){ return JSON.parse(localStorage.getItem('workoutHistory')||'[]'); }
function renderHistory(){ const dates=new Set(historyDates()); const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']; const now=new Date(); const monday=new Date(now); monday.setDate(now.getDate()-((now.getDay()+6)%7)); let done=0; $('weekDots').innerHTML=days.map((d,i)=>{ const date=new Date(monday); date.setDate(monday.getDate()+i); const key=date.toISOString().slice(0,10); const hit=dates.has(key); if(hit)done++; return `<button type="button" class="week-day${hit?' done':''}${key===now.toISOString().slice(0,10)?' today':''}" data-day="${key}"><span>${d}</span><small>${date.getDate()}</small><i>${hit?'✓':'·'}</i></button>`; }).join(''); let streak=0; const cursor=new Date(); while(dates.has(cursor.toISOString().slice(0,10))){streak++;cursor.setDate(cursor.getDate()-1);} $('historyText').textContent=done?`На этой неделе тренировок: ${done}${streak>1?` · серия ${streak} дн.`:''}. Так держать!`:'Пока пусто. Первая тренировка — сегодня?'; }
function historyEntries(){ return JSON.parse(localStorage.getItem('workoutEntries')||'[]'); }
function recordHistory(){ const dates=historyDates(); const key=new Date().toISOString().slice(0,10); if(!dates.includes(key)){dates.push(key);localStorage.setItem('workoutHistory',JSON.stringify(dates));} const entries=historyEntries(); entries.unshift({date:key,name:currentProgramName,minutes:workoutStartedAt?Math.max(1,Math.round((Date.now()-workoutStartedAt)/60000)):null,exercises:programQueue.map((e)=>e.exercise)}); localStorage.setItem('workoutEntries',JSON.stringify(entries)); renderHistory(); }
function showHistoryDay(key){ const entries=historyEntries().filter((e)=>e.date===key); $('historyDetail').innerHTML=entries.length?entries.map((e)=>`<p><strong>${escapeHtml(e.name)}</strong><br>${e.exercises.map(escapeHtml).join(' · ')}</p>`).join(''):'<p>В этот день тренировок не было.</p>'; }
function startQueue(list,name){ programQueue=structuredClone(list); programIndex=0; currentProgramName=name; workoutStartedAt=Date.now(); $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden')); timer={id:'program',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock(); if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(`Начинаем: ${name}. Подготовка`)); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start'); timer.interval=setInterval(tick,200); updateTimer(); }
async function shareResult(){ const minutes=Math.max(1,Math.round((Date.now()-workoutStartedAt)/60000)); const canvas=document.createElement('canvas'); canvas.width=1080; canvas.height=1920; const c=canvas.getContext('2d'); const g=c.createLinearGradient(0,0,1080,1920); g.addColorStop(0,'#0a1430'); g.addColorStop(.55,'#16264d'); g.addColorStop(1,'#3a2b3f'); c.fillStyle=g; c.fillRect(0,0,1080,1920); c.fillStyle='rgba(255,190,120,.5)'; for(let i=0;i<70;i++){c.beginPath();c.arc(Math.random()*1080,Math.random()*1920,3+Math.random()*16,0,7);c.fill();} c.fillStyle='#fff'; c.textAlign='center'; c.font='800 58px system-ui'; c.fillText('Timer 🎅',540,300); c.font='700 72px system-ui'; c.fillText('ТРЕНИРОВКА',540,620); c.fillText('ВЫПОЛНЕНА',540,710); c.font='600 60px system-ui'; c.fillText(currentProgramName,540,880); c.font='500 52px system-ui'; c.fillText(`${minutes} мин · ${programQueue.length} упражнений`,540,1010); c.font='500 44px system-ui'; c.fillText(new Date().toLocaleDateString('ru-RU'),540,1140); c.font='700 54px system-ui'; c.fillText('Отличная работа!',540,1420); const blob=await new Promise((r)=>canvas.toBlob(r,'image/png')); const file=new File([blob],'timer-result.png',{type:'image/png'}); if(navigator.canShare && navigator.canShare({files:[file]})) await navigator.share({files:[file],title:'Моя тренировка'}); else { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='timer-result.png'; a.click(); } }

async function requestWakeLock() { try { if('wakeLock' in navigator && timer.running) wakeLock=await navigator.wakeLock.request('screen'); } catch(e) {} }
async function releaseWakeLock() { try { await wakeLock?.release(); } catch(e) {} wakeLock=null; }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && timer.running) requestWakeLock(); });


function makeId() { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function number(id, min) { const value = Number($(id).value); return Number.isFinite(value) ? Math.max(min, Math.floor(value)) : min; }
function readForm() { return { exercise:$('exercise').value.trim() || 'Упражнение', prep:number('prep',0), work:number('work',1), shortRest:number('shortRest',0), cycles:number('cycles',1), longRest:number('longRest',0), sets:number('sets',1), voice:$('voice').checked }; }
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
    return `<article class="workout-card"><h2 class="card-title">${escapeHtml(s.exercise)}</h2><p class="card-info">${s.work} сек работа · ${s.cycles} повт. × ${s.sets} подх. · около ${minutes} мин</p><div class="card-actions"><button class="play" data-action="play" data-id="${item.id}">▶ Начать</button><button class="edit" data-action="edit" data-id="${item.id}">Изменить</button><button class="delete" data-action="delete" data-id="${item.id}" aria-label="Удалить ${escapeHtml(s.exercise)}">Удалить</button></div></article>`;
  }).join('');
}
function programMinutes(list) { return Math.ceil(list.reduce((sum,s)=>sum+s.prep+s.sets*(s.cycles*s.work+Math.max(0,s.cycles-1)*s.shortRest)+Math.max(0,s.sets-1)*s.longRest,0)/60); }
function renderPrograms() {
  $('programList').innerHTML=programs.length ? programs.map((item)=>`<article class="workout-card"><h2 class="card-title">${escapeHtml(item.name)}</h2><p class="card-info">${item.exercises.length} упражнений · около ${programMinutes(item.exercises)} мин</p><div class="card-actions"><button class="play" data-paction="play" data-id="${item.id}">▶ Начать</button><button class="edit" data-paction="edit" data-id="${item.id}">Изменить</button><button class="edit" data-paction="copy" data-id="${item.id}">Копия</button><button class="delete" data-paction="delete" data-id="${item.id}">Удалить</button></div></article>`).join('') : '<button type="button" class="intro empty-plus" id="emptyPlus">Пока пусто. Нажми +, чтобы собрать первую тренировку.</button>';
}
function renderProgramDraft() {
  $('programExercises').innerHTML=programDraft.map((s,i)=>`<fieldset class="program-exercise"><legend>${i+1}. ${escapeHtml(s.exercise || 'Упражнение')}</legend>
  <label>Название<input data-idx="${i}" data-field="exercise" type="text" maxlength="40" value="${escapeHtml(s.exercise)}"></label>
  <div class="grid">
  <label>Подготовка, сек.<input data-idx="${i}" data-field="prep" type="number" min="0" max="600" inputmode="numeric" value="${s.prep}"></label>
  <label>Работа, сек.<input data-idx="${i}" data-field="work" type="number" min="1" max="3600" inputmode="numeric" value="${s.work}"></label>
  <label>Отдых между повторами, сек.<input data-idx="${i}" data-field="shortRest" type="number" min="0" max="3600" inputmode="numeric" value="${s.shortRest}"></label>
  <label>Повторов в подходе<input data-idx="${i}" data-field="cycles" type="number" min="1" max="100" inputmode="numeric" value="${s.cycles}"></label>
  <label>Подходов<input data-idx="${i}" data-field="sets" type="number" min="1" max="50" inputmode="numeric" value="${s.sets}"></label>
  <label>Перерыв до следующего упражнения, сек.<input data-idx="${i}" data-field="longRest" type="number" min="0" max="3600" inputmode="numeric" value="${s.longRest}"></label>
  </div>
  <div class="card-actions"><button type="button" class="edit" data-move="-1" data-idx="${i}">↑ Выше</button><button type="button" class="edit" data-move="1" data-idx="${i}">↓ Ниже</button><button type="button" class="delete" data-remove="${i}">Убрать</button></div></fieldset>`).join('');
}
function syncProgramDraft() { document.querySelectorAll('#programExercises input[data-field]').forEach((input)=>{ const s=programDraft[Number(input.dataset.idx)]; if(!s) return; s[input.dataset.field]=input.dataset.field==='exercise' ? input.value.trim() : Math.max(input.dataset.field==='work'||input.dataset.field==='cycles'||input.dataset.field==='sets'?1:0, Math.floor(Number(input.value)||0)); }); }
function openProgramEditor(item) { editingProgramId=item?.id || null; $('programName').value=item?.name || ''; programDraft=item ? structuredClone(item.exercises) : [{...defaultSettings,exercise:'',voice:true}]; $('programEditorTitle').textContent=item ? 'Изменить тренировку' : 'Новая тренировка'; renderProgramDraft(); show('programEditorView'); }
function submitProgram(event) { event.preventDefault(); syncProgramDraft(); const exercises=programDraft.filter((s)=>s.exercise).map((s)=>({...s,voice:true})); if(!exercises.length) return alert('Добавь хотя бы одно упражнение с названием.'); const name=$('programName').value.trim() || 'Моя тренировка'; if(editingProgramId) programs=programs.map((p)=>p.id===editingProgramId?{...p,name,exercises}:p); else programs.push({id:makeId(),name,exercises}); savePrograms(); renderPrograms(); show('libraryView'); }
function startProgram(id) { const item=programs.find((p)=>p.id===id); if(!item) return; programQueue=structuredClone(item.exercises); programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden')); timer={id:'program',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock(); if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(`Начинаем тренировку: ${item.name}. Подготовка`)); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start'); timer.interval=setInterval(tick,200); updateTimer(); }
function editWorkout(id) { const item=workouts.find((workout) => workout.id===id); if(!item) return; editingId=id; writeForm(item.settings); $('editorTitle').textContent='Изменить упражнение'; show('editorView'); }
function addWorkout() { editingId=null; writeForm({...defaultSettings,exercise:''}); $('editorTitle').textContent='Новое упражнение'; show('editorView'); $('exercise').focus(); }
function submitEditor(event) { event.preventDefault(); const settings=readForm(); if(editingId) workouts=workouts.map((workout) => workout.id===editingId ? {...workout,settings} : workout); else workouts.push({id:makeId(),settings}); save(); renderLibrary(); show('libraryView'); }
function deleteWorkout(id) { const item=workouts.find((workout)=>workout.id===id); if(!item || !confirm(`Удалить «${item.settings.exercise}»?`)) return; workouts=workouts.filter((workout)=>workout.id!==id); save(); renderLibrary(); }
function format(seconds) { return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
function phaseText() { return ({ prep:'Подготовка', work:'Работа', short:'Отдых', long:'Перерыв', done:'Упражнение закончено', stopped:'Тренировка остановлена' })[timer.phase] || ''; }
function statusText() { return ({ prep:'Приготовься', work:'Работаем', short:'Отдыхаем', long:'Отдыхаем между подходами', done:'Отличная работа!', stopped:'Без фанфар. Отдохни.' })[timer.phase] || ''; }
function updateTimer() {
  const s=timer.settings; if(!s) return;
  $('timerName').textContent=s.exercise; const tp=$('timerProgram'); if(tp)tp.textContent=currentProgramName||''; const tc=$('timerCounter'); if(tc)tc.textContent=programQueue.length?`${programIndex+1} / ${programQueue.length}`:''; $('phase').textContent=phaseText(); $('time').textContent=format(timer.remaining); $('status').textContent=statusText(); $('instruction').textContent=timer.settings.shortLine || timer.settings.note || ''; const artEl=$('exerciseArt'); if(artEl){ if(timer.settings.art){artEl.src=((window.BACK_ART&&window.BACK_ART[timer.settings.art])||(window.ALPHA_ART&&window.ALPHA_ART[timer.settings.art]))||timer.settings.art;artEl.alt=timer.settings.exercise;artEl.classList.remove('hidden');}else artEl.classList.add('hidden'); }
  $('progress').textContent=(timer.phase==='done'||timer.phase==='stopped') ? (programQueue.length ? `Упражнение ${programIndex+1} из ${programQueue.length}` : `Подходов: ${s.sets}`) : (s.cycles>1 ? `Повтор ${timer.cycle} из ${s.cycles}${s.sets>1?` · подход ${timer.set} из ${s.sets}`:''}` : `Подход ${timer.set} из ${s.sets}`);
  const prevBtn=$('prevExercise'), nextBtn=$('nextExercise');
  if(prevBtn) prevBtn.disabled=!programQueue.length||programIndex<=0;
  if(nextBtn) nextBtn.disabled=!programQueue.length||programIndex>=programQueue.length-1;
  $('barFill').style.width=`${timer.duration ? Math.max(0,Math.min(100,100*(timer.duration-timer.remaining)/timer.duration)) : 100}%`;
  $('barFill').style.background=timer.phase==='work'?'var(--accent)':'var(--rest)'; document.body.dataset.phase=timer.phase; $('nextUp').textContent=programQueue.length && programIndex<programQueue.length-1 ? `Далее: ${programQueue[programIndex+1].exercise}` : (programQueue.length ? 'Это последнее упражнение' : ''); $('pause').textContent=timer.running?'Пауза':'Продолжить';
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
  if(kind==='countUp') return; // отдельные пипы 3-2-1 звучат в tick()
  if(kind==='start') { tone(880,0,.16,.3); tone(1320,.17,.28,.34); }
  else if(kind==='stop') { tone(660,0,.18,.3); tone(440,.19,.3,.32); }
  else if(kind==='ready') { tone(740,0,.16,.28); tone(740,.22,.16,.28); }
  else if(kind==='final') { tone(660,0,.18,.3); tone(880,.18,.18,.3); tone(1320,.36,.36,.34); }
}
function voice(text, sound='none') {
  if(navigator.vibrate) navigator.vibrate(sound==='final'?[150,70,150]:80);
  soundCue(sound);
  if(timer.settings?.voice && coachSettings().mode!=='off' && 'speechSynthesis' in window) { speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(text); utterance.lang='ru-RU'; utterance.rate=.92; const voices=speechSynthesis.getVoices().filter((v)=>v.lang && v.lang.toLowerCase().startsWith('ru')); const preferred=['Milena','Katya','Elena','Irina','Google русский','Yuri']; const russian=preferred.map((name)=>voices.find((v)=>v.name.includes(name))).find(Boolean) || voices.find((v)=>/enhanced|premium|natural/i.test(v.name)) || voices[0]; if(russian) utterance.voice=russian; utterance.pitch=1.05; speechSynthesis.speak(utterance); }
}
function isRest() { return timer.phase==='prep' || timer.phase==='short' || timer.phase==='long'; }
function enter(phase, seconds, cue, sound='none') { timer.phase=phase; timer.duration=seconds; timer.remaining=seconds; timer.endAt=Date.now()+seconds*1000; timer.halfway=false; timer.cue15Done=false; timer.lastRhythm=Infinity; timer.rhythmCount=0; timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; timer.readyWarning=false; if(cue) voice(cue,sound); updateTimer(); }
const restPhrases=['Отдыхаем. Восстанавливаем дыхание','Сохраняй технику и контролируй движение','Отдыхаем спокойно','Отдыхаем. Гантели пока никуда не убегут'];
const restPhraseQueues={dumb:[],plain:[]};
function nextRestPhrase() { const st=timer.settings||{}; const dumb=/гантел/i.test(st.exercise||'')||/гантел/i.test(st.note||''); const key=dumb?'dumb':'plain'; if(!restPhraseQueues[key].length) restPhraseQueues[key]=restPhrases.filter((p)=>dumb||!/гантел/i.test(p)).sort(()=>Math.random()-.5); return restPhraseQueues[key].pop(); }
const jokes=['Ещё немного. Не договаривайся с гравитацией.','Держимся. Пол уже достаточно близко.','Техника важнее героизма.','Ты сам это упражнение выбрал.','Отдыхай. Это тоже часть тренировки.','Восстанавливаемся. Следующий раунд не убежит.'];
let lastJokeAt=0;
function coachSettings(){ return {mode:localStorage.getItem('voiceMode')||'friendly',freq:localStorage.getItem('jokeFreq')||'rare',volume:Number(localStorage.getItem('soundVolume')??80)/100}; }
function maybeJoke(){ const c=coachSettings(); if(c.mode==='off'||c.mode==='standard') return; const chance=c.freq==='often'?.6:c.freq==='normal'?.35:.15; if(Math.random()>chance||Date.now()-lastJokeAt<90000) return; lastJokeAt=Date.now(); setTimeout(()=>{if(timer.phase==='long'&&timer.running&&timer.remaining>14&&!('speechSynthesis' in window&&speechSynthesis.speaking))voice(jokes[Math.floor(Math.random()*jokes.length)])},7000); }
const setNames=['Первый','Второй','Третий','Четвёртый','Пятый'];
function restCueText(set) { const total=timer.settings?.sets||set; const left=Math.max(0,total-set); const leftText=left===1?'Остался ещё один подход.':`Осталось ещё ${left} ${setsWord(left)}.`; const rest=timer.settings?.longRest?` Отдых ${timer.settings.longRest} секунд.`:''; return `${setNames[set-1] || set} подход окончен. ${leftText}${rest} ${nextRestPhrase()}.`; }
const prepPhrases=['Разомнись, попей воды.','Не торопись, прими удобную позу.','Дыши спокойно, сейчас начнём.','Проверь позу и погнали.','Встряхни руки, выдохни.','Соберись, следующее упражнение близко.','Никуда не спешим, всё под контролем.','Удобно устроился? Тогда вперёд.','Пара секунд тишины перед работой.','Готов? Тогда начинаем.'];
let prepPhraseQueue=[];
function nextPrepPhrase() { if(!prepPhraseQueue.length) prepPhraseQueue=[...prepPhrases].sort(()=>Math.random()-.5); return prepPhraseQueue.pop(); }
function prepCue(prefix='Подготовка') { const s=timer.settings; if(s.backVoice){ const first=programIndex===0; const head=first?`Начинаем тренировку для спины. Первое упражнение — ${s.exercise}.`:`Следующее упражнение — ${s.exercise}. У тебя минута: отдохни и приготовься.`; return `${head} ${s.note} ${s.backSummary||''}`.trim(); } if(s.voiceNote) return s.voiceNote; return `${prefix}. ${s.exercise}.${s.note ? ' '+s.note : ''} ${Math.random()<.2 ? '' : nextPrepPhrase()}`; }
function nextPhase() {
  const s=timer.settings;
  if(timer.phase==='prep') return enter('work',s.work,'Старт','start');
  if(timer.phase==='work') {
    if(timer.cycle<s.cycles) { if(s.shortRest>0) return enter('short',s.shortRest,s.restCue || 'Стоп. Отдых','stop'); timer.cycle++; return enter('work',s.work,'Старт','start'); }
    if(timer.set<s.sets) { if(s.longRest>0) maybeJoke(); return enter('long',s.longRest,restCueText(timer.set),'stop'); timer.set++; timer.cycle=1; return enter('work',s.work,'Старт','start'); }
    return finish();
  }
  if(timer.phase==='short') { timer.cycle++; return enter('work',s.work,'Старт','start'); }
  if(timer.phase==='long') { timer.set++; timer.cycle=1; return enter('work',s.work,s.reminder?`Старт. ${s.reminder}`:'Старт','start'); }
}
function tick() {
  audioWatchdog();
  timer.remaining=Math.max(0,Math.ceil((timer.endAt-Date.now())/1000));
  if(timer.phase==='work' && timer.duration>30 && !timer.halfway && timer.remaining<=Math.floor(timer.duration/2) && timer.remaining>3){timer.halfway=true;voice('Половина');} if(timer.phase==='work' && timer.settings.cue15 && !timer.cue15Done && timer.remaining<=15 && timer.remaining>3) { timer.cue15Done=true; voice(timer.settings.cue15); }
  if(timer.phase==='work' && timer.settings.rhythm && timer.remaining>3 && timer.remaining<timer.duration && (timer.duration-timer.remaining)%timer.settings.rhythm===0 && timer.remaining!==timer.lastRhythm) { timer.lastRhythm=timer.remaining; timer.rhythmCount++; tone(timer.rhythmCount%2 ? 780 : 980,0,.09,.16); }
  if(timer.phase==='work' && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastWorkCountdown) { timer.lastWorkCountdown=timer.remaining; tone({3:920,2:760,1:620}[timer.remaining],0,.18,.3); }
  if((timer.phase==='long'||timer.phase==='prep') && !timer.readyWarning && timer.duration>10 && timer.remaining>3 && timer.remaining<=10) { timer.readyWarning=true; voice('Приготовься','ready'); }
  if(isRest() && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastCountdown) { timer.lastCountdown=timer.remaining; tone({3:620,2:760,1:920}[timer.remaining],0,.18,.3); }
  updateTimer(); if(timer.remaining===0) nextPhase();
}
function startWorkout(id) {
  const item=workouts.find((workout)=>workout.id===id); if(!item) return;
  programQueue=[]; programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden')); timer={id,settings:structuredClone(item.settings),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue()); else enter('work',timer.settings.work,'Старт','start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function startPersonal() {
  programQueue=buildBackQueue(); programIndex=0; currentProgramName='Моя поясница'; $('finishPanel').classList.add('hidden'); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.remove('hidden'));
  timer={id:'personal',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false};
  ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue('Начинаем тренировку для спины. Подготовка')); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function pauseResume() { if(timer.phase==='done' || timer.phase==='stopped') return; if(timer.running) { timer.remaining=Math.max(0,Math.ceil((timer.endAt-Date.now())/1000)); timer.running=false; clearInterval(timer.interval); timer.interval=null; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); } else { timer.running=true; ensureAudio(); requestWakeLock(); timer.endAt=Date.now()+timer.remaining*1000; timer.interval=setInterval(tick,200); } updateTimer(); }
function finish() {
  if(programQueue.length && programIndex<programQueue.length-1) { programIndex++; timer.settings=structuredClone(programQueue[programIndex]); timer.set=1; timer.cycle=1; if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue('Следующее упражнение'),'stop'); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start'); return; }
  clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='done'; timer.remaining=0; releaseWakeLock(); if(currentProgramName!=='Проверка приложения') recordHistory(); voice(programQueue.length ? 'Всё! Красава, ты рок-звезда. Тренировка закончена.' : 'Упражнение закончено','final'); updateTimer(); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.add('hidden')); const mins=Math.max(1,Math.round((Date.now()-workoutStartedAt)/60000)); $('finishPanel').querySelector('.finish-title').textContent='Тренировка завершена'; $('finishPanel').querySelector('.finish-text').textContent=`${currentProgramName} · упражнений: ${programQueue.length||1} · подходов: ${programQueue.reduce((a,e)=>a+(e.sets||1),0)||timer.settings.sets} · длительность около ${mins} мин. Отдохни и попей воды.`; $('finishPanel').classList.remove('hidden');
}
function stopWorkout() { if(timer.phase==='done' || timer.phase==='stopped') return; if(!confirm('Остановить тренировку?')) return; clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='stopped'; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); voice('Тренировка остановлена'); updateTimer(); document.querySelectorAll('.timer-top,.timer-art-zone,.timer-bottom').forEach(e=>e.classList.add('hidden')); $('finishPanel').classList.remove('hidden'); }
function skipPhase() { if( timer.phase==='done' || timer.phase==='stopped') return; ensureAudio(); nextPhase(); }
function jumpExercise(dir) {
  if(!programQueue.length || timer.phase==='done' || timer.phase==='stopped') return;
  const target=programIndex+dir;
  if(target<0 || target>=programQueue.length) return;
  ensureAudio();
  const wasRunning=timer.running;
  programIndex=target; timer.settings=structuredClone(programQueue[programIndex]); timer.set=1; timer.cycle=1;
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(dir>0?'Следующее упражнение':'Предыдущее упражнение'));
  else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start');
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
$('programList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-paction]'); if(!button) return; const {paction,id}=button.dataset; if(paction==='play') startProgram(id); if(paction==='edit') openProgramEditor(programs.find((p)=>p.id===id)); if(paction==='copy'){const src=programs.find((p)=>p.id===id); if(src){programs.push({id:makeId(),name:src.name+' (копия)',exercises:structuredClone(src.exercises)});savePrograms();renderPrograms();}} if(paction==='delete'){ const item=programs.find((p)=>p.id===id); if(item && confirm(`Удалить тренировку «${item.name}»?`)){programs=programs.filter((p)=>p.id!==id);savePrograms();renderPrograms();} } }); $('backToLibrary').addEventListener('click',()=>{renderLibrary();show('libraryView')}); $('editorForm').addEventListener('submit',submitEditor);
$('workoutList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-action]'); if(!button) return; const {action,id}=button.dataset; if(action==='play') startWorkout(id); if(action==='edit') editWorkout(id); if(action==='delete') deleteWorkout(id); });
$('closeFinish').addEventListener('click',exitTimer); $('hideHow').addEventListener('click',()=>{localStorage.setItem('howHidden','1');$('howItWorks').classList.add('hidden');$('howButton').classList.remove('hidden');}); $('howButton').addEventListener('click',()=>{$('howItWorks').classList.remove('hidden');$('howItWorks').open=true;$('howButton').classList.add('hidden');}); $('weekDots').addEventListener('click',(e)=>{const b=e.target.closest('button[data-day]');if(b)showHistoryDay(b.dataset.day);}); $('playDemo').addEventListener('click',()=>startQueue(demoProgram,'Проверка приложения')); $('shareResult').addEventListener('click',shareResult); $('pause').addEventListener('click',pauseResume); $('skip').addEventListener('click',skipPhase); $('prevExercise')?.addEventListener('click',()=>jumpExercise(-1)); $('nextExercise')?.addEventListener('click',()=>jumpExercise(1)); $('exitTimer').addEventListener('click',exitTimer); restore();


document.querySelectorAll('.bottom-nav button').forEach((b)=>b.addEventListener('click',()=>{document.querySelectorAll('.bottom-nav button').forEach((x)=>x.classList.toggle('active',x===b)); const target=b.dataset.nav==='top'?document.body:document.getElementById(b.dataset.nav); target?.scrollIntoView({behavior:'smooth',block:'start'});}));

['voiceMode','jokeFreq','soundVolume'].forEach((id)=>{ const el=$(id); if(!el) return; el.value=localStorage.getItem(id) ?? el.value; el.addEventListener('change',()=>localStorage.setItem(id,el.value)); });
$('previewVoice')?.addEventListener('click',()=>{ ensureAudio(); const keep=timer.settings; timer.settings={voice:true}; voice(`Подготовка. ${$('exercise').value||'Упражнение'}. Работа ${$('work').value} секунд, подходов ${$('sets').value}.`,'ready'); timer.settings=keep; });

function renderProgress(){ const entries=historyEntries(); const week=historyDates().filter((d)=>(Date.now()-new Date(d))/864e5<7).length; const weights=JSON.parse(localStorage.getItem('weightLog')||'[]'); const last=weights[weights.length-1]; $('progressMain').textContent=last?`${last.kg} кг`:`${week} трен. за неделю`; $('progressSub').textContent=`Всего тренировок: ${entries.length} · за неделю: ${week}`; const cv=$('weightSpark'); if(cv&&weights.length>1){const c=cv.getContext('2d');c.clearRect(0,0,120,36);const vals=weights.slice(-14).map((w)=>w.kg);const min=Math.min(...vals),max=Math.max(...vals),span=(max-min)||1;c.strokeStyle='#ffb066';c.lineWidth=2.5;c.beginPath();vals.forEach((v,i)=>{const x=4+i*(112/(vals.length-1)),y=32-((v-min)/span)*28;i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();} }
$('saveWeight')?.addEventListener('click',()=>{const kg=Number($('weightInput').value); if(!(kg>0))return; const weights=JSON.parse(localStorage.getItem('weightLog')||'[]'); weights.push({date:new Date().toISOString().slice(0,10),kg}); localStorage.setItem('weightLog',JSON.stringify(weights)); $('weightInput').value=''; renderProgress();});
renderProgress();

// Separate screens v9
const screenMap={home:['myPrograms','progressWidget','howItWorks','workoutsSection','programList','ideasSection'],exercises:['exercisesSection','workoutList'],progress:['historySection','progressWidget'],settings:['settingsSection']};
function showScreen(name){ const show=new Set(screenMap[name]||screenMap.home); ['progressWidget','howItWorks','workoutsSection','programList','exercisesSection','workoutList','historySection','settingsSection','ideasSection'].forEach((id)=>{const el=document.getElementById(id); if(el) el.style.display=show.has(id)?'':'none';}); document.querySelectorAll('.bottom-nav button').forEach((b)=>b.classList.toggle('active',b.dataset.screen===name)); window.scrollTo({top:0}); }
document.querySelectorAll('.bottom-nav button').forEach((b)=>{ b.dataset.screen={top:'home',exercisesSection:'exercises',workoutsSection:'home',historySection:'progress'}[b.dataset.nav]||'home'; b.onclick=()=>showScreen(b.dataset.screen); });
showScreen('home');

const ideas=[
{name:'Грудь и трицепс',level:'Начальный',equip:'Стена / опора',icon:'◎',exercises:[['Отжимания от опоры',40,'Ладони на устойчивой поверхности чуть шире плеч, тело ровное от головы до пяток. Согни локти, опусти грудь к опоре и оттолкнись обратно. Не проваливай поясницу. Вдыхай вниз, выдыхай вверх.'],['Отжимания от стены',40,'Встань лицом к стене на расстоянии вытянутых рук, ладони чуть шире плеч на уровне груди. Сгибай локти, приближай грудь к стене, затем оттолкнись. Корпус ровный.'],['Лопатки с колен',35,'Встань на колени, ладони под плечами, локти прямые. Мягко разведи лопатки, спина чуть округлится, затем верни лопатки обратно. Движение маленькое и медленное.'],['Жим лёжа с бутылками',40,'Ляг на спину, колени согнуты, стопы на полу. Возьми лёгкие бутылки или гантели над грудью. Медленно опускай локти в стороны до комфорта и выжимай вверх, не сталкивая вес. Выдыхай при подъёме.'],['Раскрытие груди',30,'Встань ровно, мягко отведи руки назад и раскрой грудную клетку. Не прогибай поясницу, дыши спокойно и удерживай лёгкое растяжение.']]},
{name:'Спина',level:'Начальный',equip:'Резинка — по желанию',icon:'◐',exercises:[['Тяга резинки',40,'Закрепи резинку надёжно на уровне груди, возьми концы, отойди до лёгкого натяжения. Тяни локти назад вдоль корпуса, своди лопатки, затем медленно возвращай руки. Не раскачивайся.'],['Сведение лопаток',35,'Встань ровно, руки вдоль тела. Мягко своди лопатки назад и вниз, будто хочешь зажать между ними карандаш. Плечи не поднимай к ушам, затем расслабься.'],['Птица-собака',40,'Встань на четвереньки: ладони под плечами, колени под тазом. Вытягивай правую руку вперёд и левую ногу назад, задержись на секунду и вернись. Поменяй стороны, таз не поворачивай.'],['Скольжения у стены',40,'Встань спиной к стене, руки согнуты и прижаты к стене насколько комфортно. Медленно скользи руками вверх и вниз, плечи не поднимай к ушам.'],['Кошка-корова',35,'Встань на четвереньки. На выдохе округли спину и опусти голову. На вдохе плавно верни спину обратно, мягко раскрывая грудь. Без резких движений.']]},
{name:'Плечи',level:'Начальный',equip:'Лёгкие гантели / бутылки',icon:'△',exercises:[['Вращения плечами',35,'Встань ровно, руки свободно опущены. Медленно поднимай плечи к ушам, отводи назад и опускай вниз, описывая круг. Затем поменяй направление.'],['Подъёмы в стороны',35,'Возьми очень лёгкие гантели или бутылки, ноги на ширине таза, локти слегка согнуты. Поднимай руки через стороны до уровня плеч, будто раскрываешь крылья. Не раскачивайся и не пожимай плечами, опускай медленно.'],['Подъёмы перед собой',35,'Возьми лёгкие гантели перед бёдрами, локти слегка согнуты. Медленно поднимай руки перед собой до уровня плеч, не раскачивая корпус. Плавно опусти обратно. Выдыхай при подъёме.'],['Скольжения у стены',35,'Встань спиной к стене, руки согнуты и прижаты к стене насколько комфортно. Медленно скользи руками вверх и вниз, плечи не поднимай к ушам.'],['Жим вверх',35,'Возьми лёгкие гантели у плеч, ноги на ширине плеч, живот напряжён. Выжимай вес вверх, не сталкивая гантели и не прогибая поясницу. Медленно опусти к плечам.']]},
{name:'Руки',level:'Начальный',equip:'Гантели / бутылки',icon:'✦',exercises:[['Сгибания на бицепс',40,'Встань ровно, лёгкие гантели вдоль тела, локти прижаты к корпусу. Сгибай руки к плечам, не двигая локтями вперёд, и медленно опускай. Не раскачивай корпус.'],['Молотковые сгибания',35,'Возьми гантели ладонями друг к другу, локти возле корпуса. Поднимай вес к плечам, сохраняя положение кистей, и медленно опускай. Без раскачки.'],['Разгибания назад',35,'Возьми лёгкую гантель, наклони корпус вперёд с ровной спиной. Локоть прижми к корпусу и разгибай предплечье назад до прямой руки, затем медленно возвращай. Плечом не двигай.'],['Отжимания от стены узко',35,'Ладони на стене немного уже плеч, корпус ровный. Сгибай локти назад вдоль тела, приближайся к стене и выпрямляй руки. Работает задняя поверхность плеча.'],['Удержание рук',30,'Возьми лёгкие гантели, согни руки под прямым углом, локти у корпуса. Удерживай положение неподвижно и дыши спокойно, плечи не поднимай.']]},
{name:'Кор и стабильность',level:'Начальный',equip:'Коврик',icon:'⬢',exercises:[['Мёртвый жук',40,'Ляг на спину, подними руки вверх и согни ноги под прямым углом. Медленно опускай правую руку и левую ногу, удерживая поясницу на полу, затем вернись и поменяй стороны.'],['Птица-собака',40,'Встань на четвереньки: ладони под плечами, колени под тазом. Вытягивай правую руку вперёд и левую ногу назад, задержись на секунду и вернись. Поменяй стороны, таз не поворачивай.'],['Планка с колен',30,'Упрись предплечьями в пол, колени на полу, тело прямое от головы до колен. Напряги живот и ягодицы, поясницу не проваливай, дыши спокойно.'],['Ягодичный мост',40,'Ляг на спину, колени согнуты, стопы на полу на ширине таза, руки вдоль тела. Напряги ягодицы и подними таз до прямой линии корпуса и бёдер. Не дави на шею, задержись и опустись.'],['Боковая планка с колен',50,'Ляг на бок, локоть прямо под плечом, колени согнуты. Подними таз и удерживай корпус ровным, плечо не проваливай. Половина времени — вторая сторона.']]},
{name:'Ягодицы',level:'Начальный',equip:'Коврик',icon:'❋',exercises:[['Ягодичный мост',40,'Ляг на спину, колени согнуты, стопы на полу на ширине таза, руки вдоль тела. Напряги ягодицы и подними таз до прямой линии корпуса и бёдер. Не дави на шею, задержись и опустись.'],['Ракушка на боку',70,'Ляг на бок, колени согнуты, стопы вместе, голова на руке. Не разворачивая таз назад, поднимай верхнее колено, словно раскрываешь ракушку, и медленно опускай. Половина времени — вторая сторона.'],['Подъём ноги на четвереньках',70,'Встань на четвереньки, согни одну ногу под прямым углом. Поднимай стопу назад и немного вверх, не прогибая поясницу и не поворачивая таз. Медленно верни колено. Половина времени — вторая нога.'],['Подъём ноги на боку',70,'Ляг на бок, тело ровное, верхняя рука для опоры. Поднимай прямую верхнюю ногу до комфортной высоты, корпус не раскачивай, и медленно опускай. Половина времени — вторая сторона.'],['Приседания',40,'Стопы примерно на ширине плеч, носки слегка наружу. Отводи таз назад и сгибай колени, как будто садишься на стул, до комфортной глубины. Оттолкнись стопами и встань, колени по линии носков.']]},
{name:'Ноги',level:'Начальный',equip:'Стул или стена',icon:'⬣',exercises:[['Приседания к стулу',40,'Встань перед устойчивым стулом, стопы на ширине плеч. Отводи таз назад, легко коснись сиденья и сразу поднимись, не падая на стул.'],['Выпады назад с опорой',70,'Держись за устойчивую опору. Сделай шаг назад, слегка согни оба колена до комфорта и вернись в исходное положение. Корпус ровный. Половина времени — вторая нога.'],['Подъёмы на носки',40,'Встань ровно, при необходимости держись за опору. Поднимись на носки как можно выше без потери равновесия, задержись на секунду и медленно опустись. Не пружинь.'],['Стульчик у стены',30,'Прижмись спиной к стене, стопы впереди, согни колени до комфортного угла. Удерживай положение, дыши спокойно, колени не своди внутрь.'],['Вставания со стула',40,'Сядь на устойчивый стул, стопы под коленями. Наклонись чуть вперёд, оттолкнись стопами и встань, затем медленно сядь обратно, не падая.']]},
{name:'Всё тело',level:'Средний',equip:'Без оборудования',icon:'✧',exercises:[['Марш на месте',40,'Маршируй на месте в спокойном ритме, поднимай колени до комфортной высоты и двигай руками, как при ходьбе. Дыши ровно.'],['Приседания',40,'Стопы примерно на ширине плеч, носки слегка наружу. Отводи таз назад и сгибай колени, как будто садишься на стул, до комфортной глубины. Оттолкнись стопами и встань, колени по линии носков.'],['Отжимания от опоры',40,'Ладони на устойчивой поверхности чуть шире плеч, тело ровное от головы до пяток. Согни локти, опусти грудь к опоре и оттолкнись обратно. Не проваливай поясницу. Вдыхай вниз, выдыхай вверх.'],['Ягодичный мост',40,'Ляг на спину, колени согнуты, стопы на полу на ширине таза, руки вдоль тела. Напряги ягодицы и подними таз до прямой линии корпуса и бёдер. Не дави на шею, задержись и опустись.'],['Птица-собака',40,'Встань на четвереньки: ладони под плечами, колени под тазом. Вытягивай правую руку вперёд и левую ногу назад, задержись на секунду и вернись. Поменяй стороны, таз не поворачивай.']]}];
function ideaExercises(idea){ return idea.exercises.map(([name,work,note])=>({exercise:name,note:note||'',prep:30,work,shortRest:15,cycles:1,longRest:15,sets:2,voice:true})); }
function renderIdeas(){ $('ideaCarousel').innerHTML=ideas.map((idea,i)=>{const mins=programMinutes(ideaExercises(idea));return `<button type="button" class="idea-card" data-idea="${i}"><span class="idea-icon">${idea.icon}</span><strong>${idea.name}</strong><small>≈${mins} мин · ${idea.level}</small><small>${idea.equip}</small></button>`;}).join(''); }
$('ideaCarousel')?.addEventListener('click',(e)=>{const b=e.target.closest('button[data-idea]'); if(!b)return; const idea=ideas[Number(b.dataset.idea)]; const list=ideaExercises(idea); $('ideaTitle').textContent=idea.name; show('ideaView'); $('ideaPreview').innerHTML=`<h3>${idea.name}</h3><p class="card-info">${idea.level} · ${idea.equip} · ≈${programMinutes(list)} мин · 2 подхода, отдых 15/30 сек</p><ol>${list.map((x)=>`<li>${x.exercise} — ${x.work} сек × ${x.sets}</li>`).join('')}</ol><div class="card-actions"><button class="play" id="ideaStart" type="button">▶ Начать</button><button class="edit" id="ideaSave" type="button">Сохранить себе</button><button class="delete" id="ideaBack" type="button">Назад</button></div>`; $('ideaStart').onclick=()=>startQueue(list,idea.name); $('ideaSave').onclick=()=>{programs.push({id:makeId(),name:idea.name,exercises:structuredClone(list)});savePrograms();renderPrograms();alert('Сохранено в «Мои тренировки»');}; $('ideaBack').onclick=()=>show('libraryView'); });
renderIdeas();

$('backFromIdea')?.addEventListener('click',()=>show('libraryView'));

const myPrograms=[
{id:personalBackProgramMeta.id,version:personalBackProgramMeta.version,isPersonalProgram:true,name:'Моя поясница',desc:'Оригинальная персональная программа, без изменений',exercises:personalProgram,fixed:true},
{id:'A',name:'Альфа',desc:'Грудь, плечи, трицепс',exercises:[
['Жим гантелей лёжа на полу',[[5,3,12],[5,3,12],[6,3,12],[6,3,12],[7,3,12]],'Сейчас качаем грудные мышцы. Дополнительно работают трицепсы и передняя часть плеч. Ляг на спину, согни ноги и поставь стопы на пол. Держи гантели над грудью. Локти опускай вниз под контролем, не разводи их строго в стороны и не прижимай слишком близко к корпусу. Опускай до касания руками пола или почти до пола, затем плавно выжимай гантели вверх. Не бросай руки вниз и не выжимай вес рывком.',{art:'alpha-01-floor-press',muscle:'Грудь',repsLabel:'8–12',rest:60,after:75,perArm:true,reminder:'Продолжаем работать над грудью. Сохраняй положение локтей и опускай гантели под контролем.'}],
['Жим гантелей сидя',[[3,3,12],[3,3,12],[4,3,12],[4,3,12],[5,3,12]],'Сейчас работаем над плечами. Основная нагрузка приходится на дельтовидные мышцы, дополнительно работает трицепс. Сядь на устойчивый стул, поставь стопы полностью на пол. Держи спину ровно, не прогибай поясницу. Подними гантели к уровню плеч, локти направь немного вперёд и в стороны. Выжимай гантели вверх, не сталкивая их друг с другом. Затем медленно опускай до уровня плеч. Не раскачивай корпус и не помогай себе поясницей.',{art:'alpha-02-seated-shoulder-press',muscle:'Плечи',repsLabel:'8–12',rest:60,after:75,perArm:true,reminder:'Продолжаем плечи. Спина ровная, выжимай вверх без прогиба поясницы.'}],
['Подъём гантелей в стороны',[[2,3,15],[2,3,15],[3,3,15],[3,3,15],[4,3,15]],'Сейчас работаем над средней частью плеч. Именно она отвечает за визуальную ширину плеч. Встань ровно, слегка согни локти и держи гантели по бокам. Поднимай руки в стороны примерно до уровня плеч, потом плавно опускай вниз. Движение спокойное, без рывков. Не поднимай плечи к ушам и не раскачивай корпус.',{art:'alpha-03-lateral-raise',muscle:'Средняя дельта',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Продолжаем среднюю дельту. Без рывков, плечи не поднимай к ушам.'}],
['Сведение гантелей лёжа на полу',[[3,2,15],[3,2,15],[4,2,15],[4,2,15],[5,2,15]],'Сейчас снова работаем над грудными мышцами. Ляг на спину, согни ноги и поставь стопы на пол. Подними гантели над грудью, локти слегка согни и сохраняй этот угол. Разводи руки в стороны по широкой дуге настолько, насколько позволяет пол и комфорт в плечах, затем своди их обратно над грудью. Не превращай движение в жим и не меняй сильно угол в локтях.',{art:'alpha-04-floor-fly',muscle:'Грудь',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Продолжаем грудь. Угол в локтях не меняй, движение по широкой дуге.'}],
['Французский жим гантелей лёжа на полу',[[6,3,12],[6,3,12],[7,3,12],[7,3,12],[8,3,12]],'Сейчас качаем трицепс — мышцу на задней поверхности плеча. Ляг на спину, согни ноги и поставь стопы на пол. Возьми одну гантель двумя руками и держи её над грудью. Сгибай руки в локтях, опуская гантель под контролем в сторону головы. Затем разгибай руки и возвращай гантель вверх. Плечи старайся держать неподвижно, основное движение происходит в локтях. Не разводи локти сильно в стороны и не бросай вес вниз.',{art:'alpha-05-french-press',muscle:'Трицепс',repsLabel:'10–12',rest:60,after:75,perArm:false,reminder:'Продолжаем трицепс. Плечи спокойно, движение только в локтях.'}],
]},
{id:'B',name:'Бета',desc:'Спина, задняя дельта, бицепс',exercises:[
['Подтягивания на турнике',[[0,3,2],[0,3,3],[0,3,4],[0,4,4],[0,4,5]],'Сейчас работаем над мышцами спины, в первую очередь над широчайшими. Дополнительно помогают бицепсы и мышцы предплечий. Возьмись за турник хватом примерно на ширине плеч или немного шире, ладони направлены от себя. Повисни, руки выпрямлены, но не проваливайся резко в плечах. Стабилизируй корпус и подтягивайся вверх, направляя локти вниз и немного назад, старайся приблизить верхнюю часть груди к перекладине. Не раскачивайся и не подбрасывай ноги. Опускайся контролируемо, почти до полного выпрямления рук, не падай вниз. Выдыхай при подъёме, вдыхай при опускании. Не пытайся любой ценой сделать повторение, если для этого приходится раскачиваться.',{art:'beta-01-pull-ups',muscle:'Широчайшие',repsLabel:'1–2',repsLabels:['1–2','2–3','3–4','3–4','4–5'],rest:90,after:75,perArm:false,bodyweight:true,reminder:'Продолжаем спину. Без раскачки, локти вниз и немного назад.'}],
['Тяга гантелей к поясу на фитболе',[[3.2,3,12],[4.2,3,12],[5.2,3,12],[6.2,3,12],[7.2,3,12]],'Сейчас работаем над широчайшими мышцами и средней частью спины. Встань на колени перед фитболом и опусти на него грудь и верхнюю часть живота, колени на полу. Найди устойчивое положение, чтобы мяч не перекатывался. Возьми гантели нейтральным хватом, руки свободно опущены вниз. Сохраняй естественное положение позвоночника, не прогибай поясницу и не поднимай голову слишком высоко. На выдохе подтягивай гантели к поясу, направляя локти назад и ближе к корпусу, в верхней точке слегка сведи лопатки, плечи к ушам не поднимай. Медленно опусти гантели вниз, не бросай вес и не раскачивай корпус. Вдох при опускании, выдох при подтягивании.',{art:'beta-02-fitball-row',muscle:'Широчайшие и средняя спина',repsLabel:'10–12',rest:90,after:75,perArm:true,reminder:'Продолжаем спину. Локти назад к поясу, корпус неподвижен.'}],
['Тяга гантелей с разведёнными локтями на фитболе',[[1.2,2,12],[1.2,3,12],[2.2,2,12],[2.2,3,12],[3.2,2,12]],'Теперь работаем над задними дельтами и верхней частью спины: задние пучки дельтовидных, ромбовидные мышцы и средняя часть трапеций. Оставайся на коленях, грудь опирается на фитбол, корпус устойчив, поясница в естественном положении. Возьми гантели нейтральным хватом, руки опущены вниз. Подтягивай гантели вверх, разводя локти в стороны: локти расходятся от корпуса, а не идут вдоль него, как в предыдущем упражнении. Поднимай до комфортного уровня, примерно до линии верхней части корпуса, не выше. Не пожимай плечами и не задирай их к ушам. Медленно опускай, без инерции и раскачки. Выдыхай при подъёме, вдыхай при опускании.',{art:'beta-03-fitball-elbows-out',muscle:'Задняя дельта',repsLabel:'10–12',rest:60,after:75,perArm:true,reminder:'Продолжаем заднюю дельту. Локти в стороны, плечи не поднимай к ушам.'}],
['Сгибание рук с EZ-грифом',[[4.65,3,12],[6.65,3,12],[8.65,3,12],[10.65,3,12],[12.65,3,12]],'Сейчас основная нагрузка приходится на бицепсы. Возьми EZ-гриф удобным хватом снизу. Встань прямо, стопы примерно на ширине плеч, колени слегка расслаблены, корпус неподвижен, спина в естественном положении. Опусти руки вниз, локти рядом с корпусом и не выводи их вперёд во время подъёма. На выдохе плавно сгибай руки и поднимай гриф к верхней части живота или груди, не слишком высоко, в верхней точке напряги бицепсы. Затем медленно опускай гриф, не бросая его вниз. Не раскачивай корпус, не помогай себе поясницей и не используй инерцию. Выдыхай при подъёме, вдыхай при опускании.',{art:'beta-04-ez-curl',muscle:'Бицепс',repsLabel:'10–12',rest:60,after:75,perArm:false,barbell:true,reminder:'Продолжаем бицепс. Локти у корпуса, без раскачки.'}],
['Молотковые сгибания гантелей',[[3.2,2,12],[3.2,3,12],[4.2,2,12],[4.2,3,12],[5.2,3,12]],'Сейчас работаем над плечевой и плечелучевой мышцами, бицепсы также участвуют. Сядь на устойчивый стул, стопы полностью на пол, спину держи ровно, не прогибай поясницу. Возьми гантели нейтральным хватом: ладони направлены друг к другу. Опусти руки по бокам, локти рядом с туловищем. На выдохе сгибай руки и поднимай гантели к плечам, сохраняя нейтральное положение кистей, ладони вверх не разворачивай. Поднимай без рывков, локти вперёд не выводи. Медленно опускай гантели, не бросай их и не раскачивай корпус. Выдыхай при подъёме, вдыхай при опускании.',{art:'beta-05-hammer-curl',muscle:'Брахиалис и бицепс',repsLabel:'10–12',rest:60,after:75,perArm:true,reminder:'Продолжаем руки. Ладони друг к другу, локти у корпуса.'}],
]},
{id:'C',name:'Гамма',desc:'Плечи, трицепс, предплечья, икры',exercises:[
['Сгибание рук с EZ-грифом обратным хватом',[[4.65,2,12],[6.65,2,12],[8.65,3,12],[10.65,3,12],[12.65,3,12]],'Сейчас работаем над предплечьями, плечелучевой и плечевой мышцами, бицепс тоже участвует в сгибании рук. Возьми EZ-гриф обратным хватом: ладони направлены вниз, кисти сохраняют это положение на протяжении всего упражнения. Встань прямо, стопы примерно на ширине плеч, локти держи рядом с корпусом, руки опущены вниз. Плавно сгибай руки и поднимай гриф к верхней части живота или груди. Не разворачивай кисти ладонями вверх, не выводи локти вперёд и не раскачивай корпус. Затем медленно опусти гриф, сохраняя контроль. Выдыхай при подъёме, вдыхай при опускании.',{art:'gamma-01-reverse-ez-curl',muscle:'Предплечья и бицепс',repsLabel:'10–12',rest:60,after:75,perArm:false,barbell:true,reminder:'Продолжаем предплечья. Ладони вниз, локти у корпуса, без раскачки.'}],
['Разгибание рук с гантелью из-за головы сидя',[[3.2,2,12],[4.2,2,12],[5.2,3,12],[6.2,3,12],[7.2,3,12]],'Сейчас работаем над трицепсом, основная нагрузка приходится на длинную головку. Сядь на устойчивый стул, стопы полностью на пол, спину держи ровно, не прогибай поясницу. Возьми одну гантель двумя руками и подними её над головой, локти направлены вверх. Медленно согни руки и опусти гантель за голову, только настолько глубоко, насколько позволяют комфортное положение плеч и контроль движения. Затем плавно разогни руки и верни гантель вверх. Не разводи локти чрезмерно в стороны и не помогай себе корпусом. Выдыхай при разгибании, вдыхай при опускании.',{art:'gamma-02-overhead-extension',muscle:'Трицепс',repsLabel:'10–12',rest:60,after:75,perArm:false,reminder:'Продолжаем трицепс. Локти вверх, поясницу не прогибай.'}],
['Жим гантелей сидя вверх',[[3,2,12],[3,3,12],[4,2,12],[4,3,12],[5,3,12]],'Сейчас работаем над плечами, основная нагрузка приходится на дельтовидные мышцы, дополнительно работает трицепс. Сядь на устойчивый стул, стопы полностью на пол, спину держи ровно, не прогибай поясницу. Подними гантели к уровню плеч, локти направь немного вперёд и в стороны. Выжимай гантели вверх, не сталкивая их друг с другом, затем медленно опускай до уровня плеч. Не раскачивай корпус, не поднимай плечи к ушам и не помогай себе поясницей. Выдыхай при подъёме, вдыхай при опускании.',{art:'gamma-03-seated-press',muscle:'Плечи',repsLabel:'8–12',rest:90,after:75,perArm:true,reminder:'Продолжаем плечи. Спина ровная, выжимай вверх без прогиба поясницы.'}],
['Подъём гантелей в стороны сидя',[[2,2,15],[2,3,15],[3,2,15],[3,3,15],[4,3,15]],'Теперь работаем над средней частью дельтовидных мышц, именно она в значительной степени отвечает за ширину плеч. Сядь на устойчивый стул, стопы полностью на полу, спина ровная, корпус неподвижен. Возьми гантели, опусти руки по бокам, локти слегка согнуты. Плавно поднимай руки в стороны примерно до уровня плеч, выше не нужно. Не пожимай плечами и не раскачивай корпус. Медленно опусти руки в исходное положение. Выдыхай при подъёме, вдыхай при опускании.',{art:'gamma-04-seated-lateral-raise',muscle:'Средняя дельта',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Продолжаем среднюю дельту. Без рывков, плечи не поднимай к ушам.'}],
['Подъём на носки с гантелями',[[3.2,3,15],[4.2,3,15],[5.2,3,15],[6.2,4,15],[7.2,4,15]],'Теперь работаем над икроножными мышцами. Встань прямо, стопы примерно на ширине таза, возьми гантели и опусти руки по бокам, сохраняй устойчивое положение корпуса. Плавно поднимись на носки, стараясь поднять пятки как можно выше без потери равновесия. В верхней точке ненадолго напряги икроножные мышцы, затем медленно опустись вниз. Не пружинь, не раскачивайся и не помогай себе резкими движениями корпуса. Дыши спокойно и равномерно.',{art:'gamma-05-calf-raise',muscle:'Икроножные',repsLabel:'12–15',rest:60,after:75,perArm:true,reminder:'Продолжаем икры. Полная амплитуда, медленно вниз, без пружины.'}],
]}];
function myLevel(pid,i){return Number(localStorage.getItem('myProgramLevel:'+pid)||1)}
function myQueue(p){ if(p.fixed||p.isPersonalProgram) return buildBackQueue();
 if(p.exercises[0]&&p.exercises[0][3]) return p.exercises.map(([exercise,levels,tech,meta],i)=>{const adj=Number(localStorage.getItem(`myAdj:${p.id}:${i}`)||0);const lvl=Math.max(1,myLevel(p.id,i)+adj);const [baseKg,baseSets,baseReps]=levels[Math.min(5,lvl)-1];let man={};try{man=JSON.parse(localStorage.getItem(`myManual:${p.id}:${i}`)||'{}')}catch(_){} const sets=man.sets||baseSets; const reps=man.reps||baseReps; const rest=man.rest!==undefined?man.rest:meta.rest; const workSec=man.work||Math.max(30,reps*4); const kg=Number(localStorage.getItem(`myKg:${p.id}:${i}`)||0)||baseKg;const repsLabel=(meta.repsLabels&&meta.repsLabels[Math.min(5,lvl)-1])||meta.repsLabel;const weightVoice=meta.bodyweight?'Текущая нагрузка: собственный вес тела.':meta.barbell?`Вес грифа — ${kg} килограммов.`:meta.perArm?`Вес — по ${kg} килограммов в каждой руке.`:`Вес — ${kg} килограммов.`;const weightLine=meta.bodyweight?'свой вес':`${kg} кг${meta.perArm?'/рука':''}`;const shortLine=`${meta.muscle} • ${sets} × ${repsLabel} • ${weightLine}`;return {exercise,note:shortLine,voiceNote:`${tech} ${weightVoice} ${sets} подхода по ${repsLabel} повторений. Отдых между подходами — ${rest} секунд. Приготовься.`,art:meta.art,reminder:meta.reminder,shortLine,prep:i===0?55:75,work:workSec,shortRest:0,cycles:1,longRest:rest,sets,voice:true};}); return p.exercises.map(([exercise,levels,tech],i)=>{const adj=Number(localStorage.getItem(`myAdj:${p.id}:${i}`)||0); const lvl=Math.max(1,myLevel(p.id,i)+adj); const [kg,sets,reps]=levels[Math.min(5,lvl)-1]; const pct=0; const manualKg=Number(localStorage.getItem(`myKg:${p.id}:${i}`)||0); const adjKg=manualKg||(kg?Math.max(1,Math.round(kg*(1+pct/100)*2)/2):0); const adjReps=Math.max(4,Math.round(reps*(1+pct/200))); const weightText=adjKg?`Возьми гантели по ${adjKg} килограммов. `:'Без веса. '; return {exercise,note:`${tech} ${weightText}${sets} подхода по ${adjReps} повторений.`,prep:40,work:Math.max(35,adjReps*4),shortRest:90,cycles:1,longRest:60,sets,voice:true};}); }
let openMySettings=sessionStorage.getItem('openMySettings')||''; function renderMyPrograms(){ $('myPrograms').innerHTML='<p class="eyebrow">ОСНОВНЫЕ ТРЕНИРОВКИ</p><h2>Мои программы</h2>'+myPrograms.map((p)=>{const q=myQueue(p); return `<article class="workout-card"><div class="card-actions"><button class="play" data-mstart="${p.id}" aria-label="Начать ${p.name}">▶ Начать</button></div><h3 class="card-title">${p.name}</h3><p class="card-info">${p.desc} · ${p.exercises.length} упражнений · ≈${programMinutes(q)} мин</p>${p.fixed?backCardHtml(p,q):`<p class="card-info">Уровень программы:<span class="level-selector">${[1,2,3,4,5].map((l)=>`<button type="button" class="${Number(localStorage.getItem('myProgramLevel:'+p.id)||1)===l?'active-level':''}" data-mprog="${p.id}|${l}">${l}</button>`).join('')}</span></p><details ${openMySettings===p.id?'open':''} data-mdetails="${p.id}"><summary>Настройки упражнений</summary>${p.exercises.map(([name,levels,tech,meta],i)=>{const adj=Number(localStorage.getItem(`myAdj:${p.id}:${i}`)||0); const lvl=Math.max(1,myLevel(p.id,i)+adj);const [baseKg,baseSets,baseReps]=levels[Math.min(5,lvl)-1];let man={};try{man=JSON.parse(localStorage.getItem(`myManual:${p.id}:${i}`)||'{}')}catch(_){} const sets=man.sets||baseSets, reps=man.reps||baseReps, rest=man.rest!==undefined?man.rest:(meta?meta.rest:60), workSec=man.work||Math.max(30,reps*4);const kg=(meta?(Number(localStorage.getItem(`myKg:${p.id}:${i}`)||0)||baseKg):baseKg);return `<details class="ex-row" data-exrow="${p.id}|${i}" ${openExercise===p.id+'|'+i?'open':''}><summary><span>${name}</span><small>${sets}×${reps}${kg?` · ${kg} кг${meta&&meta.perArm?'/рука':''}`:''} · ${workSec} сек</small></summary><div class="ex-body">${stepRow('Поправка уровня',(adj>0?'+':'')+adj,'',`adj|${p.id}|${i}|1`)}${stepRow('Подходов',sets,'',`m|${p.id}|${i}|sets|1`)}${stepRow('Повторений',reps,'',`m|${p.id}|${i}|reps|1`)}${stepRow('Работа',workSec,'сек',`m|${p.id}|${i}|work|5`)}${stepRow('Отдых',rest,'сек',`m|${p.id}|${i}|rest|5`)}${kg?stepRow(meta&&meta.barbell?'Вес грифа, кг':meta&&!meta.perArm?'Вес гантели, кг':'Вес, кг/рука',kg,'',`kg|${p.id}|${i}|0.5`):''}<button type="button" class="reset-btn" data-mreset="${p.id}|${i}">Сбросить к автоматическим</button></div></details>`;}).join('')}</details>`}</article>`;}).join(''); }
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
  let cells=''; const wd=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<span class="cal-wd">${d}</span>`).join('');
  for(let i=0;i<startOffset;i++)cells+='<span></span>';
  for(let d=1;d<=daysIn;d++){const key=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    cells+=`<button type="button" class="cal-day${dates.has(key)?' done':''}${y===now.getFullYear()&&m===now.getMonth()&&d===now.getDate()?' today':''}" data-cal="${key}" title="${key}">${byDay[key]?'●':'·'}</button>`;}
  const monthName=view.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  // weekly activity last 8 weeks
  let bars=''; for(let w=7;w>=0;w--){const end=Date.now()-w*7*864e5,start=end-7*864e5;
    const n=entries.filter(e=>{const t=new Date(e.date).getTime();return t>start&&t<=end;}).length;
    bars+=`<div class="act-bar"><i style="height:${8+n*14}px"></i><small>${n}</small></div>`;}
  const lastW=weights[weights.length-1], prevW=weights[weights.length-2];
  const delta=lastW&&prevW?` (${lastW.kg-prevW.kg>0?'+':''}${(lastW.kg-prevW.kg).toFixed(1)} кг)`:'';
  const recent=entries.slice(0,5).map(e=>`<p class="recent-row"><strong>${escapeHtml(e.name)}</strong> · ${e.date}</p>`).join('')||'<p class="card-info">Пока нет завершённых тренировок.</p>';
  let weightChart='<p class="card-info">Нужно ещё измерение, чтобы видеть динамику.</p>';
  if(weights.length>1){const pts=weights.slice(-30);const vals=pts.map(w=>w.kg);const mn=Math.min(...vals),mx=Math.max(...vals),sp=(mx-mn)||1;
    const X=i=>14+i*(292/(pts.length-1)),Y=v=>86-((v-mn)/sp)*68;
    weightChart=`<svg class="weight-chart" viewBox="0 0 320 104" role="img" aria-label="График веса"><polyline points="${pts.map((w,i)=>X(i)+','+Y(w.kg)).join(' ')}" fill="none" stroke="#ffb066" stroke-width="2.5"/>${pts.map((w,i)=>`<circle cx="${X(i)}" cy="${Y(w.kg)}" r="7" fill="#ffb066" data-wpoint="${w.date}|${w.kg}"><title>${w.date}: ${w.kg} кг</title></circle>`).join('')}<text x="14" y="102" fill="currentColor" font-size="10">${pts[0].date}</text><text x="306" y="102" fill="currentColor" font-size="10" text-anchor="end">${pts[pts.length-1].date}</text></svg><div id="weightPoint"></div>`;}
  const wd2=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];const mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));
  const strip=wd2.map((d,i)=>{const dt=new Date(mon);dt.setDate(mon.getDate()+i);const key=dt.toISOString().slice(0,10);return `<span class="${dates.has(key)?'done':''}">${d}<br>${dates.has(key)?'✓':'·'}</span>`;}).join('');
  let line='<p class="card-info">Добавь ещё измерение веса — здесь появится линия прогресса.</p>';
  if(weights.length>1){const vals=weights.slice(-12).map(w=>w.kg);const mn=Math.min(...vals),mx=Math.max(...vals),sp=(mx-mn)||1;
    const pts=vals.map((v,i)=>`${10+i*(280/(vals.length-1))},${80-((v-mn)/sp)*65}`).join(' ');
    line=`<svg class="weight-line" viewBox="0 0 300 90" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#ffb066" stroke-width="3"/>${vals.map((v,i)=>`<circle cx="${10+i*(280/(vals.length-1))}" cy="${80-((v-mn)/sp)*65}" r="4" fill="#ffb066"/>`).join('')}</svg>`;}
  extra.innerHTML=`<p class="card-info">Вес: ${lastW?lastW.kg+' кг'+delta:'не записан'} · Последняя тренировка: ${entries[0]?entries[0].date:'—'}</p>
  <p class="card-info">Силовые тренировки за неделю<br>Цель: Альфа · Бета · Гамма</p></div>
  <div class="metric-switch"><button type="button" data-metric="weight">Вес</button><button type="button" data-metric="activity">Активность</button></div>
  <div id="metricChart">${line}</div><div class="week-strip">${strip}</div>
  <h3>Активность по неделям</h3><div class="act-bars">${bars}</div>
`;
  extra.querySelectorAll('[data-cal]').forEach(b=>b.addEventListener('click',()=>{
    const day=entries.filter(e=>e.date===b.dataset.cal);
    document.getElementById('calDetail').innerHTML=day.length?day.map(e=>`<p><strong>${escapeHtml(e.name)}</strong><br>${e.exercises.map(escapeHtml).join(' · ')}</p>`).join(''):'<p>В этот день тренировок не было.</p>';
  }));
  extra.querySelectorAll('[data-calnav]').forEach(b=>b.addEventListener('click',()=>{
    window.__calView=new Date(y,m+Number(b.dataset.calnav),1); renderProgressModule();
  }));
  extra.querySelectorAll('[data-wpoint]').forEach(c=>c.addEventListener('click',()=>{
    const [d,kg]=c.dataset.wpoint.split('|');
    document.getElementById('weightPoint').innerHTML=`<p>${d}: <strong>${kg} кг</strong></p>`;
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
 const th=document.createElement('h2'); th.className='tab-title'; th.textContent='Тренировки'; train.appendChild(th);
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
 nav.innerHTML='<button data-tab="tabHome" class="active"><span>⌂</span>Главная</button><button data-tab="tabTrain"><span>🏋</span>Тренировки</button>';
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
  const delta=lastW&&prevW?((lastW.kg-prevW.kg)>=0?'+':'')+(lastW.kg-prevW.kg).toFixed(1)+' кг':'';
  const ring=(val,max,label,sub)=>{const p=Math.min(1,max?val/max:0);const c=2*Math.PI*34;
   return `<div class="ring-box"><svg viewBox="0 0 84 84"><circle class="ring-bg" cx="42" cy="42" r="34"/><circle class="ring-fg" cx="42" cy="42" r="34" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}"/></svg><div class="ring-val">${val}</div><div class="ring-label">${label}</div><div class="ring-sub">${sub}</div></div>`;};
  let bars=''; for(let d=6;d>=0;d--){const dt=new Date(now-d*864e5).toISOString().slice(0,10);
   const n=e.filter(x=>x.date===dt).length; const day='ВС ПН ВТ СР ЧТ ПТ СБ'.split(' ')[new Date(dt).getDay()];
   bars+=`<button type="button" class="dash-bar" data-day="${dt}"><i style="height:${8+n*26}px" class="${n?'on':''}"></i><span>${day}</span></button>`;}
  const nextName=week>=3?'Моя поясница':(e[0]&&/Альфа/.test(e[0].name)?'Бета':(e[0]&&/Бета/.test(e[0].name)?'Гамма':'Альфа'));
  dash.innerHTML=`
   <div class="dash-head"><div><p class="eyebrow">TIMER</p><h2>Мой день</h2></div><p class="dash-date">${new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})}</p></div>
   <section class="personal dash-hero"><div class="rings">
     ${ring(e.filter(x=>(now-new Date(x.date))/864e5<7).reduce((s,x)=>s+(x.minutes||0),0),180,'минут','за неделю')}
     ${ring(week,3,'неделя','цель 3 силовых')}
     ${ring(lastW?lastW.kg:'—',100,'вес, кг',delta||'нет данных')}
   </div></section>
   <div class="bento">
    <section class="personal bento-card"><h3>Активность недели</h3><div class="dash-bars">${bars}</div>
      <p class="card-info">${week?week+' трен. за 7 дней':'Первая тренировка ещё впереди'}</p></section>
    <section class="personal bento-card"><h3>Вес</h3>${lastW?`<p class="big-num">${lastW.kg} <small>кг</small></p><p class="card-info">${delta?'Изменение: '+delta:'Добавь следующее измерение, чтобы увидеть динамику'}</p>`:'<p class="card-info">Пока нет записей веса. Добавь в разделе «Прогресс».</p>'}</section>
    <section class="personal bento-card"><h3>Программы</h3>${['Моя поясница','Альфа','Бета','Гамма'].map(n=>{const c=e.filter(x=>x.name&&x.name.includes(n)).length;const mx=Math.max(1,...['Моя поясница','Альфа','Бета','Гамма'].map(m=>e.filter(x=>x.name&&x.name.includes(m)).length));return `<p class="dist-row"><span>${n}</span><i><b style="width:${c/mx*100}%"></b></i><strong>${c}</strong></p>`;}).join('')}</section>
    <section class="personal bento-card"><h3>Последние тренировки</h3>${e.slice(0,5).map(x=>`<p class="recent-row"><strong>${x.name||'Тренировка'}</strong> · ${x.date}${x.minutes?' · '+x.minutes+' мин':''}</p>`).join('')||'<p class="card-info">Первая тренировка ещё впереди</p>'}</section>
    <section class="personal bento-card next-card"><h3>Следующая тренировка</h3><p class="big-num small">${nextName}</p>
      <button class="primary wide" id="goTrain" type="button">К тренировкам</button></section>
   </div>`;
  const go=document.getElementById('goTrain'); if(go) go.onclick=()=>show('tabTrain');
  dash.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const day=e.filter(x=>x.date===b.dataset.day);alert(day.length?day.map(x=>x.name).join('\n'):'В этот день тренировок не было');});
  // Progress stats
  const names=['Моя поясница','Альфа','Бета','Гамма'];
  stats.innerHTML='<h3>Статистика программ</h3>'+(e.length?names.map(n=>`<p class="recent-row"><strong>${n}</strong> · ${e.filter(x=>x.name&&x.name.includes(n)).length} раз</p>`).join('')+`<p class="card-info">Всего завершено: ${e.length}</p>`:'<p class="card-info">Здесь появится твоя история активности.</p>');
 }
 show(panels[localStorage.getItem('timerTab')]?(localStorage.getItem('timerTab')):'tabHome');
})();

/* ===== v55 final architecture: Тренировки + Данные ===== */
(function(){
 const train=document.getElementById('tabTrain'), data=document.getElementById('tabHome');
 if(!train||!data) return;
 const nav=document.querySelector('.bottom-nav');
 nav.innerHTML='<button data-tab="tabTrain" class="active"><span>🏋</span>Тренировки</button><button data-tab="tabHome"><span>▦</span>Данные</button>';
 const panels={tabTrain:train,tabHome:data};
 function show(id){Object.entries(panels).forEach(([k,p])=>p.classList.toggle('hidden',k!==id));
  nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab===id)); window.scrollTo({top:0});}
 nav.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.tab));
 // Remove stats/templates/rings from UI (data kept)
 ['dashboard','progressWidget','historySection','ideasSection','howItWorks','progStats'].forEach(id=>{const e=document.getElementById(id); if(e)e.style.display='none';});
 const tt=train.querySelector('.tab-title'); if(tt)tt.textContent='Мои тренировки';
 // Custom workouts below main programmes
 const pl=document.getElementById('programList'); if(pl)train.appendChild(pl);
 // Data tab: weight chart + history + constructor
 const wsec=document.createElement('section'); wsec.className='personal weight-section'; data.prepend(wsec);
 const ccard=document.createElement('section'); ccard.className='personal constructor-card';
 ccard.innerHTML='<h3>Создать свою тренировку</h3><p class="card-info">Собери программу из своих упражнений: подходы, повторы, вес и отдых.</p><button class="primary wide" id="createOwn" type="button">+ Создать тренировку</button>';
 wsec.after(ccard);
 ['workoutsSection','exercisesSection','workoutList','settingsSection'].forEach(id=>{const e=document.getElementById(id); if(e)data.appendChild(e);});
 const ws=document.getElementById('workoutsSection'); if(ws)ws.style.display='none';
 document.getElementById('createOwn').onclick=()=>document.getElementById('addProgram')?.click();
 let period='all';
 const fmt=d=>new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
 const getW=()=>{try{return JSON.parse(localStorage.getItem('weightLog')||'[]').slice().sort((a,b)=>a.date<b.date?-1:1)}catch(_){return[]}};
 const setW=w=>localStorage.setItem('weightLog',JSON.stringify(w));
 function chart(w){
  if(!w.length)return '<p class="card-info">Пока нет измерений. Запиши первое значение ниже.</p>';
  const W=340,H=190,P=34; const vals=w.map(x=>x.kg);
  let min=Math.min(...vals),max=Math.max(...vals); if(min===max){min-=1;max+=1;} const pad=(max-min)*.15; min-=pad;max+=pad;
  const t0=new Date(w[0].date).getTime(),t1=new Date(w[w.length-1].date).getTime(),span=Math.max(1,t1-t0);
  const X=d=>P+(new Date(d).getTime()-t0)/span*(W-P-10), Y=v=>14+(max-v)/(max-min)*(H-48);
  const pts=w.map(x=>`${X(x.date)},${Y(x.kg)}`).join(' ');
  const grid=[0,.5,1].map(f=>{const v=min+(max-min)*f,y=Y(v);return `<line x1="${P}" y1="${y}" x2="${W-10}" y2="${y}" class="wgrid"/><text x="2" y="${y+4}" class="waxis">${v.toFixed(0)}</text>`}).join('');
  return `<svg class="weight-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="График веса">
   ${grid}
   ${w.length>1?`<polygon points="${P},${H-34} ${pts} ${W-10},${H-34}" class="wfill"/><polyline points="${pts}" class="wline"/>`:''}
   ${w.map((x,i)=>`<circle class="wpoint" data-wi="${i}" cx="${X(x.date)}" cy="${Y(x.kg)}" r="7"><title>${fmt(x.date)} — ${x.kg} кг</title></circle>`).join('')}
   <text x="${P}" y="${H-10}" class="waxis">${fmt(w[0].date)}</text>
   <text x="${W-10}" y="${H-10}" text-anchor="end" class="waxis">${fmt(w[w.length-1].date)}</text></svg>
   ${w.length===1?'<p class="card-info">Добавь следующее измерение, чтобы увидеть динамику.</p>':''}<p class="card-info" id="wPointInfo"></p>`;
 }
 function renderWeight(){
  const all=getW(); const days={'1m':30,'3m':90,'6m':180,'1y':365}[period];
  const w=days?all.filter(x=>(Date.now()-new Date(x.date))/864e5<=days):all;
  const last=all[all.length-1],prev=all[all.length-2];
  const delta=last&&prev?((last.kg-prev.kg)>=0?'+':'')+(last.kg-prev.kg).toFixed(1)+' кг':'';
  wsec.innerHTML=`<p class="eyebrow">ДАННЫЕ</p><h2>Вес</h2>
   ${last?`<p class="big-num">${last.kg} <small>кг</small></p><p class="card-info">${fmt(last.date)}${delta?' · изменение '+delta:''}</p>`:'<p class="card-info">Запиши первое измерение веса.</p>'}
   <div class="period-row">${[['1m','1 мес'],['3m','3 мес'],['6m','6 мес'],['1y','1 год'],['all','Всё']].map(([v,l])=>`<button type="button" data-period="${v}" class="${period===v?'active-level':''}">${l}</button>`).join('')}</div>
   ${chart(w)}
   <div class="weight-add"><input id="wKg" type="number" step="0.1" min="30" max="300" inputmode="decimal" placeholder="Вес, кг">
   <input id="wDate" type="date" value="${new Date().toISOString().slice(0,10)}">
   <button class="primary" id="wAdd" type="button">+ Записать вес</button></div>
   <div class="weight-history">${all.slice().reverse().map((x,i)=>{const idx=all.length-1-i;const p=all[idx-1];const d=p?((x.kg-p.kg)>=0?'+':'')+(x.kg-p.kg).toFixed(1)+' кг':'первое измерение';
    return `<p class="recent-row"><strong>${fmt(x.date)}</strong> · ${x.kg} кг · ${d}
    <button type="button" class="wmini" data-wedit="${idx}">Изм.</button><button type="button" class="wmini" data-wdel="${idx}">Удалить</button></p>`}).join('')}</div>`;
  wsec.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;renderWeight();});
  wsec.querySelectorAll('.wpoint').forEach(c=>c.onclick=()=>{const x=w[Number(c.dataset.wi)];const i=document.getElementById('wPointInfo');if(i)i.textContent=`${fmt(x.date)} — ${x.kg} кг`;});
  document.getElementById('wAdd').onclick=()=>{const kg=Number(document.getElementById('wKg').value);const date=document.getElementById('wDate').value;
   if(!(kg>0)||!date)return alert('Укажи вес и дату.'); const a=getW();a.push({date,kg});setW(a);renderWeight();};
  wsec.querySelectorAll('[data-wdel]').forEach(b=>b.onclick=()=>{if(!confirm('Удалить это измерение?'))return;const a=getW();a.splice(Number(b.dataset.wdel),1);setW(a);renderWeight();});
  wsec.querySelectorAll('[data-wedit]').forEach(b=>b.onclick=()=>{const a=getW();const x=a[Number(b.dataset.wedit)];
   const kg=prompt('Вес, кг',x.kg); if(kg===null)return; const date=prompt('Дата (ГГГГ-ММ-ДД)',x.date); if(date===null)return;
   if(Number(kg)>0&&/^\d{4}-\d{2}-\d{2}$/.test(date)){a[Number(b.dataset.wedit)]={date,kg:Number(kg)};setW(a);renderWeight();}});
 }
 renderWeight();
 show('tabTrain'); // always open on Тренировки
})();

/* ===== v61: backup + year calendar ===== */
(function(){
 const data=document.getElementById('tabHome'); if(!data) return;
 const NAMES={'personal-back-program':'Моя поясница',A:'Альфа',B:'Бета',C:'Гамма'};
 const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const today=()=>new Date().toISOString().slice(0,10);
 // record level changes going forward
 const origSet=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){ origSet.call(this,k,v);
  if(this===localStorage&&String(k).startsWith('myProgramLevel:')){
   const pid=String(k).slice(15), level=Number(v); if(!NAMES[pid]||!(level>=1))return;
   let h=[]; try{h=JSON.parse(localStorage.getItem('levelHistory')||'[]')}catch(_){}
   const last=h[h.length-1];
   if(!last||last.program!==pid||last.level!==level||last.date!==today()){h.push({date:today(),program:pid,level});origSet.call(localStorage,'levelHistory',JSON.stringify(h));}
  }};
 // seed current levels once
 if(!localStorage.getItem('levelHistory')){
  const seed=Object.keys(NAMES).map(pid=>({date:today(),program:pid,level:Number(localStorage.getItem('myProgramLevel:'+pid)||(pid==='personal-back-program'?2:1))}));
  origSet.call(localStorage,'levelHistory',JSON.stringify(seed));
 }
 const sec=document.createElement('section'); sec.className='personal year-section';
 const ccard=data.querySelector('.constructor-card');
 if(ccard) ccard.before(sec); else data.appendChild(sec);
 let year=new Date().getFullYear(), selDay=today(), yearOpen=false;
 const entries=()=>{try{return JSON.parse(localStorage.getItem('workoutEntries')||'[]')}catch(_){return[]}};
 function render(){
  const all=entries().filter(e=>String(e.date).startsWith(year+'-'));
  const byDay={}; all.forEach(e=>{(byDay[e.date]=byDay[e.date]||[]).push(e)});
  const byProg={}; all.forEach(e=>byProg[e.name]=(byProg[e.name]||0)+1);
  const mins=all.reduce((a,e)=>a+(e.minutes||0),0);
  const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  let cal='';
  for(let m=0;m<12;m++){
   const first=new Date(year,m,1), days=new Date(year,m+1,0).getDate(), off=(first.getDay()+6)%7;
   let cells='<span></span>'.repeat(off);
   for(let d=1;d<=days;d++){const key=`${year}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    cells+=`<button type="button" class="yday${byDay[key]?' done':''}${key===today()?' today':''}${key===selDay?' sel':''}" data-yday="${key}" title="${key}">${byDay[key]?'●':'·'}</button>`;}
   cal+=`<div class="ymonth"><h4>${months[m]}</h4><div class="ygrid">${cells}</div></div>`;
  }
  const dayList=(byDay[selDay]||[]);
  const lh=(()=>{try{return JSON.parse(localStorage.getItem('levelHistory')||'[]')}catch(_){return[]}})();
  const cur=Object.entries(NAMES).map(([pid,n])=>`${n}: уровень ${localStorage.getItem('myProgramLevel:'+pid)||(pid==='personal-back-program'?2:1)}`).join(' · ');
  sec.innerHTML=`<details class="year-details" ${yearOpen?'open':''}><summary><span>📅 Год тренировок · ${year}</span><small>${all.length} трен.</small></summary><div class="year-body">
   <div class="period-row"><button type="button" data-y="-1">‹</button><button type="button" class="active-level">${year}</button><button type="button" data-y="1">›</button></div>
   <p class="card-info">Тренировок за год: <strong>${all.length}</strong>${mins?` · ${mins} мин`:''}</p>
   ${Object.keys(byProg).length?`<p class="card-info">${Object.entries(byProg).map(([n,c])=>`${esc(n)}: ${c}`).join(' · ')}</p>`:'<p class="card-info">В этом году тренировок пока нет.</p>'}
   <div class="ycal">${cal}</div>
   <div class="yday-detail"><h4>${selDay}</h4>${dayList.length?dayList.map(e=>`<p><strong>${esc(e.name)}</strong>${e.minutes?` · ${e.minutes} мин`:''}<br><small>${(e.exercises||[]).map(esc).join(' · ')}</small></p>`).join(''):'<p class="card-info">В этот день тренировок не было.</p>'}</div>
   <h3>Прогресс уровней</h3><p class="card-info">${cur}</p>
   ${lh.length?`<div class="weight-history">${lh.slice().reverse().slice(0,30).map(x=>`<p class="recent-row">${x.date} · ${esc(NAMES[x.program]||x.program)} → уровень ${x.level}</p>`).join('')}</div>`:''}
   </div></details>
   <h3>Резервная копия</h3>
   <p class="card-info">Нажми «Сохранить копию» и выбери «Сохранить в Файлы». Если сменишь телефон, нажми «Восстановить из копии» и выбери этот файл. Больше ничего делать не надо.</p>
   <div class="weight-add"><button class="primary" id="bkExport" type="button">💾 Сохранить копию</button>
   <label class="primary bk-import">↩ Восстановить из копии<input id="bkFile" type="file" accept="application/json,.json" hidden></label></div>
   <p class="card-info" id="bkInfo"></p>`;
  sec.querySelector('.year-details')?.addEventListener('toggle',e=>yearOpen=e.target.open);
  sec.querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>{year+=Number(b.dataset.y);render();});
  sec.querySelectorAll('[data-yday]').forEach(b=>b.onclick=()=>{selDay=b.dataset.yday;render();});
  sec.querySelector('#bkExport').onclick=async()=>{
   const store={}; for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);store[k]=localStorage.getItem(k);}
   const payload=JSON.stringify({app:'Timer',version:62,exportedAt:new Date().toISOString(),data:store},null,2);
   const file=new File([payload],`timer-backup-${today()}.json`,{type:'application/json'});
   if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Timer — резервная копия'});return;}catch(_){}}
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([payload],{type:'application/json'}));a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  };
  sec.querySelector('#bkFile').onchange=ev=>{
   const f=ev.target.files[0]; if(!f)return;
   f.text().then(t=>{let j;try{j=JSON.parse(t)}catch(_){return alert('Не удалось прочитать файл копии.');}
    const store=j&&j.data; if(!store||typeof store!=='object')return alert('Это не файл резервной копии Timer.');
    if(!confirm('Восстановить данные из копии? Текущие история, вес и настройки будут заменены.'))return;
    Object.entries(store).forEach(([k,v])=>origSet.call(localStorage,k,String(v)));
    alert('Данные восстановлены. Приложение перезагрузится.'); location.reload();
   });
  };
 }
 render();
})();

document.addEventListener('click',e=>{if(e.target.closest('#emptyPlus'))document.getElementById('addProgram')?.click();});


/* ===== v63: exactly two tabs ===== */
(function(){
 const train=document.getElementById('tabTrain'), data=document.getElementById('tabHome');
 if(!train||!data) return;
 const nav=document.querySelector('.bottom-nav');
 nav.innerHTML='<button data-tab="tabTrain" class="active"><span>🏋</span>Тренировки</button><button data-tab="tabHome"><span>▦</span>Данные</button>';
 const panels={tabTrain:train,tabHome:data};
 function show(id){Object.entries(panels).forEach(([k,p])=>p.classList.toggle('hidden',k!==id));
  nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab===id)); window.scrollTo({top:0});}
 nav.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.tab));
 // Tab 1: programmes only + small plus at bottom
 ['dashboard','progressWidget','historySection','ideasSection','howItWorks','progStats','workoutsSection','exercisesSection','workoutList','settingsSection'].forEach(id=>{const e=document.getElementById(id); if(e&&train.contains(e)) e.style.display='none';});
 const my=document.getElementById('myPrograms'); if(my) train.appendChild(my);
 const pl=document.getElementById('programList'); if(pl) train.appendChild(pl);
 let plus=document.getElementById('smallPlus63');
 if(!plus){plus=document.createElement('button');plus.id='smallPlus63';plus.type='button';plus.className='small-plus63';plus.textContent='+';plus.setAttribute('aria-label','Создать свою тренировку');}
 train.appendChild(plus);
 plus.onclick=()=>document.getElementById('addProgram')?.click();
 // Tab 2 order: weight, calendar, then collapsed constructor/backup/settings
 const weight=data.querySelector('.weight-section');
 const year=data.querySelector('.year-section');
 const ctor=data.querySelector('.constructor-card');
 if(weight) data.prepend(weight);
 if(year&&weight) weight.after(year);
 // Wrap constructor + library + settings in collapsed details
 let fold=document.getElementById('dataFold63');
 if(!fold){fold=document.createElement('details');fold.id='dataFold63';fold.className='personal data-fold63';
  fold.innerHTML='<summary>Конструктор и резервная копия</summary><div class="data-fold-body"></div>';}
 data.appendChild(fold);
 const body=fold.querySelector('.data-fold-body');
 [ctor,document.getElementById('exercisesSection'),document.getElementById('workoutList'),document.getElementById('settingsSection')].forEach(e=>{if(e)body.appendChild(e);});
 // Move backup block (inside year section, outside calendar details) into fold
 if(year){[...year.children].forEach(e=>{if(!e.classList.contains('year-details')) body.appendChild(e);});}
 show('tabTrain');
})();
