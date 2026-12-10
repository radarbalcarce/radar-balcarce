// La biblioteca de música de los virales (Hernán, 10/12/2026: «varios temas musicales… una biblioteca… por categoría»).
// Temas PROPIOS, generados con ACE-Step (modelo abierto, uso comercial permitido; LICENCIAS.md): no hay música de terceros. 96 s cada uno, a -23 LUFS.
// El sonido de un viral se pide con una sola palabra (la entrada «audio» del workflow), por ejemplo:
//   original          el sonido del video (lo de siempre)
//   no                mudo (sin el sonido del video; sirve con la locutora o con música)
//   original+calma    el sonido del video y, bajita, música de la categoría «calma»
//   calma             sólo la música (sin el sonido del video)
// Una categoría elige su primer tema; «calma-2» elige uno en particular.

export const CATEGORIAS = Object.freeze({
  calma: { nombre: 'Calma', para: 'paisajes, el campo tranquilo, notas lindas sin apuro', temas: ['calma-1', 'calma-2'] },
  emotivo: { nombre: 'Emotivo', para: 'historias de vecinos, homenajes, reconocimientos', temas: ['emotivo-1'] },
  campo: { nombre: 'Campo', para: 'agro, fiestas del pueblo, tradiciones (guitarra y acordeón)', temas: ['campo-1'] },
  elegante: { nombre: 'Elegante', para: 'comercios, gastronomía, cultura, inauguraciones', temas: ['elegante-1', 'elegante-2'] },
  energia: { nombre: 'Energía', para: 'deportes, automovilismo, Fangio, festejos', temas: ['energia-1', 'energia-2'] },
});

export const TEMAS = Object.freeze(Object.values(CATEGORIAS).flatMap((c) => c.temas));
export const CARPETA_BIBLIOTECA = 'v3/redes/musica/biblioteca';

// Volumen de la música (lineal, sobre temas ya a -23 LUFS): debajo del sonido del video o de la voz, bajita; sola, más presente.
export const VOLUMEN_MUSICA_DE_FONDO = 0.22;
export const VOLUMEN_MUSICA_SOLA = 1.2; // +1,6 dB: los temas tienen picos a -2 dBTP, así que no satura

/** El tema de una categoría o de un tema puntual (`calma` → `calma-1`; `calma-2` → `calma-2`); null si no existe. */
export function temaDe(nombre) {
  const n = String(nombre ?? '').trim().toLowerCase();
  if (TEMAS.includes(n)) return n;
  return CATEGORIAS[n]?.temas[0] ?? null;
}

/**
 * La palabra «audio» → { original, musica } o { error }. Vacío = { original: true, musica: null } (como siempre).
 * Acepta también «sin sonido», «mudo», «con música calma», «música energía».
 */
export function leerAudio(texto) {
  const t = String(texto ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!t || t === 'original' || t === 'si') return { original: true, musica: null };
  if (['no', 'mudo', 'sin sonido', 'sin-sonido', 'sin original'].includes(t)) return { original: false, musica: null };
  const partes = t.split('+').map((s) => s.trim()).filter(Boolean);
  let original = false;
  let musica = null;
  for (const p of partes) {
    if (p === 'original') { original = true; continue; }
    const tema = temaDe(p.replace(/^(con\s+)?musica\s*/, '').trim());
    if (!tema) return { error: `No conozco la música «${p}». Las categorías son: ${Object.keys(CATEGORIAS).join(', ')}.` };
    musica = tema;
  }
  return { original, musica };
}

/** El revés de leerAudio: la palabra para el workflow. */
export function palabraDeAudio({ original = true, musica = null } = {}) {
  if (!musica) return original ? 'original' : 'no';
  return original ? `original+${musica}` : musica;
}

/** En palabras, para los mensajes: «con el sonido del video y música Calma». */
export function audioEnPalabras({ original = true, musica = null } = {}) {
  const cat = musica ? Object.values(CATEGORIAS).find((c) => c.temas.includes(musica)) : null;
  const m = cat ? `música ${cat.nombre}${cat.temas.length > 1 ? ` (${musica.split('-')[1]})` : ''}` : '';
  if (original && m) return `con el sonido del video y ${m} de fondo`;
  if (original) return 'con el sonido del video';
  if (m) return `con ${m}, sin el sonido del video`;
  return 'sin sonido';
}

/** Todas las opciones de sonido, para el panel y el bot: [palabra, texto]. */
export function opcionesDeAudio() {
  const l = [['original', 'Sonido del video (como siempre)']];
  for (const [k, c] of Object.entries(CATEGORIAS)) l.push([`original+${k}`, `Sonido del video + música ${c.nombre} de fondo`]);
  for (const [k, c] of Object.entries(CATEGORIAS)) l.push([k, `Sólo música ${c.nombre} (sin el sonido del video)`]);
  l.push(['no', 'Sin sonido']);
  return l;
}
