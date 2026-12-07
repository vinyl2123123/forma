// Общие помощники интерфейса: текст, анимации, звук, таймеры.

export const view = document.getElementById('view');
export const tabbar = document.getElementById('tabbar');

// Защита от «поломки» страницы, если в тексте есть символы вроде < или &
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Слово в нужной форме (по-английски): 1 day, 2 days
export const plural = (n, one, other = one + 's') => (n === 1 ? one : other);

// «12 reps», «30 sec», «8 reps × 2 sides»
export function amount(type, n, perSide) {
  const base = type === 'time' ? `${n} sec` : `${n} ${plural(n, 'rep')}`;
  return perSide ? `${base} × 2 sides` : base;
}
export const unit = (type) => (type === 'time' ? 'sec' : 'reps');

// Объёмная иконка из набора Fluent (файлы в assets/emoji)
// Иконки с нашим дракончиком: файлы, которые уже лежат в assets/mascot/icons/.
// Добавили новую картинку — допишите её имя сюда (и в sw.js).
export const DRAGON_ICONS = ['stopwatch', 'lifting', 'trophy', 'numbers'];
const DRAGON_SET = new Set(DRAGON_ICONS);

// Свои рисованные иконки: белый значок на фиолетовой «стеклянной» плитке, как в iOS.
const GLYPHS = {
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5a2.5 2.5 0 0 0 2.7 3.6M16 6h2.5a2.5 2.5 0 0 1-2.7 3.6M12 13v3.5M8.5 20h7M9.5 16.5h5V20h-5z"/>',
  numbers: '<path d="M16.5 3 20 6.5 16.5 10"/><path d="M4 11.5V10a3.5 3.5 0 0 1 3.5-3.5H20"/><path d="M7.5 21 4 17.5 7.5 14"/><path d="M20 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4"/>',
  scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M7.5 10.5a6 6 0 0 1 9 0"/><path d="M12 10.5 13.6 8"/>',
  camera: '<path d="M4 8.5h3l1.8-3h6.4l1.8 3h3v10H4z"/><circle cx="12" cy="13.3" r="3.3"/>',
  fire: '<path class="solid" d="M12 2.8c.8 3 4.8 4.7 4.8 9.7a4.8 4.8 0 0 1-9.6 0c0-2.4 1.3-3.9 2.3-4.8.1 1.9.9 2.9 1.9 3 0-2.8-.9-5.3.6-7.9z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle class="solid" cx="12" cy="12" r="1.2"/>',
  bell: '<path d="M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l1.5 2H5z"/><path d="M10 21h4"/>',
  moon: '<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>',
  check: '<path d="M5 12.5 9.5 17 19 7.5"/>',
  save: '<path d="M12 4v10"/><path d="M7.5 9.5 12 14l4.5-4.5"/><path d="M5 15.5v3h14v-3"/>',
  steps: '<circle class="solid" cx="13.5" cy="4.2" r="2"/><path d="M9 21l2.6-6 2.9 2.4V21"/><path d="M11.6 15l1.3-6.3L9.4 10l-1.6 3"/><path d="M12.9 8.7l1.9 3.2 3.2.9"/>',
};

export const icon = (name, cls = '') => {
  if (DRAGON_SET.has(name)) return `<img class="ic dr ${cls}" src="assets/mascot/icons/${name}.png" alt="" draggable="false">`;
  if (GLYPHS[name]) return `<span class="ic gl ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24">${GLYPHS[name]}</svg></span>`;
  return `<img class="ic ${cls}" src="assets/emoji/${name}.png" alt="" draggable="false">`;
};

// Дракончик. Картинки позы лежат в assets/mascot/<поза>.png.
// Если картинки этой позы нет — показываем главную (hello.png), а если нет и её — ничего.
// mood — как он двигается: idle (дышит), happy (прыгает), sleepy (качается), proud (светится)
export const mascot = (pose, mood = 'idle', cls = '') => `
  <div class="mascot m-${mood} ${cls}">
    <img src="assets/mascot/${pose}.png" alt="" draggable="false"
      onerror="if(!this.dataset.f){this.dataset.f=1;this.src='assets/mascot/hello.png'}else{this.parentNode.classList.add('empty')}">
  </div>`;

