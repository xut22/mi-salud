import { db, STORES } from './db.js';
import { cloud, login, logout, resetSync, startSync, syncNow } from './sync.js';
import { checkInteractions, dailyMedLink, medlineLink } from './interactions.js';

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseYmd = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const nowHM = () => { const n = new Date(); return `${pad(n.getHours())}:${pad(n.getMinutes())}`; };
const localDT = (d) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtDate = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (s ? parseYmd(s).toLocaleDateString('es', o) : '');
const fmtLong = (s) => parseYmd(s).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = (dt) => (dt && dt.length > 10 ? dt.slice(11, 16) : '');
const DAYS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const norm = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
const yesterday = () => ymd(addDays(new Date(), -1));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const upsert = (arr, rec) => { const i = arr.findIndex((x) => x.id === rec.id); i < 0 ? arr.push(rec) : (arr[i] = rec); };

const P = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  pill: '<path d="m10.5 20.5-7-7a4.95 4.95 0 1 1 7-7l7 7a4.95 4.95 0 1 1-7 7Z"/><path d="m8.5 8.5 7 7"/>',
  steth: '<path d="M11 2v2M5 2v2"/><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/><path d="M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
  flask: '<path d="M10 2v7.5a2 2 0 0 1-.2.9L4.7 20.5a1 1 0 0 0 .9 1.5h12.8a1 1 0 0 0 .9-1.5l-5.1-10.1a2 2 0 0 1-.2-.9V2"/><path d="M8.5 2h7M7 16h10"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  clip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l8.6-8.5a4 4 0 0 1 5.7 5.6l-8.6 8.6a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  phone: '<path d="M21 16.5v3a2 2 0 0 1-2.2 2A18 18 0 0 1 2.5 5.2 2 2 0 0 1 4.5 3h3a1 1 0 0 1 1 .8l.9 3.6a1 1 0 0 1-.3 1L7.5 10a14 14 0 0 0 6.5 6.5l1.6-1.6a1 1 0 0 1 1-.3l3.6.9a1 1 0 0 1 .8 1z"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  cloud: '<path d="M17.5 19H7a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 11a4 4 0 0 1-2 8z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
};
const icon = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2200);
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* =========================================================
   Estado
   ========================================================= */
const S = { meds: [], doses: new Map(), citas: [], exams: [], doctors: [], profile: {}, prefs: {} };
const TABS = [
  ['hoy', 'Hoy', 'home'], ['meds', 'Pastillas', 'pill'], ['citas', 'Citas', 'steth'],
  ['exams', 'Exámenes', 'flask'], ['cal', 'Calendario', 'cal'],
];
let tab = TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'hoy';
const sub = { meds: 'list', citas: 'list' }; // sección visible dentro de Pastillas y Citas
let day = null; // día que se ve en "Hoy" (null = hoy)
const hist = { q: '', days: 30, limit: 30 };
const cal = { month: new Date(new Date().getFullYear(), new Date().getMonth(), 1), sel: today() };

async function load() {
  let data, rev;
  do { // si algo se guarda mientras se lee, se vuelve a leer
    rev = db.rev;
    data = await Promise.all([
      db.all('meds'), db.all('doses'), db.all('appointments'), db.all('exams'), db.all('doctors'),
      db.get('settings', 'profile'), db.get('settings', 'prefs'),
    ]);
  } while (rev !== db.rev);
  const [meds, doses, citas, exams, doctors, profile, prefs] = data;
  Object.assign(S, { meds, doses: new Map(doses.map((d) => [d.id, d])), citas, exams, doctors, profile: profile || {}, prefs: prefs || {} });
  // La primera vez, arma el catálogo con los doctores ya usados en citas, pastillas y exámenes.
  if (!S.prefs.docsSeeded) {
    for (const c of [...citas].sort((a, b) => b.datetime.localeCompare(a.datetime))) await ensureDoctor(c.doctor, c);
    for (const m of meds) await ensureDoctor(m.doctor);
    for (const e of exams) await ensureDoctor(e.orderedBy);
    await savePrefs({ docsSeeded: true });
  }
}
const savePrefs = (p) => { S.prefs = { ...S.prefs, ...p, id: 'prefs' }; return db.put('settings', S.prefs); };

/* ---------- Medicamentos y tomas ---------- */
const isCurrent = (m, d = today()) => m.active && (!m.startDate || m.startDate <= d) && (!m.endDate || m.endDate >= d);
// m.past guarda los horarios anteriores ({ until, times, days, active }) para que el historial no cambie al editar.
const schedOn = (m, d) => (m.past || []).find((p) => p.until >= d) || m;
/** Horarios que tocaban ese día; [] = según necesidad; null = no tocaba. */
function dueOn(m, d) {
  const s = schedOn(m, d);
  if (!s.active || (m.startDate && m.startDate > d) || (m.endDate && m.endDate < d)) return null;
  if (s.days?.length && !s.days.includes(parseYmd(d).getDay())) return null;
  return s.times || [];
}
const isPrn = (x) => x.time.startsWith('prn');
const logTime = (x) => (isPrn(x) ? x.time.slice(4, 9) : x.time);
const prnMeds = (d) => S.meds.filter((m) => dueOn(m, d)?.length === 0);
/** Tomas del día: las programadas más las registradas (aunque el horario haya cambiado después). */
function dosesFor(d) {
  const out = [], logs = [...S.doses.values()].filter((x) => x.date === d && !isPrn(x));
  for (const m of S.meds) {
    const times = new Set([...(dueOn(m, d) || []), ...logs.filter((x) => x.medId === m.id).map((x) => x.time)]);
    for (const time of times) {
      const id = `${m.id}|${d}|${time}`;
      out.push({ id, m, time, log: S.doses.get(id), taken: S.doses.has(id) });
    }
  }
  return out.sort((a, b) => a.time.localeCompare(b.time) || a.m.name.localeCompare(b.m.name));
}
const logsOf = (m) => [...S.doses.values()].filter((x) => x.medId === m.id).sort((a, b) => (a.date + logTime(a)).localeCompare(b.date + logTime(b)));
/** Desde cuándo hay registro en la app: antes de eso no se cuentan tomas como omitidas. */
function trackedFrom(m, logs = logsOf(m)) {
  const created = m.createdAt || logs[0]?.date || (m.updatedAt ? ymd(new Date(m.updatedAt)) : today());
  return logs[0] && logs[0].date < created ? logs[0].date : created;
}
/** Registro día por día de una pastilla, del más reciente al más antiguo. */
function medDays(m, from = '') {
  const logs = logsOf(m), byDate = {}, t = today(), out = [];
  for (const l of logs) (byDate[l.date] ||= []).push(l);
  const tracked = trackedFrom(m, logs), start = from > tracked ? from : tracked;
  for (let d = new Date(), k = t; k >= start; d = addDays(d, -1), k = ymd(d)) {
    const items = (byDate[k] || []).map((log) => ({ time: logTime(log), log }));
    if (k < t) for (const time of dueOn(m, k) || []) if (!items.some((i) => i.log && !isPrn(i.log) && i.time === time)) items.push({ time });
    if (items.length) out.push({ date: k, items: items.sort((a, b) => a.time.localeCompare(b.time)) });
  }
  return out;
}
function medStats(days) {
  let taken = 0, exp = 0, ok = 0;
  const t = today();
  for (const d of days) for (const i of d.items) {
    if (i.log) taken++;
    if (d.date === t || (i.log && isPrn(i.log))) continue; // hoy aún no termina
    exp++; if (i.log) ok++;
  }
  return { taken, exp, ok, pct: exp ? Math.round((ok * 100) / exp) : null };
}
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5) + 1;
function durText(n) {
  if (n < 60) return plural(n, 'día');
  const months = Math.round(n / 30.44), y = Math.floor(months / 12), r = months % 12;
  const ms = r ? `${r} mes${r > 1 ? 'es' : ''}` : '';
  return [y ? plural(y, 'año') : '', ms].filter(Boolean).join(' y ');
}
/** Por cuánto tiempo se ha tomado. */
function usage(m) {
  const logs = logsOf(m), t = today();
  const start = m.startDate || trackedFrom(m, logs);
  if (start > t) return { text: `Empieza el ${fmtDate(start)}`, start };
  const ends = [];
  if (m.endDate && m.endDate < t) ends.push(m.endDate);
  if (!m.active) ends.push([...(m.past || [])].reverse().find((p) => p.active)?.until || logs.at(-1)?.date);
  const end = ends.filter(Boolean).sort()[0];
  if (!m.active && !end) return { text: `Desde el ${fmtDate(start)} · suspendida`, start };
  const last = end ? (end < start ? start : end) : t;
  const dur = durText(daysBetween(start, last));
  return { text: end ? `${fmtDate(start)} – ${fmtDate(last)} · ${dur}` : `Desde el ${fmtDate(start)} · ${dur}`, start, end: end && last, dur };
}
/** Hora en que se marcó, solo si fue el mismo día y con diferencia apreciable. */
function markedAt(log) {
  if (!log?.takenAt || isPrn(log)) return '';
  const dt = localDT(new Date(log.takenAt)), hm = dt.slice(11);
  if (dt.slice(0, 10) !== log.date) return '';
  const min = (x) => { const [h, m] = x.split(':').map(Number); return h * 60 + m; };
  return Math.abs(min(hm) - min(log.time)) > 15 ? hm : '';
}
const prnLogs = (m, d) => [...S.doses.values()].filter((x) => x.medId === m.id && x.date === d && x.time.startsWith('prn'));
function adherence(days = 7) {
  const from = ymd(addDays(new Date(), -days));
  let exp = 0, ok = 0;
  for (const m of S.meds) { const s = medStats(medDays(m, from)); exp += s.exp; ok += s.ok; }
  return exp ? Math.round((ok * 100) / exp) : null;
}
function lowStock(m) {
  if (!isCurrent(m) || m.stock === '' || m.stock == null) return false;
  const threshold = m.refillAt !== '' && m.refillAt != null ? Number(m.refillAt) : Math.max(1, (m.times?.length || 1) * 5);
  return Number(m.stock) <= threshold;
}
const daysLeft = (m) => (m.times?.length ? Math.floor(Number(m.stock) / m.times.length) : null);

