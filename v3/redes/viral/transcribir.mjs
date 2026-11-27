// Transcribe el audio de un video con Whisper por Groq (el mismo servicio y la misma clave que usa el bot para los audios de Hernán:
// v3/redaccion/telegram/herramientas.mjs), pero pidiendo los TIEMPOS de cada palabra y de cada frase: con ellos se cortan los tramos y se dibujan los subtítulos.
// Sin dependencias; `fetch` se inyecta. La clave nunca se imprime (REGLAS.md de esta carpeta, § 4).

export const URL_GROQ = 'https://api.groq.com/openai/v1/audio/transcriptions';
export const MODELO_WHISPER = 'whisper-large-v3';
export const MAX_BYTES_AUDIO = 24 * 1024 * 1024; // Groq acepta hasta 25 MB por archivo en el plan gratis

const sinClave = (texto, clave) => (clave ? String(texto ?? '').split(clave).join('***') : String(texto ?? ''));

/** Lo que devuelve Groq (verbose_json) → { texto, idioma, duracion, segmentos: [{ texto, desde, hasta }], palabras: [{ texto, desde, hasta }] }. */
export function leerTranscripcion(cuerpo) {
  const num = (x) => Number(Number(x).toFixed(3));
  const segmentos = (cuerpo?.segments ?? [])
    .map((s) => ({ texto: String(s?.text ?? '').trim(), desde: num(s?.start), hasta: num(s?.end) }))
    .filter((s) => s.texto && Number.isFinite(s.desde) && Number.isFinite(s.hasta));
  const palabras = (cuerpo?.words ?? [])
    .map((p) => ({ texto: String(p?.word ?? '').trim(), desde: num(p?.start), hasta: num(p?.end) }))
    .filter((p) => p.texto && Number.isFinite(p.desde) && Number.isFinite(p.hasta));
  return { texto: String(cuerpo?.text ?? '').trim(), idioma: cuerpo?.language ?? null, duracion: Number(cuerpo?.duration) || null, segmentos, palabras };
}

/**
 * Manda el audio (bytes de un mp3) a Groq y devuelve la transcripción con tiempos. Tira un Error con un mensaje claro y sin la clave:
 * 'sin-clave-groq', 'audio-muy-grande', 'groq-<status>: …'.
 */
export async function transcribir(bytes, { clave, fetch: fetchFn = globalThis.fetch, idioma = 'es', nombre = 'audio.mp3' } = {}) {
  if (!clave) throw new Error('sin-clave-groq');
  if (bytes.length > MAX_BYTES_AUDIO) throw new Error('audio-muy-grande');
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'audio/mpeg' }), nombre);
  form.append('model', MODELO_WHISPER);
  form.append('language', idioma);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  let r;
  try {
    r = await fetchFn(URL_GROQ, { method: 'POST', headers: { authorization: `Bearer ${clave}` }, body: form });
  } catch (e) {
    throw new Error(sinClave(`groq-red: ${e.message}`, clave));
  }
  const cuerpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(sinClave(`groq-${r.status}: ${cuerpo?.error?.message ?? 'sin detalle'}`, clave));
  return leerTranscripcion(cuerpo);
}
