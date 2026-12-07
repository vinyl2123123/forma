// Вкладка «Прогресс»: рекорды, графики упражнений, вес, фото «до / после».
import { db, today } from './db.js';
import { allExercises, getTests } from './program.js';
import { recordsOf, weeklyOf, historyOf } from './stats.js';
import { morningCheck } from './reminders.js';
import { barChart, lineChart } from './charts.js';
import { view, esc, plural, toast, stagger, countUp, unit, icon, mascot } from './ui.js';

const SEGMENTS = [
  ['records', 'Records'],
  ['ex', 'Exercises'],
  ['weight', 'Weight'],
  ['photos', 'Photos'],
];

// Ссылки на картинки, созданные для показа фото; освобождаем при смене экрана
let urls = [];
const urlOf = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
export function releasePhotos() { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; }

const fmtDate = (key, opts = { month: 'long', day: 'numeric', year: 'numeric' }) =>
  new Date(key + 'T12:00').toLocaleDateString('en-US', opts);
const kg = (v) => String(Math.round(v * 10) / 10);

function segHtml(active) {
  const i = SEGMENTS.findIndex(([k]) => k === active);
  return `<nav class="seg glass" style="--n:${SEGMENTS.length}">
    <i class="seg-blob" style="transform:translateX(${i * 100}%)"></i>
    ${SEGMENTS.map(([k, t]) => `<a href="#progress/${k}" class="${k === active ? 'on' : ''}">${t}</a>`).join('')}
  </nav>`;
}

export async function progressScreen(profile, arg) {
  releasePhotos();
  const [part, extra] = (arg ?? 'records').split(':');
  const fn = { records, ex: exercisesPart, weight: weightPart, photos: photosPart, compare: comparePart }[part] ?? records;
  await fn(profile, extra);
}

