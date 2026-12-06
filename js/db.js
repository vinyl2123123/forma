// Хранилище данных на телефоне (IndexedDB).
// Всё лежит только на устройстве, в интернет ничего не отправляется.
//
// «Хранилища» (как листы в таблице):
//   kv         — отдельные записи по имени: профиль, настройки и т. п.
//   workouts   — проведённые тренировки (этап 2)
//   weights    — вес по датам (ключ — дата «ГГГГ-ММ-ДД»)
//   photos     — фото прогресса (этап 3)
//   exercises  — свои упражнения пользователя (этап 2)
//   meals      — съеденная еда: калории, белки, жиры, углеводы, фото (версия 2)

const DB_NAME = 'forma';
const DB_VERSION = 2;

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('workouts')) {
        const s = db.createObjectStore('workouts', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('weights')) db.createObjectStore('weights', { keyPath: 'date' });
      if (!db.objectStoreNames.contains('photos')) {
        const s = db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('exercises')) db.createObjectStore('exercises', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meals')) {
        const s = db.createObjectStore('meals', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date', 'date');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

// Выполнить одно действие с хранилищем и дождаться результата
async function run(storeName, mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const req = action(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const db = {
  // Одна запись по ключу (например, 'profile')
  get: (key) => run('kv', 'readonly', (s) => s.get(key)),
  set: (key, value) => run('kv', 'readwrite', (s) => s.put(value, key)),

  // Работа с остальными хранилищами
  all: (store) => run(store, 'readonly', (s) => s.getAll()),
  getOne: (store, key) => run(store, 'readonly', (s) => s.get(key)),
  put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
  remove: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
  clear: (store) => run(store, 'readwrite', (s) => s.clear()),
  keys: (store) => run(store, 'readonly', (s) => s.getAllKeys()),
  count: (store) => run(store, 'readonly', (s) => s.count()),
};

// Просим браузер не удалять наши данные при нехватке места
export async function askPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch { /* не страшно, если не получилось */ }
}

// Сегодняшняя дата в виде «ГГГГ-ММ-ДД» (по местному времени)
export function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
