// Сервер напоминаний для Forma (Cloudflare Worker, бесплатный тариф).
//
// Что делает:
//  • раз в 15 минут проверяет, пора ли напомнить о тренировке, и присылает уведомление (Web Push);
//  • помнит «напомнить через час», «сегодня не получится» и «сегодня уже тренировался»;
//  • каждое утро в выбранное время напоминает взвеситься и сделать фото (можно отложить);
//  • принимает шаги из «Команд» iPhone и отдаёт их приложению.
//
// Хранит только: адрес для уведомлений телефона, часы напоминаний, часовой пояс и шаги.
// Нужна привязка KV с именем REMIND и расписание (Cron) «*/15 * * * *». Подробно — в SETUP_REMINDERS.md.

const enc = new TextEncoder();
const subtle = crypto.subtle;

// ---------- мелкие помощники ----------
const b64u = {
  enc(buf) {
    let s = '';
    for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  },
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const text = (t, status = 200) => new Response(t, { status, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });

// Местная дата и минуты от полуночи в часовом поясе пользователя
function localNow(tz, t) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(t));
  } catch {
    return localNow('UTC', t);
  }
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

// ---------- ключи VAPID (создаются сами при первом запуске и хранятся в KV) ----------
async function getVapid(env) {
  const saved = await env.REMIND.get('vapid', 'json');
  if (saved) return saved;
  const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const vapid = {
    jwk: await subtle.exportKey('jwk', pair.privateKey),
    pub: b64u.enc(await subtle.exportKey('raw', pair.publicKey)),
  };
  await env.REMIND.put('vapid', JSON.stringify(vapid));
  return vapid;
}

