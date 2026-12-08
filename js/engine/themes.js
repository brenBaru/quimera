// Módulos de temática: cada uno aporta estética, recursos, mecánicas y tono para el Oráculo.
// En el MVP solo Terror está habilitado; el resto queda declarado para las próximas etapas.

export const THEMES = {
  terror: {
    id: 'terror',
    label: 'Terror',
    enabled: true,
    skin: 'theme-terror',
    mechanics: [
      { id: 'cordura', label: 'Cordura', desc: 'Lo que ves te desgasta. Si llega a 0, perdés la cabeza.' },
    ],
    resources: [{ id: 'luz', label: 'Linterna', max: 100, start: 100, unit: '%' }],
    tone:
      'Terror atmosférico y psicológico. Construí tensión con detalles sensoriales, ' +
      'lo que se intuye pesa más que lo que se muestra. La amenaza es real y tiene reglas propias. ' +
      'La linterna se gasta con el tiempo y en la oscuridad todo es más difícil.',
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
  supervivencia: { id: 'supervivencia', label: 'Supervivencia', enabled: false },
  misterio: { id: 'misterio', label: 'Murder mystery', enabled: false },
  scifi: { id: 'scifi', label: 'Ciencia ficción', enabled: false },
  fantasia: { id: 'fantasia', label: 'Fantasía', enabled: false },
  postapo: { id: 'postapo', label: 'Postapocalíptico', enabled: false },
  noir: { id: 'noir', label: 'Noir', enabled: false },
  pulp: { id: 'pulp', label: 'Aventura pulp', enabled: false },
};

export function getTheme(id) {
  return THEMES[id] || THEMES.terror;
}
