// Revisión de interacciones usando las etiquetas oficiales de la FDA (openFDA).
// Es una ayuda orientativa: busca si la etiqueta de un medicamento menciona al otro
// (por nombre, marca o clase terapéutica). No sustituye a tu médico o farmacéutico.
import { db } from './db.js';

const API = 'https://api.fda.gov/drug/label.json';
const CACHE_DAYS = 14;

// Nombres comunes en español -> nombre genérico en inglés (el que usa la FDA).
const DICT = {
  'acetaminofen': 'acetaminophen', 'paracetamol': 'acetaminophen', 'aspirina': 'aspirin',
  'acido acetilsalicilico': 'aspirin', 'ibuprofeno': 'ibuprofen', 'naproxeno': 'naproxen',
  'diclofenaco': 'diclofenac', 'ketorolaco': 'ketorolac', 'meloxicam': 'meloxicam',
  'omeprazol': 'omeprazole', 'esomeprazol': 'esomeprazole', 'pantoprazol': 'pantoprazole',
  'lansoprazol': 'lansoprazole', 'ranitidina': 'ranitidine', 'famotidina': 'famotidine',
  'losartan': 'losartan', 'valsartan': 'valsartan', 'enalapril': 'enalapril', 'lisinopril': 'lisinopril',
  'amlodipino': 'amlodipine', 'amlodipina': 'amlodipine', 'nifedipino': 'nifedipine',
  'metoprolol': 'metoprolol', 'atenolol': 'atenolol', 'propranolol': 'propranolol', 'carvedilol': 'carvedilol',
  'hidroclorotiazida': 'hydrochlorothiazide', 'furosemida': 'furosemide', 'espironolactona': 'spironolactone',
  'atorvastatina': 'atorvastatin', 'simvastatina': 'simvastatin', 'rosuvastatina': 'rosuvastatin',
  'metformina': 'metformin', 'glibenclamida': 'glyburide', 'insulina': 'insulin', 'sitagliptina': 'sitagliptin',
  'levotiroxina': 'levothyroxine', 'warfarina': 'warfarin', 'clopidogrel': 'clopidogrel',
  'rivaroxaban': 'rivaroxaban', 'apixaban': 'apixaban',
  'amoxicilina': 'amoxicillin', 'azitromicina': 'azithromycin', 'claritromicina': 'clarithromycin',
  'ciprofloxacina': 'ciprofloxacin', 'levofloxacina': 'levofloxacin', 'metronidazol': 'metronidazole',
  'doxiciclina': 'doxycycline', 'cefalexina': 'cephalexin', 'fluconazol': 'fluconazole',
  'sertralina': 'sertraline', 'fluoxetina': 'fluoxetine', 'escitalopram': 'escitalopram',
  'paroxetina': 'paroxetine', 'venlafaxina': 'venlafaxine', 'amitriptilina': 'amitriptyline',
  'clonazepam': 'clonazepam', 'alprazolam': 'alprazolam', 'diazepam': 'diazepam', 'lorazepam': 'lorazepam',
  'zolpidem': 'zolpidem', 'quetiapina': 'quetiapine', 'tramadol': 'tramadol', 'codeina': 'codeine',
  'gabapentina': 'gabapentin', 'pregabalina': 'pregabalin', 'prednisona': 'prednisone',
  'dexametasona': 'dexamethasone', 'loratadina': 'loratadine', 'cetirizina': 'cetirizine',
  'desloratadina': 'desloratadine', 'montelukast': 'montelukast', 'salbutamol': 'albuterol',
  'tamsulosina': 'tamsulosin', 'sildenafil': 'sildenafil', 'alopurinol': 'allopurinol',
  'colchicina': 'colchicine', 'acido folico': 'folic acid', 'sulfato ferroso': 'ferrous sulfate',
  'carbonato de calcio': 'calcium carbonate', 'vitamina d': 'cholecalciferol', 'vitamina d3': 'cholecalciferol',
  'magnesio': 'magnesium', 'litio': 'lithium', 'digoxina': 'digoxin', 'amiodarona': 'amiodarone',
  'metoclopramida': 'metoclopramide', 'ondansetron': 'ondansetron', 'loperamida': 'loperamide',
};

// Abreviaturas con que las etiquetas suelen referirse a clases de medicamentos.
const CLASS_ALIASES = {
  'nonsteroidal anti-inflammatory drug': ['nsaid', 'nsaids', 'anti-inflammatory'],
  'selective serotonin reuptake inhibitor': ['ssri', 'ssris', 'serotonergic'],
  'serotonin and norepinephrine reuptake inhibitor': ['snri', 'serotonergic'],
  'proton pump inhibitor': ['proton pump inhibitors', 'ppi', 'ppis'],
  'hmg-coa reductase inhibitor': ['statin', 'statins'],
  'angiotensin converting enzyme inhibitor': ['ace inhibitor', 'ace inhibitors'],
  'angiotensin 2 receptor blocker': ['angiotensin receptor blocker', 'angiotensin receptor blockers'],
  'benzodiazepine': ['benzodiazepines', 'cns depressant', 'cns depressants'],
  'opioid agonist': ['opioid', 'opioids', 'cns depressant'],
  'vitamin k antagonist': ['anticoagulant', 'anticoagulants'],
  'factor xa inhibitor': ['anticoagulant', 'anticoagulants'],
  'p2y12 platelet inhibitor': ['antiplatelet', 'platelet inhibitors'],
  'beta adrenergic blocker': ['beta-blocker', 'beta-blockers', 'beta blocker', 'beta blockers'],
  'thiazide diuretic': ['diuretic', 'diuretics', 'thiazide'],
  'loop diuretic': ['diuretic', 'diuretics'],
  'potassium-sparing diuretic': ['diuretic', 'potassium-sparing'],
  'dihydropyridine calcium channel blocker': ['calcium channel blocker', 'calcium channel blockers'],
  'sulfonylurea': ['sulfonylureas', 'hypoglycemic'],
  'insulin': ['insulin', 'hypoglycemic'],
  'corticosteroid': ['corticosteroids', 'steroids'],
  'macrolide antimicrobial': ['macrolide', 'macrolides'],
  'fluoroquinolone antibacterial': ['fluoroquinolone', 'fluoroquinolones', 'quinolones'],
  'azole antifungal': ['azole antifungals', 'antifungals'],
};

