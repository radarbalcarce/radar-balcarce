// Lo que se sabe del video original antes de armar nada: qué es (lo que dice yt-dlp), si está fresco (12 horas) y qué hay que mirar a ojo.
// Puro: sin red, sin archivos; la hora se pasa (REGLAS.md de esta carpeta, § 2). Las reglas de los virales están en v3/redes/kit3/stock/LEEME.md.

export const HORAS_DE_FRESCURA = 12; // Hernán, 24/11/2026: un viral sale dentro de las 12 horas de la noticia; pasado ese tiempo no se arma
export const MAX_DURACION_ORIGINAL = 20 * 60; // más largo no se baja: el audio no entra en Whisper de una vez y no es un viral

// Canales y cuentas de otros medios: sus videos suelen traer el logo pegado (caso TN, 24/11/2026). No frena: avisa para mirar.
// (Sin palabras comunes como «américa» o «perfil»: «Copa América» no es un medio.)
const MEDIOS = /\b(tn|todo noticias|c5n|a24|ln\+|la naci[oó]n|clar[ií]n|infobae|cr[oó]nica tv|am[eé]rica tv|telefe|el trece|eltrece|canal 26|tv p[uú]blica|tyc sports|espn|fox sports|diario ol[eé]|p[aá]gina ?12|minuto uno|0223)\b/i;

/** ¿Lo subió un medio (canal o cuenta de noticias)? Sus videos suelen traer el logo pegado: el aviso sugiere «Recortar logo». */
export const esDeUnMedio = (datos) => MEDIOS.test(`${datos?.autor ?? ''} ${datos?.titulo ?? ''}`);

/** Un link que se puede bajar: http(s) y nada más. Devuelve el link limpio o null. */
export function linkValido(texto) {
  const t = String(texto ?? '').trim();
  if (!t || t.length > 2000 || /\s/.test(t)) return null;
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Lo que devuelve `yt-dlp --dump-single-json` → lo que nos importa. Todo opcional. */
export function leerInfo(info) {
  const i = info ?? {};
  const cuando = Number.isFinite(i.timestamp) ? new Date(i.timestamp * 1000)
    : /^\d{8}$/.test(String(i.upload_date ?? '')) ? new Date(`${i.upload_date.slice(0, 4)}-${i.upload_date.slice(4, 6)}-${i.upload_date.slice(6, 8)}T12:00:00-03:00`) : null;
  return {
    titulo: String(i.title ?? '').trim(),
    descripcion: String(i.description ?? '').trim(),
    autor: String(i.uploader ?? i.channel ?? i.creator ?? '').trim(),
    sitio: String(i.extractor_key ?? i.extractor ?? '').trim(),
    duracion: Number(i.duration) || null,
    ancho: Number(i.width) || null,
    alto: Number(i.height) || null,
    publicado: cuando && !Number.isNaN(cuando.getTime()) ? cuando.toISOString() : null,
    soloDia: !Number.isFinite(i.timestamp) && !!i.upload_date,
    url: String(i.webpage_url ?? '').trim() || null,
  };
}

/**
 * Las revisiones antes de bajar: { frenos: [...], avisos: [...] }. Un freno corta la corrida; un aviso va en el resumen para que la persona lo mire.
 */
export function revisarFuente(datos, { ahora = new Date(), forzar = false } = {}) {
  const frenos = [];
  const avisos = [];
  if (datos.duracion && datos.duracion > MAX_DURACION_ORIGINAL) frenos.push(`El video dura ${Math.round(datos.duracion / 60)} minutos: más de 20 no se baja (buscá el recorte o poné el tramo y subí sólo esa parte).`);
  if (datos.publicado) {
    const horas = (ahora.getTime() - new Date(datos.publicado).getTime()) / 3600000;
    if (horas > HORAS_DE_FRESCURA + (datos.soloDia ? 12 : 0)) {
      const texto = `El video se publicó hace ${Math.round(horas)} horas: los virales salen dentro de las ${HORAS_DE_FRESCURA} horas (regla del 24/11).`;
      if (forzar) avisos.push(`${texto} Se armó igual porque se pidió «forzar».`); else frenos.push(`${texto} Si igual lo querés, volvé a pedirlo con «forzar».`);
    }
  } else {
    avisos.push('No se sabe a qué hora se publicó el video: fijate que sea de las últimas 12 horas.');
  }
  if (datos.ancho && datos.alto && datos.ancho > datos.alto) avisos.push('El video es horizontal: va entero sobre su fondo desenfocado y queda más chico. Mejor buscar el reel vertical oficial si lo hay.');
  if (esDeUnMedio(datos)) avisos.push(`Lo subió «${datos.autor || 'un medio'}»: mirá que no tenga el logo de otro medio pegado. Si lo tiene, tocá «Recortar logo» (recorta al centro y saca las esquinas) o pedilo con el recorte a mano; si el logo no se puede sacar, no se usa. Mejor la cuenta oficial del protagonista.`);
  avisos.push('Mirá el video entero antes de dar el OK: sin logo de otro medio, sin una persona privada que se pueda reconocer, sin menores ni víctimas.');
  return { frenos, avisos };
}
