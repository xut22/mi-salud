// Capa mínima sobre IndexedDB. La app siempre lee y escribe aquí; sync.js lo copia a la nube si hay sesión.
const DB_NAME = 'misalud';
const DB_VERSION = 3;
export const STORES = ['meds', 'doses', 'appointments', 'exams', 'doctors', 'files', 'settings'];

let dbPromise;
function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        // outbox = cambios locales que aún no se suben: { id: "tabla|id", store, rid, deleted, at, rev }
        for (const s of [...STORES, 'outbox']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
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

const wait = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
/** Ejecuta fn dentro de una sola transacción (todo o nada). */
async function tx(stores, mode, fn) {
  const t = (await open()).transaction(stores, mode);
  const done = new Promise((resolve, reject) => { t.oncomplete = resolve; t.onerror = t.onabort = () => reject(t.error); });
  done.catch(() => {});
  const out = await fn((s) => t.objectStore(s));
  await done;
  return out;
}

// De "settings" solo viaja la ficha médica; las preferencias son de cada dispositivo.
const synced = (store, id) => store !== 'settings' || id === 'profile';
const entry = (store, rid, deleted, at = Date.now()) => ({ id: `${store}|${rid}`, store, rid, deleted, at, rev: Math.random() });
let onChange = () => {};
export const setOnChange = (fn) => { onChange = fn; };

export const db = {
  rev: 0, // aumenta con cada cambio local
  all: (s) => tx(s, 'readonly', (o) => wait(o(s).getAll())),
  keys: (s) => tx(s, 'readonly', (o) => wait(o(s).getAllKeys())),
  get: (s, id) => tx(s, 'readonly', (o) => wait(o(s).get(id))),
  async put(s, v) {
    await tx([s, 'outbox'], 'readwrite', (o) => { o(s).put(v); if (synced(s, v.id)) o('outbox').put(entry(s, v.id, false)); });
    db.rev++; if (synced(s, v.id)) onChange();
    return v;
  },
  async del(s, id) {
    await tx([s, 'outbox'], 'readwrite', (o) => { o(s).delete(id); if (synced(s, id)) o('outbox').put(entry(s, id, true)); });
    db.rev++; if (synced(s, id)) onChange();
  },
  /** Vacía una tabla. Con cloud=true el borrado también se envía a la nube. */
  async clear(s, cloud = false) {
    await tx([s, 'outbox'], 'readwrite', async (o) => {
      const ids = await wait(o(s).getAllKeys());
      o(s).clear();
      if (cloud) { for (const id of ids) if (synced(s, id)) o('outbox').put(entry(s, id, true)); }
      else for (const x of await wait(o('outbox').getAll())) if (x.store === s) o('outbox').delete(x.id);
    });
    db.rev++; if (cloud) onChange();
  },
};

/* ---------- Solo para sync.js ---------- */
const stable = (v) => (Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v);
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

export const outbox = {
  all: () => db.all('outbox'),
  /** Quita los cambios ya subidos, salvo los que se volvieron a editar mientras tanto. */
  done: (items) => tx('outbox', 'readwrite', async (o) => {
    for (const x of items) if ((await wait(o('outbox').get(x.id)))?.rev === x.rev) o('outbox').delete(x.id);
  }),
  /** Primera conexión: anota todo lo que ya existe en el dispositivo para subirlo. */
  markAll: () => tx([...STORES, 'outbox'], 'readwrite', async (o) => {
    const have = new Set(await wait(o('outbox').getAllKeys()));
    for (const s of STORES) {
      const recs = s === 'files' ? (await wait(o(s).getAllKeys())).map((id) => ({ id })) : await wait(o(s).getAll());
      for (const r of recs) {
        if (!synced(s, r.id) || have.has(`${s}|${r.id}`)) continue;
        o('outbox').put(entry(s, r.id, false, r.updatedAt || Date.parse(r.takenAt) || 1));
      }
    }
  }),
};
/** Aplica filas de la nube. Gana el cambio más reciente. Devuelve cuántas cambiaron algo. */
export const applyRemote = (rows) => tx([...STORES, 'outbox'], 'readwrite', async (o) => {
  let n = 0;
  for (const r of rows) {
    if (!STORES.includes(r.store) || !synced(r.store, r.id)) continue;
    const key = `${r.store}|${r.id}`, mine = await wait(o('outbox').get(key));
    if (mine && mine.at > Date.parse(r.changed_at)) continue;
    if (r.store === 'files' && !r.deleted) continue; // el archivo en sí se baja aparte
    const cur = r.store === 'files' ? await wait(o('files').getKey(r.id)) : await wait(o(r.store).get(r.id));
    if (mine) o('outbox').delete(key);
    if (r.deleted) { if (cur !== undefined) { o(r.store).delete(r.id); n++; } } else if (r.data && !same(cur, r.data)) { o(r.store).put(r.data); n++; }
  }
  return n;
});
/** Guarda un archivo bajado de la nube sin volver a subirlo. */
export const putFile = (f) => tx('files', 'readwrite', (o) => { o('files').put(f); });
