// «Мозг» тренировок: стартовые нагрузки, выбор упражнений, прогрессия.
//
// Для каждого упражнения хранится запись (kv 'progress'):
//   { target: повторов или секунд в подходе, variant: 'easy'|'normal'|'hard',
//     ok: сколько тренировок подряд все подходы выполнены,
//     fails: сколько раз подряд не выполнены, lastDone: дата последнего раза }
import { db, today } from './db.js';
import { LIBRARY } from './exercises.js';

const DAY = 864e5;
const round5 = (x, min) => Math.max(min, Math.round(x / 5) * 5);
const atLeast = (x, min) => Math.max(min, Math.round(x));

// Все упражнения: встроенные + свои
export async function allExercises() {
  const custom = await db.all('exercises');
  return [...LIBRARY, ...custom.map((c) => ({ ...c, custom: true }))];
}
export async function getProgress() { return (await db.get('progress')) ?? {}; }
export async function getTests() { return (await db.get('tests')) ?? []; }

// Если тест пропущен — примерные результаты по уровню подготовки
const LEVEL_GUESS = {
  beginner:     { pushup: 8,  pushupKnees: true,  squat: 20, plank: 30, crunch: 15 },
  intermediate: { pushup: 15, pushupKnees: false, squat: 35, plank: 60, crunch: 25 },
  advanced:     { pushup: 30, pushupKnees: false, squat: 50, plank: 90, crunch: 40 },
};
export const guessResults = (level) => ({ ...LEVEL_GUESS[level ?? 'beginner'] });

// Стартовые нагрузки ≈ 60 % от максимума в тесте; остальные упражнения считаем от похожих
export function initialTargets(r, level) {
  const push = r.pushupKnees ? r.pushup * .5 : r.pushup; // «силу рук» в обычных отжиманиях
  const cardio = { beginner: [20, 20], intermediate: [30, 30], advanced: [40, 40] }[level ?? 'beginner'];
  const t = {
    pushup:    [atLeast(r.pushup * .6, 3), r.pushupKnees ? 'easy' : 'normal'],
    dip:       [atLeast(push * .7, 4), push < 8 ? 'easy' : 'normal'],
    squat:     [atLeast(r.squat * .6, 5)],
    lunge:     [atLeast(r.squat * .3, 4)],
    bridge:    [atLeast(r.squat * .6, 8)],
    calf:      [atLeast(r.squat * .8, 10)],
    plank:     [round5(r.plank * .6, 15)],
    sideplank: [round5(r.plank * .4, 10)],
    crunch:    [atLeast(r.crunch * .6, 6)],
    legraise:  [atLeast(r.crunch * .4, 5)],
    superman:  [atLeast(r.crunch * .5, 6)],
    burpee:    [Math.min(12, atLeast(push * .3, 3)), push < 6 ? 'easy' : 'normal'],
    jack:      [cardio[0]],
    climber:   [cardio[1]],
  };
  const out = {};
  for (const [id, [target, variant = 'normal']] of Object.entries(t)) out[id] = { target, variant, ok: 0, fails: 0 };
  return out;
}

// Контрольный тест: если стали сильнее, поднимаем цель (но никогда не снижаем)
export function applyControlTest(progress, r) {
  const fresh = initialTargets(r);
  const changes = [];
  for (const id of ['pushup', 'squat', 'plank', 'crunch']) {
    const p = progress[id];
    if (!p || fresh[id].variant !== p.variant) continue;
    if (fresh[id].target > p.target) {
      changes.push({ id, from: p.target, to: fresh[id].target });
      p.target = fresh[id].target;
      p.ok = 0; p.fails = 0;
    }
  }
  return changes;
}

// ===== Какую тренировку дать сегодня =====
// Каждый день всё тело, но с акцентом по кругу: руки → ноги → пресс и спина.
// Акцентная часть идёт первой и получает больше подходов и упражнений.
// Длина тренировки подбирается под выбранное время (20 / 40 / 60 минут).
export const FOCUS = {
  arms: { name: 'Arms', groups: ['push'] },
  legs: { name: 'Legs', groups: ['legs'] },
  core: { name: 'Core & back', groups: ['core', 'back'] },
};
const FOCUS_ORDER = ['arms', 'legs', 'core'];
// Что болит → какие группы упражнений беречь
export const SORE = { arms: ['push'], legs: ['legs'], core: ['core'], back: ['back'] };
export const FEEL = ['great', 'ok', 'tired', 'sore'];
export const MINUTES = [20, 40, 60];

