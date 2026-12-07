// Экраны вкладки «Тренировка»: план, сама тренировка, тест, список упражнений.
import { db, today } from './db.js';
import { GROUPS, WARMUP, WARMUP_SECONDS, TEST, LIBRARY, STRETCH, STRETCH_SECONDS, RECOVERY_PER_WEEK, MORNING, howtoCount, HOWTO_ANIM } from './exercises.js';
import {
  allExercises, getProgress, getTests, buildPlan, initialTargets, guessResults,
  applyControlTest, applyResults, completionOf, intensityOf,
  getCheckin, saveCheckin, FOCUS, MINUTES, SORE,
} from './program.js';
import {
  view, esc, plural, amount, unit, toast, stagger, fullscreen, ringHtml, setRing, stepperHtml,
  bindStepper, unlockAudio, keepAwake, startTimer, confetti, countUp, beep, icon, mascot, getReady,
} from './ui.js';
import { recordsOf, newRecords } from './stats.js';
import { markDone } from './reminders.js';
import { recoveryThisWeek } from './activity.js';

// Таймер, который сейчас идёт (останавливаем при уходе с экрана)
let timer = null;
export function stopTimers() { timer?.stop(); timer = null; }

const getCurrent = () => db.get('current');
const saveCurrent = (s) => db.set('current', s);
const clearCurrent = () => db.set('current', null);

const icOf = (x) => x?.icon ?? 'star';
// Иконка упражнения: дракон в позе, если есть картинки; иначе обычный значок
// Нарисованные иконки упражнений (assets/mascot/icons/ex-<id>.png); добавили файл — допишите id сюда
const EX_ICONS = new Set(['pushup', 'dip', 'squat', 'lunge', 'bridge', 'calf', 'sideplank', 'crunch', 'legraise', 'superman', 'burpee', 'jack', 'climber']);
const exIc = (x) => (x?.id === 'plank' ? icon('stopwatch')
  : EX_ICONS.has(x?.id) ? `<img class="ic dr ex-ic" src="assets/mascot/icons/ex-${x.id}.png" alt="" draggable="false">`
  : howtoCount(x?.id) ? `<img class="ic ex-thumb" src="assets/howto/thumb/${x.id}.png" alt="" decoding="async">` : icon(icOf(x)));

// Картинки «как делать»: 1–3 кадра, сами листаются; нет файла — блок исчезает
const STEP_NAMES = { 1: ['The pose'], 2: ['Start', 'End'], 3: ['Start', 'Middle', 'End'] };
const howtoHtml = (ex) => {
  const n = howtoCount(ex?.id);
  if (!n) return '';
  // Есть живая анимация — показываем только её, без кнопок
  if (HOWTO_ANIM.has(ex.id)) return `
  <figure class="howto glass" data-n="1">
    <div class="ht-stage"><img src="assets/howto/${ex.id}.webp" alt="${esc(ex.name)}" class="on" decoding="async"
      onerror="this.closest('.howto')?.remove()"></div>
  </figure>`;
  const names = STEP_NAMES[n];
  return `
  <figure class="howto glass" data-n="${n}">
    <div class="ht-stage">${names.map((_, i) => `<img src="assets/howto/${ex.id}-${i + 1}.png" alt="${esc(ex.name)}, ${names[i].toLowerCase()}"
      class="${i ? '' : 'on'}" decoding="async" onerror="this.closest('.howto')?.remove()">`).join('')}</div>
    ${n > 1 ? `<figcaption class="ht-steps">${names.map((s, i) =>
      `<button type="button" class="${i ? '' : 'on'}" data-i="${i}">${s}</button>`).join('')}</figcaption>` : ''}
  </figure>`;
};

// Листаем кадры по кругу; нажатие на подпись останавливает на нужном кадре
let howtoTimer = null;
function bindHowto(root = view) {
  clearInterval(howtoTimer);
  const fig = root.querySelector('.howto');
  if (!fig || fig.dataset.n === '1') return;
  const imgs = [...fig.querySelectorAll('img')];
  const btns = [...fig.querySelectorAll('.ht-steps button')];
  let i = 0;
  const show = (k) => {
    i = k;
    imgs.forEach((im, j) => im.classList.toggle('on', j === k));
    btns.forEach((b, j) => b.classList.toggle('on', j === k));
  };
  btns.forEach((b) => (b.onclick = () => { clearInterval(howtoTimer); show(+b.dataset.i); }));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  howtoTimer = setInterval(() => {
    if (!fig.isConnected) return clearInterval(howtoTimer);
    show((i + 1) % imgs.length);
  }, 1800);
}

const detailsHtml = (ex) => (ex?.tech?.length ? `
  <details class="tech glass">
    <summary>How to do it right</summary>
    <ol>${ex.tech.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
  </details>` : '');
const techHtml = (ex) => howtoHtml(ex) + detailsHtml(ex);

const findEx = async (id) => (await allExercises()).find((e) => e.id === id);