// ===================================================================
// Рекорды
// ===================================================================
async function records() {
  const workouts = await db.all('workouts');
  const r = recordsOf(workouts, await allExercises(), await getTests());
  const ac = await (await import('./achievements.js')).achvCount();
  const plank = r.best.plank?.value ?? 0;
  view.innerHTML = `
    <h1>Progress</h1>
    ${segHtml('records')}
    <div class="row2">
      <a class="note glass link" href="#wrap">${icon('chart')}<span><b>Wraps</b><br>week · month · year ›</span></a>
      <a class="note glass link" href="#achv">${icon('trophy')}<span><b>Achievements</b><br>${ac.got} of ${ac.all} ›</span></a>
    </div>
    <section class="rec big glass">
      ${mascot(r.streak > 0 ? 'streak' : 'sleep', r.streak > 0 ? 'proud' : 'sleepy', 'm-md')}
      <div><b class="num grad-text" data-n="${r.streak}">0</b><small>${plural(r.streak, 'day')} in a row right now</small></div>
    </section>
    <section class="rec-grid">
      <div class="rec glass">${icon('trophy')}<b class="num" data-n="${r.bestStreak}">0</b><small>best streak, days</small></div>
      <div class="rec glass">${icon('stopwatch')}<b class="num" data-n="${plank}">0</b><small>sec — longest plank</small></div>
      <div class="rec glass">${icon('lifting')}<b class="num" data-n="${r.total}">0</b><small>${plural(r.total, 'workout')} total</small></div>
      <button class="rec glass rec-btn" id="reps-btn" aria-expanded="false">${icon('numbers')}<b class="num" data-n="${r.totalReps}">0</b><small>${plural(r.totalReps, 'rep')} total <span class="chev">›</span></small></button>
    </section>
    <section class="card glass lib" id="reps-list" hidden>
      <div class="card-title"><b>By exercise</b><span>all time</span></div>
      ${r.totals.map((x) => `
        <a class="lib-row" href="#progress/ex:${x.id}"><span class="plan-ic">${icon(x.icon)}</span>
          <div><b>${esc(x.name)}</b><small>${x.times} ${plural(x.times, 'time')}</small></div>
          <span class="plan-amount num">${x.type === 'time' ? fmtDur(x.total) : x.total.toLocaleString('en-US')}<small>${x.type === 'time' ? 'min' : plural(x.total, 'rep')}</small></span></a>`).join('')
        || '<p class="placeholder" style="padding:18px">No reps yet.</p>'}
    </section>
    <section class="card glass lib">
      <div class="card-title"><b>Best set</b><span>all time</span></div>
      ${r.list.length ? r.list.sort((a, b) => b.date.localeCompare(a.date)).map((x) => `
        <a class="lib-row" href="#progress/ex:${x.id}"><span class="plan-ic">${icon(x.icon)}</span>
          <div><b>${esc(x.name)}</b><small>${fmtDate(x.date, { month: 'long', day: 'numeric' })}${x.test ? ' · test' : ''}</small></div>
          <span class="plan-amount num">${x.value}<small>${unit(x.type)}${x.perSide ? '/side' : ''}</small></span></a>`).join('')
        : '<p class="placeholder" style="padding:18px">Records show up after your first workout.</p>'}
    </section>`;
  stagger();
  view.querySelectorAll('[data-n]').forEach((el) => countUp(el, Number(el.dataset.n)));
  const btn = view.querySelector('#reps-btn');
  const list = view.querySelector('#reps-list');
  btn.onclick = () => {
    const open = list.hidden;
    list.hidden = !open;
    list.classList.remove('rise');
    list.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    if (open) list.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
}
// Секунды → «12:30»
const fmtDur = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// ===================================================================
// Графики упражнений по неделям
// ===================================================================
async function exercisesPart(profile, exId) {
  const workouts = await db.all('workouts');
  const exercises = (await allExercises()).filter((e) => historyOf(workouts, e.id).length);
  view.innerHTML = `<h1>Progress</h1>${segHtml('ex')}`;
  if (!exercises.length) {
    view.innerHTML += `<div class="card glass placeholder">${mascot('workout', 'idle', 'm-md')}Charts show up after your first workout.</div>`;
    stagger();
    return;
  }
  const current = exercises.find((e) => e.id === exId) ?? exercises[0];
  view.innerHTML += `
    <div class="pills">${exercises.map((e) => `
      <a class="pill glass ${e.id === current.id ? 'on' : ''}" href="#progress/ex:${e.id}">${icon(e.icon ?? 'star')} ${esc(e.name)}</a>`).join('')}</div>
    <section class="card glass">
      <div class="card-title"><b>${esc(current.name)}</b><span>best set per week</span></div>
      <div id="chart"></div>
    </section>
    <section class="stats" id="ex-stats"></section>`;
  stagger();
  view.querySelector('.pill.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });

  const weeks = weeklyOf(workouts, current.id);
  const hist = historyOf(workouts, current.id);
  const firstVal = hist[0].best, lastVal = hist.at(-1).best;
  const diff = lastVal - firstVal;
  barChart(view.querySelector('#chart'), weeks.map((w) => ({
    label: w.label, value: w.value,
    tip: w.value == null ? `${w.range} · skipped` : `${w.range} · ${w.times}×`,
  })), { unit: current.type === 'time' ? 'sec' : 'reps', initial: 'Tap a bar to see its value' });
  view.querySelector('#ex-stats').innerHTML = `
    <div class="stat glass"><b class="num">${firstVal}</b><span>at the start</span></div>
    <div class="stat glass"><b class="num">${lastVal}</b><span>now</span></div>
    <div class="stat glass"><b class="num ${diff > 0 ? 'up' : ''}">${diff > 0 ? '+' : ''}${diff}</b><span>growth</span></div>`;
}

// ===================================================================
// Вес
// ===================================================================
async function weightPart(profile) {
  const list = (await db.all('weights')).sort((a, b) => a.date.localeCompare(b.date));
  const last = list.at(-1), first = list[0];
  const diff = last && first ? last.weight - first.weight : 0;
  // Средний вес за 7 дней на каждую дату: сглаживает скачки из-за воды и еды
  const day = (d) => new Date(d + 'T12:00').getTime();
  const avg = list.map((w) => {
    const win = list.filter((x) => x.date <= w.date && day(w.date) - day(x.date) < 7 * 864e5);
    return { t: day(w.date), date: w.date, y: win.reduce((a, x) => a + x.weight, 0) / win.length };
  });
  const avgNow = avg.at(-1);
  // Изменение средней за неделю: с последней средней, которая была 7+ дней назад
  const avgWeekAgo = avgNow && avg.filter((a) => avgNow.t - a.t >= 7 * 864e5).at(-1);
  const weekDiff = avgWeekAgo ? avgNow.y - avgWeekAgo.y : null;
  view.innerHTML = `
    <h1>Progress</h1>
    ${segHtml('weight')}
    <section class="card glass hero-row">
      <div>
        <div class="label">Current weight</div>
        <div class="streak-num num" style="font-size:60px">${last ? kg(last.weight) : '—'}<span class="kg"> kg</span></div>
        ${list.length > 1 ? `<p class="hint">Since ${fmtDate(first.date, { month: 'short', day: 'numeric' })}:
          <b class="${diff < 0 ? 'down' : diff > 0 ? 'up' : ''}">${diff > 0 ? '+' : ''}${kg(diff)} kg</b></p>` : ''}
        ${list.length > 2 ? `<p class="hint">Weekly average: <b>${kg(avgNow.y)} kg</b>${weekDiff != null
          ? ` · <b class="${weekDiff < 0 ? 'down' : weekDiff > 0 ? 'up' : ''}">${weekDiff > 0 ? '+' : ''}${kg(weekDiff)}</b> this week` : ''}</p>` : ''}
      </div>
      ${icon('scale', 'ic-xl float')}
    </section>
    <section class="card glass">
      <div class="card-title"><b>Log weight</b></div>
      <div class="row">
        <input type="number" inputmode="decimal" step="0.1" id="w-val" placeholder="${last ? kg(last.weight) : '60'}" aria-label="Weight, kg">
        <button class="btn" id="w-save" style="flex:0 0 auto;width:auto;min-height:56px">Save</button>
      </div>
    </section>
    ${list.length > 1 ? `<section class="card glass"><div class="card-title"><b>Weight chart</b><span>kg</span></div><div id="chart"></div>
      ${list.length > 2 ? '<div class="chart-legend"><span><i></i>Daily</span><span><i class="tr"></i>Weekly average</span></div>' : ''}</section>` : ''}
    ${list.length ? `<section class="card glass lib">
      <div class="card-title"><b>Entries</b><span>${list.length}</span></div>
      ${list.slice().reverse().slice(0, 30).map((w) => `
        <div class="lib-row"><div><b class="num">${kg(w.weight)} kg</b><small>${fmtDate(w.date)}</small></div>
          <button class="icon-btn small glass" data-del="${w.date}" aria-label="Delete entry">✕</button></div>`).join('')}
    </section>` : ''}`;
  stagger();
  if (list.length > 1) {
    lineChart(view.querySelector('#chart'), list.map((w) => ({ t: new Date(w.date + 'T12:00').getTime(), y: w.weight, tip: fmtDate(w.date, { month: 'long', day: 'numeric' }) })),
      { unit: 'kg', trend: list.length > 2 ? avg : null, trendName: 'avg' });
  }
  view.querySelector('#w-save').onclick = async () => {
    const v = Number(view.querySelector('#w-val').value.replace(',', '.'));
    if (!(v >= 30 && v <= 250)) { toast('Weight must be 30–250 kg'); return; }
    await db.put('weights', { date: today(), weight: v });
    morningCheck();
    // Профиль хранит текущий вес — по нему считается питание
    await db.set('profile', { ...profile, weight: v, updatedAt: Date.now() });
    toast('Weight saved ✓');
    progressScreen({ ...profile, weight: v }, 'weight');
  };
  view.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (!confirm('Delete this weight entry?')) return;
    await db.remove('weights', b.dataset.del);
    const rest = (await db.all('weights')).sort((a, c) => a.date.localeCompare(c.date));
    if (rest.length) await db.set('profile', { ...profile, weight: rest.at(-1).weight });
    progressScreen(await db.get('profile'), 'weight');
  });
}

