// Этап 5. Напоминания (Web Push через свой Cloudflare Worker) и шаги из «Здоровья».
// Сервер хранит только техническую «адресную метку» телефона, часы напоминаний и шаги.
import { db, today } from './db.js';
import { byDay, streaks } from './activity.js';

const DEFAULTS = { url: '', on: false, from: 17, to: 21, every: 2 };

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

const b64uBytes = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

// Отправить серверу текущие настройки (и, если есть, подписку)
export async function sync(extra = {}) {
  const s = await getSettings();
  return api('/sync', {
    on: s.on, from: s.from, to: s.to, every: s.every,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    origin: location.origin,
    ...(await streakNow()),
    ...extra,
  }, s.url);
}

// Включить напоминания: разрешение → подписка → сервер
export async function enable() {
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
  await saveSettings({ on: true });
  return sync({ on: true, sub: sub.toJSON() });
}

export async function disable() {
  await saveSettings({ on: false });
  return sync({ on: false }).catch(() => {});
}

export const sendTest = () => api('/test');
export const snooze = (hours) => api('/snooze', { hours });
export const skipToday = () => api('/skip', { date: today() });

// После сохранения тренировки: сегодня больше не напоминать
export async function markDone() {
  const s = await getSettings();
  if (!s.url) return;
  try { await api('/done', { date: today(), streak: (await streakNow()).streak }, s.url); } catch { /* нет сети — не страшно */ }
}

// Шаги: сначала то, что уже сохранено, потом свежие с сервера
export const cachedSteps = async () => (await db.get('steps')) ?? {};
export async function pullSteps() {
  const s = await getSettings();
  if (!s.url) return null;
  try { return (await api('/state', {}, s.url)).steps; } catch { return null; }
}

// Ссылка для «Команд»: в конец дописывается число шагов
export async function shortcutUrl() {
  const s = await getSettings();
  return s.url ? `${base(s.url)}/steps?id=${await deviceId()}&n=` : '';
}
