const $ = (id) => document.getElementById(id);
const fields = ['exercise','prep','work','shortRest','cycles','longRest','sets','voice'];
const defaultSettings = { exercise:'Планка', prep:10, work:30, shortRest:15, cycles:4, longRest:60, sets:3, voice:true };
let workouts = [], editingId = null;
let timer = { id:null, settings:null, phase:'ready', set:1, cycle:1, remaining:0, duration:0, endAt:0, interval:null, running:false, halfway:false, lastCountdown:Infinity, lastWorkCountdown:Infinity, readyWarning:false };
let audioContext = null;

const personalProgram = [
  { exercise:'Птица-собака', note:'Чередуйте стороны, 6 задержек по 10 секунд на сторону. Кулак сжать, таз не разворачивать.', prep:10, work:10, shortRest:3, cycles:12, longRest:0, sets:1, voice:true },
  { exercise:'Касания пяток', note:'20 касаний, по 10 на сторону. Лопатки чуть вверх, движение небольшое, без рывков.', prep:10, work:40, shortRest:30, cycles:1, longRest:0, sets:3, voice:true },
  { exercise:'Мёртвый жук', note:'8 на сторону, медленно. Ногу выпрямлять почти полностью, поясницу не отрывать от пола.', prep:10, work:50, shortRest:30, cycles:1, longRest:0, sets:3, voice:true },
  { exercise:'Глубокие приседания с гантелью', note:'12 приседаний, гантель у груди. Медленно вниз, без отскока, вес подобрать с запасом.', prep:10, work:50, shortRest:45, cycles:1, longRest:0, sets:3, voice:true },
  { exercise:'Наклон с гантелями', note:'12 наклонов. Гантели вдоль ног, таз назад, спина ровная. Вес лёгкий или средний, без боли.', prep:10, work:50, shortRest:45, cycles:1, longRest:0, sets:3, voice:true },
  { exercise:'Мост с подъёмом ноги', note:'Таз вверх и держим. Поочерёдно ноги, 8 на сторону. Таз не перекашивать.', prep:10, work:45, shortRest:30, cycles:1, longRest:0, sets:3, voice:true },
  { exercise:'Перенос гантели в одной руке', note:'Гантель в одной руке, ходите по комнате. Корпус ровно, не наклоняться за весом. Смена руки каждый подход.', prep:10, work:40, shortRest:20, cycles:1, longRest:0, sets:4, voice:true },
  { exercise:'Боковая планка', note:'Обычная, не с колен. Чередуйте стороны, 5 раз по 20 секунд на сторону.', prep:10, work:20, shortRest:5, cycles:10, longRest:0, sets:1, voice:true },
  { exercise:'Отжимания от пола', note:'10–12 отжиманий. Тело одной линией, поясницу не прогибать.', prep:10, work:45, shortRest:60, cycles:1, longRest:0, sets:3, voice:true },
  { exercise:'Планка', note:'Держите 45 секунд. Тело одной линией, таз не проваливается.', prep:10, work:45, shortRest:30, cycles:1, longRest:0, sets:3, voice:true, cue15:'Держись! Осталось пятнадцать секунд.' }
];
let programQueue = [], programIndex = 0, wakeLock = null;
async function requestWakeLock() { try { if('wakeLock' in navigator && timer.running) wakeLock=await navigator.wakeLock.request('screen'); } catch(e) {} }
async function releaseWakeLock() { try { await wakeLock?.release(); } catch(e) {} wakeLock=null; }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && timer.running) requestWakeLock(); });


