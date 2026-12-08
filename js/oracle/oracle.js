// El Oráculo: orquesta cada turno. Un solo llamado a la IA por turno:
// si hace falta tirada, la IA manda los dos desenlaces y el motor tira y elige.

import { chatJSON, resolveSettings, OracleError } from './providers.js';
import { genesisMessages, turnMessages, summaryMessages, RECENT_ENTRIES } from './prompts.js';
import { demoGenesis, demoTurn } from './demo.js';
import { check } from '../engine/dice.js';
import { applyEffects, checkEnding, STAT_IDS } from '../engine/rules.js';
import { addLog, addFacts } from '../engine/campaign.js';

const TIMEOUT_MS = 90_000;

function str(v, max = 3000) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}
function strList(v, n, max = 80) {
  return Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : [];
}

function isDemo(settings) {
  return resolveSettings(settings).provider === 'demo';
}

async function ask(settings, messages, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await chatJSON(settings, messages, { ...opts, signal: ctrl.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new OracleError('La IA tardó demasiado en responder. Reintentá.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Crea la historia: título, premisa, secreto y apertura. Muta la campaña. */
export async function genesis(campaign, settings) {
  const r = isDemo(settings) ? demoGenesis(campaign) : await ask(settings, genesisMessages(campaign), { temperature: 1 });
  const opening = str(r.opening) || str(r.narration);
  if (!opening) throw new OracleError('El Oráculo no pudo crear la historia. Reintentá.');
  campaign.title = str(r.title, 80) || 'Historia sin título';
  campaign.bible.premise = str(r.premise, 600);
  campaign.bible.secret = str(r.secret, 1500);
  campaign.bible.locations = strList(r.locations, 8, 60);
  addFacts(campaign, strList(r.facts, 6, 160));
  campaign.scene = str(r.scene, 60);
  campaign.suggestions = strList(r.suggestions, 3, 60);
  addLog(campaign, { t: 'oracle', text: opening });
  return campaign;
}

/**
 * Juega un turno. Muta la campaña y devuelve las entradas nuevas del registro
 * (para que la interfaz pueda animar la tirada).
 */
export async function playTurn(campaign, action, settings) {
  const text = str(action, 500);
  if (!text) throw new OracleError('Escribí qué hace tu personaje.', { retryable: false });
  if (campaign.status !== 'activa') throw new OracleError('Esta partida ya terminó.', { retryable: false });

  // Primero pedimos la respuesta; solo si llega bien registramos la acción (así un error no ensucia la partida).
  const r = isDemo(settings) ? demoTurn(campaign, text) : await ask(settings, turnMessages(campaign, text));
  const start = campaign.log.length;
  addLog(campaign, { t: 'player', text });

  let narration = str(r.narration);
  let effects = Array.isArray(r.effects) ? r.effects : [];
  let ending = r.ending || null;

  const c = r.check;
  const stat = c && String(c.stat || '').toLowerCase();
  if (c && STAT_IDS.includes(stat)) {
    const difficulty = Math.min(22, Math.max(5, Math.round(Number(c.difficulty) || 12)));
    const roll = check(campaign.character.stats[stat], difficulty);
    const branch = roll.success ? r.success : r.failure;
    if (str(r.setup)) addLog(campaign, { t: 'oracle', text: str(r.setup), setup: true });
    addLog(campaign, { t: 'roll', stat, reason: str(c.reason, 120), ...roll });
    narration = str(branch?.narration) || narration;
    effects = Array.isArray(branch?.effects) ? branch.effects : effects;
    ending = branch?.ending || ending;
  }

  if (!narration) narration = 'El silencio se estira. Nada parece cambiar… todavía.';
  addLog(campaign, { t: 'oracle', text: narration });

  const { applied } = applyEffects(campaign, effects);
  if (applied.length) addLog(campaign, { t: 'effects', items: applied });

  addFacts(campaign, strList(r.facts, 4, 160));
  if (str(r.scene, 60)) campaign.scene = str(r.scene, 60);
  campaign.suggestions = strList(r.suggestions, 3, 60);
  campaign.turn += 1;

  // El motor manda: muerte y locura las decide él. Los finales narrativos los propone la IA.
  const forced = checkEnding(campaign);
  const narrative = ending && typeof ending === 'object' && str(ending.title)
    ? { kind: str(ending.kind, 20) || 'final', title: str(ending.title, 80), text: str(ending.text, 800) }
    : null;
  const finalEnding = forced || narrative;
  if (finalEnding) {
    campaign.status = 'terminada';
    campaign.ending = finalEnding;
    campaign.suggestions = [];
    addLog(campaign, { t: 'ending', ...finalEnding });
  }

  return campaign.log.slice(start);
}

/** Condensa el registro viejo en un resumen para que el contexto no crezca sin límite. */
export async function maybeSummarize(campaign, settings) {
  if (isDemo(settings)) return false;
  const b = campaign.bible;
  const cut = campaign.log.length - RECENT_ENTRIES;
  if (cut - b.summarizedUpTo < 16) return false;
  const entries = campaign.log.slice(b.summarizedUpTo, cut);
  try {
    const r = await ask(settings, summaryMessages(campaign, entries), { temperature: 0.3 });
    if (str(r.summary)) {
      b.summary = str(r.summary, 2000);
      addFacts(campaign, strList(r.facts, 4, 160));
      b.summarizedUpTo = cut;
      return true;
    }
  } catch {
    /* si falla, se reintenta en el próximo turno */
  }
  return false;
}
