// Modelo de campaña. Todo lo que pasa queda en `log` (registro de eventos):
// sirve de guardado, de recap y de contexto para el Oráculo.

import { startingResources, getArchetype } from './rules.js';

export const SAVE_VERSION = 1;

function uid() {
  const a = new Uint8Array(8);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createCampaign({ theme, rulesMode, seed, character }) {
  const now = Date.now();
  return {
    id: uid(),
    saveVersion: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    title: 'Historia sin título',
    theme,
    rulesMode: rulesMode === 'narrativo' ? 'narrativo' : 'estricto',
    seed: (seed || '').trim().slice(0, 400),
    character,
    inventory: [...getArchetype(character.archetype).items],
    clues: [],
    resources: startingResources(theme),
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
  return {
    ...obj,
    inventory: Array.isArray(obj.inventory) ? obj.inventory : [],
    clues: Array.isArray(obj.clues) ? obj.clues : [],
    resources: obj.resources || startingResources(obj.theme),
    suggestions: Array.isArray(obj.suggestions) ? obj.suggestions : [],
  };
}