// ===================================================================
// Фото
// ===================================================================
// Сжимаем фото: длинная сторона до maxSide px, JPEG. Так одно фото весит ~150–300 КБ.
export async function compressImage(file, maxSide = 1080, square = false) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    src = await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  }
  const w0 = src.width, h0 = src.height;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (square) {
    // Квадрат из центра — для аватарки
    const side = Math.min(w0, h0);
    canvas.width = canvas.height = Math.min(maxSide, side);
    g.drawImage(src, (w0 - side) / 2, (h0 - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  } else {
    const k = Math.min(1, maxSide / Math.max(w0, h0));
    canvas.width = Math.round(w0 * k);
    canvas.height = Math.round(h0 * k);
    g.drawImage(src, 0, 0, canvas.width, canvas.height);
  }
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', .82));
  return { blob, w: canvas.width, h: canvas.height };
}

// Имена фото храним отдельно (kv «photoNames»): если пересохранить запись с картинкой,
// iPhone «ломает» картинку до перезапуска приложения
const sortedPhotos = async () => {
  const names = (await db.get('photoNames')) ?? {};
  return (await db.all('photos'))
    .map((p) => (p.id in names ? { ...p, name: names[p.id] || undefined } : p))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
};

// Название фото: своё, или дата + номер за день — «Dec 6, 2026 (2)»
function photoLabel(p, photos, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (p.name) return p.name;
  const same = photos.filter((x) => x.date === p.date);
  const n = same.findIndex((x) => x.id === p.id) + 1;
  return fmtDate(p.date, opts) + (n > 1 ? ` (${n})` : '');
}

async function photosPart(profile) {
  const photos = await sortedPhotos();
  // Группируем по месяцам
  const groups = {};
  for (const p of photos.slice().reverse()) {
    const m = new Date(p.date + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    (groups[m] ??= []).push(p);
  }
  view.innerHTML = `
    <h1>Progress</h1>
    ${segHtml('photos')}
    <label class="btn big shine photo-add">${icon('camera')} Add photo
      <input type="file" accept="image/*" id="ph-input" hidden></label>
    ${photos.length >= 2 ? '<a class="btn secondary" href="#progress/compare">↔ Compare before / after</a>' : ''}
    ${photos.length ? Object.entries(groups).map(([m, list]) => `
      <h2 class="month">${m}</h2>
      <div class="gallery">${list.map((p) => `
        <button class="ph" data-id="${p.id}"><img src="${urlOf(p.blob)}" alt="${esc(photoLabel(p, photos))}" loading="lazy">
          <span>${esc(photoLabel(p, photos, { month: 'short', day: 'numeric' }))}</span></button>`).join('')}
      </div>`).join('')
    : `<div class="card glass placeholder">${mascot('selfie', 'happy', 'm-md')}No photos yet</div>`}`;
  stagger();

  view.querySelector('#ph-input').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    toast('Saving photo…');
    try {
      const { blob, w, h } = await compressImage(file);
      const weights = (await db.all('weights')).sort((a, b) => a.date.localeCompare(b.date));
      await db.put('photos', { date: today(), blob, w, h, weight: weights.at(-1)?.weight ?? profile.weight, createdAt: Date.now() });
      toast('Photo saved ✓');
      morningCheck();
      progressScreen(profile, 'photos');
    } catch (err) {
      console.error(err);
      toast('Couldn’t save the photo');
    }
  };
  view.querySelectorAll('.ph').forEach((b) => b.onclick = () => openPhoto(profile, photos.find((p) => p.id === Number(b.dataset.id)), photos));
}

// Фото на весь экран
function openPhoto(profile, p, photos) {
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = `
    <img src="${urlOf(p.blob)}" alt="">
    <div class="lb-bar">
      <div class="lb-name"><input id="lb-name" maxlength="40" value="${esc(p.name ?? '')}" placeholder="${esc(photoLabel({ ...p, name: '' }, photos))}" aria-label="Photo name">
        <small>${fmtDate(p.date)}${p.weight ? ` · ${kg(p.weight)} kg` : ''}</small></div>
      <button class="icon-btn glass" id="lb-del" aria-label="Delete photo">🗑</button>
      <button class="icon-btn glass" id="lb-close" aria-label="Close">✕</button>
    </div>`;
  document.body.appendChild(box);
  let renamed = false, closed = false;
  const name = box.querySelector('#lb-name');
  // Сохраняем имя, если оно изменилось (и при закрытии — iPhone закрывает раньше, чем срабатывает onchange)
  const saveName = async () => {
    const v = name.value.trim() || undefined;
    if (v === (p.name || undefined)) return;
    p.name = v;
    renamed = true;
    const names = (await db.get('photoNames')) ?? {};
    names[p.id] = v ?? '';
    await db.set('photoNames', names);
    toast(v ? 'Name saved' : 'Name removed');
  };
  const close = async () => {
    if (closed) return;
    closed = true;
    box.classList.add('out'); setTimeout(() => box.remove(), 220);
    await saveName();
    if (renamed && location.hash.startsWith('#progress')) progressScreen(profile, 'photos');
  };
  name.onchange = saveName;
  name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
  box.querySelector('#lb-close').onclick = close;
  box.querySelector('img').onclick = close;
  box.querySelector('#lb-del').onclick = async () => {
    if (!confirm('Delete this photo? It can’t be restored.')) return;
    await db.remove('photos', p.id);
    close();
    progressScreen(profile, 'photos');
  };
  window.addEventListener('hashchange', close, { once: true });
}

// Сравнение «до / после»: ползунок или рядом
async function comparePart(profile, mode = 'slider') {
  const photos = await sortedPhotos();
  if (photos.length < 2) { location.hash = '#progress/photos'; return; }
  let a = photos[0], b = photos.at(-1);
  // «До» всегда раньше «после» (и не та же самая фотка): лишние варианты в списке неактивны
  const idx = (p) => photos.indexOf(p);
  const option = (p, sel, off) => `<option value="${p.id}" ${p.id === sel.id ? 'selected' : ''}${off ? ' disabled' : ''}>${esc(photoLabel(p, photos))}${p.weight ? ` · ${kg(p.weight)} kg` : ''}</option>`;

  const draw = () => {
    releasePhotos();
    const days = Math.round((new Date(b.date) - new Date(a.date)) / 864e5);
    const dw = a.weight && b.weight ? b.weight - a.weight : null;
    view.innerHTML = `
      <a class="back" href="#progress/photos">‹ Photos</a>
      <h1>Before / after</h1>
      <div class="row cmp-pick">
        <label><small>Before</small><select id="pa">${photos.map((p) => option(p, a, idx(p) >= idx(b))).join('')}</select></label>
        <label><small>After</small><select id="pb">${photos.map((p) => option(p, b, idx(p) <= idx(a))).join('')}</select></label>
      </div>
      <nav class="seg glass" style="--n:2"><i class="seg-blob" style="transform:translateX(${mode === 'side' ? 100 : 0}%)"></i>
        <a href="#progress/compare:slider" class="${mode !== 'side' ? 'on' : ''}">Slider</a>
        <a href="#progress/compare:side" class="${mode === 'side' ? 'on' : ''}">Side by side</a></nav>
      ${mode === 'side'
        ? `<div class="side">
            <figure><img src="${urlOf(a.blob)}" alt="Before"><figcaption>${esc(photoLabel(a, photos))}</figcaption></figure>
            <figure><img src="${urlOf(b.blob)}" alt="After"><figcaption>${esc(photoLabel(b, photos))}</figcaption></figure></div>`
        : `<div class="slider" id="slider" data-noswipe style="--p:50%; aspect-ratio:${b.w}/${b.h}">
            <img src="${urlOf(a.blob)}" alt="Before" class="s-a">
            <img src="${urlOf(b.blob)}" alt="After" class="s-b">
            <div class="s-line"><span>‹ ›</span></div>
            <em class="s-tag l">Before</em><em class="s-tag r">After</em>
          </div>`}
      <section class="stats" style="grid-template-columns:repeat(2,1fr)">
        <div class="stat glass"><b class="num">${days}</b><span>${plural(days, 'day')} apart</span></div>
        <div class="stat glass"><b class="num">${dw == null ? '—' : (dw > 0 ? '+' : '') + kg(dw)}</b><span>kg change</span></div>
      </section>`;
    stagger();
    const pick = (v) => photos.find((p) => p.id === Number(v));
    view.querySelector('#pa').onchange = (e) => { const p = pick(e.target.value); if (idx(p) < idx(b)) a = p; draw(); };
    view.querySelector('#pb').onchange = (e) => { const p = pick(e.target.value); if (idx(p) > idx(a)) b = p; draw(); };
    const s = view.querySelector('#slider');
    if (s) {
      const move = (x) => {
        const r = s.getBoundingClientRect();
        s.style.setProperty('--p', `${Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))}%`);
      };
      // Двигаем только за круглую ручку в центре линии (с запасом под палец), а не тапом в любое место фото
      let grab = null;
      const onHandle = (e) => {
        const r = s.querySelector('.s-line span').getBoundingClientRect();
        return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) <= Math.max(r.width, 44) / 2 + 12;
      };
      s.addEventListener('pointerdown', (e) => {
        if (!onHandle(e)) return;
        const r = s.querySelector('.s-line').getBoundingClientRect();
        grab = e.clientX - (r.left + r.width / 2);  // чтобы ручка не прыгала под палец
        s.setPointerCapture(e.pointerId);
        s.classList.add('grab');
      });
      s.addEventListener('pointermove', (e) => { if (grab != null) move(e.clientX - grab); });
      const drop = () => { grab = null; s.classList.remove('grab'); };
      s.addEventListener('pointerup', drop);
      s.addEventListener('pointercancel', drop);
    }
  };
  draw();
}
