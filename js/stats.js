// Расчёты для экрана «Прогресс»: рекорды и данные по неделям.
import { dateKey, byDay, streaks } from './activity.js';

const DAY = 864e5;
const mondayOf = (key) => {
  const d = new Date(key + 'T12:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const fmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Лучший подход в каждой тренировке для упражнения: [{ date, best, total }]
export function historyOf(workouts, exId) {
  const out = [];
  for (const w of workouts) {
    const it = w.items?.find((i) => i.id === exId);
    if (!it) continue;
    const done = it.done.filter((d) => d != null);
    if (!done.length) continue;
    out.push({ date: w.date, best: Math.max(...done), total: done.reduce((a, b) => a + b, 0) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// По неделям: неделя 1 = неделя первой тренировки с этим упражнением.
// Значение — лучший подход за неделю. Недели без упражнения — null (пропуск).
export function weeklyOf(workouts, exId) {
  const hist = historyOf(workouts, exId);
  if (!hist.length) return [];
  const first = mondayOf(hist[0].date);
  const last = mondayOf(dateKey(new Date()));
  const weeks = [];
  for (let m = new Date(first), n = 1; m <= last; m.setDate(m.getDate() + 7), n++) {
    const from = dateKey(m);
    const to = dateKey(new Date(m.getTime() + 6 * DAY));
    const inWeek = hist.filter((h) => h.date >= from && h.date <= to);
    weeks.push({
      label: `W${n}`,
      value: inWeek.length ? Math.max(...inWeek.map((h) => h.best)) : null,
      range: `${fmt(new Date(from + 'T12:00'))} – ${fmt(new Date(to + 'T12:00'))}`,
      times: inWeek.length,
    });
  }
  return weeks.slice(-16); // последние 16 недель
}

// Рекорды за всё время: тренировки + стартовый и контрольные тесты
const TEST_TYPES = { pushup: 'reps', squat: 'reps', plank: 'time', crunch: 'reps' };
export function recordsOf(workouts, exercises, tests = []) {
  const best = {}; // id → { value, date }
  const sum = {};  // id → { total: повторов или секунд за всё время, times: сколько раз делали }
  const add = (id, v, fresh) => {
    const x = (sum[id] ??= { total: 0, times: 0 });
    x.total += v;
    if (fresh) x.times++;
  };
  let totalReps = 0, longest = 0;
  for (const w of workouts) {
    for (const it of w.items ?? []) {
      let fresh = true;
      for (const d of it.done) {
        if (d == null) continue;
        add(it.id, d * (it.perSide ? 2 : 1), fresh); fresh = false;
        if (it.type === 'reps') totalReps += d * (it.perSide ? 2 : 1);
        if (!best[it.id] || d > best[it.id].value) best[it.id] = { value: d, date: w.date };
      }
    }
    if (!w.recovery && w.finishedAt && w.startedAt) longest = Math.max(longest, Math.round((w.finishedAt - w.startedAt) / 60000));
  }
  for (const t of tests) {
    for (const [id, type] of Object.entries(TEST_TYPES)) {
      const v = Number(t.results?.[id]);
      if (!v) continue;
      if (type === 'reps') totalReps += v;
      add(id, v, true);
      if (!best[id] || v > best[id].value) best[id] = { value: v, date: t.date, test: true };
    }
  }
  const s = streaks(byDay(workouts));
  const list = exercises
    .filter((e) => best[e.id])
    .map((e) => ({ id: e.id, name: e.name, icon: e.icon ?? 'star', type: e.type, perSide: e.perSide, ...best[e.id] }));
  const totals = exercises
    .filter((e) => sum[e.id]?.total)
    .map((e) => ({ id: e.id, name: e.name, icon: e.icon ?? 'star', type: e.type, ...sum[e.id] }))
    .sort((a, b) => (a.type === b.type ? b.total - a.total : a.type === 'reps' ? -1 : 1));
  return { list, best, totals, totalReps, longest, streak: s.current, bestStreak: s.best, total: workouts.filter((w) => !w.recovery).length };
}

// Новые рекорды в только что законченной тренировке
export function newRecords(prevBest, items) {
  const out = [];
  for (const it of items) {
    const done = it.done.filter((d) => d != null);
    if (!done.length) continue;
    const top = Math.max(...done);
    const was = prevBest[it.id]?.value;
    if (was != null && top > was) out.push({ name: it.name, type: it.type, from: was, to: top });
  }
  return out;
}