async function vapidHeader(vapid, endpoint, subject) {
  const key = await subtle.importKey('jwk', vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u.enc(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u.enc(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: subject,
  })));
  const sig = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${claims}`));
  return `vapid t=${head}.${claims}.${b64u.enc(sig)}, k=${vapid.pub}`;
}

// ---------- шифрование уведомления (стандарт RFC 8291, «aes128gcm») ----------
async function hkdf(salt, ikm, info, length) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

async function encryptPayload(sub, payload) {
  const uaPublic = b64u.dec(sub.keys.p256dh);
  const auth = b64u.dec(sub.keys.auth);
  const local = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await subtle.exportKey('raw', local.publicKey));
  const uaKey = await subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));

  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(enc.encode(payload), new Uint8Array([2]))));

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

async function sendPush(env, rec, message) {
  const vapid = await getVapid(env);
  const subject = /^https:\/\//.test(rec.origin || '') ? new URL(rec.origin).origin : 'mailto:forma@example.com';
  const body = await encryptPayload(rec.sub, JSON.stringify(message));
  const res = await fetch(rec.sub.endpoint, {
    method: 'POST',
    headers: {
      TTL: '3600',
      Urgency: 'high',
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      Authorization: await vapidHeader(vapid, rec.sub.endpoint, subject),
    },
    body,
  });
  return res.status;
}

// ---------- когда напоминать ----------
// Окно — с from до to часов (местное время). Первое напоминание — в начале окна,
// дальше — каждые `every` часов, пока не будет тренировки, «сегодня не получится» или конца окна.
function shouldSend(rec, now) {
  if (!rec?.on || !rec.sub) return false;
  const { date, minutes } = localNow(rec.tz, now);
  if (rec.doneDate === date || rec.skipDate === date) return false;
  if (minutes < rec.from * 60 || minutes >= rec.to * 60) return false;
  if (rec.snoozeUntil && now < rec.snoozeUntil) return false;
  if (rec.snoozeUntil && (rec.lastSent ?? 0) < rec.snoozeUntil) return true;  // «напомнить позже» — время пришло
  if (!rec.lastSent || localNow(rec.tz, rec.lastSent).date !== date) return true; // первое за день
  return now - rec.lastSent >= rec.every * 3600e3 - 60e3;
}

// Утреннее «вес + фото»: один раз в выбранное время (mAt — минуты от полуночи),
// потом только если отложили. Не шлём, если сегодня уже взвесился и сфотографировался.
function shouldSendMorning(rec, now) {
  if (!rec?.mOn || !rec.sub || rec.mAt == null) return false;
  const { date, minutes } = localNow(rec.tz, now);
  if (rec.mDone === date) return false;
  if (rec.mSnooze && now < rec.mSnooze) return false;
  if (rec.mSnooze && (rec.mLast ?? 0) < rec.mSnooze) return true;            // отложенное — время пришло
  if (minutes < rec.mAt) return false;
  return !rec.mLast || localNow(rec.tz, rec.mLast).date !== date;           // первое за день
}

const MESSAGES = [
  { title: 'Потренируемся? 💪', body: 'Дракончик готов, ждёт только тебя.' },
  { title: 'Быстрая тренировка?', body: 'Хватит и 15 минут дома.' },
  { title: 'Пора размяться 🐉', body: 'Нажми, чтобы начать, или отложи.' },
];
// 1 день, 2 дня, 5 дней
const ruDays = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дня' : 'дней');
function messageFor(rec) {
  if (rec.streak > 0) return { title: `Серия ${rec.streak} ${ruDays(rec.streak)} подряд 🔥`, body: 'Короткая тренировка сегодня — и серия не прервётся.' };
  return MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
}

async function tick(env, now = Date.now()) {
  const list = await env.REMIND.list({ prefix: 'u:' });
  let sent = 0;
  for (const { name } of list.keys) {
    const rec = await env.REMIND.get(name, 'json');
    const jobs = [];
    if (shouldSendMorning(rec, now)) {
      jobs.push({ title: 'Доброе утро ☀️', body: 'Встань на весы и сделай фото на сегодня.', url: './#morning', tag: 'morning' });
      rec.mLast = now;
    }
    if (shouldSend(rec, now)) {
      jobs.push({ ...messageFor(rec), url: './#remind' });
      rec.lastSent = now;
    }
    if (!jobs.length) continue;
    for (const msg of jobs) {
      const status = await sendPush(env, rec, msg);
      if (status === 404 || status === 410) { rec.sub = null; break; } // телефон отписался
      sent++;
    }
    await env.REMIND.put(name, JSON.stringify(rec));
  }
  return sent;
}

// ---------- запросы от приложения и «Команд» ----------
const okId = (id) => typeof id === 'string' && /^[a-f0-9]{16,64}$/.test(id);

async function handle(request, env) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (path === '/') return text('Forma reminders server is running ✓');
  if (path === '/vapid') return json({ key: (await getVapid(env)).pub });

  // Шаги из «Команд»: …/steps?id=…&n=8400  (GET, чтобы в «Командах» было проще)
  if (path === '/steps') {
    const id = url.searchParams.get('id');
    if (!okId(id)) return text('Wrong id', 400);
    const key = `u:${id}`;
    const rec = (await env.REMIND.get(key, 'json')) ?? { id, steps: {} };
    const n = Math.round(Number(url.searchParams.get('n')));
    if (!(n >= 0 && n < 200000)) return text('Steps must be a number', 400);
    const date = url.searchParams.get('date') || localNow(rec.tz, Date.now()).date;
    rec.steps = { ...(rec.steps ?? {}), [date]: n };
    const keep = Object.keys(rec.steps).sort().slice(-120);   // храним последние 120 дней
    rec.steps = Object.fromEntries(keep.map((d) => [d, rec.steps[d]]));
    await env.REMIND.put(key, JSON.stringify(rec));
    return text(`Сохранил ${n} шагов за ${date} ✓`);
  }

  // Будильник из «Команд»: …/wake?id=…  → сразу шлём «Доброе утро» (если сегодня ещё не взвешивался)
  if (path === '/wake') {
    const id = url.searchParams.get('id');
    if (!okId(id)) return text('Wrong id', 400);
    const key = `u:${id}`;
    const rec = await env.REMIND.get(key, 'json');
    if (!rec?.sub) return text('Сначала включи напоминания в Forma', 400);
    const now = Date.now();
    if (rec.mDone === localNow(rec.tz, now).date) return text('Сегодня уже взвешивался ✓');
    const status = await sendPush(env, rec, { title: 'Доброе утро ☀️', body: 'Разминка, вес и фото на сегодня.', url: './#morning', tag: 'morning' });
    if (status === 404 || status === 410) rec.sub = null;
    rec.mLast = now;                        // утреннее по времени сегодня уже не нужно
    await env.REMIND.put(key, JSON.stringify(rec));
    return text(status < 300 ? 'Доброе утро отправлено ✓' : `Не получилось отправить (${status})`);
  }

  // Данные для виджета (Scriptable): …/widget?id=…
  if (path === '/widget') {
    const id = url.searchParams.get('id');
    if (!okId(id)) return json({ error: 'bad id' }, 400);
    const rec = (await env.REMIND.get(`u:${id}`, 'json')) ?? {};
    const now = Date.now();
    const d = localNow(rec.tz, now).date, y = localNow(rec.tz, now - 864e5).date;
    const trained = rec.doneDate === d;
    // Серия жива, если тренировался сегодня/вчера или приложение сегодня сказало, что она идёт
    const alive = trained || rec.doneDate === y || rec.streakDate === d;
    return json({
      date: d, streak: alive ? rec.streak ?? 0 : 0, trained,
      steps: rec.steps?.[d] ?? null,
      weight: rec.weight ?? null, weightStart: rec.weightStart ?? null, weighedToday: rec.weightDate === d,
    });
  }

  if (request.method !== 'POST') return text('Not found', 404);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); }
  if (!okId(body.id)) return json({ error: 'bad id' }, 400);
  const key = `u:${body.id}`;
  const rec = (await env.REMIND.get(key, 'json')) ?? { id: body.id, steps: {} };
  // Вес и серия для виджета — приходят с любым запросом приложения
  for (const f of ['weight', 'weightStart']) if (Number(body[f]) > 0) rec[f] = Math.round(Number(body[f]) * 10) / 10;
  if (typeof body.weightDate === 'string') rec.weightDate = body.weightDate;
  if (body.streak !== undefined) { rec.streak = Number(body.streak) || 0; rec.streakDate = localNow(rec.tz, Date.now()).date; }
  if (body.doneDate !== undefined) rec.doneDate = body.doneDate;

  switch (path) {
    case '/sync': {      // настройки из приложения
      for (const f of ['on', 'from', 'to', 'every', 'tz', 'origin', 'streak', 'doneDate', 'mOn', 'mAt', 'mDone']) if (body[f] !== undefined) rec[f] = body[f];
      if (rec.mAt != null) rec.mAt = Math.min(23 * 60 + 45, Math.max(0, Math.round(Number(rec.mAt)) || 0));
      if (body.sub !== undefined) rec.sub = body.sub;
      rec.from = Math.min(23, Math.max(0, Number(rec.from ?? 17)));
      rec.to = Math.min(24, Math.max(rec.from + 1, Number(rec.to ?? 21)));
      rec.every = [1, 2, 3, 4].includes(Number(rec.every)) ? Number(rec.every) : 2;
      break;
    }
    case '/done': rec.doneDate = body.date; if (body.streak !== undefined) rec.streak = body.streak; break;
    case '/skip': rec.skipDate = body.date; break;
    case '/mdone': rec.mDone = body.date; rec.mSnooze = null; break;
    case '/msnooze': rec.mSnooze = Date.now() + Math.min(6, Math.max(0.25, Number(body.hours) || 1)) * 3600e3; break;
    case '/snooze': rec.snoozeUntil = Date.now() + Math.min(6, Math.max(0.25, Number(body.hours) || 1)) * 3600e3; break;
    case '/test': {
      if (!rec.sub) return json({ error: 'no subscription' }, 400);
      const status = await sendPush(env, rec, { title: 'Forma 🐉', body: 'Напоминания работают! До встречи на тренировке.', url: './#remind' });
      return json({ ok: status < 300, status });
    }
    case '/state': break; // просто вернуть шаги
    default: return json({ error: 'not found' }, 404);
  }
  await env.REMIND.put(key, JSON.stringify(rec));
  return json({ ok: true, steps: rec.steps ?? {}, on: !!rec.on, hasSub: !!rec.sub });
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      return json({ error: String(e?.message || e) }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env));
  },
};