// ===================================================================
// Вкладка «Тренировка» (когда тренировка не идёт)
// ===================================================================
export async function workoutHome(profile) {
  const current = await getCurrent();
  if (current) return runWorkout(current);
  fullscreen(false);

  const progress = await getProgress();
  const exercises = await allExercises();

  // Ещё нет нагрузок — сначала стартовый тест
  if (!Object.keys(progress).length) {
    view.innerHTML = `
      <h1>Workout</h1>
      <p class="subtitle">First, let’s find the right load for you</p>
      <section class="card glass hero-card">
        ${mascot('test', 'idle', 'm-lg')}
        <h2 style="margin-top:0">Starting test</h2>
        <p class="hint" style="font-size:15px">4 exercises to your max: push-ups, squats, plank and crunches.
          Takes about 5 minutes. The app will then work out how many reps you should do.</p>
      </section>
      <div>
        <button class="btn big shine" id="test">Take the test</button>
        <button class="btn secondary" id="skip">Skip — pick by my level</button>
      </div>`;
    stagger();
    view.querySelector('#test').onclick = () => { location.hash = '#test'; };
    view.querySelector('#skip').onclick = async () => {
      await db.set('progress', { ...initialTargets(guessResults(profile.level), profile.level), ...progress });
      toast('Load set by your level');
      workoutHome(profile);
    };
    return;
  }

  const workouts = await db.all('workouts');
  const doneToday = workouts.some((w) => w.date === today());
  const recLeft = RECOVERY_PER_WEEK - recoveryThisWeek(workouts);
  const recToday = workouts.some((w) => w.date === today() && w.recovery);
  const check = await getCheckin();
  const FEELS = [['great', 'Great', 'voltage'], ['ok', 'Okay', 'smile'], ['tired', 'Tired', 'relieved'], ['sore', 'Sore all over', 'hot']];
  const PARTS = [['arms', 'Arms'], ['legs', 'Legs'], ['core', 'Core'], ['back', 'Back']];
  let plan;

  view.innerHTML = `
    <div class="page-head">
      <div><h1>Workout</h1><p class="subtitle" id="plan-sub"></p></div>
      ${mascot('workout', 'idle', 'm-sm')}
    </div>
    ${doneToday ? `<div class="note glass">${icon('check')}<span><b>Done today</b> · one more is a bonus</span></div>` : ''}
    <section class="card glass checkin">
      <p class="label">Time</p>
      <div class="choices" id="ci-min">${MINUTES.map((m) => `<button class="choice" data-v="${m}">${m}<small>min</small></button>`).join('')}</div>
      <p class="label">How do you feel?</p>
      <div class="choices feel" id="ci-feel">${FEELS.map(([k, t, ic]) => `<button class="choice face" data-v="${k}">${icon(ic)}<small>${t}</small></button>`).join('')}</div>
      <p class="label">What hurts?</p>
      <div class="choices" id="ci-sore">${PARTS.map(([k, t]) => `<button class="choice" data-v="${k}">${t}</button>`).join('')}</div>
      <p class="label">Focus</p>
      <div class="choices" id="ci-focus">${Object.entries(FOCUS).map(([k, f]) => `<button class="choice" data-v="${k}">${f.name}</button>`).join('')}</div>
    </section>
    <section class="card glass plan" id="plan"></section>
    <div id="start-btns"></div>

    <h2>All exercises</h2>
    ${libraryHtml(exercises, progress)}
    <div>
      <button class="btn secondary" id="add">＋ Add your own exercise</button>
      <button class="btn secondary" id="retest">Take a check-up test</button>
    </div>`;
  stagger();

  const render = () => {
    plan = buildPlan(profile, progress, exercises, workouts, check);
    const mark = (id, on) => view.querySelectorAll(`#${id} .choice`).forEach((b) => b.classList.toggle('selected', on(b.dataset.v)));
    mark('ci-min', (v) => Number(v) === plan.minutesGoal);
    mark('ci-feel', (v) => v === plan.feel);
    mark('ci-sore', (v) => check.sore.includes(v));
    mark('ci-focus', (v) => v === plan.focus);
    const sets = plan.items.reduce((n, it) => n + it.sets, 0);
    view.querySelector('#plan-sub').textContent = `${FOCUS[plan.focus].name} focus · ${plan.items.length} exercises · ${sets} sets · ~${plan.minutes} min`;
    view.querySelector('#plan').innerHTML = `
      <div class="plan-row warm"><span class="plan-ic">${icon('fire')}</span>
        <div><b>Warm-up</b><small>${WARMUP.length} moves × ${WARMUP_SECONDS} sec</small></div></div>
      ${plan.items.map((it) => `
        <a class="plan-row${FOCUS[plan.focus].groups.includes(it.group) ? ' focus' : ''}" href="#ex/${it.id}"><span class="plan-ic">${exIc(it)}</span>
          <div><b>${esc(it.name)}</b><small>${esc(it.variantName)}</small></div>
          <span class="plan-amount num">${it.sets}×${it.target}<small>${unit(it.type)}${it.perSide ? '/side' : ''}</small></span>
        </a>`).join('')}`;
    // Всё болит — день восстановления становится главной кнопкой
    const rest = plan.feel === 'sore';
    const recBtn = `<button class="btn ${rest ? 'big shine rec' : 'secondary'}" id="rec" ${recLeft > 0 && !recToday ? '' : 'disabled'}>
      <span class="rec-t">${icon('moon')} Recovery day · ${Math.round(STRETCH.length * STRETCH_SECONDS / 60)} min</span><small>${recToday ? 'done today' : `${Math.max(0, recLeft)} of ${RECOVERY_PER_WEEK} left this week`}</small></button>`;
    const goBtn = `<button class="btn ${rest ? 'secondary' : 'big shine'}" id="go">Start workout</button>`;
    view.querySelector('#start-btns').innerHTML = rest ? recBtn + goBtn : goBtn + recBtn;
    view.querySelector('#go').onclick = start;
    view.querySelector('#rec').onclick = startRecovery;
  };
  const pick = (id, fn) => view.querySelector(`#${id}`).onclick = (e) => {
    const b = e.target.closest('.choice');
    if (!b) return;
    fn(b.dataset.v);
    saveCheckin(check);
    render();
  };
  pick('ci-min', (v) => { check.minutes = Number(v); });
  pick('ci-feel', (v) => { check.feel = v; });
  pick('ci-sore', (v) => {
    check.sore = check.sore.includes(v) ? check.sore.filter((x) => x !== v) : [...check.sore, v];
    // Если болит то, на что был акцент, — акцент выберется заново
    if (check.focus && FOCUS[check.focus].groups.every((g) => check.sore.flatMap((k) => SORE[k]).includes(g))) check.focus = undefined;
  });
  pick('ci-focus', (v) => { check.focus = v; });

  async function startRecovery() {
    unlockAudio();
    const state = { startedAt: Date.now(), recovery: true, items: [], phase: 'warmup', warm: 0 };
    await saveCurrent(state);
    runWorkout(state);
  }
  async function start() {
    unlockAudio();
    const state = {
      startedAt: Date.now(), rest: plan.rest, focus: plan.focus, feel: plan.feel, minutesGoal: plan.minutesGoal,
      items: plan.items.map((it) => ({ ...it, done: [] })),
      phase: 'warmup', warm: 0, ex: 0, set: 0,
    };
    await saveCurrent(state);
    runWorkout(state);
  }
  render();
  view.querySelector('#add').onclick = () => { location.hash = '#addex'; };
  view.querySelector('#retest').onclick = () => { location.hash = '#test/control'; };
}

