// Питание: дневная норма калорий и БЖУ (этап 4) + учёт съеденного (версия 2).
import { view, countUp, stagger, mascot, icon, esc, toast } from './ui.js';
import { today } from './db.js';
import { parseFood, mealsOf, dailyTotals, addMeal, removeMeal, verdict } from './food.js';
import { compressImage } from './progress.js';

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const dayName = (d) => new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
let urls = [];
const urlOf = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };

// ===== Сегодня: съедено против нормы, список еды, добавление, история =====
async function foodHtml(n) {
  urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
  const meals = await mealsOf();
  const sum = meals.reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, fat: a.fat + m.fat, carbs: a.carbs + m.carbs }), { kcal: 0, protein: 0, fat: 0, carbs: 0 });
  const pct = Math.min(100, (sum.kcal / n.kcal) * 100);
  const totals = await dailyTotals();
  const days = Object.keys(totals).filter((d) => d !== today()).sort().reverse().slice(0, 14);
  const bar = (m) => `
    <div class="fd-mac"><span><span class="dot ${m.cls}"></span>${m.name}</span>
      <b class="num">${fmt(sum[m.key])}<small> / ${n[m.key]} g</small></b>
      <i class="fd-bar"><i class="${m.cls}" style="width:${Math.min(100, (sum[m.key] / n[m.key]) * 100)}%"></i></i></div>`;
  return `
    <section class="card glass fd-today">
      <div class="card-title"><b>Today</b><span class="fd-v ${meals.length ? verdict(sum.kcal, n.kcal).cls : ''}">${meals.length ? verdict(sum.kcal, n.kcal).text : ''}</span></div>
      <div class="kcal"><b class="num grad-text">${fmt(sum.kcal)}</b><span>/ ${fmt(n.kcal)} kcal</span></div>
      <i class="fd-bar big"><i style="width:${pct}%"></i></i>
      <div class="fd-macs">${MACROS.map(bar).join('')}</div>
    </section>

    <button class="btn big shine" id="fd-add">＋ Add food</button>
    <section class="card glass fd-form" id="fd-form" hidden>
      <div class="field"><label for="fd-text">Paste from Claude</label>
        <textarea id="fd-text" rows="2" placeholder="Chicken & rice — 650 kcal · P 38 · F 20 · C 70"></textarea></div>
      <button class="btn secondary" id="fd-paste">Paste</button>
      <div class="field"><label for="fd-name">Name</label><input id="fd-name" maxlength="60" placeholder="Meal"></div>
      <div class="fd-nums">
        <div class="field"><label for="fd-kcal">kcal</label><input id="fd-kcal" type="number" inputmode="numeric"></div>
        <div class="field"><label for="fd-p">P, g</label><input id="fd-p" type="number" inputmode="decimal"></div>
        <div class="field"><label for="fd-f">F, g</label><input id="fd-f" type="number" inputmode="decimal"></div>
        <div class="field"><label for="fd-c">C, g</label><input id="fd-c" type="number" inputmode="decimal"></div>
      </div>
      <label class="btn secondary" id="fd-ph-btn">${icon('camera')} <span id="fd-ph-t">Add photo</span><input type="file" accept="image/*" id="fd-ph" hidden></label>
      <button class="btn" id="fd-save">Save</button>
    </section>

    ${meals.length ? `<section class="card glass lib fd-list">
      ${meals.map((m) => `
        <div class="lib-row fd-meal">
          ${m.blob ? `<img class="fd-img" src="${urlOf(m.blob)}" alt="">` : `<span class="plan-ic">${icon('salad')}</span>`}
          <div><b>${esc(m.name || 'Meal')}</b><small>P ${fmt(m.protein)} · F ${fmt(m.fat)} · C ${fmt(m.carbs)}</small></div>
          <span class="plan-amount num">${fmt(m.kcal)}<small>kcal</small></span>
          <button class="icon-btn small" data-del="${m.id}" aria-label="Delete">✕</button>
        </div>`).join('')}
    </section>` : ''}

    ${days.length ? `<h2>History</h2>
    <section class="card glass lib fd-hist">
      ${days.map((d) => {
        const t = totals[d], v = verdict(t.kcal, n.kcal);
        return `<div class="lib-row"><div><b>${dayName(d)}</b><small class="fd-v ${v.cls}">${v.text}</small>
            <i class="fd-bar"><i class="${v.cls}" style="width:${Math.min(100, (t.kcal / n.kcal) * 100)}%"></i></i></div>
          <span class="plan-amount num">${fmt(t.kcal)}<small>P ${fmt(t.protein)} g</small></span></div>`;
      }).join('')}
    </section>` : ''}

    <h2>Daily target</h2>`;
}

