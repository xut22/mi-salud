// Copia en la nube (Supabase). Opcional: sin sesión, la app funciona solo en el dispositivo.
// La clave "publishable" es pública por diseño; los datos los protegen la contraseña y las reglas RLS de la base.
import { db, outbox, applyRemote, putFile, setOnChange } from './db.js';

const CFG = globalThis.MISALUD_CLOUD || {
  url: 'https://taynhxwmhkqggjacqwdw.supabase.co',
  key: 'sb_publishable_xWY1G9t2hMUXcP7cO0vZ8Q_-NzCS88s',
};
const BUCKET = 'adjuntos', PAGE = 500, OVERLAP = 120000;

// La sesión va en localStorage (no en IndexedDB) para que nunca termine dentro de un respaldo exportado.
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };
const write = (k, v) => (v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k));
const session = () => read('misalud-session');
const meta = () => read('misalud-sync') || {};

export const cloud = {
  busy: false, error: '',
  get email() { return session()?.email || ''; },
  get on() { return !!session(); },
  get expired() { return !session() && !!meta().expired; },
  get last() { return meta().last || 0; },
  pending: async () => (await outbox.all()).length,
};
let notify = () => {};
/** fn(huboCambios) se llama al terminar cada sincronización. */
export function startSync(fn) {
  notify = fn;
  setOnChange(() => { if (cloud.on) later(2500); });
  addEventListener('online', () => later(500));
  document.addEventListener('visibilitychange', () => { if (cloud.on) later(document.hidden ? 0 : 500); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 5 * 60000);
  later(300);
}
let timer;
function later(ms) { clearTimeout(timer); timer = setTimeout(syncNow, ms); }

/* ---------- Sesión ---------- */
class ApiError extends Error { constructor(status, body) { super(body?.msg || body?.message || body?.error_description || `error ${status}`); this.status = status; this.code = body?.error_code || body?.code; } }
async function call(path, { token, headers, ...opt } = {}) {
  const res = await fetch(CFG.url + path, { ...opt, headers: { apikey: CFG.key, ...(token && { Authorization: `Bearer ${token}` }), ...headers } });
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  return res;
}
const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
function keep(s) {
  write('misalud-session', { access: s.access_token, refresh: s.refresh_token, exp: Date.now() + s.expires_in * 1000, uid: s.user.id, email: s.user.email });
  return session();
}
async function freshSession() {
  const s = session();
  if (!s || s.exp - Date.now() > 60000) return s;
  try { return keep(await (await call('/auth/v1/token?grant_type=refresh_token', json({ refresh_token: s.refresh }))).json()); } catch (err) {
    if (err.status === 400 || err.status === 401 || err.status === 403) { write('misalud-session', null); write('misalud-sync', { ...meta(), expired: true }); }
    throw err;
  }
}
export async function login(email, password) {
  let s;
  try { s = keep(await (await call('/auth/v1/token?grant_type=password', json({ email, password }))).json()); } catch (err) {
    if (err.code === 'invalid_credentials') throw new Error('Correo o contraseña incorrectos');
    if (err.status === 429) throw new Error('Demasiados intentos. Espera un momento');
    throw new Error(err.status ? err.message : 'No se pudo conectar. Revisa tu internet (o si el proyecto de Supabase está en pausa)');
  }
  if (meta().uid !== s.uid) write('misalud-sync', { uid: s.uid });
  else write('misalud-sync', { ...meta(), expired: false });
}
export async function logout() {
  const s = session();
  write('misalud-session', null);
  if (s) call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}
/** Tras borrar los datos locales sin sesión: la próxima conexión vuelve a bajar todo. */
export const resetSync = () => write('misalud-sync', null);

/* ---------- Sincronización ---------- */
let again = false;
export async function syncNow() {
  if (!cloud.on) return;
  if (!navigator.onLine) { cloud.error = 'Sin internet'; return; }
  if (cloud.busy) { again = true; return; }
  cloud.busy = true;
  let changed = false;
  try {
    // Un solo candado entre pestañas para no renovar la sesión dos veces.
    const job = async () => { changed = await run(); };
    await (navigator.locks ? navigator.locks.request('misalud-sync', job) : job());
    cloud.error = '';
  } catch (err) {
    changed = changed || !!err.changed;
    cloud.error = cloud.expired ? 'Tu sesión venció' : err.status ? err.message : 'No se pudo conectar con la nube';
  } finally { cloud.busy = false; }
  notify(changed);
  if (again) { again = false; later(500); }
}
async function run() {
  const s = await freshSession();
  if (!s) return false;
  const token = s.access;
  if (!meta().marked) { await outbox.markAll(); write('misalud-sync', { ...meta(), uid: s.uid, marked: true }); }

  // 1. Bajar lo nuevo. Se repasan 2 minutos para no perder filas guardadas en paralelo.
  let cursor = meta().cursor || '', changed = 0;
  try {
    const since = cursor ? `&synced_at=gte.${encodeURIComponent(new Date(Date.parse(cursor) - OVERLAP).toISOString())}` : '';
    for (let off = 0; ; off += PAGE) {
      const rows = await (await call(`/rest/v1/records?select=store,id,data,deleted,changed_at,synced_at&order=store,id&limit=${PAGE}&offset=${off}${since}`, { token })).json();
      changed += await applyRemote(rows);
      for (const r of rows) if (!cursor || Date.parse(r.synced_at) > Date.parse(cursor)) cursor = r.synced_at;
      if (rows.length < PAGE) break;
    }
    write('misalud-sync', { ...meta(), cursor });

    // 2. Subir los cambios locales (primero los archivos).
    let items = await outbox.all(), fileError;
    const skip = new Set();
    for (const x of items.filter((i) => i.store === 'files')) {
      try { await pushFile(x, s); } catch (err) { if (!err.status || err.status === 401) throw err; skip.add(x.id); fileError = err; }
    }
    items = items.filter((x) => !skip.has(x.id));
    for (let i = 0; i < items.length; i += 200) {
      const part = items.slice(i, i + 200), rows = [];
      for (const x of part) {
        const rec = x.deleted || x.store === 'files' ? null : await db.get(x.store, x.rid);
        if (!x.deleted && !rec && x.store !== 'files') continue; // se borró mientras tanto: va en la siguiente vuelta
        rows.push({ user_id: s.uid, store: x.store, id: x.rid, data: rec, deleted: x.deleted, changed_at: new Date(x.at).toISOString() });
      }
      if (rows.length) {
        const req = json(rows);
        await call('/rest/v1/records?on_conflict=user_id,store,id', { ...req, token, headers: { ...req.headers, Prefer: 'resolution=merge-duplicates,return=minimal' } });
      }
      await outbox.done(part);
    }

    // 3. Bajar fotos y PDF que falten en este dispositivo.
    const have = new Set(await db.keys('files'));
    for (const r of [...await db.all('appointments'), ...await db.all('exams')]) for (const a of r.attachments || []) {
      if (have.has(a.id)) continue;
      have.add(a.id);
      try {
        const res = await call(`/storage/v1/object/authenticated/${BUCKET}/${s.uid}/${encodeURIComponent(a.id)}`, { token });
        await putFile({ id: a.id, name: a.name, type: a.type, blob: new Blob([await res.arrayBuffer()], { type: a.type }) });
        changed++;
      } catch (err) { if (!err.status || err.status === 401) throw err; } // aún no está en la nube
    }
    if (fileError) throw Object.assign(new Error(`Un archivo no se pudo subir: ${fileError.message}`), { status: fileError.status });
    write('misalud-sync', { ...meta(), last: Date.now(), expired: false });
    return changed > 0;
  } catch (err) { err.changed = changed > 0; throw err; }
}
async function pushFile(x, s) {
  const path = `/storage/v1/object/${BUCKET}/${s.uid}/${encodeURIComponent(x.rid)}`;
  if (x.deleted) {
    try { await call(path, { method: 'DELETE', token: s.access }); } catch (err) { if (err.status !== 400 && err.status !== 404) throw err; } // ya no existía
    return;
  }
  const f = await db.get('files', x.rid);
  if (f) await call(path, { method: 'POST', token: s.access, body: f.blob, headers: { 'Content-Type': f.type || 'application/octet-stream', 'x-upsert': 'true' } });
}