async function toggleDose(id) {
  const [medId, date, time] = id.split('|');
  const m = S.meds.find((x) => x.id === medId);
  const hasStock = m && m.stock !== '' && m.stock != null;
  if (S.doses.has(id)) {
    await db.del('doses', id); S.doses.delete(id);
    if (hasStock) m.stock = Number(m.stock) + 1;
  } else {
    const log = { id, medId, date, time, takenAt: new Date().toISOString() };
    await db.put('doses', log); S.doses.set(id, log);
    if (hasStock) m.stock = Math.max(0, Number(m.stock) - 1);
  }
  if (hasStock) await db.put('meds', m);
  render();
}
async function logPrn(medId, date = today(), time = nowHM()) {
  await toggleDose(`${medId}|${date}|prn-${time}-${Math.random().toString(36).slice(2, 6)}`);
  toast('Toma registrada');
}

/* ---------- Catálogo de doctores ---------- */
const SPECIALTIES = ['Medicina general', 'Medicina interna', 'Alergología', 'Cardiología', 'Cirugía general', 'Dermatología', 'Endocrinología', 'Fisioterapia', 'Gastroenterología', 'Geriatría', 'Ginecología', 'Hematología', 'Infectología', 'Nefrología', 'Neumología', 'Neurología', 'Nutrición', 'Odontología', 'Oftalmología', 'Oncología', 'Ortopedia', 'Otorrinolaringología', 'Pediatría', 'Psicología', 'Psiquiatría', 'Reumatología', 'Urología'];
const findDoctor = (name) => S.doctors.find((d) => norm(d.name) === norm(name));
/** Agrega el doctor al catálogo si no existe; si existe, solo completa lo que falte. */
async function ensureDoctor(name, info = {}) {
  if (!norm(name)) return;
  const d = findDoctor(name);
  const rec = d ? { ...d } : { id: uid(), name: name.trim(), specialty: '', place: '', phone: '', notes: '' };
  for (const k of ['specialty', 'place']) rec[k] ||= info[k] || '';
  if (d && rec.specialty === d.specialty && rec.place === d.place) return;
  await db.put('doctors', rec); upsert(S.doctors, rec);
}
const citasOf = (d) => S.citas.filter((c) => norm(c.doctor) === norm(d.name)).sort((a, b) => b.datetime.localeCompare(a.datetime));

/* ---------- Eventos (citas + exámenes) ---------- */
function events() {
  return [
    ...S.citas.map((c) => ({ kind: 'cita', id: c.id, dt: c.datetime, title: c.doctor || 'Cita médica', sub: [c.specialty, c.place].filter(Boolean).join(' · '), rec: c })),
    ...S.exams.map((e) => ({ kind: 'exam', id: e.id, dt: e.datetime, title: e.name, sub: [e.lab].filter(Boolean).join(' · '), rec: e })),
  ].filter((e) => e.dt).sort((a, b) => a.dt.localeCompare(b.dt));
}
const EXAM_STATUS = { programado: ['Programado', 'exam'], esperando: ['Esperando resultados', 'warn'], resultados: ['Con resultados', 'ok'] };

function eventCard(ev, past = false) {
  const d = parseYmd(ev.dt);
  const chips = [];
  if (ev.kind === 'cita' && ev.rec.summary) chips.push('<span class="chip ok">Con resumen</span>');
  if (ev.kind === 'exam') { const [l, c] = EXAM_STATUS[ev.rec.status] || EXAM_STATUS.programado; chips.push(`<span class="chip ${c}">${l}</span>`); }
  if (ev.rec.attachments?.length) chips.push(`<span class="chip">${icon('clip', 12)} ${ev.rec.attachments.length}</span>`);
  return `<button class="card ev ev-${ev.kind} ${past ? 'past' : ''}" data-act="edit-${ev.kind}" data-id="${ev.id}">
    <div class="datebox"><b>${d.getDate()}</b><span>${d.toLocaleDateString('es', { month: 'short' }).replace('.', '')}</span></div>
    <div class="grow">
      <div class="ev-kind">${ev.kind === 'cita' ? 'Cita' : 'Examen'}${fmtTime(ev.dt) ? ' · ' + fmtTime(ev.dt) : ''}</div>
      <strong>${esc(ev.title)}</strong>
      ${ev.sub ? `<span class="muted">${esc(ev.sub)}</span>` : ''}
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
    </div></button>`;
}
const empty = (ic, text, act, label) => `<div class="empty">${icon(ic, 40)}<p>${text}</p>${act ? `<button class="btn primary" data-act="${act}">${label}</button>` : ''}</div>`;

/* =========================================================
   Vistas
   ========================================================= */