export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function cleanName(s) {
  return norm(s)
    .replace(/\b\d+([.,]\d+)?\s*(mg|mcg|µg|g|ml|ui|iu|%)?\b/g, ' ')
    .replace(/\b(tabletas?|capsulas?|comprimidos?|jarabe|gotas|crema|inyeccion|forte|retard|xr|er|sr)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Genera candidatos de búsqueda a partir del nombre que escribió la persona.
function candidates(...names) {
  const out = new Set();
  const rules = [[/ilina$/, 'illin'], [/ina$/, 'ine'], [/ino$/, 'ine'], [/ona$/, 'one'], [/ol$/, 'ole'],
    [/ato$/, 'ate'], [/eno$/, 'en'], [/ida$/, 'ide'], [/aco$/, 'ac'], [/a$/, '']];
  for (const raw of names) {
    const n = cleanName(raw);
    if (!n) continue;
    const first = n.split(' ')[0];
    for (const base of [n, first]) {
      if (DICT[base]) out.add(DICT[base]);
      out.add(base);
    }
    for (const base of [n, first]) for (const [re, rep] of rules) if (re.test(base)) out.add(base.replace(re, rep));
  }
  return [...out].filter((s) => s.length > 2);
}

async function cached(key, ttlDays, fn) {
  const hit = await db.get('settings', key).catch(() => null);
  if (hit && Date.now() - hit.ts < ttlDays * 864e5) return hit.value;
  const value = await fn();
  await db.put('settings', { id: key, ts: Date.now(), value }).catch(() => {});
  return value;
}

async function fetchLabel(term) {
  return cached('fda:' + term, CACHE_DAYS, async () => {
    const t = encodeURIComponent(term.replace(/"/g, ''));
    const fields = ['openfda.generic_name', 'openfda.brand_name', 'openfda.substance_name'];
    const q = '(' + fields.map((f) => `${f}:"${t}"`).join('+') + ')+AND+_exists_:drug_interactions';
    const res = await fetch(`${API}?search=${q}&limit=1`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('openFDA respondió ' + res.status);
    const label = (await res.json()).results?.[0];
    if (!label) return null;
    const o = label.openfda || {};
    const text = [label.boxed_warning, label.contraindications, label.drug_interactions, label.warnings_and_cautions, label.warnings]
      .flat().filter(Boolean).join(' ');
    return {
      generic: (o.generic_name || []).map(norm),
      brand: (o.brand_name || []).map(norm),
      classes: (o.pharm_class_epc || []).map((c) => norm(c.replace(/\s*\[EPC\]/i, ''))),
      text: text.slice(0, 60000),
      setId: label.set_id,
    };
  });
}

async function lookup(med) {
  for (const term of candidates(med.ingredient, med.name)) {
    const info = await fetchLabel(term);
    if (info) return { ...info, term };
  }
  return null;
}

function termsOf(info) {
  const t = new Set();
  for (const g of info.generic) for (const part of g.split(/,| and /)) t.add(part.trim().split(' ')[0]);
  for (const b of info.brand) t.add(b);
  for (const c of info.classes) {
    t.add(c);
    for (const a of CLASS_ALIASES[c] || []) t.add(a);
  }
  return [...t].filter((x) => x && x.length >= 4);
}

function findMention(info, terms) {
  const lower = info.text.toLowerCase();
  for (const term of terms) {
    const m = new RegExp(`\\b${escRe(term)}s?\\b`, 'i').exec(lower);
    if (!m) continue;
    const i = m.index;
    let start = Math.max(lower.lastIndexOf('. ', i) + 2, i - 220);
    let end = lower.indexOf('. ', i);
    end = end === -1 ? Math.min(lower.length, i + 260) : Math.min(end + 1, i + 260);
    const excerpt = (start > 0 ? '…' : '') + info.text.slice(start, end).trim() + (end < lower.length ? '…' : '');
    return { term, excerpt };
  }
  return null;
}

export async function checkInteractions(meds, onProgress) {
  const found = [], missing = [];
  for (const med of meds) {
    onProgress?.(med.name);
    const info = await lookup(med);
    (info ? found : missing).push(info ? { med, info } : med);
  }
  const pairs = [];
  for (let i = 0; i < found.length; i++) {
    for (let j = i + 1; j < found.length; j++) {
      const A = found[i], B = found[j];
      const sameGeneric = A.info.generic.some((g) => B.info.generic.includes(g));
      const sameClass = A.info.classes.filter((c) => B.info.classes.includes(c));
      const ab = sameGeneric ? null : findMention(A.info, termsOf(B.info));
      const ba = sameGeneric ? null : findMention(B.info, termsOf(A.info));
      if (sameGeneric || sameClass.length || ab || ba) pairs.push({ a: A.med, b: B.med, sameGeneric, sameClass, ab, ba });
    }
  }
  pairs.sort((x, y) => Number(y.sameGeneric) - Number(x.sameGeneric));
  return { found, missing, pairs };
}

export const dailyMedLink = (q) => `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(q)}`;
export const medlineLink = (q) => `https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus-spanish&query=${encodeURIComponent(q)}`;
