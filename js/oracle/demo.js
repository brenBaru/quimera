// Oráculo de demostración: una historia guionada para probar la app sin IA ni conexión.
// Responde con el mismo formato JSON que un modelo real, así el resto de la app no distingue.

const STAT_KEYWORDS = [
  ['fuerza', /forz|empuj|romp|golpe|pele|levant|tir(o|ar) de|patea|arranc|cargo|bloque/i],
  ['destreza', /corr|salt|esquiv|escond|trep|sigil|escap|agach|lanz|apunt|dispar|hu(yo|ir)/i],
  ['voluntad', /calm|respir|rez|grit|convenc|persuad|habl|resist|enfrent|aguant|ignor/i],
  ['mente', /investig|revis|busc|le(o|er)|examin|repar|hacke|escuch|analiz|record|pens|mir|abr/i],
];

export function guessStat(action) {
  for (const [stat, re] of STAT_KEYWORDS) if (re.test(action)) return stat;
  return 'mente';
}

export function demoGenesis(campaign) {
  const ch = campaign.character;
  return {
    title: 'La Estación Vigía',
    premise:
      'La base científica Vigía, en la Antártida, dejó de transmitir hace tres días. Te mandaron sola/o en el helicóptero de suministros para averiguar qué pasó.',
    secret:
      'El equipo perforó el hielo y despertó algo que imita voces humanas para atraer presas. ' +
      'La directora, Irene Sosa, selló el módulo C con la criatura y con ella misma adentro. ' +
      'Los golpes son ella, que todavía está viva. Para escapar hay que reactivar la radio del hangar ' +
      'y pedir extracción, o volar el módulo C con el generador sobrecargado.',
    locations: ['Hangar', 'Pasillo principal', 'Comunicaciones', 'Laboratorio', 'Módulo C', 'Generador'],
    facts: [
      'La base Vigía tenía 6 personas a cargo de la directora Irene Sosa.',
      'El helicóptero vuelve a buscarte en 12 horas.',
      `${ch.name} llegó con: ${campaign.inventory.join(', ')}.`,
    ],
    prologue:
      'Hace dieciocho meses, la base Vigía fue levantada sobre el hielo de la Tierra de la Reina Maud con una sola misión: perforar hasta el lago subglacial que los satélites llamaban "la Ventana". Seis personas firmaron contratos de un año. La directora, Irene Sosa, había pasado media vida esperando ese permiso.\n\n' +
      'Durante meses, los informes fueron aburridos y puntuales: temperatura, profundidad, consumo de combustible. Hasta que, a los 400 metros, el taladro atravesó una cavidad llena de aire. Aire que no tendría que estar ahí. El último informe oficial dice solo: "Hallazgo inesperado. Suspendemos perforación. Detalles a continuación". Los detalles nunca llegaron.\n\n' +
      'Hace tres días, Vigía dejó de transmitir. Antes del silencio, la estación McMurdo captó una llamada de radio de apenas once segundos: una voz de hombre, tranquila, que pedía que no mandaran a nadie. El geólogo Bruno Ledesma figura en la planilla como el operador de turno. El técnico Raúl Paz no aparece en ninguna grabación desde hace una semana.\n\n' +
      'Nadie más quiso ir. Vos aceptaste el vuelo de suministros porque conocés el protocolo de estas bases, porque la paga es triple y porque, después de lo que perdiste, el silencio del hielo te pareció un lugar razonable para estar. El piloto te dejó una radio, una ventana de doce horas y un consejo que no pediste: "Si algo te habla, no contestes".',
    acts: [
      { title: 'El silencio de Vigía', goal: 'Entrar a la base y descubrir que alguien desarmó la radio a propósito.' },
      { title: 'La voz del hielo', goal: 'Averiguar qué encontró la perforación y quién está encerrado en el módulo C.' },
      { title: 'La ventana', goal: 'Escapar de la base o destruir lo que despertó.' },
    ],
    scene: 'Hangar',
    opening:
      `El helicóptero se aleja y el viento se traga el ruido de las aspas. Quedás frente al hangar de la estación Vigía, ` +
      `con la nieve golpeándote la cara y la linterna como única compañía. La puerta está entreabierta y por la rendija ` +
      `no sale calor: sale silencio. Adentro, las luces de emergencia tiñen todo de rojo. Hay una camioneta oruga con el ` +
      `capó abierto, herramientas tiradas en el piso y, sobre la pared, alguien escribió con aerosol: NO RESPONDAN. ` +
      `Desde el fondo del pasillo principal llega un sonido rítmico, metálico, paciente. Tres golpes. Silencio. Tres golpes.`,
    suggestions: ['Reviso la camioneta', 'Sigo el sonido por el pasillo', 'Leo la pared de cerca'],
    // Solo se usan si la partida incluye Murder mystery.
    suspects: [
      { name: 'Irene Sosa', desc: 'Directora de la base; dio la orden de perforar.' },
      { name: 'Bruno Ledesma', desc: 'Geólogo; discutió con Irene la noche del incidente.' },
      { name: 'Raúl Paz', desc: 'Técnico de comunicaciones; era el único que sabía desarmar la radio.' },
    ],
    culprit: 'Irene Sosa',
  };
}