function bindFood(p) {
  const $ = (s) => view.querySelector(s);
  const form = $('#fd-form');
  let photo = null;
  $('#fd-add').onclick = () => { form.hidden = !form.hidden; if (!form.hidden) $('#fd-text').focus(); };
  const fill = () => {
    const f = parseFood($('#fd-text').value);
    if (!f) return;
    if (f.name) $('#fd-name').value = f.name;
    $('#fd-kcal').value = f.kcal; $('#fd-p').value = f.protein; $('#fd-f').value = f.fat; $('#fd-c').value = f.carbs;
  };
  $('#fd-text').oninput = fill;
  $('#fd-paste').onclick = async () => {
    try { $('#fd-text').value = await navigator.clipboard.readText(); fill(); }
    catch { $('#fd-text').focus(); toast('Long-press the field and tap Paste'); }
  };
  $('#fd-ph').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { photo = (await compressImage(file, 720)).blob; $('#fd-ph-t').textContent = 'Photo added ✓'; }
    catch { toast('Couldn’t read the photo'); }
  };
  $('#fd-save').onclick = async () => {
    const v = (id) => Number(String($(id).value).replace(',', '.')) || 0;
    const meal = { name: $('#fd-name').value.trim(), kcal: Math.round(v('#fd-kcal')), protein: v('#fd-p'), fat: v('#fd-f'), carbs: v('#fd-c') };
    if (!meal.kcal) meal.kcal = Math.round(meal.protein * 4 + meal.fat * 9 + meal.carbs * 4);
    if (!meal.kcal) { toast('Paste the line or enter kcal'); return; }
    await addMeal({ ...meal, ...(photo ? { blob: photo } : {}) });
    toast('Saved ✓');
    nutritionScreen(p);
  };
  view.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (!confirm('Delete this meal?')) return;
    await removeMeal(Number(b.dataset.del));
    nutritionScreen(p);
  });
}

const GOAL = {
  lose: { k: -0.15, text: '−15% to lose weight slowly' },
  keep: { k: 0, text: 'no change — stay at your weight' },
  gain: { k: 0.10, text: '+10% to build muscle' },
};
const PROTEIN = { lose: 2.0, keep: 1.6, gain: 1.8 }; // граммов белка на 1 кг веса
const FAT = 0.9;                                    // граммов жира на 1 кг веса

// Расчёт нормы. p — профиль: sex, age, height (см), weight (кг), activity (коэффициент), goal
export function calcNutrition(p) {
  const w = Number(p.weight), h = Number(p.height), age = Number(p.age);
  const act = Number(p.activity) || 1.2;
  const goal = GOAL[p.goal] ? p.goal : 'keep';
  // Базовый обмен по формуле Миффлина – Сан Жеора
  const bmr = 10 * w + 6.25 * h - 5 * age + (p.sex === 'f' ? -161 : 5);
  const tdee = bmr * act;
  // Подросткам (до 18) не урезаем сильно: организм ещё растёт
  let k = GOAL[goal].k;
  const teen = age < 18;
  if (teen && k < -0.10) k = -0.10;
  const floor = p.sex === 'f' ? 1200 : 1500; // ниже этого не опускаемся
  const kcal = Math.max(floor, Math.round(tdee * (1 + k) / 10) * 10);

  const protein = Math.round(w * PROTEIN[goal]);
  const fat = Math.round(w * FAT);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), act, goal, k, teen, kcal, protein, fat, carbs };
}