function makeId() { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function number(id, min) { const value = Number($(id).value); return Number.isFinite(value) ? Math.max(min, Math.floor(value)) : min; }
function readForm() { return { exercise:$('exercise').value.trim() || 'Упражнение', prep:number('prep',0), work:number('work',1), shortRest:number('shortRest',0), cycles:number('cycles',1), longRest:number('longRest',0), sets:number('sets',1), voice:$('voice').checked }; }
function writeForm(s) { fields.forEach((field) => { $(field).type === 'checkbox' ? $(field).checked=!!s[field] : $(field).value=s[field]; }); }
function save() { localStorage.setItem('myIntervalWorkouts', JSON.stringify(workouts)); }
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
  renderLibrary();
}
function show(view) { ['libraryView','editorView','timerView'].forEach((id) => $(id).classList.toggle('hidden', id !== view)); document.body.classList.toggle('timer-open', view==='timerView'); }
function renderLibrary() {
  $('workoutList').innerHTML=workouts.map((item) => {
    const s=item.settings, minutes=Math.ceil((s.prep+s.sets*(s.cycles*s.work+Math.max(0,s.cycles-1)*s.shortRest)+Math.max(0,s.sets-1)*s.longRest)/60);
    return `<article class="workout-card"><h2 class="card-title">${escapeHtml(s.exercise)}</h2><p class="card-info">${s.work} сек работа · ${s.cycles} повт. × ${s.sets} подх. · около ${minutes} мин</p><div class="card-actions"><button class="play" data-action="play" data-id="${item.id}">▶ Начать</button><button class="edit" data-action="edit" data-id="${item.id}">Изменить</button><button class="delete" data-action="delete" data-id="${item.id}" aria-label="Удалить ${escapeHtml(s.exercise)}">Удалить</button></div></article>`;
  }).join('');
}
function editWorkout(id) { const item=workouts.find((workout) => workout.id===id); if(!item) return; editingId=id; writeForm(item.settings); $('editorTitle').textContent='Изменить упражнение'; show('editorView'); }
function addWorkout() { editingId=null; writeForm({...defaultSettings,exercise:''}); $('editorTitle').textContent='Новое упражнение'; show('editorView'); $('exercise').focus(); }
function submitEditor(event) { event.preventDefault(); const settings=readForm(); if(editingId) workouts=workouts.map((workout) => workout.id===editingId ? {...workout,settings} : workout); else workouts.push({id:makeId(),settings}); save(); renderLibrary(); show('libraryView'); }
function deleteWorkout(id) { const item=workouts.find((workout)=>workout.id===id); if(!item || !confirm(`Удалить «${item.settings.exercise}»?`)) return; workouts=workouts.filter((workout)=>workout.id!==id); save(); renderLibrary(); }
function format(seconds) { return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
function phaseText() { return ({ prep:'Подготовка', work:'Работа', short:'Отдых', long:'Большой отдых', done:'Упражнение закончено', stopped:'Тренировка остановлена' })[timer.phase] || ''; }
function statusText() { return ({ prep:'Приготовьтесь', work:'Работаем', short:'Отдыхаем', long:'Отдыхаем между подходами', done:'Отличная работа!', stopped:'Без фанфар. Отдохните.' })[timer.phase] || ''; }
function updateTimer() {
  const s=timer.settings; if(!s) return;
  $('timerName').textContent=s.exercise; $('phase').textContent=phaseText(); $('time').textContent=format(timer.remaining); $('status').textContent=statusText(); $('instruction').textContent=timer.settings.note || '';
  $('progress').textContent=(timer.phase==='done'||timer.phase==='stopped') ? (programQueue.length ? `Упражнение ${programIndex+1} из ${programQueue.length}` : `Подходов: ${s.sets}`) : `${programQueue.length ? `Упражнение ${programIndex+1} из ${programQueue.length} · ` : ''}Подход ${timer.set} из ${s.sets} · Повтор ${timer.cycle} из ${s.cycles}`;
  $('barFill').style.width=`${timer.duration ? Math.max(0,Math.min(100,100*(timer.duration-timer.remaining)/timer.duration)) : 100}%`;
  $('barFill').style.background=timer.phase==='work'?'var(--accent)':'var(--rest)'; $('pause').textContent=timer.running?'Пауза':'Продолжить';
}
function ensureAudio() {
  const Audio=window.AudioContext || window.webkitAudioContext;
  if(!Audio) return null;
  if(!audioContext) audioContext=new Audio();
  if(audioContext.state==='suspended') audioContext.resume();
  return audioContext;
}
function tone(frequency, delay=0, duration=.12, volume=.07) {
  const context=ensureAudio(); if(!context) return;
  const start=context.currentTime+delay;
  const oscillator=context.createOscillator(), gain=context.createGain();
  oscillator.type='sine'; oscillator.frequency.setValueAtTime(frequency,start);
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(volume,start+.015);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start); oscillator.stop(start+duration+.02);
}
function soundCue(kind) {
  if(kind==='countUp') return; // отдельные пипы 3-2-1 звучат в tick()
  if(kind==='start') tone(1040,0,.2,.18);
  else if(kind==='stop') tone(520,0,.22,.18);
  else if(kind==='ready') tone(540,0,.28,.14);
  else if(kind==='final') { tone(660,0,.16,.16); tone(880,.16,.16,.16); tone(1100,.32,.3,.18); }
}
function voice(text, sound='none') {
  if(navigator.vibrate) navigator.vibrate(sound==='final'?[150,70,150]:80);
  soundCue(sound);
  if(timer.settings?.voice && 'speechSynthesis' in window) { speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(text); utterance.lang='ru-RU'; utterance.rate=.95; const russian=speechSynthesis.getVoices().find((v)=>v.lang && v.lang.toLowerCase().startsWith('ru')); if(russian) utterance.voice=russian; speechSynthesis.speak(utterance); }
}
function isRest() { return timer.phase==='prep' || timer.phase==='short' || timer.phase==='long'; }
function enter(phase, seconds, cue, sound='none') { timer.phase=phase; timer.duration=seconds; timer.remaining=seconds; timer.endAt=Date.now()+seconds*1000; timer.halfway=false; timer.cue15Done=false; timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; timer.readyWarning=false; if(cue) voice(cue,sound); updateTimer(); }
function prepCue(prefix='Подготовка') { const s=timer.settings; return `${prefix}. ${s.exercise}.${s.note ? ' '+s.note : ''}`; }
function nextPhase() {
  const s=timer.settings;
  if(timer.phase==='prep') return enter('work',s.work,'Старт','start');
  if(timer.phase==='work') {
    if(timer.cycle<s.cycles) { if(s.shortRest>0) return enter('short',s.shortRest,'Стоп. Отдых','stop'); timer.cycle++; return enter('work',s.work,'Старт','start'); }
    if(timer.set<s.sets) { if(s.longRest>0) return enter('long',s.longRest,`${timer.set} подход окончен. Отдых`,'stop'); timer.set++; timer.cycle=1; return enter('work',s.work,'Старт','start'); }
    return finish();
  }
  if(timer.phase==='short') { timer.cycle++; return enter('work',s.work,'Старт','start'); }
  if(timer.phase==='long') { timer.set++; timer.cycle=1; return enter('work',s.work,'Старт','start'); }
}
function tick() {
  timer.remaining=Math.max(0,Math.ceil((timer.endAt-Date.now())/1000));
  if(timer.phase==='work' && timer.settings.cue15 && !timer.cue15Done && timer.remaining<=15 && timer.remaining>3) { timer.cue15Done=true; voice(timer.settings.cue15); }
  else if(timer.phase==='work' && !timer.settings.cue15 && !timer.halfway && timer.duration>6 && timer.remaining>3 && timer.remaining<=timer.duration/2) { timer.halfway=true; voice('Половина'); }
  if(timer.phase==='work' && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastWorkCountdown) { timer.lastWorkCountdown=timer.remaining; tone({3:920,2:760,1:620}[timer.remaining],0,.14,.17); }
  if(timer.phase==='long' && !timer.readyWarning && timer.duration>10 && timer.remaining>3 && timer.remaining<=10) { timer.readyWarning=true; voice('Приготовься','ready'); }
  if(isRest() && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastCountdown) { timer.lastCountdown=timer.remaining; tone({3:620,2:760,1:920}[timer.remaining],0,.14,.17); }
  updateTimer(); if(timer.remaining===0) nextPhase();
}
function startWorkout(id) {
  const item=workouts.find((workout)=>workout.id===id); if(!item) return;
  programQueue=[]; programIndex=0; $('finishPanel').classList.add('hidden'); timer={id,settings:structuredClone(item.settings),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue()); else enter('work',timer.settings.work,'Старт','start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function startPersonal() {
  programQueue=structuredClone(personalProgram); programIndex=0; $('finishPanel').classList.add('hidden');
  timer={id:'personal',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false};
  ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue('Начинаем тренировку для спины. Подготовка')); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function pauseResume() { if(timer.phase==='done' || timer.phase==='stopped') return; if(timer.running) { timer.running=false; clearInterval(timer.interval); timer.interval=null; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); } else { timer.running=true; ensureAudio(); requestWakeLock(); timer.endAt=Date.now()+timer.remaining*1000; timer.interval=setInterval(tick,200); } updateTimer(); }
