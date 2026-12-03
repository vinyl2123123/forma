// Этап 4. Питание: дневная норма калорий, белков, жиров и углеводов.
// Только расчёт по формуле, без подсчёта еды.
import { view, countUp, stagger, mascot, icon } from './ui.js';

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

export function nutritionScreen(p) {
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
    <h1>Nutrition</h1>
    <p class="subtitle">Your daily target</p>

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
  countUp(view.querySelector('#kcal'), n.kcal);
  view.querySelectorAll('.macro b[data-n]').forEach((el) => countUp(el, Number(el.dataset.n)));
}