export function demoAccusation(campaign, result) {
  return result.correct
    ? {
        narration:
          'Ponés las pistas en orden: los fusibles sacados con cuidado, la firma en el registro, las cámaras. Irene no rompió la radio por miedo: la desarmó para que nadie pudiera responderle a la voz, y encerró a Bruno con la criatura para ganar tiempo. Del otro lado de la compuerta, su voz se quiebra: "Alguien tenía que decidir".',
        ending: { text: 'Con la verdad en la mano, la extracción llega a tiempo. El informe oficial habla de un accidente. El tuyo, no.' },
      }
    : {
        narration:
          `Señalás a ${result.accused} y por un momento todo parece encajar. Hasta que encontrás la libreta de Irene: la orden, los fusibles, la compuerta. Para cuando lo entendés, la voz ya aprendió a imitar la tuya.`,
        ending: { text: `La culpable era ${result.culprit}. Nadie volvió a saber de la estación Vigía.` },
      };
}

const BEATS = [
  {
    scene: 'Hangar',
    setup: 'Te tomás un momento para estudiar el lugar con la linterna.',
    reason: 'encontrar algo útil entre el desorden',
    difficulty: 11,
    success: {
      narration:
        'Entre las herramientas encontrás un handy de la base con media batería. Cuando lo encendés, solo hay estática… y debajo, muy bajo, alguien que respira. ' +
        'En la guantera de la camioneta hay un llavero con una etiqueta: "GEN".',
      effects: [{ type: 'item_add', item: 'Handy con estática' }, { type: 'item_add', item: 'Llave del generador' }],
    },
    failure: {
      narration:
        'Revolvés sin suerte y te cortás la mano con una chapa suelta. El ruido de las herramientas al caer retumba en todo el hangar. ' +
        'Al fondo, los golpes se detienen. Durante un largo segundo, algo escucha.',
      effects: [{ type: 'hp', amount: -1 }, { type: 'sanity', amount: -1 }],
    },
    suggestions: ['Avanzo por el pasillo', 'Intento usar la radio', 'Me quedo quieta/o y escucho'],
    facts: ['Alguien escribió NO RESPONDAN en la pared del hangar.'],
  },
  {
    scene: 'Pasillo principal',
    narration:
      'El pasillo principal es un tubo de metal con ventanas cubiertas de escarcha. Las puertas de los dormitorios están abiertas y vacías, con las camas tendidas. ' +
      'En el piso hay marcas de arrastre que van hacia el módulo C. A mitad de camino, la luz de emergencia parpadea y tu linterna tiembla.',
    effects: [{ type: 'resource', name: 'luz', amount: -10 }],
    suggestions: ['Sigo las marcas de arrastre', 'Entro a Comunicaciones', 'Reviso los dormitorios'],
    facts: ['Hay marcas de arrastre que llevan al módulo C.'],
  },
  {
    scene: 'Comunicaciones',
    setup: 'La sala de comunicaciones está intacta, salvo por la consola abierta y los cables pelados.',
    reason: 'entender qué le pasó a la consola',
    difficulty: 13,
    success: {
      narration:
        'Alguien desarmó la radio a propósito: faltan los fusibles, y no los rompieron, los sacaron con cuidado. En el registro de la consola quedó la última entrada: ' +
        '"Imita las voces. No respondan a nadie que no puedan ver. — I. Sosa".',
      effects: [{ type: 'clue', text: 'Algo en la base imita voces humanas. La directora desarmó la radio a propósito.' }],
    },
    failure: {
      narration:
        'Los cables chisporrotean cuando los tocás y la descarga te tira hacia atrás. Mientras te levantás, el handy cobra vida y una voz de mujer dice tu nombre. ' +
        'Una voz que no tendría por qué conocerlo.',
      effects: [{ type: 'hp', amount: -2 }, { type: 'sanity', amount: -2 }],
    },
    suggestions: ['Respondo por el handy', 'Busco los fusibles', 'Voy hacia el laboratorio'],
    facts: ['La radio de Comunicaciones fue desarmada; faltan los fusibles.'],
    chapter_complete: true,
  },
  {
    scene: 'Laboratorio',
    setup: 'En el laboratorio hay muestras de hielo en heladeras abiertas y una computadora que todavía tiene energía.',
    reason: 'acceder a los registros de la perforación',
    difficulty: 14,
    success: {
      narration:
        'Los registros muestran que perforaron hasta los 400 metros y encontraron una cavidad con aire. Las cámaras de esa noche muestran a la directora ' +
        'arrastrando a alguien hacia el módulo C. En el cajón del escritorio, envueltos en un guante, están los fusibles de la radio.',
      effects: [{ type: 'item_add', item: 'Fusibles de la radio' }, { type: 'clue', text: 'La perforación encontró una cavidad con aire a 400 metros.' }],
    },
    failure: {
      narration:
        'La computadora pide una contraseña y cuando fallás por tercera vez suena una alarma aguda. Las luces se apagan del todo. En la oscuridad, ' +
        'algo se arrastra por el techo, por encima de los paneles, siguiendo el sonido.',
      effects: [{ type: 'sanity', amount: -2 }, { type: 'resource', name: 'luz', amount: -15 }],
    },
    suggestions: ['Vuelvo a Comunicaciones', 'Voy al módulo C', 'Busco el generador'],
    facts: ['La directora Irene Sosa llevó a alguien al módulo C la noche del incidente.'],
  },
  {
    scene: 'Módulo C',
    setup: 'Llegás a la compuerta del módulo C. Los golpes vienen de adentro: tres, una pausa, tres.',
    reason: 'descifrar el patrón de los golpes',
    difficulty: 14,
    success: {
      narration:
        'No es un patrón al azar: es el código de la estación. Alguien adentro conoce los protocolos. Cuando respondés con tres golpes, una voz quebrada susurra: ' +
        '"Soy Irene. No abras. Está conmigo acá adentro. Reactivá la radio del hangar o volá el módulo desde el generador".',
      effects: [{ type: 'clue', text: 'Irene Sosa está viva dentro del módulo C, encerrada con la criatura.' }],
    },
    failure: {
      narration:
        'Apoyás la oreja y del otro lado alguien empieza a llorar con tu propia voz. Retrocedés sin darte cuenta hasta chocar con la pared. ' +
        'La compuerta se abomba hacia afuera, apenas un centímetro, como si algo enorme se apoyara del otro lado.',
      effects: [{ type: 'sanity', amount: -3 }],
    },
    suggestions: ['Voy al generador', 'Vuelvo a la radio del hangar', 'Le hablo a Irene'],
    facts: ['El módulo C está sellado desde adentro.'],
  },
  {
    scene: 'Generador',
    setup: 'El generador ruge en su cuarto. Desde acá se puede sobrecargar la línea del módulo C… o desviar energía a la radio.',
    reason: 'manipular el generador sin que explote en tu cara',
    difficulty: 15,
    success: {
      narration:
        'Las manos te tiemblan pero los cables obedecen. Desviás la energía y en todo el pasillo se encienden las luces blancas. La radio del hangar va a tener corriente. ' +
        'Desde el módulo C llega un alarido que no es de nadie que conozcas.',
      effects: [{ type: 'resource', name: 'luz', amount: 20 }],
    },
    failure: {
      narration:
        'Una chispa te quema el brazo y el generador tose humo negro. La energía vuelve, pero a medias, y algo en el módulo C empieza a golpear más fuerte. Más rápido.',
      effects: [{ type: 'hp', amount: -2 }, { type: 'condition_add', name: 'Quemadura' }],
    },
    suggestions: ['Corro a la radio del hangar', 'Sobrecargo el módulo C', 'Vuelvo por Irene'],
    chapter_complete: true,
    facts: ['El generador puede alimentar la radio o sobrecargar el módulo C.'],
  },
  {
    scene: 'Hangar',
    setup: 'Volvés al hangar con el corazón en la garganta. Detrás tuyo, una compuerta se abre.',
    reason: 'pedir extracción antes de que te alcance',
    difficulty: 14,
    stat: 'destreza',
    success: {
      narration:
        'Encastrás los fusibles, la radio se enciende y la base McMurdo responde al segundo intento. Mientras das las coordenadas, ves una silueta alta en el fondo del pasillo que imita tu postura.',
      effects: [],
      ending: {
        kind: 'escape',
        title: 'Fin: saliste de Vigía',
        text: 'El helicóptero llegó con el alba. Desde el aire viste cómo la base se apagaba módulo por módulo. Nunca contaste lo de la voz. Todavía, a veces, el teléfono suena y del otro lado alguien respira.',
      },
    },
    failure: {
      narration:
        'Se te caen los fusibles y ruedan bajo la camioneta. Mientras los buscás a tientas, escuchás tu propia voz detrás tuyo diciendo: "Acá estoy". Logras encastrarlos con las manos heridas, pero algo te alcanzó a tocar.',
      effects: [{ type: 'hp', amount: -3 }, { type: 'sanity', amount: -2 }],
    },
    suggestions: ['Me encierro en la camioneta', 'Pido ayuda por radio otra vez', 'Lo enfrento'],
  },
];

const FINAL = {
  narration:
    'La radio responde. Te encerrás en la camioneta oruga hasta que el ruido de las aspas atraviesa la tormenta. Cuando subís al helicóptero, la base queda atrás, roja y silenciosa.',
  effects: [],
  ending: {
    kind: 'escape',
    title: 'Fin: sobreviviste a Vigía',
    text: 'Saliste con vida, aunque no entera/o. Las marcas en tu brazo tardaron meses en irse. Las voces, en cambio, todavía no se fueron.',
  },
  suggestions: [],
};

export function demoTurn(campaign, action) {
  const beat = BEATS[campaign.turn] || FINAL;
  const common = { suggestions: beat.suggestions || [], facts: beat.facts || [], scene: beat.scene || campaign.scene, ending: beat.ending || null, chapter_complete: !!beat.chapter_complete };
  if (!beat.setup) return { narration: beat.narration, effects: beat.effects || [], ...common };
  return {
    setup: `${beat.setup}`,
    check: { stat: beat.stat || guessStat(action), difficulty: beat.difficulty, reason: beat.reason },
    success: beat.success,
    failure: beat.failure,
    ...common,
  };
}