const BASE_SETS = { beginner: 3, intermediate: 3, advanced: 4 };
const REST = { lose: 30, keep: 45, gain: 60 }; // отдых между подходами, сек
const GROUP_ORDER = ['push', 'legs', 'core', 'back', 'cardio'];

// Какой акцент сегодня: следующий после прошлой тренировки (пропуская то, что болит)
// Выбор перед тренировкой: время запоминается насовсем, самочувствие и акцент — только на сегодня
export async function getCheckin() {
  const c = (await db.get('checkin')) ?? {};
  const fresh = c.date === today();
  return { minutes: c.minutes ?? 40, feel: fresh ? c.feel : 'ok', sore: fresh ? c.sore ?? [] : [], focus: fresh ? c.focus : undefined };
}
export const saveCheckin = (c) => db.set('checkin', { ...c, date: today() });

export function nextFocus(workouts, soreGroups = []) {
  const last = [...workouts].filter((w) => w.focus).sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0)).at(-1);
  let i = last ? FOCUS_ORDER.indexOf(last.focus) + 1 : 0;
  for (let k = 0; k < FOCUS_ORDER.length; k++) {
    const f = FOCUS_ORDER[(i + k) % FOCUS_ORDER.length];
    if (!FOCUS[f].groups.every((g) => soreGroups.includes(g))) return f;
  }
  return FOCUS_ORDER[i % FOCUS_ORDER.length];
}

// opts: { minutes, feel, sore: ['arms', 'legs', …], focus }
export function buildPlan(profile, progress, exercises, workouts, opts = {}) {
  const minutes = MINUTES.includes(opts.minutes) ? opts.minutes : 40;
  const feel = FEEL.includes(opts.feel) ? opts.feel : 'ok';
  const soreGroups = feel === 'sore' ? GROUP_ORDER : (opts.sore ?? []).flatMap((k) => SORE[k] ?? []);
  const focus = FOCUS[opts.focus] ? opts.focus : nextFocus(workouts, soreGroups);
  const focusGroups = FOCUS[focus].groups;

  let base = BASE_SETS[profile.level ?? 'beginner'] ?? 3;
  if (feel === 'tired' || feel === 'sore') base -= 1;
  const rest = (REST[profile.goal] ?? 45) + (feel === 'tired' || feel === 'sore' ? 15 : 0);
  const budget = minutes * 60;
  const limits = {
    sets: (g) => soreGroups.includes(g) ? 2 : focusGroups.includes(g) ? (feel === 'great' ? 6 : 5) : 4,
    count: (g) => soreGroups.includes(g) ? 1 : focusGroups.includes(g) ? 4 : 2,
  };

  const make = (ex, sets) => {
    const p = progress[ex.id] ?? { target: ex.type === 'time' ? 20 : 8, variant: 'normal' };
    return {
      id: ex.id, name: ex.name, icon: ex.icon ?? 'star', type: ex.type, perSide: !!ex.perSide, group: ex.group,
      variant: p.variant, variantName: ex.variants?.[p.variant] ?? '',
      target: p.target, sets,
    };
  };
  const setsFor = (g) => Math.max(1, Math.min(limits.sets(g), soreGroups.includes(g) ? 2 : base + (focusGroups.includes(g) ? 1 : 0)));
  // В группе сначала то, что делали давнее всего (новые — в первую очередь)
  const pools = {};
  for (const g of GROUP_ORDER) {
    pools[g] = exercises.filter((e) => e.group === g)
      .sort((a, b) => (progress[a.id]?.lastDone ?? '').localeCompare(progress[b.id]?.lastDone ?? ''));
  }
  const order = [...focusGroups, ...GROUP_ORDER.filter((g) => !focusGroups.includes(g))];
  const items = [];
  const time = () => estimateMinutes(items, rest, true);
  const fits = (it) => { items.push(it); const ok = time() <= budget; if (!ok) items.pop(); return ok; };

  // Круг 1: по одному упражнению из каждой группы, акцент первым
  for (const g of order) if (pools[g].length) fits(make(pools[g].shift(), setsFor(g)));
  // Дальше добавляем упражнения: акцент чаще остальных
  let added = true;
  while (added) {
    added = false;
    for (const g of [...focusGroups, ...focusGroups, ...order]) {
      const n = items.filter((it) => it.group === g).length;
      if (!pools[g].length || n >= limits.count(g)) continue;
      if (fits(make(pools[g][0], setsFor(g)))) { pools[g].shift(); added = true; }
    }
  }
  // Время ещё осталось — добавляем подходы (сначала акцентным упражнениям)
  added = true;
  while (added) {
    added = false;
    for (const it of [...items].sort((a, b) => focusGroups.includes(b.group) - focusGroups.includes(a.group))) {
      if (it.sets >= limits.sets(it.group)) continue;
      it.sets++;
      if (time() <= budget) added = true; else it.sets--;
    }
  }
  // Порядок: акцент → остальные → кардио в конце
  const rank = (g) => focusGroups.includes(g) ? 0 : g === 'cardio' ? 2 : 1;
  items.sort((a, b) => rank(a.group) - rank(b.group));
  return { focus, feel, minutesGoal: minutes, rest, items, minutes: estimateMinutes(items, rest) };
}

