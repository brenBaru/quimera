// Motor de reglas: personaje, atributos y validación de todo lo que la IA propone.
// La IA nunca toca el estado directamente: propone efectos y este módulo decide qué se aplica.

import { resourceDefs, hasMechanic, campaignThemes } from './themes.js';

export const STATS = [
  { id: 'fuerza', label: 'Fuerza', hint: 'forzar, cargar, pelear, resistir el dolor' },
  { id: 'destreza', label: 'Destreza', hint: 'correr, esquivar, esconderse, puntería' },
  { id: 'mente', label: 'Mente', hint: 'investigar, reparar, recordar, deducir' },
  { id: 'voluntad', label: 'Voluntad', hint: 'mantener la calma, persuadir, resistir el miedo' },
];
export const STAT_IDS = STATS.map((s) => s.id);
export const STAT_MIN = 1;
export const STAT_MAX = 5;
export const FREE_POINTS = 2;

export const ARCHETYPES = [
  { id: 'ingenieria', label: 'Ingeniería', stats: { fuerza: 2, destreza: 3, mente: 4, voluntad: 2 }, items: ['Kit de herramientas', 'Linterna'] },
  { id: 'medicina', label: 'Medicina', stats: { fuerza: 2, destreza: 2, mente: 3, voluntad: 4 }, items: ['Botiquín', 'Linterna'] },
  { id: 'combate', label: 'Combate', stats: { fuerza: 4, destreza: 3, mente: 2, voluntad: 2 }, items: ['Cuchillo de supervivencia', 'Linterna'] },
  { id: 'investigacion', label: 'Investigación', stats: { fuerza: 2, destreza: 3, mente: 3, voluntad: 3 }, items: ['Libreta y lápiz', 'Linterna'] },
];

export function getArchetype(id) {
  return ARCHETYPES.find((a) => a.id === id) || ARCHETYPES[0];
}

export function hpMax(stats) {
  return 8 + stats.fuerza;
}
export function sanityMax(stats) {
  return 6 + stats.voluntad;
}

/** Puntos libres que quedan según cuánto se subió cada atributo sobre la base del arquetipo. */
export function pointsLeft(archetypeId, stats) {
  const base = getArchetype(archetypeId).stats;
  const spent = STAT_IDS.reduce((acc, id) => acc + Math.max(0, stats[id] - base[id]), 0);
  return FREE_POINTS - spent;
}

/** Sube o baja un atributo respetando la base del arquetipo, los topes y los puntos libres. */
export function adjustStat(archetypeId, stats, statId, delta) {
  const base = getArchetype(archetypeId).stats;
  const next = { ...stats, [statId]: stats[statId] + delta };
  if (next[statId] < base[statId] || next[statId] > STAT_MAX) return stats;
  if (pointsLeft(archetypeId, next) < 0) return stats;
  return next;
}

export function createCharacter({ name, archetypeId, stats, background, backgroundQuestion }) {
  const arch = getArchetype(archetypeId);
  const finalStats = { ...arch.stats, ...stats };
  for (const id of STAT_IDS) {
    finalStats[id] = Math.min(STAT_MAX, Math.max(STAT_MIN, Math.round(finalStats[id])));
  }
  return {
    name: (name || '').trim().slice(0, 40) || 'Sin nombre',
    archetype: arch.id,
    archetypeLabel: arch.label,
    stats: finalStats,
    hp: hpMax(finalStats),
    hpMax: hpMax(finalStats),
    sanity: sanityMax(finalStats),
    sanityMax: sanityMax(finalStats),
    backgroundQuestion: backgroundQuestion || '',
    background: (background || '').trim().slice(0, 400),
  };
}

export function startingResources(themeIdsList) {
  const out = {};
  for (const r of resourceDefs(Array.isArray(themeIdsList) ? themeIdsList : [themeIdsList])) out[r.id] = r.start;
  return out;
}

// Límites por turno: aunque la IA se entusiasme, el motor no deja que un solo turno arruine la partida.
const LIMITS = {
  hp: [-4, 3],
  sanity: [-3, 2],
  resource: [-30, 30],
};
const MAX_INVENTORY = 12;
const MAX_TEXT = 140;

function clampInt(n, [lo, hi]) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v) || v === 0) return 0;
  return Math.min(hi, Math.max(lo, v));
}

