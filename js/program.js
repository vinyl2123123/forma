// «Мозг» тренировок: стартовые нагрузки, выбор упражнений, прогрессия.
//
// Для каждого упражнения хранится запись (kv 'progress'):
//   { target: повторов или секунд в подходе, variant: 'easy'|'normal'|'hard',
//     ok: сколько тренировок подряд все подходы выполнены,
//     fails: сколько раз подряд не выполнены, lastDone: дата последнего раза }
import { db, today } from './db.js';
import { LIBRARY } from './exercises.js';
import { dateKey } from './activity.js';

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
const SETTINGS = {
  beginner:     { count: 4, sets: 2 },
  intermediate: { count: 5, sets: 3 },
  advanced:     { count: 6, sets: 3 },
};
const REST = { lose: 30, keep: 45, gain: 60 }; // отдых между подходами, сек

function slotsFor(level, goal, flip) {
  const base = {
    beginner:     ['push', 'legs', 'core', flip ? 'back' : 'cardio'],
    intermediate: ['push', 'legs', 'core', 'back', 'cardio'],
    advanced:     ['push', 'legs', 'core', 'back', 'cardio', flip ? 'legs' : 'core'],
  }[level ?? 'beginner'];
  // Для набора мышц вместо кардио — ещё одно силовое
  return goal === 'gain' ? base.map((g) => (g === 'cardio' ? (flip ? 'legs' : 'push') : g)) : base;
}

export function buildPlan(profile, progress, exercises, workouts) {
  const s = SETTINGS[profile.level ?? 'beginner'];
  // Лёгкий день, если вчера тоже тренировались — мышцам нужно восстановиться
  const yesterday = dateKey(new Date(Date.now() - DAY));
  const light = workouts.some((w) => w.date === yesterday);
  const sets = light ? Math.max(1, s.sets - 1) : s.sets;

  const used = new Set();
  const items = [];
  for (const group of slotsFor(profile.level, profile.goal, workouts.length % 2 === 1)) {
    // В группе берём то, что делали давнее всего (новые — в первую очередь)
    const pool = exercises
      .filter((e) => e.group === group && !used.has(e.id))
      .sort((a, b) => (progress[a.id]?.lastDone ?? '').localeCompare(progress[b.id]?.lastDone ?? ''));
    const ex = pool[0];
    if (!ex) continue;
    used.add(ex.id);
    const p = progress[ex.id] ?? { target: ex.type === 'time' ? 20 : 8, variant: 'normal' };
    items.push({
      id: ex.id, name: ex.name, icon: ex.icon ?? 'star', type: ex.type, perSide: !!ex.perSide,
      variant: p.variant, variantName: ex.variants?.[p.variant] ?? '',
      target: p.target, sets,
    });
  }
  const rest = REST[profile.goal] ?? 45;
  return { light, rest, items, minutes: estimateMinutes(items, rest) };
}

export function estimateMinutes(items, rest) {
  let sec = 150; // разминка
  for (const it of items) {
    const one = (it.type === 'time' ? it.target : it.target * 3) * (it.perSide ? 2 : 1);
    sec += it.sets * one + it.sets * rest;
  }
  return Math.max(5, Math.round(sec / 60));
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
