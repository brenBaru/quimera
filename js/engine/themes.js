// Módulos de temática: cada uno aporta estética, recursos, mecánicas y tono para el Oráculo.
// Una partida puede mezclar hasta 3; la primera elegida es la "principal" y define la estética.

export const MAX_THEMES = 3;

export const THEMES = {
  terror: {
    id: 'terror',
    label: 'Terror',
    enabled: true,
    skin: 'theme-terror',
    mechanics: [
      { id: 'cordura', label: 'Cordura', desc: 'Lo que ves te desgasta. Si llega a 0, perdés la cabeza.' },
      { id: 'luz', label: 'Linterna', desc: 'Se gasta; sin luz todo es más difícil.' },
    ],
    resources: [{ id: 'luz', label: 'Linterna', max: 100, start: 100, unit: '%' }],
    items: ['Linterna'],
    tone:
      'Terror atmosférico y psicológico: tensión con detalles sensoriales, lo que se intuye pesa más que lo que se muestra. ' +
      'La amenaza es real y tiene reglas propias. La linterna se gasta y en la oscuridad todo es más difícil.',
    backgroundQuestions: [
      '¿Qué perdiste antes de que empezara todo?',
      '¿A qué le tenés miedo desde que eras chico/a?',
      '¿Qué secreto te trajo hasta este lugar?',
    ],
    seedExamples: [
      'Una estación científica en la Antártida dejó de responder hace tres días.',
      'Un pueblo de la Patagonia donde nadie recuerda la última noche.',
      'Un hospital psiquiátrico abandonado que vuelve a tener luz.',
    ],
  },
  supervivencia: {
    id: 'supervivencia',
    label: 'Supervivencia',
    enabled: true,
    skin: 'theme-superv',
    mechanics: [
      { id: 'provisiones', label: 'Raciones y agua', desc: 'Se gastan solas cada 3 escenas. Sin ellas, perdés vida.' },
      { id: 'exploracion', label: 'Buscar recursos', desc: 'Explorar te puede dar provisiones, a costa de riesgo.' },
    ],
    resources: [
      { id: 'raciones', label: 'Raciones', max: 10, start: 4, unit: '' },
      { id: 'agua', label: 'Agua', max: 10, start: 4, unit: '' },
    ],
    items: ['Cantimplora', 'Encendedor'],
    upkeep: { every: 3, consume: { raciones: 1, agua: 1 }, starving: { raciones: 'Hambre', agua: 'Sed' } },
    tone:
      'Supervivencia: el entorno es el enemigo principal. Escasez, decisiones difíciles, cansancio y clima. ' +
      'Las provisiones se consumen solas con el tiempo (lo maneja el motor); vos solo dás o quitás provisiones por hechos de la historia ' +
      '(encontrar comida, que se rompa la cantimplora). Premiá la planificación y el ingenio.',
    backgroundQuestions: [
      '¿Qué habilidad aprendiste de alguien que ya no está?',
      '¿Quién te espera si volvés?',
      '¿Qué decisión de supervivencia todavía te pesa?',
    ],
    seedExamples: [
      'Un avión cae en la cordillera en pleno invierno.',
      'Una isla del sur después de que el último barco no volvió.',
      'Una ciudad inundada donde el agua no deja de subir.',
    ],
  },
  misterio: {
    id: 'misterio',
    label: 'Murder mystery',
    enabled: true,
    skin: 'theme-misterio',
    mechanics: [
      { id: 'pistas', label: 'Pistas y sospechosos', desc: 'Investigá, interrogá y anotá en el tablero.' },
      { id: 'acusacion', label: 'Acusación', desc: 'Con 2 pistas podés acusar. El culpable está fijado desde el inicio: una sola oportunidad.' },
    ],
    resources: [],
    items: ['Libreta y lápiz'],
    tone:
      'Murder mystery: un crimen, sospechosos con móviles y coartadas, pistas justas que permiten deducir al culpable. ' +
      'Cada sospechoso miente u oculta algo, pero solo uno es culpable. Repartí pistas reales y alguna falsa pista razonable. ' +
      'Nunca reveles al culpable: el jugador acusa desde su tablero y el motor resuelve la acusación.',
    backgroundQuestions: [
      '¿Qué relación tenías con la víctima?',
      '¿Qué caso no pudiste resolver nunca?',
      '¿Por qué alguien podría sospechar de vos?',
    ],
    seedExamples: [
      'Un asesinato en un tren nocturno que cruza la Patagonia.',
      'La dueña de una estancia aparece muerta la noche de su cumpleaños.',
      'Un crítico gastronómico muere en plena cena de gala.',
    ],
  },
  scifi: {
    id: 'scifi',
    label: 'Ciencia ficción',
    enabled: true,
    skin: 'theme-scifi',
    mechanics: [
      { id: 'energia', label: 'Energía', desc: 'Alimenta traje y equipo. Hackear y usar tecnología la gasta.' },
      { id: 'tecnologia', label: 'Tecnología', desc: 'Sistemas, IA y máquinas responden a la Mente.' },
    ],
    resources: [{ id: 'energia', label: 'Energía', max: 100, start: 80, unit: '%' }],
    items: ['Multiherramienta'],
    tone:
      'Ciencia ficción: tecnología verosímil, sistemas que fallan, inteligencias artificiales y el vacío. ' +
      'Las soluciones técnicas usan Mente y gastan Energía. Describí interfaces y máquinas con detalle concreto.',
    backgroundQuestions: [
      '¿Qué dejaste en la Tierra?',
      '¿En qué máquina confiás más que en las personas?',
      '¿Qué cláusula de tu contrato nunca leíste?',
    ],
    seedExamples: [
      'Una estación orbital que recibe una señal desde dentro de sí misma.',
      'Despertás del criosueño y la nave tiene una tripulante más.',
      'Una colonia minera en Europa pierde contacto con la Tierra.',
    ],
  },
  fantasia: { id: 'fantasia', label: 'Fantasía', enabled: false },
  postapo: { id: 'postapo', label: 'Postapocalíptico', enabled: false },
  noir: { id: 'noir', label: 'Noir', enabled: false },
  pulp: { id: 'pulp', label: 'Aventura pulp', enabled: false },
};

export function getTheme(id) {
  return THEMES[id] || THEMES.terror;
}

/** Lista de ids de temática de una partida (compatible con partidas viejas que tenían solo `theme`). */
export function themeIds(campaign) {
  const ids = Array.isArray(campaign.themes) && campaign.themes.length ? campaign.themes : [campaign.theme || 'terror'];
  return ids.filter((id) => THEMES[id]?.enabled).slice(0, MAX_THEMES);
}

export function campaignThemes(campaign) {
  const list = themeIds(campaign).map(getTheme);
  return list.length ? list : [THEMES.terror];
}

export function hasMechanic(campaign, mechanicId) {
  return campaignThemes(campaign).some((t) => t.mechanics?.some((m) => m.id === mechanicId));
}

export function hasTheme(campaign, id) {
  return themeIds(campaign).includes(id);
}

/** Recursos de todas las temáticas de la partida, sin repetir. */
export function resourceDefs(campaignOrIds) {
  const themes = Array.isArray(campaignOrIds) ? campaignOrIds.map(getTheme) : campaignThemes(campaignOrIds);
  const seen = new Set();
  const out = [];
  for (const t of themes) for (const r of t.resources || []) if (!seen.has(r.id)) { seen.add(r.id); out.push(r); }
  return out;
}

export function themeLabel(campaign) {
  return campaignThemes(campaign).map((t) => t.label).join(' · ');
}
