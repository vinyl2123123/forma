// Простые графики на SVG, без внешних библиотек.
// Нажатие (или наведение) на столбик или точку показывает значение над графиком.

const W = 340, H = 190;                       // размер «холста» (растягивается по ширине экрана)
const PAD = { top: 14, right: 10, bottom: 26, left: 34 };
const IW = W - PAD.left - PAD.right, IH = H - PAD.top - PAD.bottom;

// «Красивые» деления оси: 0, 5, 10, 15 …
function niceMax(max) {
  if (max <= 0) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * step >= max) return k * step;
  return 10 * step;
}
const grid = (min, max, fmt) => [0, .5, 1].map((k) => {
  const v = min + (max - min) * k;
  const y = PAD.top + IH * (1 - k);
  return `<line class="gl" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y}" y2="${y}"/>
    <text class="ax" x="${PAD.left - 6}" y="${y + 4}" text-anchor="end">${fmt(v)}</text>`;
}).join('');

// Подпись над графиком: при нажатии показывает выбранное значение
function bindTip(root, items, show, initial) {
  const tip = root.querySelector('.chart-tip');
  const svg = root.querySelector('svg');
  let picked = -1;
  const pick = (clientX) => {
    const r = svg.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    let best = -1, dist = Infinity;
    items.forEach((it, i) => { if (it.x != null && Math.abs(it.x - x) < dist) { dist = Math.abs(it.x - x); best = i; } });
    if (best === picked || best < 0) return;
    picked = best;
    tip.innerHTML = show(items[best], best);
    root.querySelectorAll('[data-i]').forEach((el) => el.classList.toggle('on', Number(el.dataset.i) === best));
    const cross = root.querySelector('.cross');
    if (cross) { cross.setAttribute('x1', items[best].x); cross.setAttribute('x2', items[best].x); cross.style.opacity = 1; }
  };
  svg.addEventListener('pointerdown', (e) => pick(e.clientX));
  svg.addEventListener('pointermove', (e) => pick(e.clientX));
  svg.addEventListener('pointerleave', () => {
    picked = -1;
    tip.innerHTML = initial;
    root.querySelectorAll('[data-i]').forEach((el) => el.classList.remove('on'));
    const cross = root.querySelector('.cross');
    if (cross) cross.style.opacity = 0;
  });
}

// Столбики: [{ label, value (или null), tip }]
export function barChart(root, data, { unit = '', initial = '' } = {}) {
  const max = niceMax(Math.max(...data.map((d) => d.value ?? 0)));
  const slot = IW / data.length;
  const bw = Math.min(26, slot - 4); // 2px зазор с каждой стороны
  const items = data.map((d, i) => ({ ...d, x: PAD.left + slot * i + slot / 2 }));
  const every = Math.ceil(data.length / 8); // не больше 8 подписей снизу
  const bars = items.map((d, i) => {
    const x = d.x - bw / 2;
    const labels = i % every === 0 || i === data.length - 1
      ? `<text class="ax" x="${d.x}" y="${H - 8}" text-anchor="middle">${d.label}</text>` : '';
    if (d.value == null || d.value === 0) return labels + `<rect class="bar-empty" x="${x}" y="${PAD.top + IH - 3}" width="${bw}" height="3" rx="1.5"/>`;
    const h = Math.max(4, (d.value / max) * IH);
    const y = PAD.top + IH - h;
    const r = Math.min(4, bw / 2);
    // Скругляем только верх столбика, низ стоит ровно на оси
    const path = `M${x},${PAD.top + IH} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${PAD.top + IH} Z`;
    return `<path class="bar" data-i="${i}" d="${path}" style="--d:${i * 35}ms"/>` + labels;
  }).join('');
  root.innerHTML = `
    <div class="chart-tip">${initial}</div>
    <svg viewBox="0 0 ${W} ${H}" class="chart" role="img">
      ${grid(0, max, (v) => Math.round(v))}
      ${bars}
    </svg>`;
  bindTip(root, items, (d) => d.value == null
    ? `<b>—</b> ${d.tip ?? ''}`
    : `<b>${d.value}</b> ${unit} · ${d.tip ?? d.label}`, initial);
}

// Линия по датам: [{ t: время в мс, y, tip }]
// trend — вторая линия (например, средний вес за неделю): [{ t, y }] с теми же датами
export function lineChart(root, points, { unit = '', initial = '', decimals = 1, trend = null, trendName = 'avg' } = {}) {
  if (!points.length) { root.innerHTML = ''; return; }
  const ys = points.map((p) => p.y).concat(trend ? trend.map((p) => p.y) : []);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  const padY = Math.max(1, (hi - lo) * .25);
  lo = Math.floor(lo - padY); hi = Math.ceil(hi + padY);
  const t0 = points[0].t, t1 = points.at(-1).t;
  const sx = (t) => PAD.left + (t1 === t0 ? IW / 2 : ((t - t0) / (t1 - t0)) * IW);
  const sy = (y) => PAD.top + IH * (1 - (y - lo) / (hi - lo));
  const items = points.map((p) => ({ ...p, x: sx(p.t), yy: sy(p.y) }));
  const line = items.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.yy.toFixed(1)}`).join(' ');
  const area = `${line} L${items.at(-1).x},${PAD.top + IH} L${items[0].x},${PAD.top + IH} Z`;
  const tline = trend?.length > 1
    ? trend.map((p, i) => `${i ? 'L' : 'M'}${sx(p.t).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ') : '';
  const fmtD = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const xl = items.length > 1
    ? `<text class="ax" x="${items[0].x}" y="${H - 8}" text-anchor="start">${fmtD(t0)}</text>
       <text class="ax" x="${items.at(-1).x}" y="${H - 8}" text-anchor="end">${fmtD(t1)}</text>`
    : `<text class="ax" x="${items[0].x}" y="${H - 8}" text-anchor="middle">${fmtD(t0)}</text>`;
  const showDots = items.length <= 40;
  root.innerHTML = `
    <div class="chart-tip">${initial}</div>
    <svg viewBox="0 0 ${W} ${H}" class="chart" role="img">
      <defs><linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#a855f7" stop-opacity=".35"/><stop offset="1" stop-color="#a855f7" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid(lo, hi, (v) => (Number.isInteger(v) ? v : v.toFixed(1)))}
      <path class="area" d="${area}"/>
      <path class="line${tline ? ' soft' : ''}" d="${line}" pathLength="1"/>
      ${tline ? `<path class="trend" d="${tline}" pathLength="1"/>` : ''}
      <line class="cross" y1="${PAD.top}" y2="${PAD.top + IH}"/>
      ${items.map((p, i) => `<circle class="dot ${showDots ? '' : 'hide'}" data-i="${i}" cx="${p.x}" cy="${p.yy}" r="4"/>`).join('')}
      ${xl}
    </svg>`;
  bindTip(root, items, (p, i) => `<b>${p.y.toFixed(decimals)}</b> ${unit} · ${p.tip ?? fmtD(p.t)}`
    + (trend?.[i] ? ` · ${trendName} ${trend[i].y.toFixed(decimals)}` : ''), initial);
}