// Примерная длина тренировки: разминка + работа + отдых между подходами и упражнениями
export function estimateMinutes(items, rest, inSeconds = false) {
  let sec = 150; // разминка
  for (const it of items) {
    const one = (it.type === 'time' ? it.target : it.target * 3) * (it.perSide ? 2 : 1);
    sec += it.sets * one + it.sets * rest + 15;
  }
  return inSeconds ? sec : Math.max(5, Math.round(sec / 60));
}

// ===== После тренировки: интенсивность и новые нагрузки =====
// effort: 0 — легко, 1 — нормально, 2 — тяжело
export function completionOf(items) {
  let plan = 0, done = 0;
  for (const it of items) for (let i = 0; i < it.sets; i++) {
    plan += it.target;
    done += Math.min(it.target, it.done[i] ?? 0);
  }
  return plan ? done / plan : 0;
}
export const intensityOf = (completion, effort) =>
  Math.min(1, completion * .7 + ([.4, .7, 1][effort] ?? .7) * .3);

export function applyResults(progress, items, effort) {
  const changes = [];
  const date = today();
  for (const it of items) {
    const p = progress[it.id] ?? { target: it.target, variant: it.variant, ok: 0, fails: 0 };
    p.lastDone = date;
    const doneSets = it.done.filter((d) => d != null).length;
    if (doneSets === 0) { progress[it.id] = p; continue; }
    const allDone = it.done.length === it.sets && it.done.every((d) => d >= it.target);
    const from = p.target;
    if (allDone) {
      p.fails = 0;
      p.ok = (p.ok ?? 0) + (effort === 0 ? 2 : 1); // «легко» — растём быстрее
      if (p.ok >= 2) {
        p.ok = 0;
        p.target += it.type === 'time' ? 5 : (p.target < 12 ? 1 : 2);
      }
    } else {
      p.ok = 0;
      p.fails = (p.fails ?? 0) + 1;
      if (p.fails >= 3) { // три неудачи подряд — немного снижаем
        p.fails = 0;
        p.target = it.type === 'time' ? round5(p.target * .9, 10) : atLeast(p.target * .9, 3);
      }
    }
    let note = '';
    // Лёгкая версия освоена — переходим на обычную
    const easyMax = it.type === 'time' ? 60 : 20;
    if (p.variant === 'easy' && p.target >= easyMax) {
      p.variant = 'normal';
      p.target = it.type === 'time' ? round5(p.target * .5, 15) : atLeast(p.target * .45, 3);
      note = 'moving up to the classic version';
    }
    if (p.target !== from || note) changes.push({ id: it.id, name: it.name, type: it.type, from, to: p.target, note });
    progress[it.id] = p;
  }
  return changes;
}

// Пора ли контрольный тест (раз в 3 недели)
export function controlTestDue(tests) {
  const last = tests.at(-1);
  return !!last && (Date.now() - new Date(last.date + 'T12:00')) > 21 * DAY;
}