function libraryHtml(exercises, progress) {
  return Object.entries(GROUPS).map(([g, title]) => {
    const list = exercises.filter((e) => e.group === g);
    if (!list.length) return '';
    return `<section class="card glass lib">
      <div class="card-title"><b>${title}</b><span>${list.length}</span></div>
      ${list.map((e) => {
        const p = progress[e.id];
        return `<a class="lib-row" href="#ex/${e.id}">
          <span class="plan-ic">${exIc(e)}</span>
          <div><b>${esc(e.name)}</b><small>${p ? `${amount(e.type, p.target, e.perSide)}${e.variants ? ' · ' + esc(e.variants[p.variant]) : ''}` : 'not done yet'}</small></div>
          <span class="chev">›</span></a>`;
      }).join('')}
    </section>`;
  }).join('');
}

// ===================================================================
// Идёт тренировка
// ===================================================================
async function runWorkout(s) {
  stopTimers();
  fullscreen(true);
  keepAwake(true);
  const step = { warmup: warmupStep, set: setStep, rest: restStep, finish: s.morning ? finishMorning : s.recovery ? finishRecovery : finishStep }[s.phase];
  await step(s);
}

// Верхняя строка: крестик и прогресс всей тренировки
function topbar(s, label) {
  const short = s.recovery || s.morning;
  const total = short ? (s.morning ? MORNING : STRETCH).length : s.items.reduce((n, it) => n + it.sets, 0);
  const done = short ? s.warm : s.items.reduce((n, it) => n + it.done.length, 0);
  return `
    <div class="wtop">
      <button class="icon-btn glass" id="quit" aria-label="End workout">✕</button>
      <div class="wtop-mid"><small>${label}</small>
        <div class="wbar"><i style="width:${(done / total) * 100}%"></i></div></div>
      <span class="wtop-time num" id="clock">${fmtClock(Date.now() - s.startedAt)}</span>
    </div>`;
}
const fmtClock = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

function bindTop(s) {
  const clock = view.querySelector('#clock');
  const iv = setInterval(() => {
    if (!document.body.contains(clock)) return clearInterval(iv);
    clock.textContent = fmtClock(Date.now() - s.startedAt);
  }, 1000);
  view.querySelector('#quit').onclick = async () => {
    const any = s.items.some((it) => it.done.length);
    const msg = any ? 'End the workout? What you did will be saved.' : 'Leave the workout? Nothing will be saved.';
    if (!confirm(msg)) return;
    stopTimers();
    if (any) { s.phase = 'finish'; await saveCurrent(s); runWorkout(s); }
    else if (s.morning) {
      await clearCurrent(); keepAwake(false);
      if (location.hash === '#morning') window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = '#morning';
    }
    else { await clearCurrent(); keepAwake(false); location.hash = '#workout'; workoutHome(await db.get('profile')); }
  };
}

