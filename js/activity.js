// Серия дней подряд и сетка активности.
// Каждая тренировка хранит дату («ГГГГ-ММ-ДД») и интенсивность от 0 до 1
// (её будет считать экран тренировки на этапе 2).

const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// Интенсивность 0…1 → уровень цвета 1…4
export const levelOf = (v) => (v <= 0 ? 0 : v < .35 ? 1 : v < .6 ? 2 : v < .85 ? 3 : 4);
const LEVEL_TEXT = { 0: 'no workout', 1: 'light', 2: 'medium', 3: 'hard', 4: 'max', r: 'recovery day' };

// Собираем тренировки по дням: { '2026-12-03': 0.8, … } (берём самую сильную за день)
export function byDay(workouts) {
  const map = {};
  for (const w of workouts) map[w.date] = Math.max(map[w.date] ?? 0, w.intensity ?? .5);
  return map;
}

// Дни, когда был только день восстановления (без обычной тренировки)
export function recoveryDays(workouts) {
  const real = new Set(workouts.filter((w) => !w.recovery).map((w) => w.date));
  return new Set(workouts.filter((w) => w.recovery && !real.has(w.date)).map((w) => w.date));
}
// Сколько дней восстановления на этой неделе (с понедельника)
export function recoveryThisWeek(workouts) {
  const now = new Date();
  const monday = dateKey(addDays(now, -((now.getDay() + 6) % 7)));
  return new Set(workouts.filter((w) => w.recovery && w.date >= monday).map((w) => w.date)).size;
}

// Серия: сколько дней подряд были тренировки.
// Если сегодня ещё не тренировались, серия не сгорает до конца дня.
export function streaks(days) {
  const today = new Date();
  let d = days[dateKey(today)] ? today : addDays(today, -1);
  let current = 0;
  while (days[dateKey(d)]) { current++; d = addDays(d, -1); }

  const keys = Object.keys(days).sort();
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    const cur = new Date(k + 'T12:00');
    run = prev && Math.round((cur - prev) / 864e5) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }
  let last7 = 0;
  for (let i = 0; i < 7; i++) if (days[dateKey(addDays(today, -i))]) last7++;
  return { current, best, last7, total: keys.length, doneToday: !!days[dateKey(today)] };
}

// Календарь активности: один месяц, стрелками можно листать месяцы.
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const monthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

export const STEP_GOAL = 8000;
const fmtSteps = (n) => n.toLocaleString('en-US');

function monthGrid(days, y, m, steps = {}, start = null, rec = new Set()) {
  const today = new Date();
  const todayKey = dateKey(today);
  const count = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // сколько пустых клеток до 1-го числа (неделя с понедельника)
  let html = WEEKDAYS.map((w) => `<span class="wd">${w}</span>`).join('');
  for (let i = 0; i < lead; i++) html += '<span class="blank"></span>';
  for (let d = 1; d <= count; d++) {
    const date = new Date(y, m, d);
    const k = dateKey(date);
    const future = date > today && k !== todayKey;
    const lvl = rec.has(k) ? 'r' : levelOf(days[k] ?? 0);
    const st = steps[k] >= STEP_GOAL ? ' st' : '';
    const sd = k === start ? ' start' : '';
    html += `<button class="c l${lvl}${st}${sd}${future ? ' future' : ''}${k === todayKey ? ' today' : ''}" data-date="${k}" data-l="${lvl}"
      style="--d:${lead + d}" ${future ? 'disabled' : ''} aria-label="${k}"><span>${d}</span></button>`;
  }
  return html;
}

export function activityHtml() {
  return `
    <div class="card-title act-head">
      <b>Activity</b>
      <div class="month-nav">
        <button class="mn-btn" data-step="-1" aria-label="Previous month">‹</button>
        <span class="mn-label"></span>
        <button class="mn-btn" data-step="1" aria-label="Next month">›</button>
      </div>
      <span>tap a day</span>
    </div>
    <div class="cal"></div>
    <div class="heat-foot">
      <span class="heat-info"></span>
      <span class="legend"><i class="lr"></i> rest · less <i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> more</span>
    </div>`;
}

export function bindActivity(root, days, steps = {}, start = null, rec = new Set()) {
  const cal = root.querySelector('.cal');
  const label = root.querySelector('.mn-label');
  const info = root.querySelector('.heat-info');
  const [prev, next] = root.querySelectorAll('.mn-btn');
  const now = monthStart(new Date());
  // Листать назад можно до первой тренировки, но не меньше чем на год
  const keys = Object.keys(days).sort();
  const yearAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const first = keys.length ? monthStart(new Date(keys[0] + 'T12:00')) : yearAgo;
  const min = first < yearAgo ? first : yearAgo;
  let cur = now, summary = '';

  const render = (dir = 0) => {
    const y = cur.getFullYear(), m = cur.getMonth();
    const opts = { month: 'long', ...(y !== now.getFullYear() ? { year: 'numeric' } : {}) };
    label.textContent = cur.toLocaleDateString('en-US', opts);
    cal.innerHTML = monthGrid(days, y, m, steps, start, rec);
    cal.classList.remove('from-l', 'from-r');
    if (dir) { void cal.offsetWidth; cal.classList.add(dir > 0 ? 'from-r' : 'from-l'); }
    const prefix = `${y}-${String(m + 1).padStart(2, '0')}-`;
    const n = keys.filter((k) => k.startsWith(prefix) && !rec.has(k)).length;
    summary = n ? `${n} ${n === 1 ? 'workout' : 'workouts'} this month` : 'No workouts this month';
    info.textContent = summary;
    prev.disabled = cur <= min;
    next.disabled = cur >= now;
  };
  const go = (step) => {
    const to = new Date(cur.getFullYear(), cur.getMonth() + step, 1);
    if (to < min || to > now) return;
    cur = to; render(step);
  };

  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  // Свайп по календарю влево/вправо тоже листает месяцы
  let sx = null;
  cal.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  cal.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });

  // Нажатие на день показывает дату и насколько тяжёлой была тренировка
  cal.addEventListener('click', (e) => {
    const c = e.target.closest('.c');
    if (!c) return;
    const was = c.classList.contains('picked');
    cal.querySelector('.picked')?.classList.remove('picked');
    if (was) { info.textContent = summary; return; }
    c.classList.add('picked');
    const d = new Date(c.dataset.date + 'T12:00');
    const n = steps[c.dataset.date];
    info.textContent = `${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${c.classList.contains('start') ? 'program started · ' : ''}${LEVEL_TEXT[c.dataset.l]}${n != null ? ` · ${fmtSteps(n)} steps` : ''}`;
  });
  render();
}

// Пример данных, чтобы посмотреть, как выглядит заполненная сетка.
// Включается адресом с «?demo», в память ничего не записывается.
export function demoWorkouts() {
  const list = [];
  const today = new Date();
  for (let i = 1; i < 120; i++) {
    if (Math.random() < .45) list.push({ date: dateKey(addDays(today, -i)), intensity: Math.random() });
  }
  for (let i = 1; i <= 6; i++) list.push({ date: dateKey(addDays(today, -i)), intensity: .3 + Math.random() * .7 });
  return list;
}
