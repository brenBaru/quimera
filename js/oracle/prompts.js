// Prompts del Oráculo. El contrato es siempre JSON: el motor valida todo lo que vuelve.

import { STATS } from '../engine/rules.js';
import { campaignThemes, resourceDefs, hasMechanic, hasTheme } from '../engine/themes.js';

const STYLE = `Escribís en español rioplatense (voseo: "ves", "tenés", "hacés"), en segunda persona, dirigiéndote al personaje jugador.
Prosa evocadora pero concreta. Sin listas ni títulos dentro de la narración. No uses emojis.`;

const STAT_GUIDE = STATS.map((s) => `- ${s.id}: ${s.hint}`).join('\n');

function effectsGuide(campaign) {
  const lines = ['Efectos posibles (el motor los valida y los limita):', '- {"type":"hp","amount":-2}  (daño físico, entre -4 y +3)'];
  if (hasMechanic(campaign, 'cordura')) lines.push('- {"type":"sanity","amount":-1}  (horror, entre -3 y +2)');
  for (const r of resourceDefs(campaign)) {
    const range = r.max >= 100 ? 'entre -30 y +30' : `entre -${Math.min(3, r.max)} y +${Math.min(3, r.max)}`;
    lines.push(`- {"type":"resource","name":"${r.id}","amount":-1}  (${r.label}${r.unit ? ' en ' + r.unit : ''}, máximo ${r.max}, ${range})`);
  }
  lines.push(
    '- {"type":"item_add","item":"Llave oxidada"} / {"type":"item_remove","item":"Linterna"}',
    '- {"type":"clue","text":"El diario menciona un \'tercer turno\' que nadie recuerda"}',
    '- {"type":"condition_add","name":"Herido"} / {"type":"condition_remove","name":"Herido"}',
    'Usá efectos con criterio: no todo turno los necesita. Solo quitá objetos que el personaje realmente tiene.',
  );
  if (resourceDefs(campaign).some((r) => r.id === 'raciones'))
    lines.push('Las raciones y el agua se consumen solas cada 3 escenas (lo hace el motor): no las descuentes por rutina, solo por hechos.');
  if (hasTheme(campaign, 'misterio'))
    lines.push('En el misterio, cada pista importante va como efecto "clue". El jugador necesita pistas para poder acusar.');
  return lines.join('\n');
}

function themesIntro(campaign) {
  const list = campaignThemes(campaign);
  const names = list.map((t) => t.label).join(', ');
  const mix = list.length > 1 ? `Mezcla de temáticas: ${names}. La principal es ${list[0].label}; integrá las demás de forma coherente en una sola historia.` : `Temática: ${names}.`;
  return `${mix}\n${list.map((t) => `- ${t.label}: ${t.tone}`).join('\n')}`;
}

