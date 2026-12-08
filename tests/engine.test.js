// Pruebas del motor y del Oráculo. Correr con: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';

import { check, rollDie } from '../js/engine/dice.js';
import { createCharacter, adjustStat, pointsLeft, applyEffects, checkEnding, ARCHETYPES } from '../js/engine/rules.js';
import { createCampaign, validateImported } from '../js/engine/campaign.js';
import { genesis, playTurn } from '../js/oracle/oracle.js';
import { chatJSON, parseJSONLoose, OracleError } from '../js/oracle/providers.js';
import { turnMessages } from '../js/oracle/prompts.js';

function newCampaign() {
  const character = createCharacter({ name: 'Ana', archetypeId: 'ingenieria', stats: {}, background: 'Perdí a mi hermano.', backgroundQuestion: '¿Qué perdiste?' });
  return createCampaign({ theme: 'terror', rulesMode: 'estricto', seed: '', character });
}

test('d20: rango 1-20 y distribución razonable', () => {
  const counts = new Array(21).fill(0);
  for (let i = 0; i < 20000; i++) counts[rollDie(20)]++;
  assert.equal(counts[0], 0);
  for (let f = 1; f <= 20; f++) assert.ok(counts[f] > 800 && counts[f] < 1200, `cara ${f}: ${counts[f]}`);
});

test('tiradas: crítico, pifia y comparación con dificultad', () => {
  const fixed = (v) => () => (v - 1) / 20 + 0.001;
  assert.equal(check(0, 30, fixed(20)).outcome, 'critico');
  assert.equal(check(10, 2, fixed(1)).outcome, 'pifia');
  const r = check(4, 14, fixed(10));
  assert.deepEqual([r.die, r.total, r.outcome, r.success], [10, 14, 'exito', true]);
  assert.equal(check(4, 15, fixed(10)).outcome, 'fallo');
});

test('atributos: puntos libres, base del arquetipo y tope', () => {
  const base = ARCHETYPES[0].stats;
  let s = { ...base };
  s = adjustStat('ingenieria', s, 'mente', +1);
  assert.equal(s.mente, 5);
  assert.equal(adjustStat('ingenieria', s, 'mente', +1).mente, 5, 'tope 5');
  assert.equal(adjustStat('ingenieria', base, 'fuerza', -1).fuerza, base.fuerza, 'no baja de la base');
  s = adjustStat('ingenieria', s, 'fuerza', +1);
  assert.equal(pointsLeft('ingenieria', s), 0);
  assert.equal(adjustStat('ingenieria', s, 'voluntad', +1).voluntad, base.voluntad, 'sin puntos');
});

test('efectos: se limitan y validan', () => {
  const c = newCampaign();
  const hp = c.character.hp;
  const { applied, rejected } = applyEffects(c, [
    { type: 'hp', amount: -50 },
    { type: 'sanity', amount: -1 },
    { type: 'resource', name: 'luz', amount: -15 },
    { type: 'resource', name: 'nafta', amount: -15 },
    { type: 'item_add', item: 'Llave oxidada' },
    { type: 'item_add', item: 'llave oxidada' },
    { type: 'item_remove', item: 'Espada' },
    { type: 'item_remove', item: 'linterna' },
    { type: 'clue', text: 'Algo imita voces' },
    { type: 'teletransporte' },
  ]);
  assert.equal(c.character.hp, hp - 4);
  assert.equal(c.resources.luz, 85);
  assert.ok(c.inventory.includes('Llave oxidada'));
  assert.equal(c.inventory.filter((i) => /llave oxidada/i.test(i)).length, 1);
  assert.ok(!c.inventory.includes('Linterna'));
  assert.deepEqual(c.clues, ['Algo imita voces']);
  assert.equal(rejected.length, 3);
  assert.ok(applied.includes('−4 Vida'));
});

test('fin forzado por el motor', () => {
  const c = newCampaign();
  c.character.sanity = 0;
  assert.equal(checkEnding(c).kind, 'locura');
});

test('partida completa en modo demo', async () => {
  const c = newCampaign();
  const settings = { provider: 'demo' };
  await genesis(c, settings);
  assert.equal(c.title, 'La Estación Vigía');
  assert.ok(c.bible.secret.length > 50);
  let guard = 0;
  while (c.status === 'activa' && guard++ < 20) {
    const entries = await playTurn(c, c.suggestions[0] || 'Sigo adelante', settings);
    assert.ok(entries.some((e) => e.t === 'oracle'));
  }
  assert.equal(c.status, 'terminada');
  assert.ok(c.ending.title);
  // Se puede exportar e importar.
  const copy = validateImported(JSON.parse(JSON.stringify(c)));
  assert.equal(copy.log.length, c.log.length);
});

test('el prompt incluye secreto, personaje y acción', () => {
  const c = newCampaign();
  c.bible.secret = 'SECRETO-XYZ';
  const msgs = turnMessages(c, 'Abro la puerta');
  assert.match(msgs[1].content, /SECRETO-XYZ/);
  assert.match(msgs[1].content, /Ana/);
  assert.match(msgs[1].content, /Abro la puerta/);
});

test('parseo tolerante de JSON', () => {
  assert.deepEqual(parseJSONLoose('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJSONLoose('Claro! {"a":2} espero que sirva'), { a: 2 });
  assert.equal(parseJSONLoose('nada'), null);
});

test('proveedor: reintenta sin modo JSON y traduce errores', async () => {
  const calls = [];
  const replies = [
    new Response('{"error":"response_format not supported"}', { status: 400 }),
    new Response(JSON.stringify({ choices: [{ message: { content: '{"narration":"hola"}' } }] }), { status: 200 }),
  ];
  globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return replies.shift(); };
  const r = await chatJSON({ provider: 'groq', apiKey: 'x' }, [{ role: 'user', content: 'hi' }]);
  assert.equal(r.narration, 'hola');
  assert.ok(calls[0].response_format && !calls[1].response_format);

  globalThis.fetch = async () => new Response('{}', { status: 429 });
  await assert.rejects(chatJSON({ provider: 'groq', apiKey: 'x' }, []), (e) => e instanceof OracleError && /límite/.test(e.message));
  await assert.rejects(chatJSON({ provider: 'groq' }, []), /clave/);
});

test('turno con IA real (simulada): elige rama según la tirada y no registra si falla', async () => {
  const c = newCampaign();
  c.bible.secret = 's';
  const resp = {
    setup: 'Intentás forzar la puerta.',
    check: { stat: 'fuerza', difficulty: 99, reason: 'forzar' },
    success: { narration: 'ÉXITO', effects: [] },
    failure: { narration: 'FALLO', effects: [{ type: 'hp', amount: -1 }] },
    suggestions: ['a', 'b', 'c'],
  };
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(resp) } }] }), { status: 200 });
  const entries = await playTurn(c, 'Fuerzo la puerta', { provider: 'groq', apiKey: 'x' });
  const roll = entries.find((e) => e.t === 'roll');
  const last = entries.filter((e) => e.t === 'oracle').pop();
  assert.equal(last.text, roll.die === 20 ? 'ÉXITO' : 'FALLO');

  const before = c.log.length;
  globalThis.fetch = async () => new Response('{}', { status: 500 });
  await assert.rejects(playTurn(c, 'Otra cosa', { provider: 'groq', apiKey: 'x' }));
  assert.equal(c.log.length, before, 'un error no deja la acción a medias en el registro');
});