function finish() {
  if(programQueue.length && programIndex<programQueue.length-1) { programIndex++; timer.settings=structuredClone(programQueue[programIndex]); timer.set=1; timer.cycle=1; if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue('Следующее упражнение')); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start'); return; }
  clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='done'; timer.remaining=0; releaseWakeLock(); voice(programQueue.length ? 'Всё! Красава. Спина довольна, ты рок-звезда. Тренировка закончена.' : 'Упражнение закончено','final'); updateTimer(); $('finishPanel').classList.remove('hidden');
}
function stopWorkout() { if(timer.phase==='done' || timer.phase==='stopped') return; clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='stopped'; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); voice('Тренировка остановлена'); updateTimer(); $('finishPanel').classList.remove('hidden'); }
function skipPhase() { if(!timer.running || timer.phase==='done' || timer.phase==='stopped') return; ensureAudio(); nextPhase(); }
function addTenSeconds() { if(!timer.running || timer.phase==='done' || timer.phase==='stopped') return; timer.remaining+=10; timer.duration+=10; timer.endAt+=10000; if(timer.remaining>3) { timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; } updateTimer(); }
function exitTimer() { clearInterval(timer.interval); timer.interval=null; timer.running=false; releaseWakeLock(); programQueue=[]; programIndex=0; if('speechSynthesis' in window) speechSynthesis.cancel(); renderLibrary(); show('libraryView'); }

$('addWorkout').addEventListener('click',addWorkout); $('backToLibrary').addEventListener('click',()=>{renderLibrary();show('libraryView')}); $('editorForm').addEventListener('submit',submitEditor);
$('workoutList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-action]'); if(!button) return; const {action,id}=button.dataset; if(action==='play') startWorkout(id); if(action==='edit') editWorkout(id); if(action==='delete') deleteWorkout(id); });
$('closeFinish').addEventListener('click',exitTimer); $('playPersonal').addEventListener('click',startPersonal); $('pause').addEventListener('click',pauseResume); $('skip').addEventListener('click',skipPhase); $('plusTen').addEventListener('click',addTenSeconds); $('stop').addEventListener('click',stopWorkout); $('exitTimer').addEventListener('click',exitTimer); restore();