export function systemPrompt(campaign) {
  const strict = campaign.rulesMode !== 'narrativo';
  return `Sos EL ORÁCULO, el director de juego de una partida de rol en solitario.
${themesIntro(campaign)}

${STYLE}

REGLAS INVIOLABLES
1. Vos narrás y proponés; el MOTOR DE REGLAS decide. Nunca inventes tiradas ni resultados de dados.
2. ${strict
    ? 'Si la acción del jugador tiene riesgo o un resultado incierto, pedí una tirada con "check".'
    : 'Pedí tiradas ("check") solo en momentos decisivos o peligrosos; el resto resolvelo narrando.'}
   Atributos disponibles:
${STAT_GUIDE}
   Dificultad: 8 fácil, 12 normal, 15 difícil, 18 muy difícil.
   Si pedís tirada, escribí DOS desenlaces ("success" y "failure"); el motor tira el dado y elige uno.
   No narres el resultado antes de la tirada: "setup" describe solo el intento.
3. Nunca cambies el estado del personaje salvo con "effects".
4. Respetá los HECHOS CANÓNICOS y el SECRETO. El secreto es la verdad oculta de la historia:
   no lo reveles de golpe, dosificalo con pistas. El jugador puede descubrirlo si investiga bien.
5. No hables por el personaje ni decidas sus acciones; describí el mundo y las consecuencias.
6. Cada respuesta: 60 a 140 palabras de narración. Terminá dejando algo a lo que reaccionar.
7. La historia debe avanzar hacia un desenlace en unas 20-30 escenas. Cuando el jugador resuelva
   el conflicto o escape, marcá "ending" con un cierre. El motor se encarga de la muerte, la locura${hasTheme(campaign, 'misterio') ? ' y la acusación del culpable (nunca termines la historia por resolver el crimen: eso lo hace el jugador acusando)' : ''}.

${effectsGuide(campaign)}

FORMATO DE RESPUESTA: devolvé SOLO un objeto JSON, sin texto alrededor.
Sin tirada:
{"narration":"...","effects":[...],"suggestions":["acción breve","acción breve","acción breve"],"facts":["hecho nuevo importante"],"scene":"lugar actual","ending":null}
Con tirada:
{"setup":"descripción del intento","check":{"stat":"mente","difficulty":14,"reason":"descifrar el patrón"},
 "success":{"narration":"...","effects":[...]},"failure":{"narration":"...","effects":[...]},
 "suggestions":[...],"facts":[...],"scene":"lugar actual","ending":null}
"suggestions": 3 acciones posibles, de 2 a 6 palabras, en primera persona ("Reviso el escritorio").
"facts": solo hechos NUEVOS que convenga recordar (nombres, lugares, revelaciones); puede ser [].
"ending": null, o {"kind":"victoria"|"escape"|"tragedia","title":"...","text":"epílogo de 2-3 frases"}.`;
}

function characterBlock(c) {
  const ch = c.character;
  const res = resourceDefs(c).map((r) => `${r.label} (${r.id}) ${c.resources[r.id] ?? r.start}${r.unit}`).join(', ');
  const sanity = hasMechanic(c, 'cordura') ? `, Cordura ${ch.sanity}/${ch.sanityMax}` : '';
  return [
    `PERSONAJE: ${ch.name}, especialidad ${ch.archetypeLabel}.`,
    `Atributos: ${STATS.map((s) => `${s.id} ${ch.stats[s.id]}`).join(', ')}.`,
    `Vida ${ch.hp}/${ch.hpMax}${sanity}${res ? ', ' + res : ''}.`,
    ch.conditions?.length ? `Estados: ${ch.conditions.join(', ')}.` : '',
    `Inventario: ${c.inventory.length ? c.inventory.join(', ') : 'nada'}.`,
    ch.background ? `Trasfondo — ${ch.backgroundQuestion} ${ch.background}` : '',
  ].filter(Boolean).join('\n');
}

/** Convierte entradas del registro en texto compacto para el contexto. */
export function renderLog(entries) {
  return entries
    .map((e) => {
      if (e.t === 'player') return `JUGADOR: ${e.text}`;
      if (e.t === 'oracle') return `ORÁCULO: ${e.text}`;
      if (e.t === 'roll') return `TIRADA de ${e.stat} (dif ${e.difficulty}): ${e.die}+${e.mod}=${e.total} → ${e.outcome}`;
      if (e.t === 'effects') return `EFECTOS: ${e.items.join('; ')}`;
      return null;
    })
    .filter(Boolean)
    .join('\n');
}

export const RECENT_ENTRIES = 12;

function mysteryBlock(c) {
  if (!c.mystery?.suspects?.length) return '';
  return `SOSPECHOSOS DEL TABLERO: ${c.mystery.suspects.map((s) => `${s.name} (${s.desc})`).join('; ')}.\nCULPABLE (secreto, nunca lo reveles): ${c.mystery.culprit}.`;
}

