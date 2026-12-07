// Итоги (wrap) за неделю, месяц и год: тренировки, повторения, рекорды, вес, еда, шаги, фото.
// Адрес: #wrap/week:2026-11-30, #wrap/month:2026-11, #wrap/year:2026 (без периода — текущая неделя).
import { db, today } from './db.js';
import { view, esc, plural, icon, mascot, stagger, countUp } from './ui.js';
import { dateKey, byDay } from './activity.js';
import { allExercises, getTests } from './program.js';
import { calcNutrition } from './nutrition.js';
import { dailyTotals, verdict } from './food.js';
import { cachedSteps } from './reminders.js';
import { unlockedBetween } from './achievements.js';

const DAY = 864e5;
const day = (k) => new Date(k + 'T12:00');
const addDays = (k, n) => { const d = day(k); d.setDate(d.getDate() + n); return dateKey(d); };
const mondayOf = (k) => { const d = day(k); return addDays(k, -((d.getDay() + 6) % 7)); };
const fmt = (k, o = { month: 'short', day: 'numeric' }) => day(k).toLocaleDateString('en-US', o);
const kg = (v) => String(Math.round(v * 10) / 10);
const num = (n) => Math.round(n).toLocaleString('en-US');

// Период по ключу: { kind, key, from, to, title, prev, next }
export function periodOf(kind, key) {
  const t = today();
  if (kind === 'month') {
    key ??= t.slice(0, 7);
    const [y, m] = key.split('-').map(Number);
    const from = `${key}-01`, to = dateKey(new Date(y, m, 0));
    const shift = (n) => { const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
    return { kind, key, from, to, prev: shift(-1), next: shift(1),
      title: new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
  }
  if (kind === 'year') {
    key ??= t.slice(0, 4);
    const y = Number(key);
    return { kind, key, from: `${y}-01-01`, to: `${y}-12-31`, prev: String(y - 1), next: String(y + 1), title: String(y) };
  }
  key = mondayOf(key ?? t);
  const to = addDays(key, 6);
  return { kind: 'week', key, from: key, to, prev: addDays(key, -7), next: addDays(key, 7),
    title: `${fmt(key)} – ${fmt(to, key.slice(5, 7) === to.slice(5, 7) ? { day: 'numeric' } : undefined)}` };
}

const NOUN = { week: 'week', month: 'month', year: 'year' };
// День, когда появилось приложение: раньше итогов нет — дальше назад не листаем
const APP_START = '2026-12-03';

// Все цифры за период
async function compute(per, profile) {
  const inR = (k) => k >= per.from && k <= per.to;
  const [workouts, weights, photos, tests, exercises, totals, steps] = await Promise.all([
    db.all('workouts'), db.all('weights'), db.all('photos'), getTests(), allExercises(), dailyTotals(), cachedSteps(),
  ]);
  const ws = workouts.filter((w) => inR(w.date));
  const real = ws.filter((w) => !w.recovery);
  const recovery = new Set(ws.filter((w) => w.recovery).map((w) => w.date)).size;
  const days = new Set(real.map((w) => w.date)).size;
  const minutes = real.reduce((a, w) => a + (w.finishedAt && w.startedAt ? (w.finishedAt - w.startedAt) / 60000 : 0), 0);

  // Повторения и секунды по упражнениям
  const per_ex = {};
  let reps = 0, secs = 0;
  for (const w of ws) for (const it of w.items ?? []) {
    const done = it.done.filter((d) => d != null);
    if (!done.length) continue;
    const sum = done.reduce((a, b) => a + b, 0) * (it.perSide ? 2 : 1);
    const x = (per_ex[it.id] ??= { id: it.id, name: it.name, type: it.type, total: 0 });
    x.total += sum;
    if (it.type === 'reps') reps += sum; else secs += sum;
  }
  const exIcon = Object.fromEntries(exercises.map((e) => [e.id, e.icon ?? 'star']));
  const top = Object.values(per_ex).filter((x) => x.type === 'reps').sort((a, b) => b.total - a.total).slice(0, 3)
    .map((x) => ({ ...x, icon: exIcon[x.id] ?? 'star' }));

  // Рекорды, поставленные в этом периоде (лучший подход больше, чем всё, что было до)
  const bestBefore = {}, bestIn = {};
  const note = (map, id, v, date) => { if (v > (map[id]?.v ?? -1)) map[id] = { v, date }; };
  for (const w of workouts) for (const it of w.items ?? []) for (const d of it.done) {
    if (d == null) continue;
    if (w.date < per.from) note(bestBefore, it.id, d, w.date);
    else if (inR(w.date)) note(bestIn, it.id, d, w.date);
  }
  for (const t of tests) for (const [id, v] of Object.entries(t.results ?? {})) {
    if (!Number(v)) continue;
    if (t.date < per.from) note(bestBefore, id, Number(v), t.date);
    else if (inR(t.date)) note(bestIn, id, Number(v), t.date);
  }
  const names = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const records = Object.entries(bestIn)
    .filter(([id, b]) => bestBefore[id] && b.v > bestBefore[id].v && names[id])
    .map(([id, b]) => ({ id, name: names[id].name, icon: names[id].icon ?? 'star', type: names[id].type, from: bestBefore[id].v, to: b.v }));

  // Самая длинная серия внутри периода
  const map = byDay(ws);
  let streak = 0, run = 0;
  for (let k = per.from; k <= per.to; k = addDays(k, 1)) { run = map[k] ? run + 1 : 0; streak = Math.max(streak, run); }

  // Любимый день недели
  const wd = {};
  for (const w of real) { const n = day(w.date).toLocaleDateString('en-US', { weekday: 'long' }); wd[n] = (wd[n] ?? 0) + 1; }
  const favDay = real.length >= 3 ? Object.entries(wd).sort((a, b) => b[1] - a[1])[0][0] : null;

  // Вес: первое и последнее взвешивание периода
  const wl = weights.filter((w) => inR(w.date)).sort((a, b) => a.date.localeCompare(b.date));
  const weight = wl.length ? { first: wl[0], last: wl.at(-1), n: wl.length } : null;

  // Еда
  const target = calcNutrition(profile).kcal;
  const fd = Object.entries(totals).filter(([k]) => inR(k)).map(([, v]) => v);
  const food = fd.length ? {
    days: fd.length,
    avg: fd.reduce((a, v) => a + v.kcal, 0) / fd.length,
    ok: fd.filter((v) => verdict(v.kcal, target).cls === 'ok').length,
    protein: fd.reduce((a, v) => a + v.protein, 0) / fd.length,
    target,
  } : null;

  // Шаги
  const st = Object.entries(steps).filter(([k, v]) => inR(k) && v > 0);
  const stepsSum = st.reduce((a, [, v]) => a + v, 0);
  const bestStep = st.sort((a, b) => b[1] - a[1])[0];

  // Фото: первое и последнее
  const ph = photos.filter((p) => inR(p.date)).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  // Сравнение с прошлым периодом
  const prev = periodOf(per.kind, per.prev);
  const prevCount = workouts.filter((w) => !w.recovery && w.date >= prev.from && w.date <= prev.to).length;

  return {
    count: real.length, days, recovery, minutes, reps, secs, top, records, streak, favDay, weight, food,
    steps: st.length ? { sum: stepsSum, avg: stepsSum / st.length, best: bestStep } : null,
    photos: ph, prevCount, achv: await unlockedBetween(per.from, per.to),
  };
}

// Фраза-заголовок
function headline(d, per) {
  const n = NOUN[per.kind];
  if (!d.count && !d.recovery) return `A quiet ${n}`;
  if (d.records.length >= 3) return `Record-breaking ${n}!`;
  if (d.count > d.prevCount && d.prevCount > 0) return `Your strongest ${n} yet`;
  if (per.kind === 'week' && d.days >= 5) return 'What a week!';
  return `Nice ${n}!`;
}

let photoUrls = [];
const release = () => { photoUrls.forEach((u) => URL.revokeObjectURL(u)); photoUrls = []; };
const urlOf = (blob) => { const u = URL.createObjectURL(blob); photoUrls.push(u); return u; };

export async function wrapScreen(profile, arg) {
  release();
  const [kind = 'week', key] = (arg ?? '').split(':');
  let per = periodOf(['week', 'month', 'year'].includes(kind) ? kind : 'week', key || undefined);
  if (per.to < APP_START) per = periodOf(per.kind, per.kind === 'month' ? APP_START.slice(0, 7) : per.kind === 'year' ? APP_START.slice(0, 4) : APP_START);
  const first = per.from <= APP_START;
  const isNow = today() >= per.from && today() <= per.to;
  const future = per.from > today();
  // Открыли итоги — карточка на главном больше не нужна
  const seen = (await db.get('wrapSeen')) ?? [];
  if (!seen.includes(`${per.kind}:${per.key}`)) await db.set('wrapSeen', [...seen, `${per.kind}:${per.key}`].slice(-40));

  const d = await compute(per, profile);
  const empty = !d.count && !d.recovery && !d.weight && !d.food && !d.steps && !d.photos.length;
  const diff = d.weight && d.weight.n > 1 ? d.weight.last.weight - d.weight.first.weight : null;
  const tabs = ['week', 'month', 'year'].map((k) =>
    `<a href="#wrap/${k}" class="${k === per.kind ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</a>`).join('');
  const segI = ['week', 'month', 'year'].indexOf(per.kind);

  view.innerHTML = `
    <a class="back" href="#progress">‹ Progress</a>
    <nav class="seg glass" style="--n:3"><i class="seg-blob" style="transform:translateX(${segI * 100}%)"></i>${tabs}</nav>
    <div class="wrap-nav">
      ${first ? '<span class="icon-btn" aria-hidden="true"></span>'
        : `<a class="icon-btn glass" href="#wrap/${per.kind}:${per.prev}" aria-label="Previous ${NOUN[per.kind]}">‹</a>`}
      <div><small>${isNow ? `This ${NOUN[per.kind]} so far` : `Your ${NOUN[per.kind]}`}</small><b>${esc(per.title)}</b></div>
      ${isNow || future ? '<span class="icon-btn" aria-hidden="true"></span>'
        : `<a class="icon-btn glass" href="#wrap/${per.kind}:${per.next}" aria-label="Next ${NOUN[per.kind]}">›</a>`}
    </div>

    ${empty ? `<section class="card glass placeholder">${mascot('sleep', 'sleepy', 'm-md')}Nothing here yet</section>` : `
    <section class="card glass wrap-hero">
      ${mascot(d.count ? 'celebrate' : 'sleep', d.count ? 'happy' : 'sleepy', 'm-md')}
      <h2 class="grad-text">${headline(d, per)}</h2>
      <div class="wrap-big"><b class="num" data-n="${d.count}">0</b><span>${plural(d.count, 'workout')}</span></div>
      ${d.prevCount || d.count ? `<p class="hint">${d.count === d.prevCount ? `Same as last ${NOUN[per.kind]}`
        : d.count > d.prevCount ? `${d.count - d.prevCount} more than last ${NOUN[per.kind]} 🔥`
        : `${d.prevCount - d.count} fewer than last ${NOUN[per.kind]}`}</p>` : ''}
    </section>

    <section class="rec-grid">
      <div class="rec glass">${icon('numbers')}<b class="num" data-n="${d.reps}">0</b><small>${plural(d.reps, 'rep')}</small></div>
      <div class="rec glass">${icon('stopwatch')}<b class="num" data-n="${Math.round(d.minutes)}">0</b><small>minutes training</small></div>
      <div class="rec glass">${icon('fire')}<b class="num" data-n="${d.streak}">0</b><small>${plural(d.streak, 'day')} in a row</small></div>
      <div class="rec glass">${icon('target')}<b class="num" data-n="${d.days}">0</b><small>active ${plural(d.days, 'day')}${d.recovery ? ` + ${d.recovery} rest` : ''}</small></div>
    </section>

    ${d.top.length ? `<section class="card glass lib">
      <div class="card-title"><b>Top exercises</b><span>reps</span></div>
      ${d.top.map((x, i) => `<div class="lib-row"><span class="plan-ic">${icon(x.icon)}</span>
        <div><b>${['🥇', '🥈', '🥉'][i]} ${esc(x.name)}</b></div>
        <span class="plan-amount num">${num(x.total)}</span></div>`).join('')}
    </section>` : ''}

    ${d.records.length ? `<section class="card glass lib">
      <div class="card-title"><b>New records</b><span>${d.records.length}</span></div>
      ${d.records.map((r) => `<div class="lib-row"><span class="plan-ic">${icon(r.icon)}</span>
        <div><b>${esc(r.name)}</b><small>${r.from} → ${r.to}${r.type === 'time' ? ' sec' : ''}</small></div>
        <span class="plan-amount num up">+${r.to - r.from}</span></div>`).join('')}
    </section>` : ''}

    ${d.achv.length ? `<section class="card glass">
      <div class="card-title"><b>Achievements</b><span>${d.achv.length}</span></div>
      <div class="wrap-achv">${d.achv.map((a) => `<div>${icon(a.icon)}<small>${esc(a.title)}</small></div>`).join('')}</div>
    </section>` : ''}

    ${d.weight ? `<section class="card glass wrap-row">
      ${icon('scale', 'ic-lg')}
      <div><small>Weight</small><b class="num">${kg(d.weight.last.weight)} kg</b>
        ${diff != null ? `<span class="${diff < 0 ? 'down' : diff > 0 ? 'up' : ''}">${diff > 0 ? '+' : ''}${kg(diff)} kg since ${fmt(d.weight.first.date)}</span>` : ''}</div>
    </section>` : ''}

    ${d.food ? `<section class="card glass wrap-row">
      ${icon('salad', 'ic-lg')}
      <div><small>Food · ${d.food.days} ${plural(d.food.days, 'day')} logged</small><b class="num">${num(d.food.avg)} kcal</b>
        <span>a day on average · on target ${d.food.ok} of ${d.food.days} · ${Math.round(d.food.protein)} g protein</span></div>
    </section>` : ''}

    ${d.steps ? `<section class="card glass wrap-row">
      ${icon('walking', 'ic-lg')}
      <div><small>Steps</small><b class="num">${num(d.steps.sum)}</b>
        <span>${num(d.steps.avg)} a day · best ${num(d.steps.best[1])} on ${fmt(d.steps.best[0])}</span></div>
    </section>` : ''}

    ${d.photos.length >= 2 ? `<section class="card glass">
      <div class="card-title"><b>Photos</b><span>${d.photos.length}</span></div>
      <div class="wrap-photos">
        <figure><img src="${urlOf(d.photos[0].blob)}" alt=""><figcaption>${fmt(d.photos[0].date)}</figcaption></figure>
        <figure><img src="${urlOf(d.photos.at(-1).blob)}" alt=""><figcaption>${fmt(d.photos.at(-1).date)}</figcaption></figure>
      </div>
    </section>` : ''}

    ${d.favDay ? `<p class="hint center">Your favourite day to train: <b>${d.favDay}</b></p>` : ''}`}`;

  stagger();
  view.querySelectorAll('[data-n]').forEach((el) => countUp(el, Number(el.dataset.n)));
  window.addEventListener('hashchange', release, { once: true });
}

// Какие итоги готовы и ещё не открыты — для карточки на главном экране
export async function readyWrap() {
  const t = today();
  const seen = (await db.get('wrapSeen')) ?? [];
  const ws = await db.all('workouts');
  const has = (per) => ws.some((w) => w.date >= per.from && w.date <= per.to);
  const dt = day(t);
  const cands = [];
  if (dt.getMonth() === 0 && dt.getDate() <= 7) cands.push(periodOf('year', String(dt.getFullYear() - 1)));
  if (dt.getDate() <= 3) cands.push(periodOf('month', periodOf('month').prev));
  if ([1, 2, 3].includes(dt.getDay())) cands.push(periodOf('week', addDays(mondayOf(t), -7)));
  const per = cands.find((p) => has(p) && !seen.includes(`${p.kind}:${p.key}`));
  return per ? { href: `#wrap/${per.kind}:${per.key}`, title: `Your ${NOUN[per.kind]} wrap is ready`, sub: per.title } : null;
}
