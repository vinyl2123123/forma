// Главный файл приложения: переключение экранов, анкета первого запуска, профиль.
// Тексты интерфейса — на английском, комментарии — на русском.
import { db, askPersistentStorage, today } from './db.js';
import { nutritionScreen } from './nutrition.js';
import { byDay, streaks, activityHtml, bindActivity, demoWorkouts, dateKey, recoveryDays } from './activity.js';
import { view, tabbar, esc, plural, toast, countUp, stagger, fullscreen, icon, mascot, setSound } from './ui.js';
import { workoutHome, testScreen, exerciseScreen, addExerciseScreen, stopTimers, startMorning } from './workout.js';
import { MORNING } from './exercises.js';
import { getProgress, getTests, allExercises, buildPlan, getCheckin, FOCUS } from './program.js';
import { progressScreen, releasePhotos, compressImage } from './progress.js';
import { wrapScreen, readyWrap } from './wrap.js';
import { achievementsScreen, checkAndShow } from './achievements.js';
import * as rem from './reminders.js';
import { saveBackup, restoreBackup, backupDue } from './backup.js';

const blob = tabbar.querySelector('.tab-blob');
const TABS = ['today', 'workout', 'progress', 'nutrition', 'profile'];
const DEMO = new URLSearchParams(location.search).has('demo');

// ===== Справочники =====
const ACTIVITY = [
  { value: 1.2,   title: 'Mostly sitting',    note: 'desk job, little walking' },
  { value: 1.375, title: 'Lightly active',    note: 'walks, 1–3 workouts a week' },
  { value: 1.55,  title: 'Moderately active', note: '3–5 workouts a week' },
  { value: 1.725, title: 'Very active',       note: 'training almost daily or physical job' },
];
const GOALS = [
  { value: 'lose', title: 'Lose weight' },
  { value: 'keep', title: 'Stay fit' },
  { value: 'gain', title: 'Build muscle' },
];
const LEVELS = [
  { value: 'beginner',     title: 'Beginner',     note: 'rarely or never train' },
  { value: 'intermediate', title: 'Intermediate', note: 'train sometimes, 10+ push-ups' },
  { value: 'advanced',     title: 'Advanced',     note: 'train regularly' },
];
const SEX = [
  { value: 'm', title: 'Male' },
  { value: 'f', title: 'Female' },
];

const titleOf = (list, v) => list.find((x) => x.value === v)?.title ?? '—';

// Имя с большой буквы: «иван» → «Иван»
const displayName = (name) => { const n = (name || '').trim(); return n ? n[0].toUpperCase() + n.slice(1) : ''; };

// ===== Аватарка =====
let avatarUrl = null;
async function loadAvatar() {
  const a = await db.get('avatar');
  if (avatarUrl) URL.revokeObjectURL(avatarUrl);
  avatarUrl = a ? URL.createObjectURL(a) : null;
}
const avatarHtml = (name, cls = '') => `
  <div class="avatar ${cls}">${avatarUrl
    ? `<img src="${avatarUrl}" alt="">`
    : `<span>${esc(displayName(name)[0] ?? '?')}</span>`}</div>`;

// ===== Разделы анкеты =====
function choicesHtml(key, list, current, stack = false) {
  return `<div class="choices ${stack ? 'stack' : ''}">` + list.map((o) => `
    <button type="button" class="choice ${String(o.value) === String(current) ? 'selected' : ''}"
      data-key="${key}" data-value="${o.value}">
      ${o.title}${o.note ? `<small>${o.note}</small>` : ''}
    </button>`).join('') + '</div>';
}

const SECTIONS = [
  {
    title: 'About you',
    render: (p) => `
      <div class="field"><label for="f-name">What’s your name?</label>
        <input id="f-name" type="text" data-key="name" value="${esc(p.name)}" autocomplete="given-name" maxlength="40"></div>
      <div class="field"><div class="field-title">Sex</div>${choicesHtml('sex', SEX, p.sex)}</div>
      <div class="field"><label for="f-age">Age</label>
        <input id="f-age" type="number" inputmode="numeric" data-key="age" value="${p.age ?? ''}" min="12" max="100"></div>`,
    check: (p) => {
      if (!p.name?.trim()) return 'Enter your name';
      if (!p.sex) return 'Choose your sex';
      if (!(p.age >= 12 && p.age <= 100)) return 'Age must be 12–100';
    },
  },
  {
    title: 'Body',
    render: (p) => `
      <div class="row">
        <div class="field"><label for="f-height">Height, cm</label>
          <input id="f-height" type="number" inputmode="numeric" data-key="height" value="${p.height ?? ''}"></div>
        <div class="field"><label for="f-weight">Weight, kg</label>
          <input id="f-weight" type="number" inputmode="decimal" step="0.1" data-key="weight" value="${p.weight ?? ''}"></div>
      </div>`,
    check: (p) => {
      if (!(p.height >= 120 && p.height <= 230)) return 'Height must be 120–230 cm';
      if (!(p.weight >= 30 && p.weight <= 250)) return 'Weight must be 30–250 kg';
    },
  },
  {
    title: 'Activity',
    render: (p) => `
      <div class="field"><div class="field-title">How active is your everyday life?</div>
        ${choicesHtml('activity', ACTIVITY, p.activity, true)}</div>`,
    check: (p) => { if (!p.activity) return 'Pick one'; },
  },
  {
    title: 'Goal & level',
    render: (p) => `
      <div class="field"><div class="field-title">Goal</div>${choicesHtml('goal', GOALS, p.goal)}</div>
      <div class="field"><div class="field-title">Fitness level</div>${choicesHtml('level', LEVELS, p.level, true)}</div>`,
    check: (p) => {
      if (!p.goal) return 'Choose a goal';
      if (!p.level) return 'Choose your level';
    },
  },
];

