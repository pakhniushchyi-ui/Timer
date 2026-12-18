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
  { exercise:'Мёртвый жук с касанием пяткой', note:'Ляг на спину, ноги согнуты под прямым углом. Голову и лопатки чуть приподними. В ритме сигналов опускай пятку к полу, по 15 раз на сторону. Поясница прижата к полу.', prep:30, work:60, shortRest:0, cycles:1, longRest:30, sets:3, voice:true, rhythm:2 },
  { exercise:'Глубокие приседания с гантелью', note:'Встань и возьми одну гантель 5 килограммов у груди. 10 глубоких приседаний, медленно, без отскока внизу.', prep:40, work:45, shortRest:0, cycles:1, longRest:60, sets:2, voice:true },
  { exercise:'Румынская тяга с гантелями', note:'Возьми две гантели по 5 килограммов. Колени чуть согнуты, таз назад, гантели вдоль ног вниз. 10 повторений.', prep:35, work:45, shortRest:0, cycles:1, longRest:45, sets:2, voice:true },
  { exercise:'Ягодичный мост с подъёмом ноги', note:'Ляг на спину и подними таз. Держи таз наверху, выпрямляй ногу вверх в ритме сигналов, по 8 раз на сторону.', prep:35, work:48, shortRest:0, cycles:1, longRest:40, sets:3, voice:true, rhythm:3 },
  { exercise:'Подъём ноги лёжа на животе', note:'Ляг на живот, лоб на руках. В ритме сигналов поднимай прямую ногу невысоко, по 15 раз на сторону. Таз прижат к полу.', prep:35, work:48, shortRest:0, cycles:1, longRest:40, sets:3, voice:true, rhythm:2 },
  { exercise:'Боковая планка на локте', note:'Ляг на бок с опорой на локоть. Держи 20 секунд, затем смена стороны. Всего 5 раз на каждую сторону.', restCue:'Стоп. Меняем сторону', prep:35, work:20, shortRest:8, cycles:10, longRest:0, sets:1, voice:true },
  { exercise:'Отжимания от пола', note:'Прими упор лёжа. 10 отжиманий, тело одной линией, поясницу не прогибать.', prep:35, work:35, shortRest:0, cycles:1, longRest:45, sets:2, voice:true },
  { exercise:'Планка на локтях', note:'Опора на локти и носки. Держи 45 секунд, тело одной линией, таз не проваливается.', prep:35, work:45, shortRest:0, cycles:1, longRest:45, sets:3, voice:true, cue15:'Держись! Осталось пятнадцать секунд.' }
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
  renderLibrary(); renderPrograms();
}
function show(view) { ['libraryView','editorView','programEditorView','timerView'].forEach((id) => $(id).classList.toggle('hidden', id !== view)); document.body.classList.toggle('timer-open', view==='timerView'); }
function renderLibrary() {
  $('workoutList').innerHTML=workouts.map((item) => {
    const s=item.settings, minutes=Math.ceil((s.prep+s.sets*(s.cycles*s.work+Math.max(0,s.cycles-1)*s.shortRest)+Math.max(0,s.sets-1)*s.longRest)/60);
    return `<article class="workout-card"><h2 class="card-title">${escapeHtml(s.exercise)}</h2><p class="card-info">${s.work} сек работа · ${s.cycles} повт. × ${s.sets} подх. · около ${minutes} мин</p><div class="card-actions"><button class="play" data-action="play" data-id="${item.id}">▶ Начать</button><button class="edit" data-action="edit" data-id="${item.id}">Изменить</button><button class="delete" data-action="delete" data-id="${item.id}" aria-label="Удалить ${escapeHtml(s.exercise)}">Удалить</button></div></article>`;
  }).join('');
}
function programMinutes(list) { return Math.ceil(list.reduce((sum,s)=>sum+s.prep+s.sets*(s.cycles*s.work+Math.max(0,s.cycles-1)*s.shortRest)+Math.max(0,s.sets-1)*s.longRest,0)/60); }
function renderPrograms() {
  $('programList').innerHTML=programs.length ? programs.map((item)=>`<article class="workout-card"><h2 class="card-title">${escapeHtml(item.name)}</h2><p class="card-info">${item.exercises.length} упражнений · около ${programMinutes(item.exercises)} мин</p><div class="card-actions"><button class="play" data-paction="play" data-id="${item.id}">▶ Начать</button><button class="edit" data-paction="edit" data-id="${item.id}">Изменить</button><button class="delete" data-paction="delete" data-id="${item.id}">Удалить</button></div></article>`).join('') : '<p class="intro">Пока пусто. Нажми +, чтобы собрать первую тренировку.</p>';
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
function startProgram(id) { const item=programs.find((p)=>p.id===id); if(!item) return; programQueue=structuredClone(item.exercises); programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelector('.timer-actions').classList.remove('hidden'); timer={id:'program',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock(); if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue(`Начинаем тренировку: ${item.name}. Подготовка`)); else enter('work',timer.settings.work,`Старт. ${timer.settings.exercise}`,'start'); timer.interval=setInterval(tick,200); updateTimer(); }
function editWorkout(id) { const item=workouts.find((workout) => workout.id===id); if(!item) return; editingId=id; writeForm(item.settings); $('editorTitle').textContent='Изменить упражнение'; show('editorView'); }
function addWorkout() { editingId=null; writeForm({...defaultSettings,exercise:''}); $('editorTitle').textContent='Новое упражнение'; show('editorView'); $('exercise').focus(); }
function submitEditor(event) { event.preventDefault(); const settings=readForm(); if(editingId) workouts=workouts.map((workout) => workout.id===editingId ? {...workout,settings} : workout); else workouts.push({id:makeId(),settings}); save(); renderLibrary(); show('libraryView'); }
function deleteWorkout(id) { const item=workouts.find((workout)=>workout.id===id); if(!item || !confirm(`Удалить «${item.settings.exercise}»?`)) return; workouts=workouts.filter((workout)=>workout.id!==id); save(); renderLibrary(); }
function format(seconds) { return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
function phaseText() { return ({ prep:'Подготовка', work:'Работа', short:'Отдых', long:'Перерыв', done:'Упражнение закончено', stopped:'Тренировка остановлена' })[timer.phase] || ''; }
function statusText() { return ({ prep:'Приготовься', work:'Работаем', short:'Отдыхаем', long:'Отдыхаем между подходами', done:'Отличная работа!', stopped:'Без фанфар. Отдохни.' })[timer.phase] || ''; }
function updateTimer() {
  const s=timer.settings; if(!s) return;
  $('timerName').textContent=s.exercise; $('phase').textContent=phaseText(); $('time').textContent=format(timer.remaining); $('status').textContent=statusText(); $('instruction').textContent=timer.settings.note || '';
  $('progress').textContent=(timer.phase==='done'||timer.phase==='stopped') ? (programQueue.length ? `Упражнение ${programIndex+1} из ${programQueue.length}` : `Подходов: ${s.sets}`) : `${programQueue.length ? `Упражнение ${programIndex+1} из ${programQueue.length} · ` : ''}Подход ${timer.set} из ${s.sets} · Повтор ${timer.cycle} из ${s.cycles}`;
  $('barFill').style.width=`${timer.duration ? Math.max(0,Math.min(100,100*(timer.duration-timer.remaining)/timer.duration)) : 100}%`;
  $('barFill').style.background=timer.phase==='work'?'var(--accent)':'var(--rest)'; document.body.dataset.phase=timer.phase; $('nextUp').textContent=programQueue.length && programIndex<programQueue.length-1 ? `Далее: ${programQueue[programIndex+1].exercise}` : (programQueue.length ? 'Это последнее упражнение' : ''); $('pause').textContent=timer.running?'Пауза':'Продолжить';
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
  if(timer.settings?.voice && 'speechSynthesis' in window) { speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(text); utterance.lang='ru-RU'; utterance.rate=.92; const voices=speechSynthesis.getVoices().filter((v)=>v.lang && v.lang.toLowerCase().startsWith('ru')); const preferred=['Milena','Katya','Elena','Irina','Google русский','Yuri']; const russian=preferred.map((name)=>voices.find((v)=>v.name.includes(name))).find(Boolean) || voices.find((v)=>/enhanced|premium|natural/i.test(v.name)) || voices[0]; if(russian) utterance.voice=russian; utterance.pitch=1.05; speechSynthesis.speak(utterance); }
}
function isRest() { return timer.phase==='prep' || timer.phase==='short' || timer.phase==='long'; }
function enter(phase, seconds, cue, sound='none') { timer.phase=phase; timer.duration=seconds; timer.remaining=seconds; timer.endAt=Date.now()+seconds*1000; timer.halfway=false; timer.cue15Done=false; timer.lastRhythm=Infinity; timer.rhythmCount=0; timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; timer.readyWarning=false; if(cue) voice(cue,sound); updateTimer(); }
const restPhrases=['Отдохни','Перекур','Попей воды','Расслабься','Дыши спокойно','Встряхни руки','Выдохни','Пауза','Отдохни немного','Восстанови дыхание'];
let restPhraseQueue=[];
function nextRestPhrase() { if(!restPhraseQueue.length) restPhraseQueue=[...restPhrases].sort(()=>Math.random()-.5); return restPhraseQueue.pop(); }
const setNames=['Первый','Второй','Третий','Четвёртый','Пятый'];
function restCueText(set) { return Math.random()<.25 ? 'Отдых' : `${setNames[set-1] || set} подход окончен. ${nextRestPhrase()}`; }
const prepPhrases=['Разомнись, попей воды.','Не торопись, прими удобную позу.','Дыши спокойно, сейчас начнём.','Проверь позу и погнали.','Встряхни руки, выдохни.','Соберись, следующее упражнение близко.','Никуда не спешим, всё под контролем.','Удобно устроился? Тогда вперёд.','Пара секунд тишины перед работой.','Готов? Тогда начинаем.'];
let prepPhraseQueue=[];
function nextPrepPhrase() { if(!prepPhraseQueue.length) prepPhraseQueue=[...prepPhrases].sort(()=>Math.random()-.5); return prepPhraseQueue.pop(); }
function prepCue(prefix='Подготовка') { const s=timer.settings; return `${prefix}. ${s.exercise}.${s.note ? ' '+s.note : ''} ${Math.random()<.2 ? '' : nextPrepPhrase()}`; }
function nextPhase() {
  const s=timer.settings;
  if(timer.phase==='prep') return enter('work',s.work,'Старт','start');
  if(timer.phase==='work') {
    if(timer.cycle<s.cycles) { if(s.shortRest>0) return enter('short',s.shortRest,s.restCue || 'Стоп. Отдых','stop'); timer.cycle++; return enter('work',s.work,'Старт','start'); }
    if(timer.set<s.sets) { if(s.longRest>0) return enter('long',s.longRest,restCueText(timer.set),'stop'); timer.set++; timer.cycle=1; return enter('work',s.work,'Старт','start'); }
    return finish();
  }
  if(timer.phase==='short') { timer.cycle++; return enter('work',s.work,'Старт','start'); }
  if(timer.phase==='long') { timer.set++; timer.cycle=1; return enter('work',s.work,'Старт','start'); }
}
function tick() {
  timer.remaining=Math.max(0,Math.ceil((timer.endAt-Date.now())/1000));
  if(timer.phase==='work' && timer.settings.cue15 && !timer.cue15Done && timer.remaining<=15 && timer.remaining>3) { timer.cue15Done=true; voice(timer.settings.cue15); }
  if(timer.phase==='work' && timer.settings.rhythm && timer.remaining>3 && timer.remaining<timer.duration && (timer.duration-timer.remaining)%timer.settings.rhythm===0 && timer.remaining!==timer.lastRhythm) { timer.lastRhythm=timer.remaining; timer.rhythmCount++; tone(timer.rhythmCount%2 ? 780 : 980,0,.07,.08); }
  if(timer.phase==='work' && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastWorkCountdown) { timer.lastWorkCountdown=timer.remaining; tone({3:920,2:760,1:620}[timer.remaining],0,.14,.17); }
  if(timer.phase==='long' && !timer.readyWarning && timer.duration>10 && timer.remaining>3 && timer.remaining<=10) { timer.readyWarning=true; voice('Приготовься','ready'); }
  if(isRest() && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastCountdown) { timer.lastCountdown=timer.remaining; tone({3:620,2:760,1:920}[timer.remaining],0,.14,.17); }
  updateTimer(); if(timer.remaining===0) nextPhase();
}
function startWorkout(id) {
  const item=workouts.find((workout)=>workout.id===id); if(!item) return;
  programQueue=[]; programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelector('.timer-actions').classList.remove('hidden'); timer={id,settings:structuredClone(item.settings),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock();
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,prepCue()); else enter('work',timer.settings.work,'Старт','start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function startPersonal() {
  programQueue=structuredClone(personalProgram); programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelector('.timer-actions').classList.remove('hidden');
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
function stopWorkout() { if(timer.phase==='done' || timer.phase==='stopped') return; clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='stopped'; releaseWakeLock(); if('speechSynthesis' in window) speechSynthesis.cancel(); voice('Тренировка остановлена'); updateTimer(); document.querySelector('.timer-actions').classList.add('hidden'); $('finishPanel').classList.remove('hidden'); }
function skipPhase() { if(!timer.running || timer.phase==='done' || timer.phase==='stopped') return; ensureAudio(); nextPhase(); }
function addTenSeconds() { if(!timer.running || timer.phase==='done' || timer.phase==='stopped') return; timer.remaining+=10; timer.duration+=10; timer.endAt+=10000; if(timer.remaining>3) { timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; } updateTimer(); }
function exitTimer() { clearInterval(timer.interval); timer.interval=null; timer.running=false; releaseWakeLock(); programQueue=[]; programIndex=0; if('speechSynthesis' in window) speechSynthesis.cancel(); renderLibrary(); show('libraryView'); }

$('addWorkout').addEventListener('click',addWorkout);
$('addProgram').addEventListener('click',()=>openProgramEditor(null));
$('backFromProgram').addEventListener('click',()=>{renderPrograms();show('libraryView')});
$('programForm').addEventListener('submit',submitProgram);
$('addProgramExercise').addEventListener('click',()=>{syncProgramDraft();programDraft.push({...defaultSettings,exercise:'',voice:true});renderProgramDraft();});
$('programExercises').addEventListener('click',(event)=>{ const remove=event.target.closest('button[data-remove]'); const move=event.target.closest('button[data-move]'); if(remove){syncProgramDraft();programDraft.splice(Number(remove.dataset.remove),1);renderProgramDraft();} if(move){syncProgramDraft();const i=Number(move.dataset.idx),j=i+Number(move.dataset.move);if(j<0||j>=programDraft.length)return;[programDraft[i],programDraft[j]]=[programDraft[j],programDraft[i]];renderProgramDraft();} });
$('programList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-paction]'); if(!button) return; const {paction,id}=button.dataset; if(paction==='play') startProgram(id); if(paction==='edit') openProgramEditor(programs.find((p)=>p.id===id)); if(paction==='delete'){ const item=programs.find((p)=>p.id===id); if(item && confirm(`Удалить тренировку «${item.name}»?`)){programs=programs.filter((p)=>p.id!==id);savePrograms();renderPrograms();} } }); $('backToLibrary').addEventListener('click',()=>{renderLibrary();show('libraryView')}); $('editorForm').addEventListener('submit',submitEditor);
$('workoutList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-action]'); if(!button) return; const {action,id}=button.dataset; if(action==='play') startWorkout(id); if(action==='edit') editWorkout(id); if(action==='delete') deleteWorkout(id); });
$('closeFinish').addEventListener('click',exitTimer); $('playPersonal').addEventListener('click',startPersonal); $('pause').addEventListener('click',pauseResume); $('skip').addEventListener('click',skipPhase); $('plusTen').addEventListener('click',addTenSeconds); $('stop').addEventListener('click',stopWorkout); $('exitTimer').addEventListener('click',exitTimer); restore();