const VIEWS = {
  hoy() {
    const now = today(), t = day || now, past = t < now, hm = nowHM();
    const doses = dosesFor(t);
    const prn = prnMeds(t);
    const extra = S.meds.filter((m) => !prn.includes(m) && prnLogs(m, t).length); // ya no es "según necesidad", pero hay registro
    const taken = doses.filter((d) => d.taken).length;
    const name = (S.profile.name || '').split(' ')[0];
    let h = `<section class="hello"><p class="muted cap">${fmtLong(t)}</p><h2>${past ? (t === yesterday() ? 'Ayer' : fmtDate(t)) : `Hola${name ? ', ' + esc(name) : ''}`}</h2></section>`;
    h += dayStrip(t);

    // Alertas
    const alerts = [];
    for (const m of S.meds.filter(lowStock)) {
      const dl = daysLeft(m);
      alerts.push(`<button class="alert warn" data-act="edit-med" data-id="${m.id}">${icon('box')}<div><strong>Quedan ${Number(m.stock)} de ${esc(m.name)}</strong><p>${dl != null ? `Alcanza para ~${dl} día${dl === 1 ? '' : 's'}. ` : ''}Considera reabastecer o pedir receta.</p></div></button>`);
    }
    const nowDT = localDT(new Date());
    for (const e of S.exams.filter((e) => e.status !== 'resultados' && e.datetime && e.datetime < nowDT)) {
      alerts.push(`<button class="alert info" data-act="edit-exam" data-id="${e.id}">${icon('flask')}<div><strong>¿Ya tienes los resultados de ${esc(e.name)}?</strong><p>Agrégalos o sube una foto del reporte.</p></div></button>`);
    }
    const hasData = S.meds.length + S.citas.length + S.exams.length > 0;
    if (cloud.expired) {
      alerts.unshift(`<button class="alert warn" data-act="cloud">${icon('cloud')}<div><strong>Vuelve a entrar a tu nube</strong><p>Tu sesión venció y tus cambios no se están copiando.</p></div></button>`);
    } else if (cloud.on && cloud.last && Date.now() - cloud.last > 3 * 864e5) {
      alerts.unshift(`<button class="alert warn" data-act="cloud">${icon('cloud')}<div><strong>Hace ${Math.floor((Date.now() - cloud.last) / 864e5)} días que no se copia a la nube</strong><p>Toca para ver qué pasa.</p></div></button>`);
    }
    if (hasData && !cloud.on && !cloud.expired && (!S.prefs.lastBackup || Date.now() - S.prefs.lastBackup > 30 * 864e5)) {
      alerts.push(`<button class="alert info" data-act="backup">${icon('file')}<div><strong>Haz un respaldo</strong><p>Tus datos viven solo en este dispositivo. Exporta una copia de vez en cuando.</p></div></button>`);
    }
    if (hasData && !S.profile.allergies && !S.profile.blood) {
      alerts.push(`<button class="alert info" data-act="settings">${icon('user')}<div><strong>Completa tu ficha médica</strong><p>Alergias, tipo de sangre y contacto de emergencia.</p></div></button>`);
    }

    // Tomas de hoy
    h += `<section class="card"><div class="section-title" style="margin:0"><h3>${past ? 'Tomas de este día' : 'Tomas de hoy'}</h3>${doses.length ? `<span>${taken}/${doses.length}</span>` : ''}</div>`;
    if (doses.length) {
      h += `<div class="progress"><i style="width:${Math.round((taken * 100) / doses.length)}%"></i></div><ul class="list">`;
      for (const d of doses) {
        h += `<li class="dose ${d.taken ? 'done' : ''} ${past || d.time < hm ? 'late' : ''}">
          <button class="check" data-act="take" data-id="${d.id}" aria-pressed="${d.taken}" aria-label="Marcar ${esc(d.m.name)} ${d.time}">${icon('check', 18)}</button>
          <div class="grow"><strong>${esc(d.m.name)}</strong><span class="muted">${[esc(d.m.dose), d.m.dose && esc(d.m.notes), markedAt(d.log) && `marcada a las ${markedAt(d.log)}`].filter(Boolean).join(' · ')}</span></div>
          <time>${d.time}</time></li>`;
      }
      h += '</ul>';
    } else if (past && !prn.length && !extra.length) {
      h += '<p class="muted" style="margin:8px 0 4px">No hay tomas registradas ni programadas este día.</p>';
    } else if (!prn.length && !extra.length) {
      h += `<p class="muted" style="margin:8px 0 4px">No tienes tomas programadas para hoy.</p><button class="btn ghost sm" data-act="new-med">${icon('plus', 16)} Agregar pastilla</button>`;
    }
    if (prn.length || extra.length) {
      h += `<p class="hint" style="margin-top:12px">Según necesidad</p><ul class="list">`;
      for (const m of [...prn, ...extra]) {
        const logs = prnLogs(m, t).sort((a, b) => a.time.localeCompare(b.time));
        h += `<li class="dose"><div class="pill-icon" style="width:34px;height:34px">${icon('pill', 18)}</div><div class="grow"><strong>${esc(m.name)}</strong>${logs.length
          ? `<div class="chips">${logs.map((l) => `<button class="chip ok" data-act="rm-prn" data-id="${l.id}" aria-label="Quitar toma de las ${logTime(l)}">${logTime(l)} ${icon('x', 12)}</button>`).join('')}</div>`
          : `<span class="muted">${esc(m.dose || '')}</span>`}</div>${prn.includes(m) ? `<button class="btn ghost sm" data-act="prn" data-id="${m.id}">Tomé una</button>` : ''}</li>`;
      }
      h += '</ul>';
    }
    h += '</section>';
    if (past) {
      h += '<p class="hint" style="margin:8px 2px">¿Se te olvidó marcar alguna? Toca el círculo para corregirlo.</p>';
      h += events().filter((e) => e.dt.slice(0, 10) === t).map((e) => eventCard(e)).join('');
      return h + '<button class="btn ghost block" data-act="day" style="margin-top:12px">Volver a hoy</button>';
    }
    h += alerts.join('');

    const up = events().filter((e) => e.dt >= nowDT.slice(0, 10)).slice(0, 3);
    h += `<div class="section-title"><h3>Próximamente</h3>${up.length ? '<button class="btn ghost sm" data-act="tab" data-tab="cal">Ver calendario</button>' : ''}</div>`;
    h += up.length ? up.map((e) => eventCard(e)).join('') : `<p class="muted" style="margin:6px 2px">Sin citas ni exámenes próximos.</p>`;

    const adh = adherence();
    if (adh != null) {
      h += `<div class="stats"><button class="card stat" data-act="open-hist"><span class="grow"><b>${adh}%</b><span>Tomas cumplidas (últimos 7 días) · ver historial</span></span></button>
        <div class="card stat"><b>${S.meds.filter((m) => isCurrent(m)).length}</b><span>Medicamentos activos</span></div></div>`;
    }
    return h;
  },

  meds() {
    if (sub.meds === 'hist') return histView();
    const seg = segment('meds');
    const current = S.meds.filter((m) => isCurrent(m)).sort((a, b) => a.name.localeCompare(b.name));
    const other = S.meds.filter((m) => !isCurrent(m)).sort((a, b) => a.name.localeCompare(b.name));
    if (!S.meds.length) return seg + empty('pill', 'Aún no registras medicamentos.<br>Agrega los que tomas, con o sin receta.', 'new-med', 'Agregar pastilla');
    const card = (m) => {
      const chips = [];
      chips.push(m.times?.length ? m.times.map((t) => `<span class="chip accent">${t}</span>`).join('') : '<span class="chip">Según necesidad</span>');
      if (m.days?.length) chips.push(`<span class="chip">${[1, 2, 3, 4, 5, 6, 0].filter((d) => m.days.includes(d)).map((d) => DAYS[d]).join(' ')}</span>`);
      chips.push(m.prescribed ? `<span class="chip cita">Receta${m.doctor ? ': ' + esc(m.doctor) : ''}</span>` : '<span class="chip">Sin receta</span>');
      if (m.stock !== '' && m.stock != null) chips.push(`<span class="chip ${lowStock(m) ? 'warn' : ''}">${icon('box', 12)} ${Number(m.stock)}</span>`);
      if (m.endDate) chips.push(`<span class="chip">Hasta ${fmtDate(m.endDate, { day: 'numeric', month: 'short' })}</span>`);
      return `<button class="card" data-act="edit-med" data-id="${m.id}"><div class="pill-icon">${icon('pill')}</div>
        <div class="grow"><strong>${esc(m.name)}</strong>${m.dose ? `<span class="muted">${esc(m.dose)}</span>` : ''}<div class="chips">${chips.join('')}</div></div></button>`;
    };
    let h = seg;
    if (current.length >= 2) {
      h += `<button class="alert info" data-act="interactions">${icon('shield')}<div><strong>Revisar interacciones</strong><p>Compara tus ${current.length} medicamentos activos con información oficial (FDA).</p></div></button>`;
    }
    h += `<div class="section-title"><h3>Activos</h3><span>${current.length}</span></div>`;
    h += current.length ? current.map(card).join('') : '<p class="muted">Ninguno activo.</p>';
    if (other.length) h += `<details><summary class="section-title" style="cursor:pointer"><h3>Terminados o suspendidos</h3><span>${other.length}</span></summary>${other.map(card).join('')}</details>`;
    return h;
  },

  citas() {
    if (sub.citas === 'docs') return doctorsView();
    const seg = segment('citas');
    if (!S.citas.length) return seg + empty('steth', 'Registra tus citas y guarda el resumen<br>de lo que te dijo el doctor.', 'new-cita', 'Agregar cita');
    const now = localDT(new Date());
    const ev = events().filter((e) => e.kind === 'cita');
    const up = ev.filter((e) => e.dt >= now), past = ev.filter((e) => e.dt < now).reverse();
    let h = seg + `<div class="section-title"><h3>Próximas</h3><span>${up.length}</span></div>`;
    h += up.length ? up.map((e) => eventCard(e)).join('') : '<p class="muted" style="margin:6px 2px">No hay citas próximas.</p>';
    if (past.length) h += `<div class="section-title"><h3>Anteriores</h3><span>${past.length}</span></div>` + past.map((e) => eventCard(e, true)).join('');
    return h;
  },

  exams() {
    if (!S.exams.length) return empty('flask', 'Guarda tus exámenes y resultados.<br>Puedes adjuntar fotos o PDF.', 'new-exam', 'Agregar examen');
    const ev = events().filter((e) => e.kind === 'exam');
    const pend = ev.filter((e) => e.rec.status !== 'resultados');
    const done = ev.filter((e) => e.rec.status === 'resultados').reverse();
    let h = '';
    if (pend.length) h += `<div class="section-title"><h3>Pendientes</h3><span>${pend.length}</span></div>` + pend.map((e) => eventCard(e)).join('');
    if (done.length) h += `<div class="section-title"><h3>Con resultados</h3><span>${done.length}</span></div>` + done.map((e) => eventCard(e, false)).join('');
    return h;
  },

  cal() {
    const m = cal.month;
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const start = addDays(first, -((first.getDay() + 6) % 7)); // semana inicia lunes
    const byDay = {};
    for (const e of events()) (byDay[e.dt.slice(0, 10)] ||= []).push(e);
    const t = today();
    let h = `<div class="cal-head"><button class="icon-btn" data-act="cal-move" data-n="-1" aria-label="Mes anterior">${icon('left')}</button>
      <h3>${m.toLocaleDateString('es', { month: 'long', year: 'numeric' })}</h3>
      <button class="icon-btn" data-act="cal-move" data-n="1" aria-label="Mes siguiente">${icon('right')}</button></div>
      <div class="card" style="padding:10px"><div class="cal-grid">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="wd">${d}</div>`).join('')}`;
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i), k = ymd(d), evs = byDay[k] || [];
      if (i === 35 && d.getMonth() !== m.getMonth()) break;
      const cls = ['cal-day', d.getMonth() !== m.getMonth() && 'out', k === t && 'today', k === cal.sel && 'sel'].filter(Boolean).join(' ');
      h += `<button class="${cls}" data-act="cal-day" data-day="${k}"><span>${d.getDate()}</span><span class="dots">${evs.slice(0, 3).map((e) => `<i class="${e.kind}"></i>`).join('')}</span></button>`;
    }
    h += `</div><div class="legend"><span><i></i>Cita</span><span><i class="exam"></i>Examen</span></div></div>`;
    const sel = byDay[cal.sel] || [];
    const dd = dosesFor(cal.sel), medsDay = dd.length, isPast = cal.sel <= t;
    const prnN = [...S.doses.values()].filter((x) => x.date === cal.sel && isPrn(x)).length;
    h += `<div class="section-title"><h3 class="cap">${fmtLong(cal.sel)}</h3></div>`;
    h += sel.length ? sel.map((e) => eventCard(e, e.dt < localDT(new Date()))).join('') : '<p class="muted" style="margin:6px 2px">Nada programado este día.</p>';
    if (isPast && (medsDay || prnN)) {
      const txt = [medsDay && `${dd.filter((x) => x.taken).length} de ${medsDay} tomadas`, prnN && `${prnN} según necesidad`].filter(Boolean).join(' · ');
      h += `<button class="card" data-act="day" data-day="${cal.sel}"><div class="pill-icon">${icon('pill')}</div><div class="grow"><strong>Pastillas de este día</strong><span class="muted">${txt}</span></div>${icon('right', 18)}</button>`;
    } else if (medsDay) h += `<p class="hint">${medsDay} toma${medsDay > 1 ? 's' : ''} de medicamento programada${medsDay > 1 ? 's' : ''}.</p>`;
    h += `<hr class="divider"><button class="btn ghost block" data-act="ics">${icon('cal', 18)} Agregar a mi calendario del teléfono</button>`;
    return h;
  },
};

/* ---------- Partes de las vistas ---------- */
const SEGS = { meds: [['list', 'Mis pastillas'], ['hist', 'Historial']], citas: [['list', 'Citas'], ['docs', 'Doctores']] };
const segment = (k) => `<div class="seg">${SEGS[k].map(([v, l]) => `<button data-act="sub" data-v="${v}" aria-pressed="${sub[k] === v}">${l}</button>`).join('')}</div>`;

function dayStrip(sel) {
  const t = today();
  let end = addDays(parseYmd(sel), 3);
  if (ymd(end) > t) end = parseYmd(t);
  let h = '<div class="strip">';
  for (let i = 6; i >= 0; i--) {
    const d = addDays(end, -i), k = ymd(d), ds = dosesFor(k), n = ds.filter((x) => x.taken).length;
    const st = !ds.length ? '' : n === ds.length ? 'full' : n ? 'part' : 'none';
    h += `<button class="cal-day ${k === t ? 'today' : ''} ${k === sel ? 'sel' : ''}" data-act="day" data-day="${k}" ${k === sel ? 'aria-current="date"' : ''} aria-label="${fmtLong(k)}${ds.length ? `, ${n} de ${ds.length} tomas` : ''}"><small>${DAYS[d.getDay()]}</small><span>${d.getDate()}</span><span class="dots">${st ? `<i class="${st}"></i>` : ''}</span></button>`;
  }
  return h + '</div>';
}

function histView() {
  if (!S.meds.length) return segment('meds') + empty('clock', 'Aquí verás qué pastillas tomaste y cuándo.', 'new-med', 'Agregar pastilla');
  return segment('meds') + `<input type="search" id="histQ" placeholder="Buscar pastilla…" aria-label="Buscar pastilla" value="${esc(hist.q)}">
    <div class="filters">${[[7, '7 días'], [30, '30 días'], [90, '90 días'], [0, 'Todo']].map(([n, l]) => `<button class="chip ${hist.days === n ? 'accent' : ''}" data-act="hist-days" data-n="${n}" aria-pressed="${hist.days === n}">${l}</button>`).join('')}</div>
    <div id="histOut">${histResults()}</div>`;
}
const histFrom = () => (hist.days ? ymd(addDays(new Date(), 1 - hist.days)) : '');
function histResults() {
  const q = norm(hist.q);
  const rows = S.meds.filter((m) => !q || norm([m.name, m.ingredient, m.doctor].join(' ')).includes(q))
    .map((m) => ({ m, days: medDays(m, histFrom()), cur: isCurrent(m) }))
    .filter((r) => r.days.length || r.cur || q || !hist.days)
    .sort((a, b) => b.cur - a.cur || a.m.name.localeCompare(b.m.name));
  if (!rows.length) return empty('clock', q ? `No encontré “${esc(hist.q)}”.` : 'Sin registros en este periodo.');
  let h = `<div class="section-title"><h3>Por pastilla</h3><span>${rows.length}</span></div>`;
  const byDay = {};
  for (const { m, days } of rows) {
    const s = medStats(days), last = logsOf(m).at(-1);
    for (const d of days) for (const i of d.items) {
      const b = (byDay[d.date] ||= { taken: [], miss: 0 });
      i.log ? b.taken.push([i.time, m.name]) : b.miss++;
    }
    h += `<button class="card" data-act="med-hist" data-id="${m.id}"><div class="pill-icon">${icon('pill')}</div><div class="grow"><strong>${esc(m.name)}</strong>
      <span class="muted">${usage(m).text}</span>
      <div class="chips"><span class="chip ok">${plural(s.taken, 'toma')}</span>${s.pct != null ? `<span class="chip">${s.pct}% cumplido</span>` : ''}${last ? `<span class="chip">Última: ${fmtDate(last.date, { day: 'numeric', month: 'short' })}, ${logTime(last)}</span>` : ''}</div></div></button>`;
  }
  const keys = Object.keys(byDay).sort().reverse();
  if (keys.length) {
    h += '<div class="section-title"><h3>Por día</h3></div><div class="card"><ul class="list">';
    for (const k of keys.slice(0, hist.limit)) {
      const b = byDay[k];
      h += `<li><button class="day-row" data-act="day" data-day="${k}"><b class="cap">${fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
        <span class="grow">${b.taken.sort().map(([t, n]) => `<span class="line">${t} · ${esc(n)}</span>`).join('')}${b.miss ? `<span class="line miss">${b.miss} sin marcar</span>` : ''}</span>${icon('right', 16)}</button></li>`;
    }
    h += '</ul></div>';
    if (keys.length > hist.limit) h += '<button class="btn ghost block" data-act="hist-more">Ver más días</button>';
  }
  return h;
}
function medHistSheet(m, limit = 60) {
  const days = medDays(m), s = medStats(days), u = usage(m), last = logsOf(m).at(-1);
  const row = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
  sheet(m.name, `
    ${row('Periodo', u.text)}
    ${row('Tomas registradas', s.taken)}
    ${s.pct != null ? row('Cumplimiento', `${s.pct}% (${s.ok} de ${s.exp})`) : ''}
    ${last ? row('Última toma', `${fmtDate(last.date)}, ${logTime(last)}`) : ''}
    ${m.doctor ? row('Recetada por', esc(m.doctor)) : ''}
    <button class="btn ghost sm" data-act="edit-med" data-id="${m.id}" style="margin-top:10px">Ver o editar pastilla</button>
    <div class="section-title"><h3>Registro</h3></div>
    ${days.length ? `<ul class="list">${days.slice(0, limit).map((d) => `<li><button class="day-row" data-act="day" data-day="${d.date}"><b class="cap">${fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short', ...(d.date.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) })}</b>
      <span class="grow chips" style="margin:0">${d.items.map((i) => (i.log ? `<span class="chip ok">${icon('check', 12)} ${i.time}${markedAt(i.log) ? ` (marcada ${markedAt(i.log)})` : ''}</span>` : `<span class="chip warn">${i.time} sin marcar</span>`)).join('')}</span></button></li>`).join('')}</ul>` : '<p class="muted">Aún no hay tomas registradas.</p>'}
    ${days.length > limit ? `<button class="btn ghost block" data-act="med-hist" data-id="${m.id}" data-n="${limit + 60}">Ver más días</button>` : ''}
    <p class="hint">Las tomas se cuentan desde que registraste la pastilla en la app.</p>`);
}

function doctorsView() {
  if (!S.doctors.length) return segment('citas') + empty('user', 'Guarda a tus doctores una sola vez y sus datos<br>se llenarán solos al crear una cita.', 'new-doctor', 'Agregar doctor');
  const t = localDT(new Date());
  return segment('citas') + [...S.doctors].sort((a, b) => a.name.localeCompare(b.name)).map((d) => {
    const cs = citasOf(d), next = cs.filter((c) => c.datetime >= t).at(-1), last = cs.find((c) => c.datetime < t);
    const short = { day: 'numeric', month: 'short', year: 'numeric' };
    return `<button class="card" data-act="edit-doctor" data-id="${d.id}"><div class="pill-icon doc-icon">${icon('steth')}</div><div class="grow"><strong>${esc(d.name)}</strong>
      <span class="muted">${esc([d.specialty, d.place].filter(Boolean).join(' · ') || 'Agrega su especialidad')}</span>
      ${next || last ? `<div class="chips">${next ? `<span class="chip cita">Próxima: ${fmtDate(next.datetime, short)}</span>` : ''}${last ? `<span class="chip">Última: ${fmtDate(last.datetime, short)}</span>` : ''}</div>` : ''}</div></button>`;
  }).join('');
}

function render() {
  $('#view').innerHTML = VIEWS[tab]();
  $('#title').textContent = TABS.find((t) => t[0] === tab)[1];
  for (const b of document.querySelectorAll('#tabs button')) {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  $('#fab').hidden = tab === 'meds' && sub.meds === 'hist';
}
function go(t) {
  tab = t; day = null; history.replaceState(null, '', '#' + t); render(); window.scrollTo(0, 0);
}

/* =========================================================
   Hoja modal
   ========================================================= */
let ctx = {};
function sheet(title, html, mount) {
  closeSheet(true);
  const root = $('#sheet');
  root.innerHTML = `<div class="backdrop" data-act="close"></div><div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header><h2>${esc(title)}</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">${icon('x', 20)}</button></header>
    <div class="panel-body">${html}</div></div>`;
  root.hidden = false;
  document.body.style.overflow = 'hidden';
  mount?.(root);
  setTimeout(() => root.querySelector('input:not([type=hidden]):not([type=checkbox]),textarea')?.focus({ preventScroll: true }), 50);
}
function closeSheet(silent) {
  ctx.onClose?.();
  (ctx.urls || []).forEach(URL.revokeObjectURL);
  ctx = {};
  const root = $('#sheet');
  root.hidden = true; root.innerHTML = '';
  document.body.style.overflow = '';
  if (stale) { stale = false; render(); }
}
const field = (label, input, hint) => `<div class="field"><label>${label}</label>${input}${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
const actions = (isNew) => `<div class="actions">${!isNew ? '<button type="button" class="btn ghost danger" data-act="del">Eliminar</button>' : ''}<button class="btn primary" type="submit">Guardar</button></div>`;
const val = (fd, k) => (fd.get(k) ?? '').toString().trim();
const specList = () => `<datalist id="specs">${[...new Set([...SPECIALTIES, ...S.doctors.map((d) => d.specialty)].filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
const doctorInput = (name, value, attrs = '') => `<input name="${name}" id="docIn" ${attrs} value="${esc(value)}" placeholder="Nombre o especialidad"><div class="chips picks" id="docPicks"></div>`;
/** Sugiere doctores del catálogo mientras se escribe (por nombre o especialidad). */
function mountDoctor(root, onPick) {
  const inp = $('#docIn', root), box = $('#docPicks', root);
  const uses = new Map(S.doctors.map((d) => [d.id, citasOf(d).length]));
  const draw = () => {
    const q = norm(inp.value);
    const list = findDoctor(inp.value) ? [] : S.doctors.filter((d) => !q || norm(`${d.name} ${d.specialty}`).includes(q))
      .sort((a, b) => uses.get(b.id) - uses.get(a.id) || a.name.localeCompare(b.name)).slice(0, 6);
    box.innerHTML = list.map((d) => `<button type="button" class="chip cita" data-doc="${d.id}">${esc(d.name)}${d.specialty ? ' · ' + esc(d.specialty) : ''}</button>`).join('');
  };
  inp.addEventListener('input', () => { draw(); const d = findDoctor(inp.value); if (d) onPick?.(d); });
  box.addEventListener('click', (e) => {
    const d = S.doctors.find((x) => x.id === e.target.closest('[data-doc]')?.dataset.doc);
    if (!d) return;
    inp.value = d.name; inp.blur(); draw(); onPick?.(d);
  });
  draw();
}
const citaOptions = (sel) => `<option value="">— Ninguna —</option>` + [...S.citas].sort((a, b) => b.datetime.localeCompare(a.datetime)).map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(fmtDate(c.datetime))} · ${esc(c.doctor)}</option>`).join('');

/* ---------- Adjuntos (fotos / PDF) ---------- */
async function compress(file) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.2e6) return file;
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * scale), height: Math.round(bmp.height * scale) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))) || file;
  } catch { return file; }
}
const attachBlock = () => `<fieldset><legend>Adjuntos (fotos o PDF)</legend><div class="thumbs" id="thumbs"></div>
  <label class="btn ghost sm file-btn">${icon('clip', 16)} Agregar foto o PDF<input type="file" id="fileIn" accept="image/*,application/pdf" multiple hidden></label></fieldset>`;
