const $ = (id) => document.getElementById(id);
const fields = ['exercise','prep','work','shortRest','cycles','longRest','sets','voice'];
const defaultSettings = { exercise:'Планка', prep:10, work:30, shortRest:15, cycles:4, longRest:60, sets:3, voice:true };
let workouts = [], editingId = null;
let timer = { id:null, settings:null, phase:'ready', set:1, cycle:1, remaining:0, duration:0, endAt:0, interval:null, running:false, halfway:false, lastCountdown:Infinity, lastWorkCountdown:Infinity, readyWarning:false };
let audioContext = null;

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
function show(view) { ['libraryView','editorView','timerView'].forEach((id) => $(id).classList.toggle('hidden', id !== view)); }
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
function phaseText() { return ({ prep:'Подготовка', work:'Работа', short:'Отдых', long:'Большой отдых', done:'Упражнение закончено' })[timer.phase] || ''; }
function statusText() { return ({ prep:'Приготовьтесь', work:'Работаем', short:'Отдыхаем', long:'Отдыхаем между подходами', done:'Отличная работа!' })[timer.phase] || ''; }
function updateTimer() {
  const s=timer.settings; if(!s) return;
  $('timerName').textContent=s.exercise; $('phase').textContent=phaseText(); $('time').textContent=format(timer.remaining); $('status').textContent=statusText();
  $('progress').textContent=timer.phase==='done' ? `Выполнено: ${s.sets} подхода` : `Подход ${timer.set} из ${s.sets} · Повтор ${timer.cycle} из ${s.cycles}`;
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
  if(kind==='start') tone(1040,0,.18,.08);
  else if(kind==='stop') tone(520,0,.2,.08);
  else if(kind==='ready') tone(540,0,.28,.055);
  else if(kind==='final') { tone(660,0,.16,.07); tone(880,.16,.16,.07); tone(1100,.32,.3,.08); }
}
function voice(text, sound='none') {
  if(navigator.vibrate) navigator.vibrate(sound==='final'?[150,70,150]:80);
  soundCue(sound);
  if(timer.settings?.voice && 'speechSynthesis' in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }
}
function isRest() { return timer.phase==='prep' || timer.phase==='short' || timer.phase==='long'; }
function enter(phase, seconds, cue, sound='none') { timer.phase=phase; timer.duration=seconds; timer.remaining=seconds; timer.endAt=Date.now()+seconds*1000; timer.halfway=false; timer.lastCountdown=Infinity; timer.lastWorkCountdown=Infinity; timer.readyWarning=false; if(cue) voice(cue,sound); updateTimer(); }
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
  if(timer.phase==='work' && !timer.halfway && timer.duration>6 && timer.remaining>3 && timer.remaining<=timer.duration/2) { timer.halfway=true; voice('Половина'); }
  if(timer.phase==='work' && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastWorkCountdown) { timer.lastWorkCountdown=timer.remaining; tone({3:920,2:760,1:620}[timer.remaining],0,.11,.07); }
  if(timer.phase==='long' && !timer.readyWarning && timer.duration>10 && timer.remaining>3 && timer.remaining<=10) { timer.readyWarning=true; voice('Приготовься','ready'); }
  if(isRest() && timer.remaining>0 && timer.remaining<=3 && timer.remaining<timer.lastCountdown) { timer.lastCountdown=timer.remaining; tone({3:620,2:760,1:920}[timer.remaining],0,.11,.07); }
  updateTimer(); if(timer.remaining===0) nextPhase();
}
function startWorkout(id) {
  const item=workouts.find((workout)=>workout.id===id); if(!item) return;
  timer={id,settings:structuredClone(item.settings),phase:'ready',set:1,cycle:1,remaining:0,duration:0,endAt:0,interval:null,running:true,halfway:false,lastCountdown:Infinity,lastWorkCountdown:Infinity,readyWarning:false}; ensureAudio(); show('timerView');
  if(timer.settings.prep>0) enter('prep',timer.settings.prep,'Подготовка'); else enter('work',timer.settings.work,'Старт','start');
  timer.interval=setInterval(tick,200); updateTimer();
}
function pauseResume() { if(timer.phase==='done') return; if(timer.running) { timer.running=false; clearInterval(timer.interval); timer.interval=null; if('speechSynthesis' in window) speechSynthesis.cancel(); } else { timer.running=true; ensureAudio(); timer.endAt=Date.now()+timer.remaining*1000; timer.interval=setInterval(tick,200); } updateTimer(); }
function finish() { clearInterval(timer.interval); timer.interval=null; timer.running=false; timer.phase='done'; timer.remaining=0; voice('Упражнение закончено','final'); updateTimer(); }
function exitTimer() { clearInterval(timer.interval); timer.interval=null; timer.running=false; if('speechSynthesis' in window) speechSynthesis.cancel(); renderLibrary(); show('libraryView'); }

$('addWorkout').addEventListener('click',addWorkout); $('backToLibrary').addEventListener('click',()=>{renderLibrary();show('libraryView')}); $('editorForm').addEventListener('submit',submitEditor);
$('workoutList').addEventListener('click',(event)=>{ const button=event.target.closest('button[data-action]'); if(!button) return; const {action,id}=button.dataset; if(action==='play') startWorkout(id); if(action==='edit') editWorkout(id); if(action==='delete') deleteWorkout(id); });
$('pause').addEventListener('click',pauseResume); $('stop').addEventListener('click',finish); $('exitTimer').addEventListener('click',exitTimer); restore();