const strengthPrograms=[
{id:'A',name:'Силовая A — грудь и плечи',exercises:[
['Отжимания от пола',45,'Ладони чуть шире плеч, тело ровное. Опускайся к полу и выталкивай себя вверх. 2 подхода по 8–12 повторений, запас 2–3 повтора.'],
['Жим гантелей лёжа',50,'Ляг на спину, колени согнуты. Лёгкие гантели над грудью, опускай локти в стороны и выжимай вверх. 2×8–12.'],
['Жим гантелей вверх сидя',45,'Сядь устойчиво, гантели у плеч. Выжимай вверх без прогиба поясницы. 2×8–10.'],
['Подъёмы гантелей в стороны',40,'Очень лёгкие гантели, локти слегка согнуты. Поднимай руки до уровня плеч без раскачки. 2×10–15.'],
['Сгибания на бицепс',45,'Локти у корпуса, поднимай гантели к плечам и медленно опускай. 2×8–12.'],
['Приседания с гантелью',50,'Гантель у груди, стопы на ширине плеч. Таз назад, присядь до комфорта и встань. 2×8–12.'],
['Планка',40,'Предплечья в пол, тело ровное, живот напряжён. 2 подхода, дыши спокойно.']]},
{id:'B',name:'Силовая B — спина и тяги',exercises:[
['Тяга гантели одной рукой с опорой',55,'Одна рука и колено на устойчивой опоре, спина ровная. Тяни локоть назад вдоль корпуса. 2×8–12 на сторону.'],
['Тяга гантелей в наклоне',50,'Наклон с ровной спиной, лёгкие гантели. Тяни локти назад, своди лопатки. 2×8–12. Если поясница устаёт — пропусти.'],
['Вис на турнике',30,'Возьмись за турник, виси спокойно, плечи не проваливай. 2 подхода.'],
['Сгибания молотком',45,'Ладони друг к другу, локти у корпуса. 2×8–12.'],
['Ягодичный мост с гантелью',50,'Ляг на спину, гантель на тазу, стопы на полу. Поднимай таз за счёт ягодиц. 2×10–12.'],
['Подъёмы на носки',45,'Держись за опору, поднимись на носки, задержись и медленно опустись. 2×12–15.'],
['Мёртвый жук',50,'Ляг на спину, руки вверх, ноги согнуты. Опускай противоположные руку и ногу, поясница на полу. 2×8 на сторону.']]},
{id:'C',name:'Силовая C — плечи и руки',exercises:[
['Подъёмы гантелей перед собой',40,'Лёгкие гантели перед бёдрами, поднимай до уровня плеч без раскачки. 2×10–12.'],
['Подъёмы в стороны',40,'Очень лёгкие гантели, руки через стороны до плеч. 2×10–15.'],
['Разгибания на трицепс в наклоне',50,'Локоть у корпуса, разгибай предплечье назад. 2×10–12 на руку.'],
['Сгибания на бицепс',45,'Локти у корпуса, без раскачки. 2×8–12.'],
['Отжимания от опоры',45,'Руки на устойчивой поверхности, тело ровное. 2×10–15.'],
['Приседания',50,'Стопы на ширине плеч, таз назад, колени по носкам. 2×10–15.'],
['Боковая планка',50,'Локоть под плечом, таз поднят, корпус ровный. Половина времени — вторая сторона. 2 подхода.']]}];
function strengthLevel(id){return Number(localStorage.getItem('strengthLevel'+id)||1)}
function renderStrength(){ $('strengthList').innerHTML=strengthPrograms.map((p)=>`<section class="personal"><p class="eyebrow">СИЛОВАЯ · УРОВЕНЬ ${strengthLevel(p.id)} ИЗ 5</p><h2>${p.name}</h2><p class="card-info">${p.exercises.length} упражнений · 2 подхода · отдых 60–90 сек · запас 2–3 повтора (RIR)</p><div class="program-list">${p.exercises.map((e)=>`<span>${e[0]}</span>`).join('')}</div><button class="play wide-play" data-strength="${p.id}">▶ Начать ${p.id}</button><p class="hint"><button type="button" data-level="${p.id}|-1">Уровень −</button> <button type="button" data-level="${p.id}|1">Уровень +</button> Уровень меняет время работы и отдых; вес подбирай сам по запасу 2–3 повтора.</p></section>`).join(''); }
$('strengthList')?.addEventListener('click',(e)=>{const lb=e.target.closest('button[data-level]'); if(lb){const [id,d]=lb.dataset.level.split('|'); const v=Math.min(5,Math.max(1,strengthLevel(id)+Number(d))); localStorage.setItem('strengthLevel'+id,v); renderStrength(); return;} const b=e.target.closest('button[data-strength]'); if(!b)return; const p=strengthPrograms.find((x)=>x.id===b.dataset.strength); const lvl=strengthLevel(p.id); programQueue=p.exercises.map(([exercise,work,note])=>({exercise,note,prep:35,work:work+(lvl-1)*5,shortRest:Math.max(45,90-(lvl-1)*10),cycles:1,longRest:60,sets:2,voice:true})); programIndex=0; $('finishPanel').classList.add('hidden'); document.querySelector('.timer-actions').classList.remove('hidden'); timer={id:'strength',settings:structuredClone(programQueue[0]),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView'); requestWakeLock(); enter('prep',timer.settings.prep,prepCue(`Начинаем: ${p.name}. Уровень ${lvl}. Подготовка`)); timer.interval=setInterval(tick,200); updateTimer(); });
renderStrength();
