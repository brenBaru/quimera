// Pruebas de la v2: mezcla de temáticas, supervivencia, misterio y compatibilidad.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createCharacter, applyEffects, applyUpkeep, checkEnding, resolveAccusation } from '../js/engine/rules.js';
import { createCampaign, normalizeCampaign } from '../js/engine/campaign.js';
import { resourceDefs, hasMechanic, themeIds } from '../js/engine/themes.js';
import { genesis, playTurn, accuse } from '../js/oracle/oracle.js';
import { systemPrompt, genesisMessages, turnMessages } from '../js/oracle/prompts.js';

const char = () => createCharacter({ name: 'Ana', archetypeId: 'investigacion', stats: {} });
const make = (themes) => createCampaign({ themes, rulesMode: 'estricto', character: char() });
const demo = { provider: 'demo' };
const mockAI = (obj) => { globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }] }), { status: 200 }); };

test('mezcla: hasta 3 temáticas, sin repetir y sin deshabilitadas', () => {
  const c = make(['scifi', 'terror', 'terror', 'fantasia', 'misterio', 'supervivencia']);
  assert.deepEqual(c.themes, ['scifi', 'terror', 'misterio']);
  assert.equal(c.theme, 'scifi');
  assert.deepEqual(Object.keys(c.resources).sort(), ['energia', 'luz']);
  assert.ok(c.inventory.includes('Multiherramienta') && c.inventory.includes('Libreta y lápiz'));
  assert.equal(c.inventory.filter((i) => i === 'Linterna').length, 1);
});

test('sin Terror no hay cordura: se rechaza y no termina la partida por locura', () => {
  const c = make(['supervivencia']);
  assert.equal(hasMechanic(c, 'cordura'), false);
  const { rejected } = applyEffects(c, [{ type: 'sanity', amount: -3 }]);
  assert.equal(rejected.length, 1);
  c.character.sanity = 0;
  assert.equal(checkEnding(c), null);
});

test('supervivencia: provisiones se consumen cada 3 escenas y sin ellas se pierde vida', () => {
  const c = make(['supervivencia']);
  const hp = c.character.hp;
  c.turn = 1; assert.deepEqual(applyUpkeep(c), []);
  c.turn = 3; applyUpkeep(c);
  assert.deepEqual([c.resources.raciones, c.resources.agua], [3, 3]);
  c.resources.raciones = 0; c.resources.agua = 0; c.turn = 6;
  const items = applyUpkeep(c);
  assert.equal(c.character.hp, hp - 2);
  assert.ok(items.some((x) => /Hambre/.test(x)) && items.some((x) => /Sed/.test(x)));
  // Los recursos de 10 unidades se limitan a ±3 por turno, y nunca pasan el máximo.
  c.resources.agua = 5;
  applyEffects(c, [{ type: 'resource', name: 'agua', amount: 20 }]);
  assert.equal(c.resources.agua, 8);
  c.resources.agua = 9;
  applyEffects(c, [{ type: 'resource', name: 'Agua', amount: 3 }]);
  assert.equal(c.resources.agua, 10);
});

test('misterio: génesis fija culpable, la acusación la decide el motor', async () => {
  const c = make(['misterio', 'terror']);
  await genesis(c, demo);
  assert.equal(c.mystery.suspects.length, 3);
  assert.equal(c.mystery.culprit, 'Irene Sosa');
  assert.equal(resolveAccusation({ ...c, mystery: { ...c.mystery } }, 'irene sosa').correct, true, 'ignora mayúsculas');
  assert.throws(() => resolveAccusation({ ...c, mystery: { ...c.mystery } }, 'Nadie'));
  await accuse(c, 'Bruno Ledesma', demo);
  assert.equal(c.status, 'terminada');
  assert.equal(c.ending.kind, 'tragedia');
  await assert.rejects(accuse(c, 'Irene Sosa', demo));
});

test('misterio con IA: culpable inválido se corrige; acusación correcta gana', async () => {
  const c = make(['misterio']);
  mockAI({ title: 'T', premise: 'p', secret: 's', opening: 'abre', suspects: [{ name: 'Dra. Marta Gil', desc: 'x' }, { name: 'Leo Paz', desc: 'y' }], culprit: 'Alguien Más', suggestions: [] });
  await genesis(c, { provider: 'groq', apiKey: 'k' });
  assert.equal(c.mystery.culprit, 'Dra. Marta Gil');
  assert.match(c.bible.secret, /Marta Gil/);
  mockAI({ narration: 'Confiesa.', ending: { title: 'x', text: 'Epílogo.' } });
  await accuse(c, 'Marta Gil', { provider: 'groq', apiKey: 'k' });
  assert.equal(c.ending.kind, 'victoria');
  assert.equal(c.ending.text, 'Epílogo.');
});

test('si la IA falla al narrar la acusación, no se gasta la acusación', async () => {
  const c = make(['misterio']);
  await genesis(c, demo);
  globalThis.fetch = async () => new Response('{}', { status: 500 });
  await assert.rejects(accuse(c, 'Irene Sosa', { provider: 'groq', apiKey: 'k' }));
  assert.equal(c.mystery.accused, null);
  assert.equal(c.status, 'activa');
});

test('el prompt combina temáticas y nunca menciona mecánicas ausentes', () => {
  const c = make(['scifi', 'supervivencia']);
  const sys = systemPrompt(c);
  assert.match(sys, /Mezcla de temáticas: Ciencia ficción, Supervivencia/);
  assert.match(sys, /"name":"energia"/);
  assert.match(sys, /"name":"raciones"/);
  assert.doesNotMatch(sys, /"type":"sanity"/);
  const m = make(['misterio']);
  assert.match(genesisMessages(m)[0].content, /"culprit"/);
  m.mystery = { suspects: [{ name: 'X', desc: 'd' }], culprit: 'X', accused: null };
  assert.match(turnMessages(m, 'hola')[1].content, /CULPABLE \(secreto/);
});

test('partidas de la v1 (una sola temática) se cargan bien', () => {
  const old = { id: 'a', theme: 'terror', character: char(), log: [], bible: { facts: [] }, resources: { luz: 40 }, inventory: [], clues: [] };
  const c = normalizeCampaign(old);
  assert.deepEqual(c.themes, ['terror']);
  assert.equal(c.resources.luz, 40);
  assert.deepEqual(themeIds(c), ['terror']);
  assert.equal(resourceDefs(c).length, 1);
});

test('partida demo mezclada se juega hasta el final', async () => {
  const c = make(['supervivencia', 'scifi', 'terror']);
  await genesis(c, demo);
  let guard = 0;
  while (c.status === 'activa' && guard++ < 20) await playTurn(c, c.suggestions[0] || 'Sigo', demo);
  assert.equal(c.status, 'terminada');
  assert.ok(c.log.some((e) => e.t === 'effects' && e.items.some((x) => /pasa el tiempo/.test(x))));
});