export function turnMessages(campaign, action, { accusation } = {}) {
  const b = campaign.bible;
  const recent = campaign.log.slice(Math.max(b.summarizedUpTo, campaign.log.length - RECENT_ENTRIES));
  const context = [
    `TÍTULO: ${campaign.title}`,
    `PREMISA: ${b.premise}`,
    `SECRETO (no revelar directamente): ${b.secret}`,
    b.locations?.length ? `LUGARES: ${b.locations.join(', ')}` : '',
    b.facts.length ? `HECHOS CANÓNICOS:\n- ${b.facts.join('\n- ')}` : '',
    b.summary ? `RESUMEN DE LO OCURRIDO HASTA AHORA:\n${b.summary}` : '',
    mysteryBlock(campaign),
    campaign.clues.length ? `PISTAS QUE EL JUGADOR YA TIENE: ${campaign.clues.join(' | ')}` : '',
    characterBlock(campaign),
    `ESCENA ACTUAL: ${campaign.scene || 'desconocida'} · Escena número ${campaign.turn + 1}`,
    `ÚLTIMOS TURNOS:\n${renderLog(recent) || '(inicio)'}`,
  ].filter(Boolean).join('\n\n');

  const accusationNote = accusation
    ? `\n\nRESULTADO DE LA ACUSACIÓN (decidido por el motor, es definitivo): el jugador acusó a ${accusation.accused}. ` +
      (accusation.correct
        ? 'Es CORRECTO: es el culpable. Narrá la confrontación y la confesión o prueba final.'
        : `Es INCORRECTO: el verdadero culpable es ${accusation.culprit}. Narrá cómo el error se revela y qué consecuencias trae.`) +
      ' No pidas tirada. Incluí "ending" con title y un epílogo de 2-3 frases en "text".'
    : '';
  return [
    { role: 'system', content: systemPrompt(campaign) },
    { role: 'user', content: `${context}\n\nACCIÓN DEL JUGADOR: ${action}${accusationNote}\n\nRespondé con el JSON.` },
  ];
}

export function genesisMessages(campaign) {
  const ch = campaign.character;
  const mystery = hasTheme(campaign, 'misterio');
  const mysteryFields = mystery
    ? `,\n "suspects":[{"name":"nombre y apellido","desc":"rol y relación con la víctima, en una frase"}] (3 a 5 sospechosos),\n "culprit":"el nombre EXACTO de uno de los sospechosos"`
    : '';
  return [
    {
      role: 'system',
      content: `Sos EL ORÁCULO, creador de historias de rol en solitario.
${themesIntro(campaign)}
${STYLE}
Diseñá una aventura autocontenida para jugar en 20-30 escenas. Primero decidí la VERDAD OCULTA
(qué pasa realmente, quién o qué es responsable, cómo se puede resolver o escapar) y después la apertura.${mystery ? '\nComo hay un crimen: elegí al culpable entre los sospechosos, con móvil, oportunidad y las pistas que lo delatan; el secreto lo explica.' : ''}
Integrá el trasfondo del personaje a la trama.
Devolvé SOLO JSON:
{"title":"título breve y evocador","premise":"2-3 frases que el jugador puede leer",
 "secret":"4-6 frases con la verdad oculta y cómo se resuelve; el jugador NO lo ve",
 "locations":["5 a 7 lugares clave"],"facts":["3-5 hechos iniciales: nombres de personajes, datos del lugar"],
 "scene":"lugar donde empieza","opening":"narración de apertura de 120-180 palabras que termina con una situación concreta",
 "suggestions":["3 acciones posibles, 2-6 palabras, en primera persona"]${mysteryFields}}`,
    },
    {
      role: 'user',
      content: [
        `Personaje: ${ch.name}, especialidad ${ch.archetypeLabel}.`,
        ch.background ? `Trasfondo — ${ch.backgroundQuestion} ${ch.background}` : '',
        `Inventario inicial: ${campaign.inventory.join(', ')}.`,
        campaign.seed ? `Idea del jugador para la historia: ${campaign.seed}` : 'Sorprendé al jugador con una idea original.',
      ].filter(Boolean).join('\n'),
    },
  ];
}

export function summaryMessages(campaign, entries) {
  return [
    {
      role: 'system',
      content: `Resumís partidas de rol para que el director de juego no pierda el hilo. Español, tercera persona, conciso.
Devolvé SOLO JSON: {"summary":"resumen actualizado de toda la historia en 120-200 palabras","facts":["hechos que no se pueden olvidar"]}`,
    },
    {
      role: 'user',
      content: `RESUMEN ANTERIOR:\n${campaign.bible.summary || '(ninguno)'}\n\nNUEVOS EVENTOS:\n${renderLog(entries)}`,
    },
  ];
}
