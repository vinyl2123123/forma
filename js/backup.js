// Этап 5. Резервная копия: все данные и фото в один файл .json и обратно.
import { db, today } from './db.js';

const STORES = ['workouts', 'weights', 'photos', 'exercises', 'meals'];
const NOT_SAVED = ['current']; // недоделанная тренировка — не нужна в копии

const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

// Картинки (Blob) превращаем в текст и обратно
async function pack(v) {
  if (v instanceof Blob) return { __blob: await toDataUrl(v) };
  if (Array.isArray(v)) return Promise.all(v.map(pack));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = await pack(x);
    return out;
  }
  return v;
}
async function unpack(v) {
  if (v && typeof v === 'object' && typeof v.__blob === 'string') return (await fetch(v.__blob)).blob();
  if (Array.isArray(v)) return Promise.all(v.map(unpack));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = await unpack(x);
    return out;
  }
  return v;
}

export async function makeBackup() {
  const kv = {};
  for (const k of await db.keys('kv')) if (!NOT_SAVED.includes(k)) kv[k] = await pack(await db.get(k));
  const data = { app: 'forma', version: 1, date: new Date().toISOString(), kv };
  for (const st of STORES) data[st] = await pack(await db.all(st));
  return new File([JSON.stringify(data)], `forma-backup-${today()}.json`, { type: 'application/json' });
}

// Сохранить: на iPhone открывается меню «Поделиться» → «Сохранить в Файлы»
export async function saveBackup() {
  const file = await makeBackup();
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name === 'AbortError') return false; throw e; }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  await db.set('lastBackup', Date.now());
  return true;
}

// Восстановить: стираем всё и записываем данные из файла
export async function restoreBackup(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== 'forma' || !data.kv) throw new Error('This isn’t a Forma backup');
  for (const st of ['kv', ...STORES]) await db.clear(st);
  for (const [k, v] of Object.entries(data.kv)) await db.set(k, await unpack(v));
  for (const st of STORES) for (const row of data[st] ?? []) await db.put(st, await unpack(row));
  await db.set('lastBackup', Date.parse(data.date) || Date.now());
}

// Пора ли напомнить о копии: есть тренировки, а копии нет больше 14 дней
export async function backupDue() {
  const [last, n] = await Promise.all([db.get('lastBackup'), db.count('workouts')]);
  return n > 0 && (!last || Date.now() - last > 14 * 864e5);
}
