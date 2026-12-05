// Publicaciones programadas (Hernán, 5/12/2026). Reemplaza al Programador de tareas de la PC, que el 4/12 falló dos veces sin avisar.
// Cada vuelta de 15 minutos del Worker radar-redes mira la tabla `programadas` (schema-redes.sql) y, a su hora:
//   1. publica el borrador de la nota (lo mismo que el botón Publicar del panel: v3/sitio/panel-pedir.mjs, publicarBorrador), con la dirección del título actual;
//   2. en la vuelta siguiente (15 minutos después, con la nota ya en el sitio) pide el reel a mano (v3-reel-a-mano.yml, publicar=si).
// Avisa por Telegram lo que sale y lo que falla. Tres intentos por paso; lo que pasó hace más de 6 horas no sale (se avisa: una nota vieja a destiempo es peor que ninguna).
import { filaDeBorrador, publicarBorrador, slugDeNota } from '../sitio/panel-pedir.mjs';
import { despertar } from './disparar-acciones.mjs';

export const WORKFLOW_REEL_A_MANO = 'v3-reel-a-mano.yml';
export const VENCE_HORAS = 6;
export const MAX_INTENTOS = 3;
const SITIO = 'https://radarbalcarce.com';

export const direccionDeNota = (slug, id) => `${SITIO}/nota/${slug}-${id}`;

async function anotar(env, id, estado, detalle, ahora, sumarIntento = false) {
  await env.DB.prepare(`UPDATE programadas SET estado = ?, detalle = ?, actualizada = ?${sumarIntento ? ', intentos = intentos + 1' : ''} WHERE id = ?`)
    .bind(estado, String(detalle ?? '').slice(0, 500), ahora.toISOString(), id).run();
}

/** Publica el borrador `notaId`. Devuelve { ok, url } o { error }. Si ya estaba publicada (por ejemplo, desde el panel), cuenta como hecha. */
export async function publicarNotaProgramada(env, notaId, ahora) {
  const f = await filaDeBorrador(env, notaId);
  if (!f) {
    const ya = await env.DB.prepare("SELECT n.slug, s.slug AS s_slug FROM notas n LEFT JOIN sitio_notas s ON s.id = n.id WHERE n.id = ? AND n.estado = 'publicada'").bind(notaId).first();
    if (ya) return { ok: 'ya-estaba', url: direccionDeNota(ya.s_slug || ya.slug, notaId) };
    return { error: `no hay borrador ${notaId}` };
  }
  // La dirección sale del título de ahora: el borrador guarda la de su primera carga aunque el título haya cambiado después (pasó el 4/12 con las dos notas).
  const slug = slugDeNota(f.titulo);
  const r = await publicarBorrador(env, { ...f, slug }, { por: 'Hernán (programada)', ahora, aceptado: true });
  if (r.error) return { error: r.error };
  await env.DB.prepare('UPDATE notas SET slug = ? WHERE id = ?').bind(slug, notaId).run();
  await env.DB.prepare('UPDATE sitio_notas SET slug = ? WHERE id = ?').bind(slug, notaId).run();
  return { ok: 'publicada', url: direccionDeNota(slug, notaId) };
}

/**
 * Una vuelta: hace lo que ya tocaba. `deps`: { token (GitHub), fetchFn, avisar(texto) }. Nunca tira: los errores quedan en la fila y en el aviso.
 * Devuelve la lista de lo que hizo [{ id, paso, estado }] (para las pruebas y el registro).
 */
export async function correrProgramadas(env, { ahora = new Date(), token = env.GITHUB_TOKEN_ACCIONES, fetchFn = fetch, avisar = async () => {} } = {}) {
  const hecho = [];
  let filas = [];
  try {
    const r = await env.DB.prepare("SELECT * FROM programadas WHERE estado IN ('pendiente', 'nota-publicada') AND julianday(cuando) <= julianday(?) ORDER BY julianday(cuando) LIMIT 5").bind(ahora.toISOString()).all();
    filas = r.results || [];
  } catch { return hecho; } // la tabla todavía no existe (antes del despliegue con el esquema)
  for (const p of filas) {
    const que = [p.nota_id && `nota ${p.nota_id}`, p.pieza && `reel ${p.pieza}`].filter(Boolean).join(' + ');
    try {
      if (ahora - new Date(p.cuando) > VENCE_HORAS * 3600e3) {
        await anotar(env, p.id, 'vencida', `pasaron más de ${VENCE_HORAS} h`, ahora);
        await avisar(`⚠️ Programada (${que}) no salió: era para ${horaDeBalcarce(p.cuando)} y pasaron más de ${VENCE_HORAS} horas. Queda sin publicar.`);
        hecho.push({ id: p.id, paso: 'vencida', estado: 'vencida' });
        continue;
      }
      if (p.estado === 'pendiente' && p.nota_id) {
        const r = await publicarNotaProgramada(env, p.nota_id, ahora);
        if (r.error) {
          const fin = p.intentos + 1 >= MAX_INTENTOS;
          await anotar(env, p.id, fin ? 'error' : 'pendiente', r.error, ahora, true);
          if (fin) await avisar(`❌ Programada: no pude publicar la nota ${p.nota_id} (${r.error}). ${p.pieza ? 'El reel tampoco sale.' : ''}`);
          hecho.push({ id: p.id, paso: 'nota', estado: 'error' });
          continue;
        }
        await anotar(env, p.id, p.pieza ? 'nota-publicada' : 'hecha', r.url, ahora);
        await avisar(`✅ Salió la nota programada: ${r.url}${p.pieza ? '\nEl reel lo pido en 15 minutos.' : ''}`);
        hecho.push({ id: p.id, paso: 'nota', estado: 'ok' });
        continue; // el reel, en la vuelta siguiente: la nota ya está en el sitio cuando el workflow la pide
      }
      if (p.pieza) {
        if (!token) throw new Error('falta GITHUB_TOKEN_ACCIONES');
        const r = await despertar({ archivo: WORKFLOW_REEL_A_MANO, inputs: { publicar: 'si', pieza: p.pieza } }, token, fetchFn);
        if (!r.ok) {
          const fin = p.intentos + 1 >= MAX_INTENTOS;
          await anotar(env, p.id, fin ? 'error' : p.estado, `GitHub respondió ${r.estado}`, ahora, true);
          if (fin) await avisar(`❌ Programada: GitHub no aceptó el reel ${p.pieza} (respondió ${r.estado}, ${MAX_INTENTOS} intentos).`);
          hecho.push({ id: p.id, paso: 'reel', estado: 'error' });
          continue;
        }
        await anotar(env, p.id, 'hecha', `reel pedido`, ahora);
        await avisar(`🎬 Pedí el reel programado «${p.pieza}»: sale en Facebook, Instagram, TikTok, YouTube y X en unos 5 minutos.`);
        hecho.push({ id: p.id, paso: 'reel', estado: 'ok' });
      }
    } catch (e) {
      const fin = p.intentos + 1 >= MAX_INTENTOS;
      try { await anotar(env, p.id, fin ? 'error' : p.estado, e.message, ahora, true); } catch {}
      if (fin) try { await avisar(`❌ Programada (${que}) falló ${MAX_INTENTOS} veces: ${e.message}`); } catch {}
      hecho.push({ id: p.id, paso: 'excepcion', estado: 'error' });
    }
  }
  return hecho;
}

export function horaDeBalcarce(iso) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600e3);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}
