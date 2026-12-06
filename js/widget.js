// Виджет для iPhone через приложение Scriptable.
// В «Профиле» кнопка копирует готовый скрипт, в который уже вписана ссылка на данные этого телефона.
export const widgetScript = (dataUrl) => `// Forma widget for Scriptable. Paste it as a new script, then add a Scriptable widget.
const URL_DATA = ${JSON.stringify(dataUrl)};

const fm = FileManager.local();
const cache = fm.joinPath(fm.documentsDirectory(), "forma-widget.json");
let d;
try {
  d = await new Request(URL_DATA).loadJSON();
  fm.writeString(cache, JSON.stringify(d));
} catch (e) {
  d = fm.fileExists(cache) ? JSON.parse(fm.readString(cache)) : {};
}

const VIOLET = new Color("#c4b5fd"), MUTED = new Color("#a59cc4"), WHITE = Color.white();
const w = new ListWidget();
const g = new LinearGradient();
g.colors = [new Color("#2a1550"), new Color("#120a24")];
g.locations = [0, 1];
w.backgroundGradient = g;
w.setPadding(14, 16, 14, 16);
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

const small = config.widgetFamily === "small";
const fmt = (n) => Number(n).toLocaleString("en-US");

function label(stack, text, color = MUTED, size = 11) {
  const t = stack.addText(text);
  t.font = Font.semiboldSystemFont(size);
  t.textColor = color;
  return t;
}
function big(stack, text, size = small ? 30 : 34) {
  const t = stack.addText(text);
  t.font = Font.boldRoundedSystemFont(size);
  t.textColor = WHITE;
  t.minimumScaleFactor = 0.6;
  return t;
}

// Шапка
const head = w.addStack();
label(head, "FORMA", VIOLET, 11);
head.addSpacer();
label(head, d.trained ? "✓ trained today" : "not trained yet", d.trained ? new Color("#86efac") : MUTED, 11);
w.addSpacer();

const row = w.addStack();
row.bottomAlignContent();

// Серия
const st = row.addStack();
st.layoutVertically();
big(st, "🔥 " + (d.streak ?? 0));
label(st, (d.streak === 1 ? "day" : "days") + " in a row");

if (!small) {
  row.addSpacer();
  // Шаги
  const sp = row.addStack();
  sp.layoutVertically();
  big(sp, d.steps != null ? fmt(d.steps) : "—", 22);
  label(sp, "steps today");
  row.addSpacer();
  // Вес
  const wt = row.addStack();
  wt.layoutVertically();
  big(wt, d.weight != null ? d.weight + "" : "—", 22);
  const diff = d.weight != null && d.weightStart != null ? Math.round((d.weight - d.weightStart) * 10) / 10 : null;
  label(wt, diff ? "kg · " + (diff > 0 ? "+" : "−") + Math.abs(diff) : d.weighedToday ? "kg ✓" : "kg");
} else {
  w.addSpacer(6);
  label(w, d.steps != null ? fmt(d.steps) + " steps" : "", MUTED, 12);
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
`;