export function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Цифра плавно «набегает» от 0 до нужного значения
export function countUp(el, to, ms = 900) {
  if (!el) return;
  const fmt = (n) => n.toLocaleString('en-US'); // 2742 → 2,742
  if (reduced() || to === 0) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Карточки экрана появляются по очереди
export function stagger(root = view) {
  [...root.children].forEach((el, i) => { el.classList.add('rise'); el.style.setProperty('--i', i); });
}

// Полноэкранный режим (во время тренировки меню внизу прячется)
export function fullscreen(on) {
  tabbar.hidden = on;
  view.classList.toggle('no-tabbar', on);
}

// ===== Кольцо =====
export const RING_R = 88;
export const RING_C = 2 * Math.PI * RING_R;
export function ringHtml(inner, id = 'timer-ring') {
  return `
    <div class="big-ring">
      <svg viewBox="0 0 200 200">
        <circle class="track" cx="100" cy="100" r="${RING_R}"/>
        <circle class="bar" id="${id}" cx="100" cy="100" r="${RING_R}"
          stroke-dasharray="${RING_C}" stroke-dashoffset="0"/>
      </svg>
      <div class="ring-center">${inner}</div>
    </div>`;
}
export function setRing(el, fraction) {
  if (el) el.style.strokeDashoffset = RING_C * (1 - Math.max(0, Math.min(1, fraction)));
}

// ===== Кнопки «−» и «+» с числом =====
export function stepperHtml(value, id = 'stepper') {
  return `
    <div class="stepper" id="${id}">
      <button type="button" class="step-btn" data-d="-1" aria-label="Less">−</button>
      <b class="num step-val">${value}</b>
      <button type="button" class="step-btn" data-d="1" aria-label="More">+</button>
    </div>`;
}
export function bindStepper(el, { value, step = 1, min = 0, max = 999, onChange }) {
  const out = el.querySelector('.step-val');
  let v = value;
  const set = (nv) => {
    v = Math.max(min, Math.min(max, nv));
    out.textContent = v;
    out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
    onChange?.(v);
  };
  // Удержание кнопки — число меняется быстро
  el.querySelectorAll('.step-btn').forEach((b) => {
    let timer;
    const d = Number(b.dataset.d) * step;
    const stop = () => clearInterval(timer);
    b.addEventListener('pointerdown', () => {
      set(v + d);
      timer = setInterval(() => set(v + d), 160);
      setTimeout(stop, 4000);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
  });
  return { get: () => v, set };
}

// ===== Звук и вибрация =====
let audio, soundOn = true;
export const setSound = (on) => { soundOn = !!on; };
// Звук на iPhone можно включить только после нажатия на кнопку — вызываем при «Начать».
// «ambient» — звуки смешиваются с музыкой и не ставят её на паузу (Safari 17+).
export function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* без звука */ }
}
export function beep(freq = 880, ms = 140, when = 0) {
  if (!audio || !soundOn) return;
  const t = audio.currentTime + when;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + ms / 1000 + 0.02);
}
export function finishSound() {
  beep(660, 120); beep(880, 120, .14); beep(1175, 260, .28);
  navigator.vibrate?.([120, 60, 120]);
}

// ===== Экран не гаснет во время тренировки =====
let wakeLock = null;
export async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    if (!on) {
      await wakeLock?.release(); wakeLock = null;
      // Тренировка кончилась — отпускаем звук, чтобы не держать аудио телефона
      setTimeout(() => { if (!wakeLock) audio?.suspend?.(); }, 2000);
    }
  } catch { /* не поддерживается — не страшно */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wakeLock?.released) keepAwake(true);
});

// ===== Таймер =====
// Считает по часам, а не по «тикам», поэтому не сбивается, если телефон на секунду «заснул».
// mode 'down' — обратный отсчёт до endAt, 'up' — секундомер от startAt.
export function startTimer({ seconds, mode = 'down', onTick, onDone }) {
  const start = Date.now();
  let lastWhole = null;
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    const elapsed = (Date.now() - start) / 1000;
    if (mode === 'up') {
      onTick?.(Math.floor(elapsed), elapsed);
    } else {
      const left = Math.max(0, seconds - elapsed);
      const whole = Math.ceil(left);
      if (whole !== lastWhole && whole <= 3 && whole > 0) beep(740, 90); // 3-2-1
      lastWhole = whole;
      onTick?.(whole, left / seconds);
      if (left <= 0) { stopped = true; finishSound(); onDone?.(); return; }
    }
    requestAnimationFrame(tick);
  };
  tick();
  return {
    stop: () => { stopped = true; return Math.floor((Date.now() - start) / 1000); },
    elapsed: () => Math.floor((Date.now() - start) / 1000),
  };
}

// «3, 2, 1, Go!» перед упражнением на время. Нажатие пропускает отсчёт.
export function getReady(onGo) {
  const box = document.createElement('div');
  box.className = 'ready';
  document.body.appendChild(box);
  let n = 3, t;
  const done = () => { clearTimeout(t); box.remove(); window.removeEventListener('hashchange', cancel); };
  const cancel = () => done();
  const step = () => {
    if (!box.isConnected) return;
    if (n === 0) {
      box.innerHTML = '<b class="go">Go!</b>';
      beep(1046, 260);
      t = setTimeout(() => { done(); onGo(); }, 450);
      return;
    }
    box.innerHTML = `<b>${n}</b>`;
    beep(660, 110);
    n--;
    t = setTimeout(step, 800);
  };
  box.onclick = () => { done(); onGo(); };
  window.addEventListener('hashchange', cancel);
  step();
}

// Праздничные конфетти в конце тренировки
export function confetti() {
  if (reduced()) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#a855f7', '#f472d0', '#c4a6ff', '#6d28d9', '#fff'];
  for (let i = 0; i < 46; i++) {
    const s = document.createElement('i');
    s.style.setProperty('--x', `${(Math.random() - .5) * 120}vw`);
    s.style.setProperty('--y', `${-40 - Math.random() * 60}vh`);
    s.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    s.style.left = `${40 + Math.random() * 20}%`;
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = `${Math.random() * .25}s`;
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}
