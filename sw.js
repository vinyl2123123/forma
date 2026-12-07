// Service worker — «помощник», который сохраняет файлы приложения на телефоне,
// чтобы оно открывалось без интернета.
//
// ВАЖНО: после любого изменения файлов увеличьте номер версии ниже
// (v1 → v2 → v3 …). Тогда телефон скачает свежие файлы.
const CACHE_VERSION = 'forma-v56';

const FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/app.js',
  './js/db.js',
  './js/activity.js',
  './js/nutrition.js',
  './js/ui.js',
  './js/exercises.js',
  './js/program.js',
  './js/workout.js',
  './js/stats.js',
  './js/charts.js',
  './js/progress.js',
  './js/reminders.js',
  './js/backup.js',
  './js/food.js',
  './js/widget.js',
  './js/wrap.js',
  './js/achievements.js',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './assets/emoji/arrows.png',
  './assets/emoji/ballet.png',
  './assets/emoji/bell.png',
  './assets/emoji/biceps.png',
  './assets/emoji/bridge.png',
  './assets/emoji/camera.png',
  './assets/emoji/chair.png',
  './assets/emoji/chart.png',
  './assets/emoji/check.png',
  './assets/emoji/circle.png',
  './assets/emoji/climbing.png',
  './assets/emoji/clipboard.png',
  './assets/emoji/crown.png',
  './assets/emoji/cyclone.png',
  './assets/emoji/droplet.png',
  './assets/emoji/fire.png',
  './assets/emoji/gold.png',
  './assets/emoji/heart.png',
  './assets/emoji/hot.png',
  './assets/emoji/hourglass.png',
  './assets/emoji/leftright.png',
  './assets/emoji/leg.png',
  './assets/emoji/lifting.png',
  './assets/emoji/mechleg.png',
  './assets/emoji/medal.png',
  './assets/emoji/moon.png',
  './assets/emoji/numbers.png',
  './assets/emoji/party.png',
  './assets/emoji/relieved.png',
  './assets/emoji/rocket.png',
  './assets/emoji/salad.png',
  './assets/emoji/scale.png',
  './assets/emoji/smile.png',
  './assets/emoji/sparkles.png',
  './assets/emoji/star.png',
  './assets/emoji/stopwatch.png',
  './assets/emoji/target.png',
  './assets/emoji/trophy.png',
  './assets/emoji/voltage.png',
  './assets/emoji/walking.png',
];

// Картинки дракончика: их может ещё не быть — сохраняем те, что есть
const POSES = ['hello', 'streak', 'sleep', 'workout', 'test', 'celebrate', 'trophy', 'sad', 'plank', 'warmup', 'salad', 'selfie', 'reminder'];
// Версии иконок с дракончиком (тот же список, что DRAGON_ICONS в js/ui.js)
const DRAGON_ICONS = ['stopwatch', 'lifting', 'trophy', 'numbers'];
const OPTIONAL = [
  ...POSES.map((p) => `./assets/mascot/${p}.png`),
  ...DRAGON_ICONS.map((n) => `./assets/mascot/icons/${n}.png`),
];

// Установка: скачиваем и сохраняем все файлы
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      // cache: 'reload' — мимо кэша браузера, иначе GitHub Pages ещё 10 минут отдаёт старые файлы
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))
        .then(() => Promise.allSettled(OPTIONAL.map((f) => cache.add(new Request(f, { cache: 'reload' }))))))
      .then(() => self.skipWaiting())
  );
});

// Активация: удаляем файлы старых версий
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// На компьютере во время разработки (localhost) всегда берём свежие файлы,
// а сохранённые — только если сервер выключен. Так не нужно менять версию после каждой правки.
const IS_DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);

// Каждый запрос: сначала ищем файл в сохранённых, если нет — берём из интернета
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (IS_DEV) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true })
          .then((c) => c || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      // Свои файлы (анимации, картинки) — проверяем у сервера, а не берём старую копию из кэша браузера
      const same = new URL(event.request.url).origin === self.location.origin && event.request.mode !== 'navigate';
      return fetch(same ? new Request(event.request.url, { cache: 'no-cache' }) : event.request).then((res) => {
        // Новые файлы (например, свежие картинки дракончика) тоже запоминаем
        if (res.ok && new URL(event.request.url).origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(event.request, copy));
        }
        return res;
      }).catch(() => {
        // Нет интернета и нет файла — для страниц отдаём главную
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});

// ===== Уведомления (этап 5) =====
// Сервер присылает { title, body, url } — показываем уведомление
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data?.json() ?? {}; } catch { d = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Forma', {
    body: d.body || 'Пора тренироваться?',
    icon: './icons/icon-192.png',
    tag: d.tag || 'remind',
    renotify: true,
    data: { url: d.url || './#remind' },
  }));
});

// Нажали на уведомление: открываем приложение на экране «Потренируемся?»
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || './#remind', self.registration.scope).href;
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = list[0];
    if (win) {
      win.postMessage({ go: new URL(url).hash });
      return win.focus();
    }
    return self.clients.openWindow(url);
  })());
});
