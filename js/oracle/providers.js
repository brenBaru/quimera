// Capa de proveedores de IA. Todos hablan el mismo idioma (API compatible con OpenAI),
// así que cambiar de Groq a Gemini, a un modelo local o a uno pago es cambiar un ajuste.

export const PROVIDERS = {
  demo: {
    label: 'Demo (sin IA, funciona offline)',
    help: 'Una historia guionada para probar la app sin configurar nada. Las respuestas son limitadas.',
  },
  groq: {
    label: 'Groq (gratis, rápido)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'openai/gpt-oss-120b',
    needsKey: true,
    keyUrl: 'https://console.groq.com/keys',
    help: 'Creá una clave gratis en console.groq.com (sin tarjeta). Si pasás el límite, responde con error y no cobra.',
  },
  gemini: {
    label: 'Google Gemini (gratis)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-latest',
    needsKey: true,
    keyUrl: 'https://aistudio.google.com/apikey',
    help: 'Creá una clave en Google AI Studio. En el plan gratuito, Google puede usar los textos para mejorar sus productos.',
  },
  ollama: {
    label: 'Ollama (modelo en tu PC)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.1',
    needsKey: false,
    help: 'Corré Ollama en tu PC con OLLAMA_ORIGINS="*" para que la app pueda hablarle.',
  },
  custom: {
    label: 'Otro (compatible con OpenAI)',
    baseUrl: '',
    model: '',
    needsKey: true,
    help: 'Cualquier servicio con API compatible con OpenAI: OpenRouter, LM Studio, etc.',
  },
};

export function resolveSettings(settings) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.demo;
  return {
    provider: settings.provider in PROVIDERS ? settings.provider : 'demo',
    baseUrl: (settings.baseUrl || p.baseUrl || '').replace(/\/+$/, ''),
    model: settings.model || p.model || '',
    apiKey: settings.apiKey || '',
    needsKey: !!p.needsKey,
  };
}

export class OracleError extends Error {
  constructor(message, { retryable = true } = {}) {
    super(message);
    this.retryable = retryable;
  }
}

/** Intenta rescatar un objeto JSON de la respuesta aunque venga con texto o bloques de código alrededor. */
export function parseJSONLoose(text) {
  if (!text) return null;
  let t = String(text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(t);
  } catch {
    /* sigue */
  }
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(t.slice(start, end + 1));
    } catch {
      /* sigue */
    }
  }
  return null;
}

/**
 * Pide una respuesta en JSON al proveedor configurado.
 * Devuelve el objeto ya parseado o lanza OracleError con un mensaje para mostrar al jugador.
 */
export async function chatJSON(rawSettings, messages, { temperature = 0.9, signal } = {}) {
  const s = resolveSettings(rawSettings);
  if (s.provider === 'demo') throw new OracleError('El modo demo no usa este canal.', { retryable: false });
  if (!s.baseUrl || !s.model) throw new OracleError('Falta configurar la URL o el modelo en Ajustes.', { retryable: false });
  if (s.needsKey && !s.apiKey) throw new OracleError('Falta la clave de API. Cargala en Ajustes.', { retryable: false });

  const headers = { 'Content-Type': 'application/json' };
  if (s.apiKey) headers.Authorization = `Bearer ${s.apiKey}`;

  const body = { model: s.model, messages, temperature, response_format: { type: 'json_object' } };

  let res;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(`${s.baseUrl}/chat/completions`, { method: 'POST', headers, body: JSON.stringify(body), signal });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new OracleError('No se pudo conectar con la IA. Revisá tu conexión (o que Ollama esté corriendo).');
    }
    // Algunos modelos no aceptan el modo JSON estricto: reintentamos sin él.
    if (res.status === 400 && attempt === 0) {
      const txt = await res.clone().text();
      if (/response_format|json/i.test(txt)) {
        delete body.response_format;
        continue;
      }
    }
    break;
  }

  if (res.status === 401 || res.status === 403) throw new OracleError('La clave de API no es válida o no tiene permiso.', { retryable: false });
  if (res.status === 404) throw new OracleError(`El modelo "${s.model}" no existe en este proveedor. Cambialo en Ajustes.`, { retryable: false });
  if (res.status === 429) throw new OracleError('Se alcanzó el límite gratuito por ahora. Esperá un minuto y reintentá.');
  if (!res.ok) throw new OracleError(`La IA respondió con un error (${res.status}). Reintentá en un momento.`);

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  const parsed = parseJSONLoose(content);
  if (!parsed) {
    // Último recurso: si vino texto suelto, lo usamos como narración.
    if (content && content.trim()) return { narration: content.trim().slice(0, 2000) };
    throw new OracleError('La IA devolvió una respuesta vacía. Reintentá.');
  }
  return parsed;
}

/** Prueba rápida de conexión para la pantalla de Ajustes. */
export async function testConnection(settings) {
  const r = await chatJSON(
    settings,
    [
      { role: 'system', content: 'Respondé solo con JSON.' },
      { role: 'user', content: 'Devolvé {"ok": true, "saludo": "<un saludo misterioso de 5 palabras en español>"}' },
    ],
    { temperature: 0.5 },
  );
  return r.saludo || r.narration || 'Conexión correcta.';
}