function mountAttach(root, initial) {
  const st = (ctx.attach = { list: [...(initial || [])], added: [], removed: [] });
  ctx.urls = ctx.urls || [];
  ctx.drawAttach = async () => {
    const parts = [];
    for (const a of st.list) {
      if (a.type?.startsWith('image/')) {
        const f = await db.get('files', a.id);
        const u = f ? URL.createObjectURL(f.blob) : '';
        ctx.urls?.push(u);
        parts.push(`<div class="thumb"><button type="button" data-act="view-file" data-id="${a.id}" aria-label="Ver ${esc(a.name)}"><img src="${u}" alt=""></button><button type="button" class="x" data-act="rm-file" data-id="${a.id}" aria-label="Quitar">${icon('x', 14)}</button></div>`);
      } else {
        parts.push(`<div class="thumb"><button type="button" data-act="view-file" data-id="${a.id}"><span>PDF<small>${esc(a.name)}</small></span></button><button type="button" class="x" data-act="rm-file" data-id="${a.id}" aria-label="Quitar">${icon('x', 14)}</button></div>`);
      }
    }
    const box = $('#thumbs', root);
    if (box) box.innerHTML = parts.join('');
  };
  ctx.drawAttach();
  $('#fileIn', root).onchange = async (e) => {
    for (const file of e.target.files) {
      const blob = await compress(file);
      const id = uid();
      await db.put('files', { id, blob, name: file.name, type: blob.type || file.type });
      st.list.push({ id, name: file.name, type: blob.type || file.type }); st.added.push(id);
    }
    e.target.value = '';
    ctx.drawAttach();
  };
  const prevClose = ctx.onClose;
  ctx.onClose = () => { prevClose?.(); if (!ctx.saved) st.added.forEach((id) => db.del('files', id)); };
}
async function commitAttach() {
  const st = ctx.attach;
  for (const id of st.removed) await db.del('files', id);
  ctx.saved = true;
  return st.list;
}
async function viewFile(id) {
  const f = await db.get('files', id);
  if (!f) return toast('Archivo no encontrado');
  const url = URL.createObjectURL(f.blob);
  if (f.type.startsWith('image/')) {
    const v = $('#viewer');
    v.innerHTML = `<img src="${url}" alt="${esc(f.name)}"><button class="icon-btn" data-act="close-viewer" aria-label="Cerrar">${icon('x')}</button>`;
    v.hidden = false; v.dataset.url = url;
  } else {
    window.open(url, '_blank') || download(f.name, f.blob, f.type);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

/* ---------- Formulario: pastilla ---------- */
const timeRow = (t) => `<div class="time-row"><input type="time" name="time" value="${esc(t)}" required><button type="button" class="icon-btn" data-act="rm-time" aria-label="Quitar horario">${icon('x', 18)}</button></div>`;
function medForm(m0 = {}, preset = {}) {
  const isNew = !m0.id;
  const m = { id: uid(), name: '', ingredient: '', dose: '', times: ['08:00'], days: [], startDate: today(), endDate: '', prescribed: false, doctor: '', appointmentId: '', stock: '', refillAt: '', notes: '', active: true, ...m0, ...preset };
  const html = `<form id="f" class="form" autocomplete="off">
    ${field('Nombre *', `<input name="name" required value="${esc(m.name)}" placeholder="Ej. Losartán 50 mg">`)}
    ${field('Dosis', `<input name="dose" value="${esc(m.dose)}" placeholder="Ej. 1 tableta">`)}
    <fieldset><legend>Horarios</legend><div class="times" id="times">${m.times.map(timeRow).join('')}</div>
      <button type="button" class="btn ghost sm" data-act="add-time">${icon('plus', 16)} Agregar horario</button>
      <p class="hint">Sin horarios = se toma solo cuando sea necesario.</p></fieldset>
    <fieldset><legend>Días</legend><div class="days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="chip-check"><input type="checkbox" name="day" value="${d}" ${m.days.includes(d) ? 'checked' : ''}><span>${DAYS[d]}</span></label>`).join('')}</div>
      <p class="hint">Si no marcas ninguno, es todos los días.</p></fieldset>
    <div class="row">${field('Desde', `<input type="date" name="startDate" value="${esc(m.startDate)}">`)}${field('Hasta (opcional)', `<input type="date" name="endDate" value="${esc(m.endDate)}">`)}</div>
    <label class="switch"><input type="checkbox" name="prescribed" id="prescribed" ${m.prescribed ? 'checked' : ''}><span>Recetado por un doctor</span></label>
    <div class="presc">${field('Doctor', doctorInput('doctor', m.doctor))}
      ${S.citas.length ? field('Cita donde se recetó', `<select name="appointmentId">${citaOptions(m.appointmentId)}</select>`) : ''}</div>
    <div class="row">${field('Unidades disponibles', `<input type="number" name="stock" min="0" inputmode="numeric" value="${esc(m.stock)}">`, 'Baja 1 por cada toma')}
      ${field('Avisarme al quedar', `<input type="number" name="refillAt" min="0" inputmode="numeric" value="${esc(m.refillAt)}" placeholder="Auto">`)}</div>
    ${field('Principio activo (opcional)', `<input name="ingredient" value="${esc(m.ingredient)}" placeholder="Ej. losartan potassium">`, 'Mejora la revisión de interacciones (mejor en inglés o genérico).')}
    ${field('Notas', `<textarea name="notes" placeholder="Ej. Tomar con comida">${esc(m.notes)}</textarea>`)}
    <label class="switch"><input type="checkbox" name="active" ${m.active ? 'checked' : ''}><span>Lo estoy tomando actualmente</span></label>
    ${isNew ? '' : '<p class="hint" style="margin-top:-8px">Si dejas de tomarla, apaga esta opción: así conservas su historial. “Eliminar” también borra sus tomas.</p>'}
    ${actions(isNew)}</form>`;
  sheet(isNew ? 'Nueva pastilla' : 'Editar pastilla', html, (root) => {
    const f = $('#f', root);
    mountDoctor(root);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const rec = {
        ...m, createdAt: isNew ? today() : m.createdAt, name: val(fd, 'name'), dose: val(fd, 'dose'), ingredient: val(fd, 'ingredient'), notes: val(fd, 'notes'),
        times: [...new Set(fd.getAll('time').filter(Boolean))].sort(), days: fd.getAll('day').map(Number),
        startDate: val(fd, 'startDate'), endDate: val(fd, 'endDate'), prescribed: fd.has('prescribed'),
        doctor: fd.has('prescribed') ? val(fd, 'doctor') : '', appointmentId: fd.has('prescribed') ? val(fd, 'appointmentId') : '',
        stock: val(fd, 'stock'), refillAt: val(fd, 'refillAt'), active: fd.has('active'), updatedAt: Date.now(),
      };
      // Si cambia el horario o se suspende, guarda cómo era hasta ayer.
      const plan = (x) => JSON.stringify([x.times || [], [...(x.days || [])].sort(), !!x.active]);
      const last = m.past?.at(-1);
      if (!isNew && m.createdAt !== today() && plan(m) !== plan(rec) && !(last && last.until >= yesterday())) {
        rec.past = [...(m.past || []), { until: yesterday(), times: m.times || [], days: m.days || [], active: !!m.active }];
      }
      await db.put('meds', rec); upsert(S.meds, rec);
      await ensureDoctor(rec.doctor);
      closeSheet(); toast('Pastilla guardada'); render();
    };
    ctx.onDelete = async () => {
      await db.del('meds', m.id);
      for (const [id, d] of S.doses) if (d.medId === m.id) { S.doses.delete(id); db.del('doses', id); }
      S.meds = S.meds.filter((x) => x.id !== m.id);
      closeSheet(); toast('Pastilla eliminada'); render();
    };
  });
}

/* ---------- Formulario: cita ---------- */
function citaForm(c0 = {}, preset = {}) {
  const isNew = !c0.id;
  const nextHour = new Date(); nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
  const c = { id: uid(), doctor: '', specialty: '', datetime: localDT(nextHour), place: '', reason: '', summary: '', instructions: '', nextSteps: '', attachments: [], ...c0, ...preset };
  const linked = S.meds.filter((m) => m.appointmentId === c.id);
  const html = `<form id="f" class="form" autocomplete="off">
    ${field('Doctor *', doctorInput('doctor', c.doctor, 'required'))}
    <div class="row">${field('Especialidad', `<input name="specialty" list="specs" value="${esc(c.specialty)}" placeholder="Cardiología">${specList()}`)}
      ${field('Lugar', `<input name="place" value="${esc(c.place)}" placeholder="Clínica">`)}</div>
    ${field('Fecha y hora *', `<input type="datetime-local" name="datetime" required value="${esc(c.datetime)}">`)}
    ${field('Motivo / preguntas para el doctor', `<textarea name="reason" placeholder="Síntomas, dudas que quieres preguntar…">${esc(c.reason)}</textarea>`)}
    ${field('Resumen de la cita', `<textarea name="summary" placeholder="¿Qué te dijo el doctor? Diagnóstico…">${esc(c.summary)}</textarea>`)}
    ${field('Indicaciones / tratamiento', `<textarea name="instructions" placeholder="Dieta, reposo, ejercicios…">${esc(c.instructions)}</textarea>`)}
    ${field('Próximos pasos', `<input name="nextSteps" value="${esc(c.nextSteps)}" placeholder="Ej. Control en 3 meses, hacerse hemograma">`)}
    <fieldset><legend>Pastillas recetadas en esta cita</legend>
      ${linked.map((m) => `<div class="mini">${icon('pill', 16)} <strong>${esc(m.name)}</strong> <span class="muted">${esc(m.dose)}</span></div>`).join('')}
      <button type="button" class="btn ghost sm" data-act="cita-add-med">${icon('plus', 16)} Agregar pastilla recetada</button>
      <button type="button" class="btn ghost sm" data-act="cita-add-exam">${icon('plus', 16)} Examen ordenado</button></fieldset>
    ${attachBlock()}
    ${actions(isNew)}</form>`;
  sheet(isNew ? 'Nueva cita' : 'Cita', html, (root) => {
    const f = $('#f', root);
    mountAttach(root, c.attachments);
    // Al elegir doctor se llenan especialidad y lugar, sin borrar lo que se escribió a mano.
    const auto = { specialty: findDoctor(c.doctor)?.specialty || '', place: findDoctor(c.doctor)?.place || '' };
    const fill = (d) => { for (const k of ['specialty', 'place']) { const i = f.elements[k]; if (!i.value.trim() || i.value === auto[k]) i.value = auto[k] = d[k] || ''; } };
    mountDoctor(root, fill);
    if (isNew && findDoctor(c.doctor)) fill(findDoctor(c.doctor));
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const rec = { ...c, ...Object.fromEntries(['doctor', 'specialty', 'datetime', 'place', 'reason', 'summary', 'instructions', 'nextSteps'].map((k) => [k, val(fd, k)])), attachments: await commitAttach(), updatedAt: Date.now() };
      await db.put('appointments', rec); upsert(S.citas, rec);
      await ensureDoctor(rec.doctor, rec);
      const after = ctx.after;
      closeSheet(); render();
      if (after) after(rec); else toast('Cita guardada');
    };
    ctx.onDelete = async () => {
      for (const a of c.attachments || []) await db.del('files', a.id);
      await db.del('appointments', c.id); S.citas = S.citas.filter((x) => x.id !== c.id);
      closeSheet(); toast('Cita eliminada'); render();
    };
  });
}

/* ---------- Formulario: examen ---------- */
function examForm(e0 = {}, preset = {}) {
  const isNew = !e0.id;
  const e = { id: uid(), name: '', datetime: `${today()}T07:00`, lab: '', orderedBy: '', appointmentId: '', status: 'programado', results: '', notes: '', attachments: [], ...e0, ...preset };
  const html = `<form id="f" class="form" autocomplete="off">
    ${field('Examen *', `<input name="name" required value="${esc(e.name)}" placeholder="Ej. Hemograma, perfil lipídico">`)}
    <div class="row">${field('Fecha y hora *', `<input type="datetime-local" name="datetime" required value="${esc(e.datetime)}">`)}
      ${field('Estado', `<select name="status">${Object.entries(EXAM_STATUS).map(([k, [l]]) => `<option value="${k}" ${k === e.status ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}</div>
    ${field('Laboratorio / lugar', `<input name="lab" value="${esc(e.lab)}">`)}
    <div class="row">${field('Ordenado por', doctorInput('orderedBy', e.orderedBy))}
      ${field('Cita relacionada', `<select name="appointmentId">${citaOptions(e.appointmentId)}</select>`)}</div>
    ${field('Resultados', `<textarea name="results" placeholder="Ej. Glucosa 98 mg/dL (normal), Colesterol 230 (alto)…">${esc(e.results)}</textarea>`)}
    ${attachBlock()}
    ${field('Notas / preparación', `<textarea name="notes" placeholder="Ej. Ayuno de 8 horas">${esc(e.notes)}</textarea>`)}
    ${actions(isNew)}</form>`;
  sheet(isNew ? 'Nuevo examen' : 'Examen', html, (root) => {
    const f = $('#f', root);
    mountAttach(root, e.attachments);
    mountDoctor(root);
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(f);
      const rec = { ...e, ...Object.fromEntries(['name', 'datetime', 'status', 'lab', 'orderedBy', 'appointmentId', 'results', 'notes'].map((k) => [k, val(fd, k)])), attachments: await commitAttach(), updatedAt: Date.now() };
      if (rec.status === 'programado' && (rec.results || rec.attachments.length) && rec.datetime < localDT(new Date())) rec.status = 'resultados';
      await db.put('exams', rec); upsert(S.exams, rec);
      await ensureDoctor(rec.orderedBy);
      closeSheet(); toast('Examen guardado'); render();
    };
    ctx.onDelete = async () => {
      for (const a of e.attachments || []) await db.del('files', a.id);
      await db.del('exams', e.id); S.exams = S.exams.filter((x) => x.id !== e.id);
      closeSheet(); toast('Examen eliminado'); render();
    };
  });
}

/* ---------- Formulario: doctor ---------- */
function doctorForm(d0 = {}) {
  const isNew = !d0.id;
  const d = { id: uid(), name: '', specialty: '', place: '', phone: '', notes: '', ...d0 };
  const cs = isNew ? [] : citasOf(d), tel = d.phone.replace(/[^\d+]/g, '');
  sheet(isNew ? 'Nuevo doctor' : 'Doctor', `<form id="f" class="form" autocomplete="off">
    ${field('Nombre *', `<input name="name" required value="${esc(d.name)}" placeholder="Dra. Pérez">`)}
    ${field('Especialidad', `<input name="specialty" list="specs" value="${esc(d.specialty)}" placeholder="Cardiología">${specList()}`)}
    ${field('Clínica o lugar', `<input name="place" value="${esc(d.place)}" placeholder="Clínica, dirección">`)}
    ${field('Teléfono', `<input type="tel" name="phone" value="${esc(d.phone)}">`)}
    ${field('Notas', `<textarea name="notes" placeholder="Ej. Atiende martes y jueves">${esc(d.notes)}</textarea>`)}
    <div class="chips">${tel ? `<a class="btn ghost sm" href="tel:${tel}">${icon('phone', 16)} Llamar</a>` : ''}
      <button type="button" class="btn ghost sm" data-act="doctor-cita">${icon('plus', 16)} Nueva cita con este doctor</button></div>
    ${actions(isNew)}</form>
    ${cs.length ? `<div class="section-title"><h3>Citas</h3><span>${cs.length}</span></div>${cs.map((c) => eventCard(events().find((e) => e.id === c.id))).join('')}` : ''}`, (root) => {
    const f = $('#f', root);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f), after = ctx.after;
      ctx.after = null;
      const rec = { ...d, ...Object.fromEntries(['name', 'specialty', 'place', 'phone', 'notes'].map((k) => [k, val(fd, k)])) };
      const same = findDoctor(rec.name);
      if (!norm(rec.name)) return toast('Escribe el nombre del doctor');
      if (same && same.id !== rec.id) return toast('Ese doctor ya está en tu catálogo');
      // Si cambia el nombre, se actualiza donde ya se usaba.
      if (!isNew && rec.name !== d.name) {
        for (const [store, arr, k] of [['appointments', S.citas, 'doctor'], ['meds', S.meds, 'doctor'], ['exams', S.exams, 'orderedBy']]) {
          for (const r of arr) if (norm(r[k]) === norm(d.name)) { r[k] = rec.name; await db.put(store, r); }
        }
      }
      await db.put('doctors', rec); upsert(S.doctors, rec);
      closeSheet(); render();
      if (after) after(rec); else toast('Doctor guardado');
    };
    ctx.onDelete = async () => {
      await db.del('doctors', d.id); S.doctors = S.doctors.filter((x) => x.id !== d.id);
      closeSheet(); toast('Doctor eliminado del catálogo'); render();
    };
  });
}

/* ---------- Toma "según necesidad" en un día anterior ---------- */
function prnSheet(m, date) {
  sheet(m.name, `<form id="f" class="form"><p class="muted cap" style="margin:0">${fmtLong(date)}</p>
    ${field('¿A qué hora la tomaste?', '<input type="time" name="t" value="12:00" required>')}
    <div class="actions"><button class="btn primary" type="submit">Registrar</button></div></form>`, (root) => {
    $('#f', root).onsubmit = async (e) => { e.preventDefault(); const t = e.target.elements.t.value; closeSheet(); await logPrn(m.id, date, t); };
  });
}

function addChooser() {
  const base = tab === 'cal' ? cal.sel : null;
  sheet('Agregar', `<div class="btn-list">
    <button class="btn" data-act="new-med">${icon('pill')} Pastilla o medicamento</button>
    <button class="btn" data-act="new-cita" ${base ? `data-day="${base}"` : ''}>${icon('steth')} Cita con doctor</button>
    <button class="btn" data-act="new-exam" ${base ? `data-day="${base}"` : ''}>${icon('flask')} Examen</button></div>`);
}

/* ---------- Interacciones ---------- */
function interactionsSheet() {
  const meds = S.meds.filter((m) => isCurrent(m));
  sheet('Revisión de interacciones', `
    <p class="muted" style="margin-top:0">Comparo tus medicamentos activos con las etiquetas oficiales de la FDA de EE. UU. (openFDA) y te aviso si una menciona a otra. Necesita internet; los textos de la etiqueta están en inglés.</p>
    <div class="chips" style="margin-bottom:14px">${meds.map((m) => `<span class="chip accent">${esc(m.name)}</span>`).join('')}</div>
    <button class="btn primary block" id="runChk">${icon('shield', 18)} Revisar ahora</button>
    <div id="chkOut" style="margin-top:12px"></div>
    <p class="hint">Esta revisión es orientativa y puede no detectar todas las interacciones (p. ej. con alimentos, alcohol o suplementos naturales). Antes de cambiar o suspender un medicamento consulta a tu médico o farmacéutico.</p>`, (root) => {
    $('#runChk', root).onclick = async (ev) => {
      const btn = ev.currentTarget, out = $('#chkOut', root);
      if (!navigator.onLine) { out.innerHTML = `<div class="alert warn">${icon('alert')}<div><strong>Sin conexión</strong><p>Conéctate a internet para revisar.</p></div></div>`; return; }
      btn.disabled = true;
      try {
        const r = await checkInteractions(meds, (n) => (out.innerHTML = `<p class="muted">Buscando ${esc(n)}…</p>`));
        out.innerHTML = renderCheck(r);
      } catch (err) {
        out.innerHTML = `<div class="alert danger">${icon('alert')}<div><strong>No se pudo completar</strong><p>${esc(err.message)}. Intenta de nuevo en un momento.</p></div></div>`;
      } finally { btn.disabled = false; }
    };
  });
}
function renderCheck({ found, missing, pairs }) {
  let h = '';
  if (pairs.length) {
    h += `<h4 style="margin:6px 0">Puntos a revisar (${pairs.length})</h4>`;
    for (const p of pairs) {
      const items = [];
      if (p.sameGeneric) items.push('<p><strong>Mismo principio activo.</strong> Podrías estar tomando una dosis doble.</p>');
      if (p.sameClass.length) items.push(`<p>Ambos son del mismo tipo (<em>${esc(p.sameClass.join(', '))}</em>): posible efecto duplicado.</p>`);
      if (p.ab) items.push(`<p>La etiqueta de <strong>${esc(p.a.name)}</strong> menciona “${esc(p.ab.term)}”:</p><blockquote lang="en">${esc(p.ab.excerpt)}</blockquote>`);
      if (p.ba) items.push(`<p>La etiqueta de <strong>${esc(p.b.name)}</strong> menciona “${esc(p.ba.term)}”:</p><blockquote lang="en">${esc(p.ba.excerpt)}</blockquote>`);
      h += `<div class="alert ${p.sameGeneric ? 'danger' : 'warn'}">${icon('alert')}<div class="grow"><strong>${esc(p.a.name)} + ${esc(p.b.name)}</strong>${items.join('')}</div></div>`;
    }
    h += '<p class="hint">Lleva esta lista a tu doctor o farmacéutico para confirmar.</p>';
  } else if (found.length >= 2) {
    h += `<div class="alert ok">${icon('check')}<div><strong>No se encontraron menciones entre tus medicamentos</strong><p>Esto no garantiza que no haya interacción, pero es una buena señal.</p></div></div>`;
  }
  if (missing.length) {
    h += `<h4 style="margin:14px 0 6px">No identificados (${missing.length})</h4><p class="hint" style="margin-top:0">Agrega el “principio activo” en inglés (edita la pastilla) para incluirlos, o búscalos manualmente:</p>`;
    h += missing.map((m) => `<div class="mini">${icon('pill', 16)} ${esc(m.name)} · <a href="${medlineLink(m.ingredient || m.name)}" target="_blank" rel="noopener">MedlinePlus</a></div>`).join('');
  }
  if (found.length) {
    h += `<details style="margin-top:12px"><summary class="hint">Medicamentos identificados (${found.length})</summary>${found.map(({ med, info }) => `<div class="mini">${icon('check', 16)} ${esc(med.name)} → <a href="${dailyMedLink(info.generic[0] || info.term)}" target="_blank" rel="noopener">${esc(info.generic[0] || info.term)}</a></div>`).join('')}</details>`;
  }
  return h;
}

/* ---------- Calendario .ics ---------- */
function icsSheet() {
  sheet('Agregar a mi calendario', `<form id="f" class="form">
    <p class="muted" style="margin:0">Descarga un archivo que tu teléfono abre con su app de Calendario. Así recibes recordatorios reales aunque esta app esté cerrada.</p>
    <label class="switch"><input type="checkbox" name="events" checked><span>Citas y exámenes próximos (aviso 1 día y 2 h antes)</span></label>
    <label class="switch"><input type="checkbox" name="meds"><span>Recordatorios diarios de pastillas</span></label>
    <p class="hint">Si vuelves a importar, tu calendario puede actualizar o duplicar eventos según la app.</p>
    <div class="actions"><button class="btn primary" type="submit">Descargar .ics</button></div></form>`, (root) => {
    $('#f', root).onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const ics = buildIcs(fd.has('events'), fd.has('meds'));
      if (!ics) return toast('No hay nada que exportar');
      download('mi-salud.ics', ics, 'text/calendar');
      closeSheet();
    };
  });
}
function buildIcs(withEvents, withMeds) {
  const e = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
  const dt = (s) => s.replace(/[-:]/g, '').slice(0, 13) + '00';
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const fold = (l) => { const o = []; while (l.length > 74) { o.push(l.slice(0, 74)); l = ' ' + l.slice(74); } o.push(l); return o.join('\r\n'); };
  const alarm = (trigger, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, `DESCRIPTION:${e(text)}`, 'END:VALARM'];
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi Salud//ES', 'CALSCALE:GREGORIAN'];
  let n = 0;
  if (withEvents) {
    const now = localDT(new Date());
    for (const ev of events().filter((x) => x.dt >= now)) {
      const r = ev.rec, title = ev.kind === 'cita' ? `Cita: ${r.doctor}${r.specialty ? ' (' + r.specialty + ')' : ''}` : `Examen: ${r.name}`;
      const desc = ev.kind === 'cita' ? [r.reason && 'Preguntas: ' + r.reason].filter(Boolean).join('\n') : [r.notes].filter(Boolean).join('\n');
      L.push('BEGIN:VEVENT', `UID:${ev.id}@mi-salud`, `DTSTAMP:${stamp}`, `DTSTART:${dt(ev.dt)}`, 'DURATION:PT1H', `SUMMARY:${e(title)}`);
      if (r.place || r.lab) L.push(`LOCATION:${e(r.place || r.lab)}`);
      if (desc) L.push(`DESCRIPTION:${e(desc)}`);
      L.push(...alarm('-P1D', title), ...alarm('-PT2H', title), 'END:VEVENT');
      n++;
    }
  }
  if (withMeds) {
    const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    for (const m of S.meds.filter((x) => isCurrent(x) && x.times?.length)) {
      for (const t of m.times) {
        const start = (m.startDate && m.startDate > today() ? m.startDate : today()) + 'T' + t;
        let rule = m.days?.length ? `RRULE:FREQ=WEEKLY;BYDAY=${m.days.map((d) => BY[d]).join(',')}` : 'RRULE:FREQ=DAILY';
        if (m.endDate) rule += `;UNTIL=${m.endDate.replace(/-/g, '')}T235959`;
        const title = `${m.name}${m.dose ? ' · ' + m.dose : ''}`;
        L.push('BEGIN:VEVENT', `UID:${m.id}-${t.replace(':', '')}@mi-salud`, `DTSTAMP:${stamp}`, `DTSTART:${dt(start)}`, 'DURATION:PT5M',
          rule, `SUMMARY:${e('💊 ' + title)}`, ...alarm('PT0M', title), 'END:VEVENT');
        n++;
      }
    }
  }
  L.push('END:VCALENDAR');
  return n ? L.map(fold).join('\r\n') : null;
}

/* ---------- Ficha médica, respaldo y ajustes ---------- */
function settingsSheet() {
  const p = S.profile;
  const bloods = ['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
  const notifyOn = S.prefs.notify && 'Notification' in window && Notification.permission === 'granted';
  sheet('Ficha médica y ajustes', `<form id="f" class="form" autocomplete="off">
    ${field('Nombre', `<input name="name" value="${esc(p.name)}">`)}
    <div class="row">${field('Fecha de nacimiento', `<input type="date" name="birth" value="${esc(p.birth)}">`)}
      ${field('Tipo de sangre', `<select name="blood">${bloods.map((b) => `<option ${b === p.blood ? 'selected' : ''} value="${b}">${b || '—'}</option>`).join('')}</select>`)}</div>
    ${field('Alergias', `<textarea name="allergies" placeholder="Medicamentos, alimentos… (ej. penicilina)">${esc(p.allergies)}</textarea>`)}
    ${field('Condiciones crónicas / antecedentes', `<textarea name="conditions" placeholder="Ej. Hipertensión, diabetes tipo 2, cirugías…">${esc(p.conditions)}</textarea>`)}
    <div class="row">${field('Contacto de emergencia', `<input name="emergencyName" value="${esc(p.emergencyName)}">`)}
      ${field('Teléfono', `<input type="tel" name="emergencyPhone" value="${esc(p.emergencyPhone)}">`)}</div>
    ${field('Seguro médico / póliza', `<input name="insurance" value="${esc(p.insurance)}">`)}
    <div class="actions"><button class="btn primary" type="submit">Guardar ficha</button></div></form>
    <hr class="divider">
    <div class="btn-list">
      <button class="btn" data-act="cloud">${icon('cloud')} ${cloud.on ? 'Copia en la nube activada ✓' : 'Guardar mis datos en la nube'}</button>
      <button class="btn" data-act="summary">${icon('file')} Resumen para el doctor (imprimir / PDF)</button>
      <button class="btn" data-act="ics">${icon('cal')} Agregar citas y pastillas a mi calendario</button>
      <button class="btn" data-act="notify">${icon('alert')} ${notifyOn ? 'Recordatorios activados ✓' : 'Activar recordatorios en este dispositivo'}</button>
      <button class="btn" data-act="backup">${icon('box')} Exportar respaldo${S.prefs.lastBackup ? ` <span class="muted" style="font-weight:400">(último: ${fmtDate(ymd(new Date(S.prefs.lastBackup)))})</span>` : ''}</button>
      <label class="btn file-btn">${icon('file')} Importar respaldo<input type="file" id="importIn" accept="application/json,.json" hidden></label>
      <button class="btn ghost danger" data-act="wipe">Borrar todos los datos${cloud.on ? ' (también en la nube)' : ''}</button>
    </div>
    <p class="hint" style="text-align:center;margin-top:16px">${cloud.on ? 'Tus datos se guardan en este dispositivo y en tu nube privada.<br>' : 'Tus datos se guardan solo en este dispositivo.<br>'}Al revisar interacciones se consultan los nombres de tus medicamentos en internet.</p>`, (root) => {
    $('#f', root).onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      S.profile = { id: 'profile', ...Object.fromEntries([...fd.keys()].map((k) => [k, val(fd, k)])) };
      await db.put('settings', S.profile);
      closeSheet(); toast('Ficha guardada'); render();
    };
    $('#importIn', root).onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      const lbl = e.target.parentElement;
      if (!lbl.dataset.armed) {
        lbl.dataset.armed = '1'; lbl.classList.add('danger');
        lbl.firstChild.nextSibling.textContent = ' Esto reemplaza tus datos actuales. Elige el archivo otra vez para confirmar';
        e.target.value = ''; return;
      }
      try { await importBackup(file); closeSheet(); toast('Respaldo importado'); render(); }
      catch (err) { toast('Archivo no válido: ' + err.message); }
    };
    ctx.onDelete = async () => {
      await clearAll();
      await load(); closeSheet(); toast('Datos borrados'); render();
    };
  });
}

async function clearAll() {
  const inCloud = cloud.on;
  for (const s of STORES) await db.clear(s, inCloud);
  if (!inCloud) resetSync();
}

/* ---------- Copia en la nube ---------- */
async function cloudStatus() {
  const n = await cloud.pending();
  const last = cloud.last ? `${fmtDate(localDT(new Date(cloud.last)), { day: 'numeric', month: 'short' })}, ${localDT(new Date(cloud.last)).slice(11)}` : 'todavía no';
  if (cloud.busy) return `<div class="alert info">${icon('cloud')}<div><strong>Sincronizando…</strong><p>Puedes seguir usando la app.</p></div></div>`;
  if (cloud.error) return `<div class="alert warn">${icon('alert')}<div><strong>${esc(cloud.error)}</strong><p>Tus datos están a salvo en este dispositivo${n ? ` (${plural(n, 'cambio')} por subir)` : ''}. Se reintentará solo.</p><p>Última copia: ${last}</p></div></div>`;
  return `<div class="alert ok">${icon('check')}<div><strong>${n ? `${plural(n, 'cambio')} por subir` : 'Todo está guardado en la nube'}</strong><p>Última copia: ${last}</p></div></div>`;
}
async function drawCloud() { const html = await cloudStatus(), box = $('#cloudOut'); if (box) box.innerHTML = html; }
function cloudSheet() {
  if (cloud.on) {
    sheet('Copia en la nube', `<p class="muted" style="margin:0">Conectado como <strong>${esc(cloud.email)}</strong></p>
      <div id="cloudOut"></div>
      <p class="hint">Se guarda solo cada vez que haces un cambio y hay internet.</p>
      <div class="btn-list" style="margin-top:14px"><button class="btn" data-act="sync">${icon('cloud')} Sincronizar ahora</button>
      <button class="btn ghost danger" data-act="logout">Cerrar sesión en este dispositivo</button></div>`, drawCloud);
    return;
  }
  sheet('Guardar en la nube', `<form id="f" class="form">
    <p class="muted" style="margin:0">Entra con el correo y la contraseña que creaste para Mi Salud. Tus pastillas, citas, exámenes, fotos y ficha médica se copiarán a tu base de datos privada.</p>
    ${field('Correo', '<input type="email" name="email" required autocomplete="username">')}
    ${field('Contraseña', '<input type="password" name="password" required autocomplete="current-password">')}
    <p id="loginErr" class="hint" role="alert" style="color:var(--danger);margin:0"></p>
    <div class="actions"><button class="btn primary" type="submit">Entrar</button></div></form>`, (root) => {
    const f = $('#f', root);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('[type=submit]', f), fd = new FormData(f);
      btn.disabled = true; btn.textContent = 'Entrando…'; $('#loginErr', root).textContent = '';
      try {
        await login(val(fd, 'email'), fd.get('password'));
        if (f.isConnected) { const p = syncNow(); cloudSheet(); await p; } else syncNow();
      } catch (err) {
        if (!f.isConnected) return;
        $('#loginErr', root).textContent = err.message;
        btn.disabled = false; btn.textContent = 'Entrar';
      }
    };
  });
}
let stale = false; // llegaron datos nuevos mientras había un formulario abierto
async function onSynced(changed) {
  if (changed) {
    await load();
    if ($('#sheet').hidden && document.activeElement?.id !== 'histQ') render(); else stale = true;
  }
  drawCloud();
}

const blobToDataURL = (b) => new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(b); });
async function exportBackup() {
  const files = await db.all('files');
  const settings = (await db.all('settings')).filter((s) => !s.id.startsWith('fda:'));
  const data = {
    app: 'mi-salud', version: 1, exportedAt: new Date().toISOString(),
    meds: S.meds, doses: [...S.doses.values()], appointments: S.citas, exams: S.exams, doctors: S.doctors, settings,
    files: await Promise.all(files.map(async (f) => ({ id: f.id, name: f.name, type: f.type, data: await blobToDataURL(f.blob) }))),
  };
  download(`mi-salud-respaldo-${today()}.json`, JSON.stringify(data), 'application/json');
  await savePrefs({ lastBackup: Date.now() });
  toast('Respaldo descargado'); render();
}
async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'mi-salud') throw new Error('no es un respaldo de Mi Salud');
  await clearAll();
  for (const s of ['meds', 'doses', 'appointments', 'exams', 'doctors', 'settings']) for (const r of data[s] || []) await db.put(s, r);
  for (const f of data.files || []) await db.put('files', { id: f.id, name: f.name, type: f.type, blob: await (await fetch(f.data)).blob() });
  await load();
}

function summarySheet() {
  const p = S.profile, t = today();
  const age = p.birth ? Math.floor((Date.now() - parseYmd(p.birth)) / 31557600000) : null;
  const meds = S.meds.filter((m) => isCurrent(m));
  const citas = [...S.citas].filter((c) => c.summary || c.instructions).sort((a, b) => b.datetime.localeCompare(a.datetime)).slice(0, 5);
  const exams = [...S.exams].filter((e) => e.results).sort((a, b) => b.datetime.localeCompare(a.datetime)).slice(0, 6);
  sheet('Resumen médico', `<div class="summary">
    <p class="muted">Generado el ${fmtDate(t)}</p>
    <h3>Paciente</h3>
    <p><strong>${esc(p.name || '—')}</strong>${age != null ? ` · ${age} años` : ''}${p.blood ? ` · Sangre ${esc(p.blood)}` : ''}</p>
    <p><strong>Alergias:</strong> ${esc(p.allergies || 'No registradas')}</p>
    ${p.conditions ? `<p><strong>Condiciones:</strong> ${esc(p.conditions)}</p>` : ''}
    ${p.emergencyName ? `<p><strong>Emergencia:</strong> ${esc(p.emergencyName)} ${esc(p.emergencyPhone)}</p>` : ''}
    <h3>Medicamentos actuales</h3>
    ${meds.length ? `<table><tr><th>Medicamento</th><th>Dosis</th><th>Horario</th><th>Indicado por</th></tr>${meds.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.dose)}</td><td>${m.times?.length ? m.times.join(', ') : 'Según necesidad'}</td><td>${m.prescribed ? esc(m.doctor || 'Médico') : 'Automedicado'}</td></tr>`).join('')}</table>` : '<p>Ninguno</p>'}
    ${citas.length ? `<h3>Últimas consultas</h3>${citas.map((c) => `<p><strong>${fmtDate(c.datetime)} · ${esc(c.doctor)}${c.specialty ? ' (' + esc(c.specialty) + ')' : ''}</strong><br>${esc(c.summary)}${c.instructions ? '\nIndicaciones: ' + esc(c.instructions) : ''}</p>`).join('')}` : ''}
    ${exams.length ? `<h3>Resultados recientes</h3>${exams.map((e) => `<p><strong>${fmtDate(e.datetime)} · ${esc(e.name)}</strong><br>${esc(e.results)}</p>`).join('')}` : ''}
    <div class="actions no-print"><button class="btn primary" data-act="print">Imprimir / Guardar PDF</button></div></div>`);
}

