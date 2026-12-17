// Capa mínima sobre IndexedDB. Todo se guarda solo en este dispositivo.
const DB_NAME = 'misalud';
const DB_VERSION = 2;
export const STORES = ['meds', 'doses', 'appointments', 'exams', 'doctors', 'files', 'settings'];

let dbPromise;
function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => req.result.close(); // no bloquear futuras actualizaciones
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const db = {
  all: (s) => run(s, 'readonly', (o) => o.getAll()),
  get: (s, id) => run(s, 'readonly', (o) => o.get(id)),
  put: (s, v) => run(s, 'readwrite', (o) => o.put(v)).then(() => v),
  del: (s, id) => run(s, 'readwrite', (o) => o.delete(id)),
  clear: (s) => run(s, 'readwrite', (o) => o.clear()),
};
