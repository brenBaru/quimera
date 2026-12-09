// Pruebas de la v3: prólogo, capítulos y extensión de la narración.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createCharacter } from '../js/engine/rules.js';
import { createCampaign, normalizeCampaign, MIN_SCENES_PER_CHAPTER } from '../js/engine/campaign.js';
import { genesis, playTurn, advanceChapter } from '../js/oracle/oracle.js';
import { systemPrompt, genesisMessages, turnMessages } from '../js/oracle/prompts.js';

const make = (opts = {}) => createCampaign({ themes: ['terror'], character: createCharacter({ name: 'Ana', archetypeId: 'medicina', stats: {} }), ...opts });
const demo = { provider: 'demo' };
const ai = { provider: 'groq', apiKey: 'k' };
const mockAI = (obj) => { globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }] }), { status: 200 }); };

test('la génesis guarda prólogo y capítulos y los pone al principio del registro', async () => {
  const c = make();
  await genesis(c, demo);
  assert.ok(c.bible.prologue.split(/\s+/).length > 200, 'prólogo largo');
  assert.equal(c.bible.acts.length, 3);
  assert.deepEqual(c.log.slice(0, 3).map((e) => e.t), ['prologue', 'chapter', 'oracle']);
  assert.equal(c.log[1].n, 1);
});

test('el capítulo avanza solo si la IA lo pide y pasaron las escenas mínimas', async () => {
  const c = make();
  c.bible.acts = [{ title: 'A', goal: 'a' }, { title: 'B', goal: 'b' }, { title: 'C', goal: 'c' }];
  mockAI({ narration: 'texto', chapter_complete: true, suggestions: [] });
  await playTurn(c, 'uno', ai);
  assert.equal(c.chapter, 0, 'muy temprano');
  for (let i = 1; i < MIN_SCENES_PER_CHAPTER; i++) await playTurn(c, 'otro', ai);
  assert.equal(c.chapter, 1);
  const card = c.log.filter((e) => e.t === 'chapter').pop();
  assert.deepEqual([card.n, card.title], [2, 'B']);
  // Nunca pasa del último capítulo.
  c.chapter = 2; c.turn += 10;
  assert.equal(advanceChapter(c), false);
});

test('el cierre de capítulo puede venir dentro de una rama de la tirada', async () => {
  const c = make();
  c.bible.acts = [{ title: 'A', goal: 'a' }, { title: 'B', goal: 'b' }];
  c.turn = 5;
  mockAI({ setup: 'Intentás.', check: { stat: 'mente', difficulty: 2, reason: 'x' }, success: { narration: 'sí', chapter_complete: true }, failure: { narration: 'no', chapter_complete: true } });
  await playTurn(c, 'algo', ai);
  assert.equal(c.chapter, 1);
});

test('la extensión de narración se refleja en el prompt y se puede cambiar en la partida', () => {
  const c = make({ narration: 'novela' });
  assert.match(systemPrompt(c), /entre 300 y 450 palabras/);
  c.narration = 'breve';
  assert.match(systemPrompt(c), /entre 80 y 140 palabras/);
  assert.match(genesisMessages(c)[0].content, /"prologue"/);
});

test('el contexto de cada turno incluye el prólogo y el capítulo actual', () => {
  const c = make();
  c.bible.prologue = 'PROLOGO-XYZ';
  c.bible.acts = [{ title: 'Uno', goal: 'G1' }, { title: 'Dos', goal: 'G2' }];
  c.chapter = 1;
  const u = turnMessages(c, 'x')[1].content;
  assert.match(u, /PROLOGO-XYZ/);
  assert.match(u, /→ Capítulo 2: Dos — objetivo: G2/);
  assert.match(u, /Capítulo 1: Uno — objetivo: G1 \(cumplido\)/);
});

test('partidas anteriores (sin prólogo ni capítulos) siguen funcionando', async () => {
  const old = normalizeCampaign({ id: 'z', status: 'activa', theme: 'terror', character: make().character, log: [], bible: { premise: 'p', secret: 's', facts: [], summary: '', summarizedUpTo: 0 } });
  assert.equal(old.narration, 'normal');
  assert.deepEqual(old.bible.acts, []);
  mockAI({ narration: 'sigue', chapter_complete: true });
  await playTurn(old, 'hola', ai);
  assert.equal(old.chapter, 0);
  assert.ok(!old.log.some((e) => e.t === 'chapter'));
});

test('la demo recorre los tres capítulos', async () => {
  const c = make();
  await genesis(c, demo);
  let guard = 0;
  while (c.status === 'activa' && guard++ < 20) await playTurn(c, c.suggestions[0] || 'Sigo', demo);
  const chapters = c.log.filter((e) => e.t === 'chapter').map((e) => e.n);
  assert.deepEqual(chapters, [1, 2, 3]);
});
