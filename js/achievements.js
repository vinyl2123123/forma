// Достижения: значки за серии, тренировки, повторения, вес, фото, еду и шаги.
// Полученные хранятся в kv «achv»: { id: 'ГГГГ-ММ-ДД' }.
import { db, today } from './db.js';
import { view, esc, icon, stagger, confetti } from './ui.js';
import { byDay, streaks } from './activity.js';
import { getTests } from './program.js';
import { dailyTotals } from './food.js';
import { cachedSteps } from './reminders.js';

// value(s) — текущее значение, goal — сколько нужно
const A = (id, ic, title, text, goal, value, unit = '') => ({ id, icon: ic, title, text, goal, value, unit });
const LIST = [
  A('streak3', 'fire', 'Warming up', '3 days in a row', 3, (s) => s.bestStreak, 'days'),
  A('streak7', 'fire', 'One week strong', '7 days in a row', 7, (s) => s.bestStreak, 'days'),
  A('streak14', 'hot', 'Two weeks', '14 days in a row', 14, (s) => s.bestStreak, 'days'),
  A('streak30', 'crown', 'Unstoppable', '30 days in a row', 30, (s) => s.bestStreak, 'days'),
  A('streak100', 'gold', 'Legend', '100 days in a row', 100, (s) => s.bestStreak, 'days'),
  A('w1', 'sparkles', 'First step', 'Finish your first workout', 1, (s) => s.workouts),
  A('w10', 'medal', 'Getting serious', '10 workouts', 10, (s) => s.workouts),
  A('w25', 'lifting', 'Regular', '25 workouts', 25, (s) => s.workouts),
  A('w50', 'trophy', 'Fifty', '50 workouts', 50, (s) => s.workouts),
  A('w100', 'crown', 'Centurion', '100 workouts', 100, (s) => s.workouts),
  A('push100', 'biceps', 'Hundred push-ups', '100 push-ups in total', 100, (s) => s.reps.pushup ?? 0, 'reps'),
  A('push1000', 'biceps', 'Push-up machine', '1,000 push-ups in total', 1000, (s) => s.reps.pushup ?? 0, 'reps'),
  A('squat500', 'leg', 'Strong legs', '500 squats in total', 500, (s) => s.reps.squat ?? 0, 'reps'),
  A('squat2000', 'leg', 'Leg day hero', '2,000 squats in total', 2000, (s) => s.reps.squat ?? 0, 'reps'),
  A('crunch500', 'cyclone', 'Core of steel', '500 crunches in total', 500, (s) => s.reps.crunch ?? 0, 'reps'),
  A('reps5000', 'numbers', 'Five thousand', '5,000 reps of anything', 5000, (s) => s.totalReps, 'reps'),
  A('plank60', 'stopwatch', 'One minute plank', 'Hold a plank for 60 seconds', 60, (s) => s.plank, 'sec'),
  A('plank120', 'hourglass', 'Plank master', 'Hold a plank for 2 minutes', 120, (s) => s.plank, 'sec'),
  A('hour', 'voltage', 'The full hour', 'A workout of 60 minutes', 60, (s) => s.longest, 'min'),
  A('early', 'star', 'Early bird', 'Finish a workout before 9 am', 1, (s) => s.early),
  A('late', 'moon', 'Night owl', 'Finish a workout after 10 pm', 1, (s) => s.late),
  A('weekend', 'party', 'Weekend warrior', 'Train on Saturday and Sunday', 1, (s) => s.weekends),
  A('rest', 'relieved', 'Self-care', 'Take a recovery day', 1, (s) => s.recovery),
  A('weigh7', 'scale', 'Daily check-in', 'Log your weight 7 times', 7, (s) => s.weighIns),
  A('weigh30', 'scale', 'Scale master', 'Log your weight 30 times', 30, (s) => s.weighIns),
  A('photo1', 'camera', 'First photo', 'Take a progress photo', 1, (s) => s.photos),
  A('photo10', 'camera', 'Photo diary', '10 progress photos', 10, (s) => s.photos),
  A('food7', 'salad', 'Food tracker', 'Log your food on 7 days', 7, (s) => s.foodDays, 'days'),
  A('steps10k', 'walking', 'Ten thousand', '10,000 steps in one day', 10000, (s) => s.stepsBest, 'steps'),
  A('kg1', 'target', 'First kilo', 'Move 1 kg towards your goal', 1, (s) => s.kgToGoal, 'kg'),
  A('kg5', 'rocket', 'Five kilos', 'Move 5 kg towards your goal', 5, (s) => s.kgToGoal, 'kg'),
];

