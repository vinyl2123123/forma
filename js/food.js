// Учёт еды: строку от Claude («Chicken & rice — 650 kcal · P 38 · F 20 · C 70») вставляют в приложение,
// оно раскладывает её на калории и БЖУ. Всё хранится на телефоне (хранилище meals).
import { db, today } from './db.js';

const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const SP = String.raw`\s*`;
const num = (s) => Math.round(Number(String(s).replace(',', '.')) * 10) / 10;
// Буква/слово перед числом: «P 38», «protein: 38», «Б 38», «белки 38»
const near = (text, words) => {
  const w = `(?:${words})`;
  const m = text.match(new RegExp(`(?:^|[^a-zа-яё])${w}${SP}[:=]?${SP}${NUM}`, 'i'))
    ?? text.match(new RegExp(`${NUM}${SP}(?:g|г)?${SP}${w}(?![a-zа-яё])`, 'i'));
  return m ? num(m[1]) : null;
};

export function parseFood(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const kcal = (() => {
    const m = t.match(new RegExp(`${NUM}${SP}(?:kcal|ккал|cal|кал)`, 'i')) ?? t.match(new RegExp(`(?:kcal|ккал)${SP}[:=]?${SP}${NUM}`, 'i'));
    return m ? Math.round(num(m[1])) : null;
  })();
  const protein = near(t, 'p|protein|prot|б|белк[а-яё]*|белок');
  const fat = near(t, 'f|fat|fats|ж|жир[а-яё]*');
  const carbs = near(t, 'c|carbs?|carbohydrates?|у|углевод[а-яё]*');
  if (kcal == null && protein == null && fat == null && carbs == null) return null;
  // Название — то, что до первого тире или числа
  const name = (t.split(/\s[—–-]\s|:\s/)[0].match(/^[^\d]*[a-zа-яё][^\d]*$/i)?.[0] ?? '').trim().slice(0, 60);
  const est = kcal ?? Math.round((protein ?? 0) * 4 + (fat ?? 0) * 9 + (carbs ?? 0) * 4);
  return { name, kcal: est, protein: protein ?? 0, fat: fat ?? 0, carbs: carbs ?? 0 };
}

export const mealsOf = async (date = today()) =>
  (await db.all('meals')).filter((m) => m.date === date).sort((a, b) => a.createdAt - b.createdAt);

// Сумма за каждый день: { '2026-12-04': { kcal, protein, fat, carbs, n } }
export async function dailyTotals() {
  const out = {};
  for (const m of await db.all('meals')) {
    const d = (out[m.date] ??= { kcal: 0, protein: 0, fat: 0, carbs: 0, n: 0 });
    d.kcal += m.kcal; d.protein += m.protein; d.fat += m.fat; d.carbs += m.carbs; d.n++;
  }
  return out;
}

export const addMeal = (m) => db.put('meals', { ...m, date: m.date ?? today(), createdAt: Date.now() });
export const removeMeal = (id) => db.remove('meals', id);

// Насколько день попал в норму: в пределах ±10 % — «on target»
export function verdict(kcal, target) {
  const r = kcal / target;
  if (r < .9) return { cls: 'under', text: `${Math.round(target - kcal).toLocaleString('en-US')} under` };
  if (r > 1.1) return { cls: 'over', text: `${Math.round(kcal - target).toLocaleString('en-US')} over` };
  return { cls: 'ok', text: 'on target' };
}