const MACROS = [
  { key: 'protein', name: 'Protein', per: 4, cls: 'm-p', note: 'muscles & recovery' },
  { key: 'fat',     name: 'Fat',     per: 9, cls: 'm-f', note: 'hormones & energy' },
  { key: 'carbs',   name: 'Carbs',   per: 4, cls: 'm-c', note: 'fuel for workouts' },
];

export async function nutritionScreen(p) {
  if (!p?.weight || !p?.height || !p?.age) {
    view.innerHTML = `<h1>Nutrition</h1>
      <div class="card glass placeholder">${mascot('salad', 'happy', 'm-lg')}Fill in your age, height and weight in Profile to see your daily target.</div>`;
    stagger();
    return;
  }
  const n = calcNutrition(p);
  const share = (m) => Math.round((n[m.key] * m.per / n.kcal) * 100);
  const goalPct = Math.round(n.k * 100);

  view.innerHTML = `
    <h1>Food</h1>
    ${await foodHtml(n)}

    <section class="card glass kcal-card">
      <div>
        <div class="kcal"><b class="num grad-text" id="kcal">0</b><span>kcal</span></div>
      </div>
      ${mascot('salad', 'happy', 'm-md')}
    </section>

    <section class="card glass">
      <div class="card-title"><b>Macros</b><span>grams a day</span></div>
      <div class="split" role="img" aria-label="Protein ${share(MACROS[0])}%, fat ${share(MACROS[1])}%, carbs ${share(MACROS[2])}% of calories">
        ${MACROS.map((m) => `<i class="${m.cls}" style="flex:${share(m)}"></i>`).join('')}
      </div>
      <div class="macros">
        ${MACROS.map((m) => `
          <div class="macro">
            <span class="dot ${m.cls}"></span>
            <b class="num" data-n="${n[m.key]}">0</b><small>g</small>
            <span class="m-name">${m.name} · ${share(m)}%</span>
            <span class="m-note">${m.note}</span>
          </div>`).join('')}
      </div>
    </section>

    <details class="card glass tech how">
      <summary>How it’s calculated</summary>
      <div class="calc">
        <div class="list-row"><span>Base metabolism<small>what your body burns at rest</small></span><span class="v">${n.bmr} kcal</span></div>
        <div class="list-row"><span>× activity ${n.act}<small>your daily movement</small></span><span class="v">${n.tdee} kcal</span></div>
        <div class="list-row"><span>Goal ${goalPct ? `${goalPct > 0 ? '+' : '−'}${Math.abs(goalPct)}%` : '0%'}<small>${n.teen && p.goal === 'lose' ? 'gentle −10% while you’re under 18' : GOAL[n.goal].text}</small></span><span class="v"><b>${n.kcal} kcal</b></span></div>
        <div class="list-row"><span>Protein<small>${PROTEIN[n.goal]} g per kg of body weight</small></span><span class="v">${n.protein} g</span></div>
        <div class="list-row"><span>Fat<small>${FAT} g per kg of body weight</small></span><span class="v">${n.fat} g</span></div>
        <div class="list-row"><span>Carbs<small>the rest of the calories</small></span><span class="v">${n.carbs} g</span></div>
      </div>
      <p class="hint">Mifflin–St Jeor formula. Log a new weight in Progress and the numbers update by themselves.</p>
    </details>

    <div class="note glass">${icon('target')}<span><b>~${Math.round(n.protein / 3)} g protein</b> per meal · 3 meals a day</span></div>`;

  stagger();
  bindFood(p);
  countUp(view.querySelector('#kcal'), n.kcal);
  view.querySelectorAll('.macro b[data-n]').forEach((el) => countUp(el, Number(el.dataset.n)));
}