// ----- Разминка -----
async function warmupStep(s) {
  const short = s.recovery || s.morning;
  const LIST = s.morning ? MORNING : s.recovery ? STRETCH : WARMUP;
  const w = LIST[s.warm];
  const SECS = w.sec ?? (s.recovery ? STRETCH_SECONDS : WARMUP_SECONDS);
  const nextName = s.warm + 1 < LIST.length ? LIST[s.warm + 1].name : short ? 'done' : 'main workout';
  view.innerHTML = `
    ${topbar(s, `${s.morning ? 'Morning' : s.recovery ? 'Stretch' : 'Warm-up'} · ${s.warm + 1} of ${LIST.length}`)}
    <div class="wbody">
      ${short ? `<div class="w-head center-head"><span class="w-ic glass">${icon(w.icon)}</span></div>` : mascot('warmup', 'happy', 'm-md')}
      <h1 class="w-title center">${w.name}</h1>
      ${w.tip ? `<p class="hint center">${esc(w.tip)}</p>` : ''}
      ${ringHtml(`<b class="num ring-big" id="sec">${SECS}</b><small id="side">${w.sides ? 'side 1' : 'seconds'}</small>`)}
      <p class="hint center">Next: ${nextName}</p>
    </div>
    <div class="wfoot">
      <button class="btn" id="next">Next</button>
      ${short ? '' : '<button class="btn secondary" id="skip">Skip warm-up</button>'}
    </div>`;
  bindTop(s);
  const go = async (skipAll) => {
    stopTimers();
    if (short && s.warm + 1 >= LIST.length) { s.warm++; s.phase = 'finish'; }
    else if (skipAll || s.warm + 1 >= LIST.length) { s.phase = 'set'; s.ex = 0; s.set = 0; }
    else s.warm++;
    await saveCurrent(s);
    runWorkout(s);
  };
  const ring = view.querySelector('#timer-ring');
  const sec = view.querySelector('#sec');
  const side = view.querySelector('#side');
  let switched = false;
  timer = startTimer({
    seconds: SECS,
    onTick: (left, frac) => {
      sec.textContent = left; setRing(ring, frac);
      if (w.sides && !switched && left <= SECS / 2) { switched = true; side.textContent = 'side 2'; beep(520, 220); toast('Switch sides'); }
    },
    onDone: () => go(false),
  });
  view.querySelector('#next').onclick = () => go(false);
  view.querySelector('#skip')?.addEventListener('click', () => go(true));
}