async function statsOf() {
  const [workouts, tests, weights, photos, totals, steps, profile] = await Promise.all([
    db.all('workouts'), getTests(), db.all('weights'), db.all('photos'), dailyTotals(), cachedSteps(), db.get('profile'),
  ]);
  const real = workouts.filter((w) => !w.recovery);
  const reps = {};
  let totalReps = 0, plank = 0, longest = 0, early = 0, late = 0;
  for (const w of workouts) {
    for (const it of w.items ?? []) for (const d of it.done ?? []) {
      if (d == null) continue;
      if (it.type === 'reps') { const n = d * (it.perSide ? 2 : 1); reps[it.id] = (reps[it.id] ?? 0) + n; totalReps += n; }
      if (it.id === 'plank') plank = Math.max(plank, d);
    }
    if (w.recovery || !w.finishedAt) continue;
    if (w.startedAt) longest = Math.max(longest, Math.round((w.finishedAt - w.startedAt) / 60000));
    const h = new Date(w.finishedAt).getHours();
    if (h < 9) early = 1;
    if (h >= 22) late = 1;
  }
  for (const t of tests) plank = Math.max(plank, Number(t.results?.plank) || 0);
  // Выходные, когда тренировался и в субботу, и в воскресенье
  const dates = new Set(real.map((w) => w.date));
  let weekends = 0;
  for (const k of dates) {
    const d = new Date(k + 'T12:00');
    if (d.getDay() !== 6) continue;
    d.setDate(d.getDate() + 1);
    const sun = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (dates.has(sun)) weekends++;
  }
  // Сколько кг к цели: худеем — сколько сбросил от первого веса, набираем — сколько набрал
  const ws = weights.slice().sort((a, b) => a.date.localeCompare(b.date)).map((w) => w.weight);
  let kgToGoal = 0;
  if (ws.length > 1) {
    kgToGoal = profile?.goal === 'gain' ? Math.max(...ws) - ws[0] : profile?.goal === 'lose' ? ws[0] - Math.min(...ws) : 0;
    kgToGoal = Math.round(kgToGoal * 10) / 10;
  }
  return {
    bestStreak: streaks(byDay(workouts)).best, workouts: real.length, recovery: workouts.length - real.length,
    reps, totalReps, plank, longest, early, late, weekends, weighIns: weights.length, photos: photos.length,
    foodDays: Object.keys(totals).length, stepsBest: Math.max(0, ...Object.values(steps)), kgToGoal,
  };
}

const evaluate = (s) => LIST.map((a) => ({ ...a, now: a.value(s), done: a.value(s) >= a.goal }));

// Проверить и записать новые. Самый первый раз — молча (чтобы не засыпать окнами за старые заслуги).
export async function checkAchievements() {
  const got = await db.get('achv');
  const first = got == null;
  const have = got ?? {};
  const fresh = evaluate(await statsOf()).filter((a) => a.done && !have[a.id]);
  if (!fresh.length && !first) return [];
  for (const a of fresh) have[a.id] = today();
  await db.set('achv', have);
  return first ? [] : fresh;
}

// Окно «Новое достижение!» — по одному, по нажатию следующее
export function showUnlocked(list) {
  if (!list.length) return;
  const [a, ...rest] = list;
  const box = document.createElement('div');
  box.className = 'achv-pop';
  box.innerHTML = `
    <div class="achv-card glass" role="dialog" aria-label="Achievement unlocked">
      <small>Achievement unlocked</small>
      <div class="achv-badge">${icon(a.icon)}</div>
      <b class="grad-text">${esc(a.title)}</b>
      <p>${esc(a.text)}</p>
      <button class="btn" type="button">${rest.length ? 'Next' : 'Nice!'}</button>
    </div>`;
  document.body.appendChild(box);
  confetti();
  const close = () => { box.classList.add('out'); setTimeout(() => box.remove(), 250); setTimeout(() => showUnlocked(rest), 300); };
  box.querySelector('button').onclick = close;
  box.onclick = (e) => { if (e.target === box) close(); };
}

export const checkAndShow = async () => showUnlocked(await checkAchievements());

// Список полученных за период — для итогов
export async function unlockedBetween(from, to) {
  const have = (await db.get('achv')) ?? {};
  return LIST.filter((a) => have[a.id] && have[a.id] >= from && have[a.id] <= to);
}

export async function achvCount() {
  await checkAchievements();
  const have = (await db.get('achv')) ?? {};
  return { got: LIST.filter((a) => have[a.id]).length, all: LIST.length };
}

const fmtN = (n) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString('en-US');
const fmtD = (k) => new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export async function achievementsScreen() {
  await checkAchievements();
  const have = (await db.get('achv')) ?? {};
  const all = evaluate(await statsOf()).map((a) => ({ ...a, date: have[a.id] }));
  const got = all.filter((a) => a.date);
  // Сначала полученные (новые сверху), потом те, до которых ближе всего
  const locked = all.filter((a) => !a.date).sort((a, b) => b.now / b.goal - a.now / a.goal);
  got.sort((a, b) => b.date.localeCompare(a.date));
  const tile = (a) => `
    <div class="achv glass ${a.date ? 'on' : ''}">
      <div class="achv-ic">${icon(a.icon)}</div>
      <b>${esc(a.title)}</b>
      <small>${esc(a.text)}</small>
      ${a.date ? `<em>${fmtD(a.date)}</em>`
        : `<div class="achv-bar"><i style="width:${Math.min(100, (a.now / a.goal) * 100)}%"></i></div>
           <em>${fmtN(Math.min(a.now, a.goal))} / ${fmtN(a.goal)}${a.unit ? ` ${a.unit}` : ''}</em>`}
    </div>`;
  view.innerHTML = `
    <a class="back" href="#progress">‹ Progress</a>
    <h1>Achievements</h1>
    <p class="subtitle">${got.length} of ${all.length} unlocked</p>
    <div class="achv-grid">${got.map(tile).join('')}${locked.map(tile).join('')}</div>`;
  stagger();
}