/* ---------- Recordatorios (mientras la app está abierta) ---------- */
const notified = new Set();
async function checkReminders() {
  if (!S.prefs.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const hm = nowHM(), [h, m] = hm.split(':').map(Number), mins = h * 60 + m;
  for (const d of dosesFor(today())) {
    const [dh, dm] = d.time.split(':').map(Number), diff = mins - (dh * 60 + dm);
    if (d.taken || notified.has(d.id) || diff < 0 || diff > 15) continue;
    notified.add(d.id);
    const opts = { body: `${d.m.name}${d.m.dose ? ' · ' + d.m.dose : ''} (${d.time})`, tag: d.id, icon: 'icons/icon-192.png' };
    const reg = await navigator.serviceWorker?.getRegistration();
    reg ? reg.showNotification('Hora de tu medicamento', opts) : new Notification('Hora de tu medicamento', opts);
  }
}
async function enableNotify() {
  if (!('Notification' in window)) return toast('Este navegador no soporta notificaciones');
  const perm = await Notification.requestPermission();
  await savePrefs({ notify: perm === 'granted' });
  toast(perm === 'granted' ? 'Recordatorios activados' : 'Permiso denegado');
  if (perm === 'granted') checkReminders();
  settingsSheet();
}

/* =========================================================
   Eventos globales
   ========================================================= */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  const find = (arr) => arr.find((x) => x.id === id);
  switch (act) {
    case 'tab': closeSheet(); go(el.dataset.tab); break;
    case 'close': closeSheet(); break;
    case 'add': ({ meds: () => medForm(), citas: () => (sub.citas === 'docs' ? doctorForm() : citaForm()), exams: () => examForm() }[tab] || addChooser)(); break;
    case 'new-med': medForm(); break;
    case 'new-cita': citaForm({}, el.dataset.day ? { datetime: el.dataset.day + 'T09:00' } : {}); break;
    case 'new-exam': examForm({}, el.dataset.day ? { datetime: el.dataset.day + 'T07:00' } : {}); break;
    case 'edit-med': medForm(find(S.meds)); break;
    case 'edit-cita': citaForm(find(S.citas)); break;
    case 'edit-exam': examForm(find(S.exams)); break;
    case 'take': toggleDose(id); break;
    case 'prn': day && day < today() ? prnSheet(find(S.meds), day) : logPrn(id); break;
    case 'rm-prn':
      if (!el.dataset.armed) { el.dataset.armed = '1'; el.className = 'chip warn'; toast('Toca otra vez para quitar esa toma'); }
      else { await toggleDose(id); toast('Toma eliminada'); }
      break;
    case 'day': {
      const d = el.dataset.day;
      closeSheet(); if (tab !== 'hoy') go('hoy');
      day = d && d < today() ? d : null;
      render(); window.scrollTo(0, 0); break;
    }
    case 'sub': sub[tab] = el.dataset.v; render(); window.scrollTo(0, 0); break;
    case 'open-hist': sub.meds = 'hist'; go('meds'); break;
    case 'hist-days': hist.days = Number(el.dataset.n); hist.limit = 30; render(); break;
    case 'hist-more': hist.limit += 30; $('#histOut').innerHTML = histResults(); break;
    case 'med-hist': medHistSheet(find(S.meds), Number(el.dataset.n) || 60); break;
    case 'new-doctor': doctorForm(); break;
    case 'edit-doctor': doctorForm(find(S.doctors)); break;
    case 'doctor-cita': ctx.after = (d) => citaForm({}, { doctor: d.name }); $('#f').requestSubmit(); break;
    case 'add-time': $('#times').insertAdjacentHTML('beforeend', timeRow('')); $('#times').lastElementChild.querySelector('input').focus(); break;
    case 'rm-time': el.parentElement.remove(); break;
    case 'cita-add-med': ctx.after = (c) => medForm({}, { prescribed: true, doctor: c.doctor, appointmentId: c.id }); $('#f').requestSubmit(); break;
    case 'cita-add-exam': ctx.after = (c) => examForm({}, { orderedBy: c.doctor, appointmentId: c.id }); $('#f').requestSubmit(); break;
    case 'rm-file': {
      const st = ctx.attach;
      st.list = st.list.filter((a) => a.id !== id);
      if (st.added.includes(id)) { st.added = st.added.filter((x) => x !== id); db.del('files', id); } else st.removed.push(id);
      ctx.drawAttach();
      break;
    }
    case 'view-file': viewFile(id); break;
    case 'close-viewer': { const v = $('#viewer'); URL.revokeObjectURL(v.dataset.url); v.hidden = true; v.innerHTML = ''; break; }
    case 'del':
      if (!el.dataset.armed) { el.dataset.armed = '1'; el.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = 'Eliminar'; } }, 4000); }
      else ctx.onDelete?.();
      break;
    case 'wipe':
      if (!el.dataset.armed) { el.dataset.armed = '1'; el.textContent = '¿Borrar TODO? Toca otra vez'; }
      else ctx.onDelete?.();
      break;
    case 'interactions': interactionsSheet(); break;
    case 'cal-move': cal.month = new Date(cal.month.getFullYear(), cal.month.getMonth() + Number(el.dataset.n), 1); render(); break;
    case 'cal-day': {
      cal.sel = el.dataset.day;
      const d = parseYmd(cal.sel);
      if (d.getMonth() !== cal.month.getMonth()) cal.month = new Date(d.getFullYear(), d.getMonth(), 1);
      render(); break;
    }
    case 'ics': icsSheet(); break;
    case 'settings': settingsSheet(); break;
    case 'summary': summarySheet(); break;
    case 'print': window.print(); break;
    case 'backup': exportBackup(); break;
    case 'cloud': cloudSheet(); break;
    case 'sync': { const p = syncNow(); drawCloud(); await p; drawCloud(); break; }
    case 'logout': await logout(); closeSheet(); toast('Sesión cerrada. Tus datos siguen en este dispositivo'); render(); break;
    case 'notify': enableNotify(); break;
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'histQ') return;
  hist.q = e.target.value; hist.limit = 30;
  $('#histOut').innerHTML = histResults();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#viewer').hidden) $('[data-act=close-viewer]').click();
  else if (!$('#sheet').hidden) closeSheet();
});

/* =========================================================
   Inicio
   ========================================================= */
$('#tabs').innerHTML = TABS.map(([k, l, ic]) => `<button data-act="tab" data-tab="${k}">${icon(ic)}<span>${l}</span></button>`).join('');
$('#profileBtn').innerHTML = icon('user');
$('#fab').innerHTML = icon('plus', 26);

await load();
render();
startSync(onSynced);
setInterval(() => { checkReminders(); if (tab === 'hoy' && $('#sheet').hidden) render(); }, 60000);
checkReminders();
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#sheet').hidden) render(); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage?.persist) navigator.storage.persist();