function cleanText(s, max = MAX_TEXT) {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function findItem(inventory, name) {
  const n = cleanText(name).toLowerCase();
  if (!n) return -1;
  let i = inventory.findIndex((it) => it.toLowerCase() === n);
  if (i === -1) i = inventory.findIndex((it) => it.toLowerCase().includes(n) || n.includes(it.toLowerCase()));
  return i;
}

/**
 * Aplica efectos propuestos por el Oráculo sobre la campaña (la muta).
 * Devuelve { applied: [texto legible], rejected: [motivo] }.
 */
export function applyEffects(campaign, effects) {
  const applied = [];
  const rejected = [];
  if (!Array.isArray(effects)) return { applied, rejected };
  const ch = campaign.character;
  const defs = resourceDefs(campaign);
  const usesSanity = hasMechanic(campaign, 'cordura');

  for (const raw of effects.slice(0, 10)) {
    if (!raw || typeof raw !== 'object') continue;
    const type = String(raw.type || '').toLowerCase();
    switch (type) {
      case 'hp': {
        const amt = clampInt(raw.amount, LIMITS.hp);
        if (!amt) break;
        const before = ch.hp;
        ch.hp = Math.min(ch.hpMax, Math.max(0, ch.hp + amt));
        if (ch.hp !== before) applied.push(`${ch.hp > before ? '+' : '−'}${Math.abs(ch.hp - before)} Vida`);
        break;
      }
      case 'sanity': {
        if (!usesSanity) { rejected.push('esta partida no usa cordura'); break; }
        const amt = clampInt(raw.amount, LIMITS.sanity);
        if (!amt) break;
        const before = ch.sanity;
        ch.sanity = Math.min(ch.sanityMax, Math.max(0, ch.sanity + amt));
        if (ch.sanity !== before) applied.push(`${ch.sanity > before ? '+' : '−'}${Math.abs(ch.sanity - before)} Cordura`);
        break;
      }
      case 'resource': {
        const name = String(raw.name || '').toLowerCase();
        const def = defs.find((r) => r.id === name || r.label.toLowerCase() === name);
        if (!def) { rejected.push(`recurso desconocido: ${raw.name}`); break; }
        // Recursos en % (0-100) aceptan saltos grandes; los de pocas unidades, como mucho ±3.
        const amt = clampInt(raw.amount, def.max >= 100 ? LIMITS.resource : [-3, 3]);
        if (!amt) break;
        const before = campaign.resources[def.id] ?? def.start;
        const after = Math.min(def.max, Math.max(0, before + amt));
        campaign.resources[def.id] = after;
        if (after !== before) applied.push(`${after > before ? '+' : '−'}${Math.abs(after - before)}${def.unit} ${def.label}`);
        break;
      }
      case 'item_add': {
        const item = cleanText(raw.item, 40);
        if (!item) break;
        if (campaign.inventory.length >= MAX_INVENTORY) { rejected.push('inventario lleno'); break; }
        if (campaign.inventory.some((i) => i.toLowerCase() === item.toLowerCase())) break;
        campaign.inventory.push(item);
        applied.push(`Conseguiste: ${item}`);
        break;
      }
      case 'item_remove': {
        const i = findItem(campaign.inventory, raw.item);
        if (i === -1) { rejected.push(`no tenés: ${raw.item}`); break; }
        const [gone] = campaign.inventory.splice(i, 1);
        applied.push(`Perdiste: ${gone}`);
        break;
      }
      case 'clue': {
        const text = cleanText(raw.text);
        if (!text || campaign.clues.includes(text)) break;
        campaign.clues.push(text);
        applied.push(`Nueva pista: ${text}`);
        break;
      }
      case 'condition_add': {
        const c = cleanText(raw.name, 30);
        if (!c || ch.conditions?.includes(c)) break;
        ch.conditions = [...(ch.conditions || []), c].slice(0, 5);
        applied.push(`Estado: ${c}`);
        break;
      }
      case 'condition_remove': {
        const c = cleanText(raw.name, 30).toLowerCase();
        const before = ch.conditions || [];
        ch.conditions = before.filter((x) => x.toLowerCase() !== c);
        if (ch.conditions.length !== before.length) applied.push(`Ya no estás: ${raw.name}`);
        break;
      }
      default:
        if (type) rejected.push(`efecto desconocido: ${type}`);
    }
  }
  return { applied, rejected };
}

/** Condiciones de fin que decide el motor (no la IA). */
export function checkEnding(campaign) {
  const ch = campaign.character;
  if (ch.hp <= 0) return { kind: 'muerte', title: 'Fin: no sobreviviste', text: `${ch.name} cayó y no volvió a levantarse.` };
  if (hasMechanic(campaign, 'cordura') && ch.sanity <= 0) return { kind: 'locura', title: 'Fin: perdiste la cordura', text: `La mente de ${ch.name} se quebró. Lo que vio ya no la/lo deja volver.` };
  return null;
}

/**
 * Mantenimiento automático (Supervivencia): cada N escenas se consumen provisiones.
 * Si una provisión está en 0, el personaje pierde vida. Lo decide el motor, no la IA.
 */
export function applyUpkeep(campaign) {
  const applied = [];
  for (const t of campaignThemes(campaign)) {
    const u = t.upkeep;
    if (!u || campaign.turn === 0 || campaign.turn % u.every !== 0) continue;
    for (const [id, amount] of Object.entries(u.consume)) {
      const before = campaign.resources[id] ?? 0;
      if (before > 0) {
        campaign.resources[id] = Math.max(0, before - amount);
        const def = resourceDefs(campaign).find((r) => r.id === id);
        applied.push(`−${before - campaign.resources[id]} ${def?.label || id} (pasa el tiempo)`);
      } else {
        const ch = campaign.character;
        const lost = Math.min(1, ch.hp);
        ch.hp -= lost;
        if (lost) applied.push(`−1 Vida (${u.starving[id]})`);
      }
    }
  }
  return applied;
}

/** Normaliza un nombre para comparar sospechosos sin importar mayúsculas, tildes ni títulos. */
export function normName(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\b(el|la|los|las|dr|dra|sr|sra|srta|don|dona|doctor|doctora|senor|senora)\.?\s+/g, '')
    .replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

export const MIN_CLUES_TO_ACCUSE = 2;

/** Resuelve una acusación contra el culpable fijado al crear la historia. */
export function resolveAccusation(campaign, suspectName) {
  const m = campaign.mystery;
  if (!m || !m.culprit) throw new Error('Esta partida no tiene un misterio para resolver.');
  if (m.accused) throw new Error('Ya hiciste tu acusación.');
  const suspect = m.suspects.find((x) => normName(x.name) === normName(suspectName));
  if (!suspect) throw new Error('Ese sospechoso no está en el tablero.');
  const correct = normName(suspect.name) === normName(m.culprit);
  m.accused = suspect.name;
  return { correct, accused: suspect.name, culprit: m.culprit };
}
