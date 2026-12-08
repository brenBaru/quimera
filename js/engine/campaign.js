// Modelo de campaña. Todo lo que pasa queda en `log` (registro de eventos):
// sirve de guardado, de recap y de contexto para el Oráculo.

import { startingResources, getArchetype } from './rules.js';
import { THEMES, MAX_THEMES } from './themes.js';

export const SAVE_VERSION = 1;

function uid() {
  const a = new Uint8Array(8);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createCampaign({ themes, theme, rulesMode, seed, character }) {
  const now = Date.now();
  let ids = (Array.isArray(themes) ? themes : [theme || 'terror']).filter((id) => THEMES[id]?.enabled);
  ids = [...new Set(ids)].slice(0, MAX_THEMES);
  if (!ids.length) ids = ['terror'];
  const items = [...getArchetype(character.archetype).items];
  for (const id of ids) for (const it of THEMES[id].items || []) if (!items.includes(it)) items.push(it);
  return {
    id: uid(),
    saveVersion: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    title: 'Historia sin título',
    theme: ids[0], // temática principal (define la estética)
    themes: ids,
    rulesMode: rulesMode === 'narrativo' ? 'narrativo' : 'estricto',
    seed: (seed || '').trim().slice(0, 400),
    character,
    inventory: items,
    clues: [],
    resources: startingResources(ids),
    mystery: null, // { suspects: [{name, desc}], culprit, accused } — el culpable nunca se muestra
    bible: {
      premise: '',
      secret: '', // la verdad oculta: nunca se muestra en la interfaz
      locations: [],
      facts: [],
      summary: '',
      summarizedUpTo: 0, // índice del log hasta donde llega el resumen
    },
    log: [],
    turn: 0,
    status: 'activa', // activa | terminada
    ending: null,
    suggestions: [],
    scene: '',
  };
}

export function addLog(campaign, entry) {
  campaign.log.push({ ...entry, at: Date.now() });
  campaign.updatedAt = Date.now();
}

export function addFacts(campaign, facts) {
  if (!Array.isArray(facts)) return;
  for (const f of facts.slice(0, 4)) {
    const text = String(f ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (text && !campaign.bible.facts.includes(text)) campaign.bible.facts.push(text);
  }
  // Los hechos más viejos se condensan en el resumen; acá guardamos solo los últimos 30.
  if (campaign.bible.facts.length > 30) campaign.bible.facts = campaign.bible.facts.slice(-30);
}

/** Validación mínima al importar una partida desde un archivo. */
export function validateImported(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('El archivo no es una partida válida.');
  const required = ['id', 'theme', 'character', 'log', 'bible'];
  for (const k of required) if (!(k in obj)) throw new Error(`Al archivo le falta "${k}".`);
  if (!Array.isArray(obj.log)) throw new Error('El registro de la partida está dañado.');
  if (obj.saveVersion > SAVE_VERSION) throw new Error('La partida es de una versión más nueva de Quimera.');
  return normalizeCampaign(obj);
}

/** Pone al día partidas guardadas con versiones anteriores (antes había una sola temática). */
export function normalizeCampaign(obj) {
  const c = {
    ...obj,
    inventory: Array.isArray(obj.inventory) ? obj.inventory : [],
    clues: Array.isArray(obj.clues) ? obj.clues : [],
    suggestions: Array.isArray(obj.suggestions) ? obj.suggestions : [],
    mystery: obj.mystery || null,
  };
  if (!Array.isArray(c.themes) || !c.themes.length) c.themes = [c.theme || 'terror'];
  c.themes = c.themes.filter((id) => THEMES[id]?.enabled).slice(0, MAX_THEMES);
  if (!c.themes.length) c.themes = ['terror'];
  c.theme = c.themes[0];
  c.resources = { ...startingResources(c.themes), ...(obj.resources || {}) };
  return c;
}