// ----- Подход -----
async function setStep(s) {
  const it = s.items[s.ex];
  const ex = await findEx(it.id);
  const isTime = it.type === 'time';
  const total = isTime && it.perSide ? it.target * 2 : it.target;

  view.innerHTML = `
    ${topbar(s, `Exercise ${s.ex + 1} of ${s.items.length}`)}
    <div class="wbody${howtoCount(ex?.id) ? ' compact' : ''}">
      <div class="w-head">
        <span class="w-ic glass">${exIc(it)}</span>
        <div><h1 class="w-title">${esc(it.name)}</h1>
          ${it.variantName ? `<span class="chip">${esc(it.variantName)}</span>` : ''}</div>
      </div>
      <div class="set-dots">${Array.from({ length: it.sets }, (_, i) =>
        `<i class="${i < s.set ? 'done' : i === s.set ? 'now' : ''}"></i>`).join('')}
        <span>Set ${s.set + 1} of ${it.sets}</span></div>
      ${ringHtml(isTime
        ? `<b class="num ring-big" id="sec">${total}</b><small id="side">${it.perSide ? 'side 1' : 'seconds'}</small>`
        : `<b class="num ring-big">${it.target}</b><small>${plural(it.target, 'rep')}${it.perSide ? '<br>per leg' : ''}</small>`)}
      ${howtoHtml(ex)}
      <div class="less" id="less" hidden>
        <p class="label center">How many did you do?</p>
        ${stepperHtml(Math.max(0, it.target - 1))}
        <button class="btn" id="save-less">Save</button>
      </div>
    </div>
    <div class="wfoot" id="foot">
      ${isTime
        ? `<button class="btn big" id="start">▶ Start</button>`
        : `<button class="btn big" id="ok">Done ✓</button>
           <button class="btn secondary" id="fewer">I did fewer</button>`}
    </div>
    <div class="w-more">
      ${detailsHtml(ex)}
      ${ex?.variants && it.variant !== 'hard' ? `<p class="hint center">Too easy? Try “${esc(ex.variants[it.variant === 'easy' ? 'normal' : 'hard'])}”</p>` : ''}
    </div>`;
  bindTop(s);
  bindHowto();
  const ring = view.querySelector('#timer-ring');
  if (isTime) setRing(ring, 1); else ring.classList.add('full');

  const record = async (n) => {
    stopTimers();
    it.done[s.set] = n;
    if (s.set + 1 < it.sets) { s.set++; s.phase = 'rest'; s.restFor = s.rest; }
    else if (s.ex + 1 < s.items.length) { s.ex++; s.set = 0; s.phase = 'rest'; s.restFor = s.rest + 15; }
    else s.phase = 'finish';
    s.restEnd = Date.now() + (s.restFor ?? s.rest) * 1000;
    await saveCurrent(s);
    runWorkout(s);
  };

  // «Сделал меньше» — показываем выбор числа
  let stepper;
  const showLess = (initial) => {
    view.querySelector('#less').hidden = false;
    view.querySelector('#foot').hidden = true;
    stepper = bindStepper(view.querySelector('#stepper'), { value: initial, step: isTime ? 5 : 1, max: it.target * 3 });
    stepper.set(initial);
    view.querySelector('#less').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  view.querySelector('#save-less').onclick = () => record(stepper.get());

  if (!isTime) {
    view.querySelector('#ok').onclick = () => record(it.target);
    view.querySelector('#fewer').onclick = () => showLess(Math.max(0, it.target - 1));
    return;
  }

  // Упражнение на время
  view.querySelector('#start').onclick = () => { unlockAudio(); getReady(go); };
  const go = () => {
    const foot = view.querySelector('#foot');
    foot.innerHTML = `<button class="btn secondary big" id="stop">Stop early</button>`;
    const sec = view.querySelector('#sec');
    const side = view.querySelector('#side');
    let switched = false;
    timer = startTimer({
      seconds: total,
      onTick: (left, frac) => {
        sec.textContent = it.perSide && left > it.target ? left - it.target : left;
        setRing(ring, frac);
        if (it.perSide && !switched && left <= it.target) {
          switched = true; side.textContent = 'side 2'; beep(520, 220); toast('Switch sides');
        }
      },
      onDone: () => record(it.target),
    });
    view.querySelector('#stop').onclick = () => {
      const el = timer.stop();
      showLess(Math.min(it.target, it.perSide ? Math.floor(el / 2) : el));
    };
  };
}

// ----- Отдых -----
async function restStep(s) {
  const it = s.items[s.ex];
  const total = s.restFor ?? s.rest;
  let left = Math.max(1, Math.round((s.restEnd - Date.now()) / 1000));
  view.innerHTML = `
    ${topbar(s, 'Rest')}
    <div class="wbody">
      <h1 class="w-title center">Rest</h1>
      ${ringHtml(`<b class="num ring-big" id="sec">${left}</b><small>seconds</small>`)}
      <div class="up-next glass">
        <small>Up next</small>
        <div><span class="plan-ic">${exIc(it)}</span>
          <b>${esc(it.name)}</b>
          <span class="num">${amount(it.type, it.target, it.perSide)} · set ${s.set + 1}/${it.sets}</span></div>
      </div>
    </div>
    <div class="wfoot">
      <div class="row">
        <button class="btn secondary" id="plus">+15 sec</button>
        <button class="btn" id="skip">Skip</button>
      </div>
    </div>`;
  bindTop(s);
  const ring = view.querySelector('#timer-ring');
  const sec = view.querySelector('#sec');
  const next = async () => { stopTimers(); s.phase = 'set'; await saveCurrent(s); runWorkout(s); };
  const run = (secs) => {
    stopTimers();
    timer = startTimer({
      seconds: secs,
      onTick: (l) => { left = l; sec.textContent = l; setRing(ring, ((s.restEnd - Date.now()) / 1000) / total); },
      onDone: next,
    });
  };
  run(left);
  view.querySelector('#skip').onclick = next;
  view.querySelector('#plus').onclick = async () => {
    s.restEnd += 15000;
    await saveCurrent(s);
    run(Math.round((s.restEnd - Date.now()) / 1000));
  };
}

// ----- Утренняя зарядка: запуск с экрана «Good morning» и конец -----
export async function startMorning() {
  unlockAudio();
  const state = { startedAt: Date.now(), morning: true, items: [], phase: 'warmup', warm: 0 };
  await saveCurrent(state);
  runWorkout(state);
}
async function finishMorning() {
  await db.set('mWarm', today());
  await clearCurrent();
  keepAwake(false);
  confetti();
  toast('Morning warm-up done ✓');
  // Зарядку запускают с экрана #morning, поэтому адрес не меняется — перерисовываем вручную
  if (location.hash === '#morning') window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = '#morning';
}

// ----- Итог дня восстановления -----
async function finishRecovery(s) {
  await db.put('workouts', {
    date: today(), startedAt: s.startedAt, finishedAt: Date.now(), recovery: true,
    items: [], completion: 1, effort: 0, intensity: .2,
  });
  await clearCurrent();
  keepAwake(false);
  markDone();
  view.innerHTML = `
    <div class="wbody">
      ${mascot('sleep', 'sleepy', 'm-lg')}
      <h1 class="center">Recovery done</h1>
      <p class="subtitle center">Your streak is safe. Muscles grow while you rest.</p>
    </div>
    <div class="wfoot"><button class="btn big" id="home">Back to Today</button></div>`;
  stagger(view.querySelector('.wbody'));
  view.querySelector('#home').onclick = () => { location.hash = '#today'; };
}

// ----- Итог -----
async function finishStep(s) {
  const minutes = Math.max(1, Math.round((Date.now() - s.startedAt) / 60000));
  const completion = completionOf(s.items);
  const reps = s.items.filter((i) => i.type === 'reps').reduce((n, i) => n + i.done.reduce((a, b) => a + (b ?? 0), 0) * (i.perSide ? 2 : 1), 0);
  let effort = 1;

  view.innerHTML = `
    <div class="wbody">
      ${mascot('celebrate', 'happy', 'm-lg')}
      <h1 class="center">Workout complete!</h1>
      <p class="subtitle center">${completion >= 1 ? 'Every set done — amazing!' : 'Every workout counts. Well done!'}</p>
      <section class="stats">
        <div class="stat glass"><b class="num" id="st-min">0</b><span>${plural(minutes, 'minute')}</span></div>
        <div class="stat glass"><b class="num" id="st-reps">0</b><span>${plural(reps, 'rep')}</span></div>
        <div class="stat glass"><b class="num"><span id="st-pct">0</span>%</b><span>of plan</span></div>
      </section>
      <section class="card glass" style="margin-top:14px">
        ${s.items.map((it) => `
          <div class="res-row"><span class="plan-ic">${exIc(it)}</span>
            <div><b>${esc(it.name)}</b><small>goal ${it.target} ${unit(it.type)}</small></div>
            <span class="num res-sets">${Array.from({ length: it.sets }, (_, i) => {
              const d = it.done[i];
              return `<i class="${d == null ? 'miss' : d >= it.target ? 'ok' : 'part'}">${d ?? '–'}</i>`;
            }).join('')}</span></div>`).join('')}
      </section>
      <p class="label">How did it feel?</p>
      <div class="choices" id="effort">
        <button class="choice face" data-e="0">${icon('relieved')}<small>Easy</small></button>
        <button class="choice face selected" data-e="1">${icon('smile')}<small>Just right</small></button>
        <button class="choice face" data-e="2">${icon('hot')}<small>Hard</small></button>
      </div>
    </div>
    <div class="wfoot"><button class="btn big shine" id="save">Save</button></div>`;
  confetti();
  countUp(view.querySelector('#st-min'), minutes);
  countUp(view.querySelector('#st-reps'), reps);
  countUp(view.querySelector('#st-pct'), Math.round(completion * 100));
  view.querySelector('#effort').onclick = (e) => {
    const b = e.target.closest('.choice');
    if (!b) return;
    effort = Number(b.dataset.e);
    view.querySelectorAll('#effort .choice').forEach((x) => x.classList.toggle('selected', x === b));
  };
  view.querySelector('#save').onclick = async () => {
    const progress = await getProgress();
    const prevBest = recordsOf(await db.all('workouts'), [], await getTests()).best;
    const records = newRecords(prevBest, s.items);
    const changes = applyResults(progress, s.items, effort);
    await db.set('progress', progress);
    await db.put('workouts', {
      date: today(), startedAt: s.startedAt, finishedAt: Date.now(),
      focus: s.focus, feel: s.feel, minutesGoal: s.minutesGoal,
      items: s.items.map(({ id, name, type, perSide, variant, target, sets, done }) => ({ id, name, type, perSide, variant, target, sets, done })),
      completion, effort, intensity: intensityOf(completion, effort),
    });
    await clearCurrent();
    keepAwake(false);
    markDone(); // сегодня больше не напоминать (не ждём ответа сервера)
    showChanges(changes, records);
    setTimeout(() => import('./achievements.js').then((m) => m.checkAndShow()), 1600); // новые значки
  };
}

function showChanges(changes, records = []) {
  if (records.length) confetti();
  view.innerHTML = `
    <div class="wbody">
      ${records.length ? mascot('trophy', 'proud', 'm-lg') : mascot('hello', 'happy', 'm-lg')}
      <h1 class="center">${records.length ? (records.length > 1 ? 'New records!' : 'New record!') : 'Saved'}</h1>
      ${records.length ? `<section class="card glass records-new">${records.map((r) => `
        <div class="res-row"><span class="plan-ic">${icon('gold')}</span><div><b>${esc(r.name)}</b><small>best set</small></div>
          <span class="num delta up">${r.from} → ${r.to} ${unit(r.type)}</span></div>`).join('')}</section>` : ''}
      <p class="subtitle center">${changes.length ? 'Next time your load will be:' : 'Same load next time'}</p>
      ${changes.length ? `<section class="card glass">${changes.map((c) => `
        <div class="res-row"><div><b>${esc(c.name)}</b>${c.note ? `<small>${c.note}</small>` : ''}</div>
          <span class="num delta ${c.to >= c.from ? 'up' : 'down'}">${c.from} → ${c.to} ${unit(c.type)}</span></div>`).join('')}
      </section>` : ''}
    </div>
    <div class="wfoot"><button class="btn big" id="home">Back to Today</button></div>`;
  stagger(view.querySelector('.wbody'));
  view.querySelector('#home').onclick = () => { location.hash = '#today'; };
}

// ===================================================================
// Стартовый и контрольный тест
// ===================================================================
export async function testScreen(profile, kind) {
  stopTimers();
  fullscreen(true);
  const control = kind === 'control';
  const results = {};
  let i = -1;

  const intro = () => {
    view.innerHTML = `
      <div class="wtop"><button class="icon-btn glass" id="quit" aria-label="Close">✕</button>
        <div class="wtop-mid"><small>${control ? 'Check-up test' : 'Starting test'}</small></div><span></span></div>
      <div class="wbody">
        ${mascot('test', 'idle', 'm-lg')}
        <h1 class="center">${control ? 'Let’s see how much stronger you got' : 'Let’s find your level'}</h1>
        <p class="subtitle center">4 exercises, each one to your max, with a minute of rest in between.
          Go honest and steady — your training load depends on it.</p>
        <section class="card glass plan">${TEST.map((t) => {
          const e = LIBRARY.find((x) => x.id === t.id);
          return `<div class="plan-row"><span class="plan-ic">${icon(e.icon)}</span><div><b>${e.name}</b><small>${e.type === 'time' ? 'hold as long as you can' : 'max reps'}</small></div></div>`;
        }).join('')}</section>
      </div>
      <div class="wfoot"><button class="btn big shine" id="go">Start the test</button></div>`;
    view.querySelector('#quit').onclick = leave;
    view.querySelector('#go').onclick = () => { unlockAudio(); keepAwake(true); i = 0; item(); };
  };

  const leave = () => { stopTimers(); keepAwake(false); location.hash = '#workout'; };

  const item = () => {
    const t = TEST[i];
    const e = LIBRARY.find((x) => x.id === t.id);
    const isTime = e.type === 'time';
    view.innerHTML = `
      <div class="wtop"><button class="icon-btn glass" id="quit" aria-label="Close">✕</button>
        <div class="wtop-mid"><small>Test · ${i + 1} of ${TEST.length}</small>
          <div class="wbar"><i style="width:${(i / TEST.length) * 100}%"></i></div></div><span></span></div>
      <div class="wbody">
        <div class="w-head"><span class="w-ic glass">${icon(e.icon)}</span><h1 class="w-title">${e.name}</h1></div>
        <p class="hint" style="font-size:15px">${t.task}</p>
        ${t.id === 'pushup' ? `<div class="choices" id="variant">
            <button class="choice selected" data-v="normal">Classic</button>
            <button class="choice" data-v="easy">On knees</button></div>` : ''}
        ${isTime ? ringHtml(`<b class="num ring-big" id="sec">0</b><small>seconds</small>`) : ''}
        <div id="count" ${isTime ? 'hidden' : ''}>
          <p class="label center">${isTime ? 'Your time, sec' : 'How many did you do?'}</p>
          ${stepperHtml(0)}
        </div>
        ${techHtml(e)}
      </div>
      <div class="wfoot" id="foot">
        ${isTime ? '<button class="btn big" id="start">▶ Start</button>' : '<button class="btn big" id="next">Save result</button>'}
      </div>`;
    bindHowto();
    view.querySelector('#quit').onclick = () => { if (confirm('Stop the test? Results won’t be saved.')) leave(); };
    let knees = false;
    view.querySelector('#variant')?.addEventListener('click', (ev) => {
      const b = ev.target.closest('.choice');
      if (!b) return;
      knees = b.dataset.v === 'easy';
      view.querySelectorAll('#variant .choice').forEach((x) => x.classList.toggle('selected', x === b));
    });
    const stepper = bindStepper(view.querySelector('#stepper'), { value: 0, step: 1, max: 600 });

    const save = () => {
      results[t.id] = stepper.get();
      if (t.id === 'pushup') results.pushupKnees = knees;
      if (i + 1 < TEST.length) rest(); else finish();
    };

    if (!isTime) { view.querySelector('#next').onclick = save; return; }

    // Планка: секундомер
    const ring = view.querySelector('#timer-ring');
    setRing(ring, 0);
    view.querySelector('#start').onclick = () => { unlockAudio(); getReady(goTest); };
    const goTest = () => {
      const foot = view.querySelector('#foot');
      foot.innerHTML = '<button class="btn big" id="stop">■ Stop</button>';
      const sec = view.querySelector('#sec');
      timer = startTimer({ mode: 'up', onTick: (el, raw) => { sec.textContent = el; setRing(ring, (raw % 60) / 60); } });
      view.querySelector('#stop').onclick = () => {
        const el = timer.stop();
        beep(660, 200);
        stepper.set(el);
        view.querySelector('#count').hidden = false;
        foot.innerHTML = '<button class="btn big" id="next">Save result</button>';
        view.querySelector('#next').onclick = save;
      };
    };
  };

  const rest = () => {
    const next = LIBRARY.find((x) => x.id === TEST[i + 1].id);
    view.innerHTML = `
      <div class="wtop"><span></span><div class="wtop-mid"><small>Rest</small></div><span></span></div>
      <div class="wbody">
        <h1 class="w-title center">Rest for a minute</h1>
        ${ringHtml('<b class="num ring-big" id="sec">60</b><small>seconds</small>')}
        <div class="up-next glass"><small>Up next</small><div><span class="plan-ic">${icon(next.icon)}</span><b>${next.name}</b></div></div>
      </div>
      <div class="wfoot"><button class="btn" id="skip">I’m ready</button></div>`;
    const ring = view.querySelector('#timer-ring');
    const sec = view.querySelector('#sec');
    const go = () => { stopTimers(); i++; item(); };
    timer = startTimer({ seconds: 60, onTick: (l, f) => { sec.textContent = l; setRing(ring, f); }, onDone: go });
    view.querySelector('#skip').onclick = go;
  };

  const finish = async () => {
    keepAwake(false);
    const tests = await getTests();
    const before = tests.at(-1)?.results;
    tests.push({ date: today(), results });
    await db.set('tests', tests);
    const progress = await getProgress();
    let changes = [];
    if (control && Object.keys(progress).length) {
      changes = applyControlTest(progress, results);
      await db.set('progress', progress);
    } else {
      await db.set('progress', { ...progress, ...initialTargets(results, profile.level) });
    }
    confetti();
    view.innerHTML = `
      <div class="wbody">
        ${mascot('celebrate', 'happy', 'm-lg')}
        <h1 class="center">Test complete!</h1>
        <p class="subtitle center">${control ? (changes.length ? 'Your load went up where you got stronger.' : 'Your current load fits you well.') : 'Your load is set. Time to train!'}</p>
        <section class="card glass">${TEST.map((t) => {
          const e = LIBRARY.find((x) => x.id === t.id);
          const was = before?.[t.id];
          const u = t.id === 'plank' ? 'sec' : 'reps';
          return `<div class="res-row"><span class="plan-ic">${icon(e.icon)}</span><div><b>${e.name}</b>${t.id === 'pushup' && results.pushupKnees ? '<small>on knees</small>' : ''}</div>
            <span class="num delta ${was != null && results[t.id] > was ? 'up' : ''}">${was != null ? `${was} → ` : ''}${results[t.id]} ${u}</span></div>`;
        }).join('')}</section>
      </div>
      <div class="wfoot"><button class="btn big" id="done">${control ? 'Done' : 'Go to workout'}</button></div>`;
    stagger(view.querySelector('.wbody'));
    view.querySelector('#done').onclick = () => { location.hash = control ? '#today' : '#workout'; };
  };

  intro();
}

// ===================================================================
// Карточка упражнения и своё упражнение
// ===================================================================
export async function exerciseScreen(profile, id) {
  fullscreen(false);
  const ex = await findEx(id);
  if (!ex) { location.hash = '#workout'; return; }
  const progress = await getProgress();
  const p = progress[id] ?? { target: ex.type === 'time' ? 20 : 8, variant: 'normal', ok: 0, fails: 0 };
  let variant = p.variant;

  view.innerHTML = `
    <a class="back" href="#workout">‹ Workout</a>
    <div class="w-head"><span class="w-ic glass">${exIc(ex)}</span>
      <div><h1 class="w-title">${esc(ex.name)}</h1><span class="chip">${GROUPS[ex.group]}</span></div></div>
    ${howtoHtml(ex)}
    ${ex.tech?.length ? `<section class="card glass"><div class="card-title"><b>Technique</b></div>
      <ol class="tech-list">${ex.tech.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></section>` : ''}
    ${ex.variants ? `<section class="card glass"><div class="card-title"><b>Version</b><span>you can switch</span></div>
      <div class="choices stack" id="variants">${['easy', 'normal', 'hard'].map((v) => `
        <button class="choice ${v === variant ? 'selected' : ''}" data-v="${v}">${esc(ex.variants[v])}
          <small>${{ easy: 'easier', normal: 'standard', hard: 'harder' }[v]}</small></button>`).join('')}
      </div></section>` : ''}
    <section class="card glass">
      <div class="card-title"><b>Goal per set</b><span>${ex.type === 'time' ? 'seconds' : 'reps'}${ex.perSide ? ' per side' : ''}</span></div>
      ${stepperHtml(p.target)}
    </section>
    <div>
      <button class="btn" id="save">Save</button>
      ${ex.custom ? '<button class="btn danger" id="del">Delete exercise</button>' : ''}
    </div>`;
  stagger();
  bindHowto();
  const stepper = bindStepper(view.querySelector('#stepper'), { value: p.target, step: ex.type === 'time' ? 5 : 1, min: 1, max: 600 });
  view.querySelector('#variants')?.addEventListener('click', (e) => {
    const b = e.target.closest('.choice');
    if (!b) return;
    variant = b.dataset.v;
    view.querySelectorAll('#variants .choice').forEach((x) => x.classList.toggle('selected', x === b));
  });
  view.querySelector('#save').onclick = async () => {
    progress[id] = { ...p, target: stepper.get(), variant, ok: 0, fails: 0 };
    await db.set('progress', progress);
    toast('Saved ✓');
    location.hash = '#workout';
  };
  view.querySelector('#del')?.addEventListener('click', async () => {
    if (!confirm(`Delete “${ex.name}”?`)) return;
    await db.remove('exercises', id);
    delete progress[id];
    await db.set('progress', progress);
    location.hash = '#workout';
  });
}

export async function addExerciseScreen() {
  fullscreen(false);
  const data = { type: 'reps', group: 'core' };
  view.innerHTML = `
    <a class="back" href="#workout">‹ Workout</a>
    <h1>Your own exercise</h1>
    <p class="subtitle">It will show up in workouts along with the others</p>
    <form id="form" novalidate>
      <div class="field"><label for="f-name">Name</label>
        <input id="f-name" type="text" maxlength="40" placeholder="e.g. Flutter kicks"></div>
      <div class="field"><div class="field-title">Count</div>
        <div class="choices" id="type">
          <button type="button" class="choice selected" data-v="reps">Reps</button>
          <button type="button" class="choice" data-v="time">Seconds</button></div></div>
      <div class="field"><div class="field-title">Muscle group</div>
        <div class="choices" id="group">${Object.entries(GROUPS).map(([g, t]) =>
          `<button type="button" class="choice ${g === data.group ? 'selected' : ''}" data-v="${g}">${t}</button>`).join('')}</div></div>
      <div class="field"><div class="field-title">Amount per set</div>${stepperHtml(10)}</div>
      <div class="field"><label for="f-tech">How to do it (optional)</label>
        <textarea id="f-tech" rows="3" placeholder="A few words about technique"></textarea></div>
    </form>
    <div class="error" id="err"></div>
    <button class="btn" id="save">Add exercise</button>`;
  stagger();
  const stepper = bindStepper(view.querySelector('#stepper'), { value: 10, min: 1, max: 600 });
  for (const key of ['type', 'group']) {
    view.querySelector('#' + key).addEventListener('click', (e) => {
      const b = e.target.closest('.choice');
      if (!b) return;
      data[key] = b.dataset.v;
      view.querySelectorAll(`#${key} .choice`).forEach((x) => x.classList.toggle('selected', x === b));
    });
  }
  view.querySelector('#save').onclick = async () => {
    const name = view.querySelector('#f-name').value.trim();
    if (!name) { view.querySelector('#err').textContent = 'Enter a name'; return; }
    const tech = view.querySelector('#f-tech').value.trim();
    const id = 'c' + Date.now();
    await db.put('exercises', { id, name, type: data.type, group: data.group, icon: 'sparkles', tech: tech ? [tech] : [] });
    const progress = await getProgress();
    progress[id] = { target: stepper.get(), variant: 'normal', ok: 0, fails: 0 };
    await db.set('progress', progress);
    toast('Exercise added ✓');
    location.hash = '#workout';
  };
}
