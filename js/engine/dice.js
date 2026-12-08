// Motor de dados. Todo el azar del juego pasa por acá, nunca por la IA.

/** Número aleatorio en [0, 1) usando el generador criptográfico del navegador. */
export function random() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

/** Tira un dado de `sides` caras. */
export function rollDie(sides = 20, rng = random) {
  return 1 + Math.floor(rng() * sides);
}

/**
 * Tirada de habilidad: d20 + atributo contra una dificultad.
 * 20 natural siempre es crítico (éxito); 1 natural siempre es pifia (fallo).
 */
export function check(statValue, difficulty, rng = random) {
  const die = rollDie(20, rng);
  const total = die + statValue;
  let outcome;
  if (die === 20) outcome = 'critico';
  else if (die === 1) outcome = 'pifia';
  else outcome = total >= difficulty ? 'exito' : 'fallo';
  return {
    die,
    mod: statValue,
    total,
    difficulty,
    outcome,
    success: outcome === 'critico' || outcome === 'exito',
  };
}

export const OUTCOME_LABEL = {
  critico: '¡Crítico!',
  exito: 'Éxito',
  fallo: 'Fallo',
  pifia: 'Pifia',
};
