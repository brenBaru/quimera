// Guardado local: IndexedDB para las campañas (con respaldo en localStorage si no hay IndexedDB),
// localStorage para los ajustes. Nada sale del dispositivo salvo los llamados a la IA.

import { validateImported, normalizeCampaign } from './engine/campaign.js';

const DB_NAME = 'quimera';
const STORE = 'campaigns';
const SETTINGS_KEY = 'quimera.settings';
const FALLBACK_KEY = 'quimera.campaigns';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (!globalThis.indexedDB) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = fn(store);
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

function fallbackRead() {
  try {
    return JSON.parse(localStorage.getItem(FALLBACK_KEY) || '{}');
  } catch {
    return {};
  }
}
function fallbackWrite(all) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(all));
  } catch {
    /* sin espacio o sin almacenamiento */
  }
}

export async function saveCampaign(campaign) {
  const copy = JSON.parse(JSON.stringify(campaign));
  copy.updatedAt = Date.now();
  campaign.updatedAt = copy.updatedAt;
  const db = await openDB();
  if (db) return tx(db, 'readwrite', (s) => s.put(copy));
  const all = fallbackRead();
  all[copy.id] = copy;
  fallbackWrite(all);
}

export async function loadCampaign(id) {
  const db = await openDB();
  const raw = db ? await tx(db, 'readonly', (s) => s.get(id)) : fallbackRead()[id];
  return raw ? normalizeCampaign(raw) : null;
}

export async function listCampaigns() {
  const db = await openDB();
  const all = db ? await tx(db, 'readonly', (s) => s.getAll()) : Object.values(fallbackRead());
  return (all || []).map(normalizeCampaign).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteCampaign(id) {
  const db = await openDB();
  if (db) return tx(db, 'readwrite', (s) => s.delete(id));
  const all = fallbackRead();
  delete all[id];
  fallbackWrite(all);
}

export function exportCampaign(campaign) {
  const blob = new Blob([JSON.stringify(campaign, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safe = (campaign.title || 'partida').normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase();
  a.href = url;
  a.download = `quimera-${safe || 'partida'}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importCampaignFile(file) {
  const text = await file.text();
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const campaign = validateImported(obj);
  // Si ya existe una partida con el mismo id, la importada entra como copia.
  if (await loadCampaign(campaign.id)) campaign.id = campaign.id + '-' + Date.now().toString(36);
  await saveCampaign(campaign);
  return campaign;
}

export const DEFAULT_SETTINGS = {
  provider: 'demo',
  apiKey: '',
  model: '',
  baseUrl: '',
};

export function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignorar */
  }
}