// Привязка полей формы к объекту с данными
function bindForm(root, data, onChange) {
  root.addEventListener('input', (e) => {
    const key = e.target.dataset.key;
    if (!key) return;
    const v = e.target.value;
    data[key] = e.target.type === 'number' ? (v === '' ? undefined : Number(v.replace(',', '.'))) : v;
  });
  root.addEventListener('click', (e) => {
    const choice = e.target.closest('.choice');
    if (!choice) return;
    const { key, value } = choice.dataset;
    data[key] = key === 'activity' ? Number(value) : value;
    choice.parentElement.querySelectorAll('.choice').forEach((b) => b.classList.toggle('selected', b === choice));
    onChange?.();
  });
}

function showError(el, text) {
  el.textContent = text;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

// Сохранить профиль (и записать вес в историю, если он новый)
async function saveProfile(p) {
  p.name = p.name.trim();
  delete p.days; delete p.time; // расписания больше нет
  const old = await db.get('profile');
  await db.set('profile', { ...p, updatedAt: Date.now(), createdAt: p.createdAt ?? Date.now() });
  if (!old || old.weight !== p.weight) {
    await db.put('weights', { date: today(), weight: p.weight });
  }
}

// ===== Анкета первого запуска =====
function renderOnboarding() {
  tabbar.hidden = true;
  view.classList.add('no-tabbar');
  const data = {};
  let step = -1; // -1 = приветствие

  const draw = (dir = 'right') => {
    if (step === -1) {
      view.innerHTML = `
        <div class="welcome">
          ${mascot('hello', 'happy', 'm-xl')}
          <h1>Forma</h1>
          <p class="subtitle">Home workouts, no equipment —<br>whenever it suits you, no schedule.</p>
          <button class="btn big shine" id="next" style="margin-top:20px">Get started</button>
        </div>`;
      stagger(view.querySelector('.welcome'));
      view.querySelector('#next').onclick = () => { step = 0; draw(); };
      return;
    }
    const s = SECTIONS[step];
    view.innerHTML = `
      <div class="steps"><i style="width:${(step / SECTIONS.length) * 100}%"></i></div>
      <div class="slide-in-${dir}">
        <p class="label" style="margin:0">Step ${step + 1} of ${SECTIONS.length}</p>
        <h1 style="margin-bottom:22px">${s.title}</h1>
        <form id="form" novalidate>${s.render(data)}</form>
        <div class="error" id="err"></div>
        <button class="btn" id="next">${step === SECTIONS.length - 1 ? 'Done' : 'Next'}</button>
        <button class="btn secondary" id="back">Back</button>
      </div>`;
    // Полоска шагов плавно дорастает
    requestAnimationFrame(() => requestAnimationFrame(() => {
      view.querySelector('.steps i').style.width = `${((step + 1) / SECTIONS.length) * 100}%`;
    }));
    const form = view.querySelector('#form');
    bindForm(form, data, () => (view.querySelector('#err').textContent = ''));
    form.onsubmit = (e) => { e.preventDefault(); next(); };
    view.querySelector('#back').onclick = () => { step--; draw('left'); };
    view.querySelector('#next').onclick = next;
    window.scrollTo(0, 0);
  };

  const next = async () => {
    const err = SECTIONS[step].check(data);
    if (err) { showError(view.querySelector('#err'), err); return; }
    if (step < SECTIONS.length - 1) { step++; draw(); return; }
    await saveProfile(data);
    askPersistentStorage();
    location.hash = '#today';
    route();
  };

  draw();
}

// ===== Экраны =====
async function loadWorkouts() {
  return DEMO ? demoWorkouts() : db.all('workouts');
}

const screens = {
  async today(p) {
    const now = new Date();
    const allW = await loadWorkouts();
    const days = byDay(allW);
    const s = streaks(days);
    const trained = allW.filter((w) => !w.recovery).length;
    const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
    const month = now.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    const year = String(now.getFullYear()).slice(2);
    const R = 44, C = 2 * Math.PI * R;

    const [progress, tests, current, steps, needBackup, wrap] = await Promise.all([
      getProgress(), getTests(), db.get('current'), DEMO ? {} : rem.cachedSteps(), DEMO ? false : backupDue(), DEMO ? null : readyWrap()]);
    const stepsToday = steps[today()];
    const warmed = !DEMO && (await db.get('mWarm')) === today();  // утренняя зарядка сегодня
    const needTest = !Object.keys(progress).length;
    let cta;
    if (current) cta = { title: 'Resume workout', sub: 'you stopped halfway' };
    else if (needTest) cta = { title: 'Take the starting test', sub: '5 minutes to set your load' };
    else {
      const plan = buildPlan(p, progress, await allExercises(), DEMO ? [] : await db.all('workouts'), await getCheckin());
      cta = {
        title: s.doneToday ? 'Train again' : 'Train now',
        sub: `${FOCUS[plan.focus].name} focus · ${plan.items.length} exercises · ~${plan.minutes} min`,
      };
    }
    // Контрольный тест раз в 3 недели (или после 8 тренировок, если стартовый пропущен)
    const lastTest = tests.at(-1);
    const testDue = !needTest && !current && (lastTest
      ? Date.now() - new Date(lastTest.date + 'T12:00') > 21 * 864e5
      : (await db.all('workouts')).length >= 8);

    const mood = s.doneToday ? 'You trained today. Keep it up!'
      : s.current > 0 ? 'Train today to keep your streak alive.'
      : 'Any workout today starts a new streak.';

    view.innerHTML = `
      <header class="top">
        <a class="hello" href="#profile">
          ${avatarHtml(p.name)}
          <b class="grad-text">${esc(displayName(p.name))}</b>
        </a>
        <div class="date" aria-label="${weekday}, ${month} ${now.getDate()}">
          <small>${weekday}</small>
          <div class="date-main num">
            <span class="date-day"><i aria-hidden="true">${now.getDate()}</i><b class="grad-text">${now.getDate()}</b></span>
            <em>${month}’${year}</em>
          </div>
        </div>
      </header>

      <section class="card glass streak-card">
        <div class="streak">
          <div class="streak-left">
            <div class="label">${icon('fire', 'ic-xs')} Streak</div>
            <div class="streak-num grad-text num" id="streak">0</div>
            <div class="streak-text">${plural(s.current, 'day')} in a row</div>
          </div>
          ${mascot(s.current > 0 || s.doneToday ? 'streak' : s.total > 0 ? 'sad' : 'sleep', s.current > 0 ? 'proud' : 'sleepy', 'm-streak')}
        </div>
        <div class="week-row">
          <div class="ring sm">
            <svg viewBox="0 0 104 104">
              <circle class="track" cx="52" cy="52" r="${R}"/>
              <circle class="bar" cx="52" cy="52" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}" id="ring"/>
            </svg>
            <div class="ring-center"><b class="num">${s.last7}</b></div>
          </div>
          <p class="hint" style="margin:0"><b>${s.last7} of the last 7 days</b><br>${mood}</p>
        </div>
      </section>

      <button class="btn big shine cta" id="start">
        ${mascot('workout', 'idle', 'm-btn')}
        <span>${cta.title}<small>${cta.sub}</small></span>
      </button>
      ${warmed ? `<a class="note glass link" href="#morning">${icon('fire')}<span><b>Morning warm-up</b> done ✓</span></a>` : ''}
      ${wrap ? `<a class="note glass link" href="${wrap.href}">${icon('party')}<span><b>${wrap.title}!</b> ${esc(wrap.sub)} ›</span></a>` : ''}
      ${testDue ? `<a class="note glass link" href="#test/control">${icon('target')}<span><b>Check-up time.</b> See how much stronger you got ›</span></a>` : ''}
      ${needBackup ? `<a class="note glass link" href="#profile/backup">${icon('save')}<span><b>Backup time.</b> Save a copy of your data ›</span></a>` : ''}

      <section class="card glass activity" style="margin-top:14px">
        ${activityHtml()}
      </section>

      <section class="stats">
        <div class="stat glass"><b class="num">${trained}</b><span>${plural(trained, 'workout')}</span></div>
        <div class="stat glass"><b class="num">${s.best}</b><span>best streak</span></div>
        ${stepsToday != null
          ? `<div class="stat glass"><b class="num" id="steps">${fmtSteps(stepsToday)}</b><span>steps today</span></div>`
          : `<div class="stat glass"><b class="num">${s.last7}</b><span>last 7 days</span></div>`}
      </section>
      ${DEMO ? '<p class="hint" style="text-align:center">Showing sample data (address with ?demo)</p>' : ''}`;

    stagger();
    bindActivity(view.querySelector('.activity'), days, steps, p.createdAt ? dateKey(new Date(p.createdAt)) : null, recoveryDays(allW));
    // Свежие шаги с сервера: если изменились — обновляем цифру
    if (!DEMO) rem.pullSteps().then((fresh) => {
      const n = fresh?.[today()];
      const el = view.querySelector('#steps');
      if (n != null && el) el.textContent = fmtSteps(n);
      else if (n != null && stepsToday == null && location.hash.replace('#', '') in { '': 1, today: 1 }) route();
    });
    countUp(view.querySelector('#streak'), s.current);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const ring = view.querySelector('#ring');
      if (ring) ring.style.strokeDashoffset = C * (1 - s.last7 / 7);
    }));
    view.querySelector('#start').onclick = () => { location.hash = '#workout'; };
  },

  workout: (p) => workoutHome(p),
  test: (p, arg) => testScreen(p, arg),
  ex: (p, arg) => exerciseScreen(p, arg),
  addex: () => addExerciseScreen(),

  progress: (p, arg) => progressScreen(p, arg),
  wrap: (p, arg) => wrapScreen(p, arg),
  achv: () => achievementsScreen(),

  nutrition: (p) => nutritionScreen(p),

  // Сюда ведёт утреннее уведомление «вес + фото»
  async morning(p) {
    const m = await rem.morningState();
    const done = m.weight != null && m.photos > 0;
    const warmed = (await db.get('mWarm')) === today();
    const warmMin = Math.round(MORNING.reduce((n, x) => n + x.sec, 0) / 60);
    view.innerHTML = `
      <div class="wbody remind morning">
        ${mascot(done ? 'celebrate' : 'selfie', 'happy', 'm-xl')}
        <h1 class="center">${done ? 'All set for today' : 'Good morning'}</h1>
        <section class="card glass mo-card">
          <div class="mo-row"><span class="plan-ic">${icon('fire')}</span><b>Warm-up · ${warmMin} min</b>
            ${warmed ? '<span class="mo-ok">done ✓</span>' : ''}</div>
          <button class="btn ${warmed ? 'secondary' : 'shine'}" id="mo-warm">${warmed ? 'Again' : 'Start warm-up'}</button>
        </section>
        <section class="card glass mo-card">
          <div class="mo-row"><span class="plan-ic">${icon('scale')}</span><b>Weight</b>
            ${m.weight != null ? `<span class="mo-ok num">${Math.round(m.weight * 10) / 10} kg ✓</span>` : ''}</div>
          <div class="row mo-weight">
            <input type="number" inputmode="decimal" step="0.1" id="mo-w" placeholder="${Math.round((m.weight ?? p.weight ?? 60) * 10) / 10}" aria-label="Weight, kg">
            <button class="btn ${m.weight != null ? 'secondary' : ''}" id="mo-save">${m.weight != null ? 'Update' : 'Save'}</button>
          </div>
        </section>
        <section class="card glass mo-card">
          <div class="mo-row"><span class="plan-ic">${icon('camera')}</span><b>Photo</b>
            ${m.photos ? `<span class="mo-ok">${m.photos} today ✓</span>` : ''}</div>
          <label class="btn ${m.photos ? 'secondary' : 'shine'}">${icon('camera')} ${m.photos ? 'Add another' : 'Take photo'}
            <input type="file" accept="image/*" capture="user" id="mo-ph" hidden></label>
        </section>
        ${done ? '<button class="btn big" id="home">Back to Today</button>' : `
        <div class="row">
          <button class="btn secondary" data-h="1">In 1 hour</button>
          <button class="btn secondary" data-h="2">In 2 hours</button>
        </div>`}
      </div>`;
    stagger(view.querySelector('.wbody'));
    const again = () => screens.morning(p);
    view.querySelector('#mo-warm').onclick = () => startMorning();
    view.querySelector('#mo-save').onclick = async () => {
      const v = Number(String(view.querySelector('#mo-w').value).replace(',', '.'));
      if (!(v >= 25 && v <= 300)) { toast('Enter your weight in kg'); return; }
      await db.put('weights', { date: today(), weight: v });
      await db.set('profile', { ...p, weight: v, updatedAt: Date.now() });
      toast('Weight saved ✓');
      await rem.morningCheck();
      again();
    };
    view.querySelector('#mo-ph').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      toast('Saving photo…');
      try {
        const { blob, w, h } = await compressImage(file);
        const ws = (await db.all('weights')).sort((a, b) => a.date.localeCompare(b.date));
        await db.put('photos', { date: today(), blob, w, h, weight: ws.at(-1)?.weight ?? p.weight, createdAt: Date.now() });
        toast('Photo saved ✓');
        await rem.morningCheck();
        again();
      } catch { toast('Couldn’t save the photo'); }
    };
    view.querySelector('#home')?.addEventListener('click', () => { location.hash = '#today'; });
    view.querySelectorAll('[data-h]').forEach((b) => (b.onclick = async () => {
      const h = Number(b.dataset.h);
      const at = new Date(Date.now() + h * 3600e3).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      try { await rem.morningSnooze(h); toast(`See you at ${at}`); location.hash = '#today'; }
      catch { toast('No connection. Try again'); }
    }));
  },

  // Сюда ведёт уведомление «Потренируемся?»
  async remind() {
    const s = streaks(byDay(await db.all('workouts')));
    if (s.doneToday) {
      view.innerHTML = `
        <div class="wbody remind">
          ${mascot('celebrate', 'happy', 'm-xl')}
          <h1 class="center">Done for today</h1>
          <p class="subtitle center">${s.current > 1 ? `${s.current} days in a row` : 'See you tomorrow'}</p>
          <button class="btn big" id="home">Back to Today</button>
        </div>`;
      view.querySelector('#home').onclick = () => { location.hash = '#today'; };
      return;
    }
    view.innerHTML = `
      <div class="wbody remind">
        ${mascot('reminder', 'happy', 'm-xl')}
        <h1 class="center">Time to train?</h1>
        <p class="subtitle center">${s.current > 0 ? `Keep your ${s.current}-day streak alive` : 'A short one is enough'}</p>
        <button class="btn big shine" id="go">Start workout</button>
        <div class="row">
          <button class="btn secondary" data-h="1">In 1 hour</button>
          <button class="btn secondary" data-h="2">In 2 hours</button>
        </div>
        <button class="btn danger" id="skip">Not today</button>
      </div>`;
    view.querySelector('#go').onclick = () => { location.hash = '#workout'; };
    const after = async (job, text) => {
      try { await job(); toast(text); location.hash = '#today'; }
      catch { toast('No connection. Try again'); }
    };
    view.querySelectorAll('[data-h]').forEach((b) => (b.onclick = () => {
      const h = Number(b.dataset.h);
      const at = new Date(Date.now() + h * 3600e3).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      after(() => rem.snooze(h), `See you at ${at}`);
    }));
    view.querySelector('#skip').onclick = () => after(rem.skipToday, 'Okay, rest today');
  },

  async profile(p, arg) {
    const hasAvatar = !!avatarUrl;
    view.innerHTML = `
      <div class="profile-head">
        <label class="avatar-edit" aria-label="Change photo">
          ${avatarHtml(p.name, 'xl')}
          <span class="cam glass">${icon('camera')}</span>
          <input type="file" accept="image/*" id="av-input" hidden>
        </label>
        <h1 style="margin:10px 0 0">${esc(displayName(p.name))}</h1>
        ${hasAvatar ? '<button class="link-btn" id="av-del">Remove photo</button>' : ''}
      </div>
      <div class="list glass">
        <div class="list-row"><span>Sex</span><span class="v">${titleOf(SEX, p.sex)}</span></div>
        <div class="list-row"><span>Age</span><span class="v">${p.age}</span></div>
        <div class="list-row"><span>Height</span><span class="v">${p.height} cm</span></div>
        <div class="list-row"><span>Weight</span><span class="v">${p.weight} kg</span></div>
        <div class="list-row"><span>Activity</span><span class="v">${titleOf(ACTIVITY, p.activity)}</span></div>
        <div class="list-row"><span>Goal</span><span class="v">${titleOf(GOALS, p.goal)}</span></div>
        <div class="list-row"><span>Level</span><span class="v">${titleOf(LEVELS, p.level)}</span></div>
      </div>
      <button class="btn secondary" id="edit">Edit profile</button>
      ${await settingsHtml()}
      <div>
        <button class="btn danger" id="reset">Delete all data</button>
        <p class="hint" style="text-align:center">Version 0.9</p>
      </div>`;
    stagger();
    view.querySelector('#edit').onclick = () => renderEditProfile(p);
    bindSettings();
    // #profile/backup — сразу к нужному разделу (после того как route прокрутит наверх)
    if (arg) setTimeout(() => view.querySelector(`#${arg}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350);
    view.querySelector('#av-input').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const { blob: img } = await compressImage(file, 400, true);
        await db.set('avatar', img);
        await loadAvatar();
        toast('Photo updated ✓');
        route();
      } catch { toast('Couldn’t use this photo'); }
    };
    view.querySelector('#av-del')?.addEventListener('click', async () => {
      await db.set('avatar', null);
      await loadAvatar();
      route();
    });
    view.querySelector('#reset').onclick = async () => {
      if (!confirm('Delete your profile and all records? This can’t be undone.')) return;
      for (const st of ['kv', 'workouts', 'weights', 'photos', 'exercises']) await db.clear(st);
      await loadAvatar();
      location.hash = '';
      route();
    };
  },
};

// ===== Напоминания, шаги, резервная копия =====
const fmtSteps = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString('en-US'));
const hh = (h) => `${String(h % 24).padStart(2, '0')}:00`;
const hourOptions = (from, to, cur) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  .map((h) => `<option value="${h}" ${h === cur ? 'selected' : ''}>${hh(h)}</option>`).join('');

async function settingsHtml() {
  const s = await rem.getSettings();
  const link = await rem.shortcutUrl();
  const wake = await rem.wakeUrl();
  const wdata = await rem.widgetUrl();
  const sound = (await db.get('sound')) !== false;
  const steps = await rem.cachedSteps();
  const last = await db.get('lastBackup');
  const lastText = last ? new Date(last).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Never';
  return `
    <h2 id="sound">Workout</h2>
    <section class="card glass set-card">
      <div class="rm-head">
        ${icon('bell')}
        <div class="rm-title"><b>Sounds</b><small>3-2-1 countdown, mixes with your music</small></div>
        <label class="switch" aria-label="Workout sounds"><input type="checkbox" id="snd-on" ${sound ? 'checked' : ''}><i></i></label>
      </div>
    </section>

    <h2 id="reminders">Reminders</h2>
    <section class="card glass set-card">
      <div class="rm-head">
        ${mascot('reminder', 'still', 'm-sm')}
        <div class="rm-title"><b>Time to train?</b><small id="rm-status"></small></div>
        <label class="switch" aria-label="Reminders"><input type="checkbox" id="rm-on" ${s.on ? 'checked' : ''}><i></i></label>
      </div>
      <div class="field"><label for="rm-url">Server</label>
        <input id="rm-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false"
          placeholder="https://….workers.dev" value="${esc(s.url)}"></div>
      <div class="row">
        <div class="field"><label for="rm-from">From</label><select id="rm-from">${hourOptions(6, 22, s.from)}</select></div>
        <div class="field"><label for="rm-to">Until</label><select id="rm-to">${hourOptions(7, 24, s.to)}</select></div>
      </div>
      <div class="field"><div class="field-title">Repeat every</div>
        <div class="choices" id="rm-every">${[1, 2, 3].map((h) => `<button type="button" class="choice ${s.every === h ? 'selected' : ''}" data-h="${h}">${h} h</button>`).join('')}</div>
      </div>
      <button class="btn secondary" id="rm-test" ${s.on ? '' : 'disabled'}>${icon('bell')} Send a test</button>
    </section>
    <section class="card glass set-card">
      <div class="rm-head">
        ${icon('scale')}
        <div class="rm-title"><b>Weight & photo</b><small id="mo-status"></small></div>
        <label class="switch" aria-label="Morning reminder"><input type="checkbox" id="mo-on" ${s.mOn ? 'checked' : ''}><i></i></label>
      </div>
      <div class="row">
        <div class="field"><label for="mo-h">Every day at</label><select id="mo-h">${Array.from({ length: 9 }, (_, i) => i + 4)
          .map((h) => `<option value="${h}" ${h === Math.floor(s.mAt / 60) ? 'selected' : ''}>${String(h).padStart(2, '0')}</option>`).join('')}</select></div>
        <div class="field"><label for="mo-m">Minutes</label><select id="mo-m">${[0, 15, 30, 45]
          .map((m) => `<option value="${m}" ${m === s.mAt % 60 ? 'selected' : ''}>:${String(m).padStart(2, '0')}</option>`).join('')}</select></div>
      </div>
      ${wake ? `<div class="copy-box"><code id="wk-link">${esc(wake)}</code><button class="btn secondary" id="wk-copy">Copy link for the alarm</button></div>` : ''}
    </section>

    ${link ? `
    <h2 id="health">Steps from Health</h2>
    <section class="card glass set-card">
      <div class="set-row"><span>Steps today</span><b class="num">${steps[today()] != null ? fmtSteps(steps[today()]) : '—'}</b></div>
      <div class="copy-box"><code id="st-link">${esc(link)}</code><button class="btn secondary" id="st-copy">Copy link for Shortcuts</button></div>
    </section>` : ''}

    ${wdata ? `
    <h2 id="widget">Home Screen widget</h2>
    <section class="card glass set-card">
      <div class="set-row"><span>Streak, steps and weight</span><b>Scriptable</b></div>
      <button class="btn secondary" id="wg-copy">Copy widget script</button>
    </section>` : ''}

    <h2 id="backup">Backup</h2>
    <section class="card glass set-card">
      <div class="set-row"><span>Last backup</span><b>${lastText}</b></div>
      <button class="btn" id="bk-save">Save backup</button>
      <label class="btn secondary">Restore from file<input type="file" accept=".json,application/json" id="bk-file" hidden></label>
    </section>`;
}

function bindSettings() {
  const $ = (sel) => view.querySelector(sel);
  const status = $('#rm-status'), onBox = $('#rm-on'), test = $('#rm-test');
  const showStatus = async () => {
    const s = await rem.getSettings();
    status.textContent = !rem.standalone() && /iPhone|iPad/.test(navigator.userAgent) ? 'Open Forma from the Home Screen'
      : s.on ? `every ${s.every} h · ${hh(s.from)}–${hh(s.to)}` : 'Off';
    test.disabled = !s.on;
  };
  showStatus();

  // Утреннее «вес + фото»
  const moOn = $('#mo-on'), moStatus = $('#mo-status');
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const showMo = async () => { const s = await rem.getSettings(); moStatus.textContent = s.mOn ? `every day at ${hm(s.mAt)}` : 'Off'; };
  showMo();
  const moTime = async () => {
    const s = await rem.saveSettings({ mAt: Number($('#mo-h').value) * 60 + Number($('#mo-m').value) });
    showMo();
    if (s.mOn) rem.sync().catch(() => toast('Server didn’t answer'));
  };
  $('#mo-h').onchange = moTime;
  $('#mo-m').onchange = moTime;
  moOn.onchange = async () => {
    moOn.disabled = true;
    try {
      if (moOn.checked) { await rem.enable('mOn'); toast('Morning reminder on ✓'); }
      else { await rem.disable('mOn'); toast('Morning reminder off'); }
    } catch (err) {
      moOn.checked = false;
      await rem.saveSettings({ mOn: false });
      toast(err.message === 'Failed to fetch' ? 'Server didn’t answer' : err.message);
    }
    moOn.disabled = false;
    showMo();
  };
  // Изменили часы — сохраняем и, если включено, сообщаем серверу
  const change = async (patch) => {
    const s = await rem.saveSettings(patch);
    showStatus();
    if (s.on) rem.sync().catch(() => toast('Server didn’t answer'));
  };
  $('#rm-url').onchange = async (e) => {
    await rem.saveSettings({ url: e.target.value.trim() });
    route(); // появится блок с шагами
  };
  $('#rm-from').onchange = (e) => {
    const from = Number(e.target.value), to = Number($('#rm-to').value);
    change({ from, to: Math.max(to, from + 1) });
    if (to <= from) $('#rm-to').value = from + 1;
  };
  $('#rm-to').onchange = (e) => {
    const to = Number(e.target.value), from = Number($('#rm-from').value);
    change({ to, from: Math.min(from, to - 1) });
    if (from >= to) $('#rm-from').value = to - 1;
  };
  $('#rm-every').onclick = (e) => {
    const b = e.target.closest('.choice');
    if (!b) return;
    view.querySelectorAll('#rm-every .choice').forEach((x) => x.classList.toggle('selected', x === b));
    change({ every: Number(b.dataset.h) });
  };
  onBox.onchange = async () => {
    onBox.disabled = true;
    try {
      if (onBox.checked) { await rem.enable(); toast('Reminders on ✓'); }
      else { await rem.disable(); toast('Reminders off'); }
    } catch (err) {
      onBox.checked = false;
      await rem.saveSettings({ on: false });
      toast(err.message === 'Failed to fetch' ? 'Server didn’t answer' : err.message);
    }
    onBox.disabled = false;
    showStatus();
  };
  test.onclick = async () => {
    test.disabled = true;
    try { await rem.sendTest(); toast('Sent! Check your notifications'); }
    catch { toast('Couldn’t send. Turn reminders off and on'); }
    test.disabled = false;
  };

  $('#wg-copy')?.addEventListener('click', async () => {
    const { widgetScript } = await import('./widget.js');
    try { await navigator.clipboard.writeText(widgetScript(await rem.widgetUrl())); toast('Script copied ✓'); }
    catch { toast('Couldn’t copy — try again'); }
  });
  $('#snd-on').onchange = async (e) => { setSound(e.target.checked); await db.set('sound', e.target.checked); };
  $('#wk-copy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#wk-link').textContent); toast('Copied ✓'); }
    catch { getSelection().selectAllChildren($('#wk-link')); toast('Select and copy the link'); }
  });
  $('#st-copy')?.addEventListener('click', async () => {
    const text = $('#st-link').textContent;
    try { await navigator.clipboard.writeText(text); toast('Copied ✓'); }
    catch { getSelection().selectAllChildren($('#st-link')); toast('Select and copy the link'); }
  });

  $('#bk-save').onclick = async (e) => {
    e.target.disabled = true;
    try { if (await saveBackup()) { toast('Backup saved ✓'); route(); } }
    catch { toast('Couldn’t save the backup'); }
    e.target.disabled = false;
  };
  $('#bk-file').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !confirm('Replace everything on this phone with the data from this file?')) return;
    try {
      await restoreBackup(file);
      await loadAvatar();
      toast('Restored ✓');
      location.hash = '#today';
      route();
    } catch (err) { toast(err.message.startsWith('This') ? err.message : 'Couldn’t read this file'); }
  };
}

// Редактирование профиля: все разделы анкеты на одной странице
function renderEditProfile(profile) {
  const data = structuredClone(profile);
  view.innerHTML = `
    <h1>Edit profile</h1>
    <form id="form" novalidate>
      ${SECTIONS.map((s) => `<h2>${s.title}</h2>${s.render(data)}`).join('')}
    </form>
    <div class="error" id="err"></div>
    <div>
      <button class="btn" id="save">Save</button>
      <button class="btn secondary" id="cancel">Cancel</button>
    </div>`;
  stagger();
  const form = view.querySelector('#form');
  bindForm(form, data, () => (view.querySelector('#err').textContent = ''));
  form.onsubmit = (e) => e.preventDefault();
  view.querySelector('#cancel').onclick = () => route();
  view.querySelector('#save').onclick = async () => {
    for (const s of SECTIONS) {
      const err = s.check(data);
      if (err) { showError(view.querySelector('#err'), err); return; }
    }
    await saveProfile(data);
    toast('Saved ✓');
    route();
  };
  window.scrollTo(0, 0);
}

// ===== Переключение экранов =====
// Workout помнит, докуда пролистали: открыл упражнение, вернулся — на том же месте
let lastScreen = null, workoutY = 0;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
// Запоминаем место постоянно, пока открыт Workout (на iPhone к моменту смены экрана прокрутка может уже сброситься)
window.addEventListener('scroll', () => {
  if (lastScreen === 'workout' && location.hash.slice(1).split('/')[0] === 'workout') workoutY = window.scrollY;
}, { passive: true });
async function route() {
  const profile = await db.get('profile');
  if (!profile) return renderOnboarding();

  stopTimers();
  releasePhotos();
  const [name, arg] = location.hash.slice(1).split('/');
  const screen = screens[name] ? name : 'today';
  const back = screen === 'workout' && ['ex', 'addex'].includes(lastScreen);
  lastScreen = screen;
  const tab = TABS.includes(screen) ? screen : ['remind', 'morning'].includes(screen) ? 'today' : ['wrap', 'achv'].includes(screen) ? 'progress' : 'workout';
  fullscreen(false);
  tabbar.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  blob.style.transform = `translateX(${TABS.indexOf(tab) * 100}%)`;

  await screens[screen](profile, arg);
  view.classList.remove('swiping');
  view.style.transition = view.style.transform = view.style.opacity = '';  // после смахивания назад
  window.scrollTo(0, back ? workoutY : 0);
  if (back) requestAnimationFrame(() => window.scrollTo(0, workoutY));
  requestAnimationFrame(() => document.querySelector('.swipe-under')?.remove());
  // Новые достижения (вес, фото, еда и т.д.) — показываем при переходе между экранах, но не посреди тренировки
  if (!DEMO && !(screen === 'workout' && (await db.get('current')))) checkAndShow().catch(() => {});
}

// Снимок прошлого экрана: при смахивании назад он уже лежит под текущим, как на iPhone
let snap = null;
window.addEventListener('hashchange', (e) => {
  // Приложение иногда само «перерисовывает» экран без смены адреса (конец зарядки) — тогда старого адреса нет
  try {
    if (e.oldURL && e.oldURL !== e.newURL) {
      const old = new URL(e.oldURL).hash || '#today';
      snap = { hash: old, node: view.cloneNode(true), y: old.slice(1).split('/')[0] === 'workout' ? workoutY : window.scrollY };
    }
  } catch { snap = null; }
  route();
});

// Смахнуть вправо — назад (на экранах со стрелкой «‹», например упражнение)
{
  let sx = 0, sy = 0, dx = 0, lastX = 0, lastT = 0, speed = 0, on = false, drag = false, under = null;
  const SKIP = 'input, textarea, select, canvas, button, .stepper, .ht-steps, [data-noswipe]';
  const scrollsX = (el) => {
    for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    return false;
  };
  const backLink = () => view.querySelector('a.back');
  // Слой снизу: копия прошлого экрана на том же месте прокрутки
  const makeUnder = () => {
    document.querySelector('.swipe-under')?.remove();
    under = document.createElement('div');
    under.className = 'swipe-under';
    const href = backLink()?.getAttribute('href');
    if (snap && snap.hash === href) {
      const n = snap.node.cloneNode(true);
      n.removeAttribute('style');
      n.style.transform = `translateY(${-snap.y}px)`;
      under.appendChild(n);
    }
    under.appendChild(Object.assign(document.createElement('i'), { className: 'swipe-dim' }));
    document.body.appendChild(under);
  };
  const paint = (x, anim) => {
    const k = Math.min(x / innerWidth, 1);
    const t = anim ? `transform ${anim}s cubic-bezier(.2,.8,.2,1)` : 'none';
    view.style.transition = t;
    view.style.transform = `translateX(${x}px)`;
    if (under) {
      under.style.transition = t;
      under.style.transform = `translateX(${(k - 1) * 30}%)`;
      const dim = under.querySelector('.swipe-dim');
      dim.style.transition = anim ? `opacity ${anim}s` : 'none';
      dim.style.opacity = String(1 - k);
    }
  };
  const cancel = () => {
    paint(0, .25);
    setTimeout(() => {
      if (drag) return;
      view.classList.remove('swiping'); view.style.transition = view.style.transform = '';
      under?.remove(); under = null;
    }, 260);
  };
  document.addEventListener('touchstart', (e) => {
    on = drag = false; dx = 0; speed = 0;
    if (e.touches.length !== 1 || !backLink() || e.target.closest(SKIP) || scrollsX(e.target)) return;
    sx = lastX = e.touches[0].clientX; sy = e.touches[0].clientY; lastT = e.timeStamp; on = true;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!on) return;
    const cx = e.touches[0].clientX;
    const x = cx - sx, y = e.touches[0].clientY - sy;
    if (!drag) {
      if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) { on = false; return; }  // листает вверх-вниз
      if (x < -6) { on = false; return; }                                          // влево — не наш жест
      if (x > 12 && x > Math.abs(y) * 1.5) { drag = true; view.classList.add('swiping'); makeUnder(); } else return;
    }
    const dt = e.timeStamp - lastT;
    if (dt > 0) speed = 0.7 * speed + 0.3 * ((cx - lastX) / dt);
    lastX = cx; lastT = e.timeStamp;
    dx = Math.max(0, x);  // левее начального места экран не уходит
    paint(dx);
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!on || !drag) { on = false; return; }
    on = drag = false;
    const back = backLink();
    // Дотянул дальше трети или быстро смахнул вправо — уходим назад; иначе экран возвращается
    if (back && (dx > innerWidth * .35 || (speed > .45 && dx > 30))) {
      paint(innerWidth, .22);
      setTimeout(() => back.click(), 220);  // route() отрисует прошлый экран и уберёт слой
    } else cancel();
  });
  document.addEventListener('touchcancel', () => { if (drag) { on = drag = false; cancel(); } on = false; });
}

db.get('sound').then((v) => setSound(v !== false));
loadAvatar().then(route);

// Включаем офлайн-режим
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    // Вернулись в приложение — проверить, нет ли новой версии (с телефона приложение часто не перезапускается, а просто разворачивается)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch((e) => console.warn('Service worker failed to start', e));
  // Новая версия встала — один раз перезагружаемся, чтобы сразу показать её
  const hadSW = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadSW && !reloaded) { reloaded = true; location.reload(); }
  });
  // Нажали на уведомление, когда приложение уже открыто
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.go) location.hash = e.data.go; });
}
