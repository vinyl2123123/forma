// Этап 5. Напоминания (Web Push через свой Cloudflare Worker) и шаги из «Здоровья».
// Сервер хранит только техническую «адресную метку» телефона, часы напоминаний и шаги.
import { db, today } from './db.js';
import { byDay, streaks } from './activity.js';

const DEFAULTS = { url: '', on: false, from: 17, to: 21, every: 2, mOn: false, mAt: 7 * 60 };

export async function getSettings() {
  return { ...DEFAULTS, ...(await db.get('remind')) };
}
export async function saveSettings(patch) {
  const s = { ...(await getSettings()), ...patch };
  await db.set('remind', s);
  return s;
}

// Случайный номер этого телефона (не связан с личными данными)
export async function deviceId() {
  let id = await db.get('deviceId');
  if (!id) {
    id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await db.set('deviceId', id);
  }
  return id;
}

const base = (url) => url.trim().replace(/\/+$/, '');

// Запрос к серверу. Без заголовка Content-Type, чтобы браузеру не нужен был лишний «предварительный» запрос.
async function api(path, body = {}, url) {
  url = url ?? (await getSettings()).url;
  if (!url) throw new Error('no server');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(base(url) + path, {
      method: 'POST', body: JSON.stringify({ id: await deviceId(), ...body }), signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    if (data.steps) await db.set('steps', data.steps);
    return data;
  } finally { clearTimeout(timer); }
}

// Открыто ли приложение с экрана «Домой» (только там iPhone разрешает уведомления)
export const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const pushSupported = () => 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;

async function streakNow() {
  const s = streaks(byDay(await db.all('workouts')));
  return { streak: s.current, doneDate: s.doneToday ? today() : null };
}

// Последний вес и самый первый — для виджета
async function weightNow() {
  const ws = (await db.all('weights')).filter((w) => w.weight > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  return ws.length ? { weight: ws.at(-1).weight, weightDate: ws.at(-1).date, weightStart: ws[0].weight } : {};
}

const b64uBytes = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

// Отправить серверу текущие настройки (и, если есть, подписку)
export async function sync(extra = {}) {
  const s = await getSettings();
  return api('/sync', {
    on: s.on, from: s.from, to: s.to, every: s.every, mOn: s.mOn, mAt: s.mAt,
    ...(await morningDone() ? { mDone: today() } : {}),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    origin: location.origin,
    ...(await streakNow()),
    ...(await weightNow()),
    ...extra,
  }, s.url);
}

// Включить напоминания: разрешение → подписка → сервер.
// kind: 'on' — «Потренируемся?», 'mOn' — утреннее «вес + фото»
export async function enable(kind = 'on') {
  const s = await getSettings();
  if (!s.url) throw new Error('Paste your server address first');
  if (!pushSupported()) throw new Error('Open Forma from the Home Screen');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked in Settings');
  const reg = await navigator.serviceWorker.ready;
  const res = await fetch(base(s.url) + '/vapid');
  if (!res.ok) throw new Error('Server not found');
  const { key } = await res.json();
  let sub = await reg.pushManager.getSubscription();
  // Если подписка сделана под другой сервер — переподписываемся
  const same = sub && btoa(String.fromCharCode(...new Uint8Array(sub.options?.applicationServerKey ?? []))).replace(/=+$/, '')
    === btoa(String.fromCharCode(...b64uBytes(key))).replace(/=+$/, '');
  if (sub && !same) { await sub.unsubscribe(); sub = null; }
  sub = sub ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(key) });
  await saveSettings({ [kind]: true });
  return sync({ [kind]: true, sub: sub.toJSON() });
}

export async function disable(kind = 'on') {
  await saveSettings({ [kind]: false });
  return sync({ [kind]: false }).catch(() => {});
}

// ----- Утро: вес + фото -----
// Сегодня уже есть и вес, и фото?
export async function morningState() {
  const d = today();
  const [weights, photos] = await Promise.all([db.all('weights'), db.all('photos')]);
  return { weight: weights.find((w) => w.date === d)?.weight ?? null, photos: photos.filter((p) => p.date === d).length };
}
const morningDone = async () => { const m = await morningState(); return m.weight != null && m.photos > 0; };
// После сохранения веса или фото: если всё сделано, сегодня утром больше не напоминать
export async function morningCheck() {
  const s = await getSettings();
  if (s.url) api('/state', { ...(await streakNow()), ...(await weightNow()) }, s.url).catch(() => {}); // обновить виджет
  if (!s.url || !s.mOn || (await db.get('mDoneSent')) === today() || !(await morningDone())) return;
  try { await api('/mdone', { date: today() }, s.url); await db.set('mDoneSent', today()); } catch { /* нет сети */ }
}
export const morningSnooze = (hours) => api('/msnooze', { hours });

export const sendTest = () => api('/test');
export const snooze = (hours) => api('/snooze', { hours });
export const skipToday = () => api('/skip', { date: today() });

// После сохранения тренировки: сегодня больше не напоминать
export async function markDone() {
  const s = await getSettings();
  if (!s.url) return;
  try { await api('/done', { date: today(), ...(await streakNow()) }, s.url); } catch { /* нет сети — не страшно */ }
}

// Шаги: сначала то, что уже сохранено, потом свежие с сервера
export const cachedSteps = async () => (await db.get('steps')) ?? {};
export async function pullSteps() {
  const s = await getSettings();
  if (!s.url) return null;
  try { return (await api('/state', { ...(await streakNow()), ...(await weightNow()) }, s.url)).steps; } catch { return null; }
}

// Ссылка для «Команд»: в конец дописывается число шагов
export async function shortcutUrl() {
  const s = await getSettings();
  return s.url ? `${base(s.url)}/steps?id=${await deviceId()}&n=` : '';
}

// Ссылка для будильника: «Будильник выключен» → эта ссылка → сразу уведомление «Доброе утро»
export async function wakeUrl() {
  const s = await getSettings();
  return s.url ? `${base(s.url)}/wake?id=${await deviceId()}` : '';
}

// Ссылка с данными для виджета Scriptable
export async function widgetUrl() {
  const s = await getSettings();
  return s.url ? `${base(s.url)}/widget?id=${await deviceId()}` : '';
}
