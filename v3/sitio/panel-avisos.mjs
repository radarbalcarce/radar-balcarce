// La pestaña «Avisos» del panel (10/12/2026): cargar, ver, prender y apagar los avisos de los comercios sin Claude ni scripts. La revisión es la misma del script
// (avisos-datos.mjs, `validar`); la imagen se sube a R2 (binding FOTOS) como /fotos-notas/aviso-<id>-<sello>.<ext>, que el sitio ya sirve. Reglas: REGLAS.md § 9 y docs/3-0/PUBLICIDAD.md.
import { esc, jsonONull } from './util.mjs';
import { marco } from './vistas/panel.mjs';
import { LUGARES, PLANES, LUGARES_DEL_PLAN, validar } from './avisos-datos.mjs';
import { diaDeBalcarce } from './panel-redes.mjs';

export const MAX_BYTES_AVISO = 1024 * 1024; // más que esto no se acepta; lo ideal es menos de 300 KB
export const AVISO_PESADO = 300 * 1024;

export const NOMBRE_DE_LUGAR = { fijo: 'Fijo (tapa T1, notas N1, secciones S1)', postales: 'Después de las postales (T2)', columna: 'Columna de la tapa (T3)', pie: 'Pie de página (T4, N2, S2, P1)', clima: 'Clima auspiciado (C1 y reel del clima)' };
const CASILLA = 'style="width:22px;height:22px"';

/** Cómo está un aviso hoy: activo | programado | vencido | apagado. */
export function estadoDelAviso(a, hoy) {
  if (!a.activo) return 'apagado';
  if (a.hasta && a.hasta < hoy) return 'vencido';
  if (a.desde && a.desde > hoy) return 'programado';
  return 'activo';
}
const ROTULO = { activo: 'Activo', programado: 'Programado', vencido: 'Vencido', apagado: 'Apagado' };

export async function listarAvisos(db, hoy) {
  let filas = [];
  try { filas = (await db.prepare('SELECT id, comercio, texto, imagen, enlace, plan, lugares, desde, hasta, activo FROM avisos ORDER BY comercio').all()).results ?? []; } catch { /* tabla ausente: lista vacía */ }
  const orden = { activo: 0, programado: 1, vencido: 2, apagado: 3 };
  return filas.map((a) => ({ ...a, lugares: (Array.isArray(jsonONull(a.lugares)) ? jsonONull(a.lugares) : []), estado: estadoDelAviso(a, hoy) })).sort((x, y) => orden[x.estado] - orden[y.estado]);
}

/** Lo que dice el formulario → { aviso, errores } con la misma revisión del script. `imagen` es la ruta ya subida (o la anterior). */
export function avisoDelFormulario(form, imagen = '') {
  const lugares = LUGARES.filter((l) => form.getAll('lugares').map(String).includes(l));
  const plan = String(form.get('plan') ?? 'libre');
  return validar({ comercio: form.get('comercio'), texto: form.get('texto'), enlace: form.get('enlace'), plan, lugares, desde: form.get('desde'), hasta: form.get('hasta'), imagen, activo: 1 });
}

const fecha = (f) => (f ? f.split('-').reverse().join('/') : '—');
const valoresVacios = { comercio: '', texto: '', enlace: '', plan: '5000', lugares: LUGARES_DEL_PLAN[5000], desde: '', hasta: '' };

function vistaPrevia(a) {
  const caja = `<div style="border:1px solid #ccc;border-radius:6px;padding:12px;background:#fff;max-width:420px"><small style="color:#666">Publicidad</small><br><strong>${esc(a.comercio)}</strong>${a.texto ? `<br>${esc(a.texto)}` : ''}${a.enlace ? `<br><small>→ ${esc(a.enlace)}</small>` : ''}</div>`;
  return `<section class="caja vista-previa"><h2>Así queda (aproximado)</h2>${a.imagen ? `<p><img src="${esc(a.imagen)}" alt="" style="max-width:100%"></p>` : a.conImagenNueva ? '<p class="nota-chica">Con la imagen que subiste (se ve recién al guardar).</p>' : caja}<p class="nota-chica">Lugares: ${a.lugares.map((l) => esc(NOMBRE_DE_LUGAR[l] ?? l)).join(', ') || '—'} · desde ${fecha(a.desde)} hasta ${fecha(a.hasta)}. <strong>Todavía no se guardó.</strong></p></section>`;
}

export function paginaAvisos({ csrf, rol = 'dueno', avisos = [], hoy, ok = null, error = null, valores = {}, previa = null }) {
  const v = { ...valoresVacios, ...valores };
  const plan = (p) => `<option value="${p}"${String(v.plan) === p ? ' selected' : ''}>${p === 'libre' ? 'Libre (elijo los lugares)' : `$ ${Number(p).toLocaleString('es-AR')}`}</option>`;
  const fila = (a) => {
    const quedaApagar = a.activo;
    return `<li class="caja"><strong>${esc(a.comercio)}</strong> · <em>${ROTULO[a.estado]}</em>${a.texto ? `<br>${esc(a.texto)}` : ''}
<br><span class="nota-chica">Plan ${esc(a.plan ?? 'libre')} · ${a.lugares.map((l) => esc(l)).join(', ') || 'sin lugares'} · desde ${fecha(a.desde)} hasta ${fecha(a.hasta)}${a.imagen ? ' · con imagen' : ''}${a.enlace ? ` · <a href="${esc(a.enlace)}" rel="noreferrer noopener" target="_blank">enlace</a>` : ''}</span>
<form method="post" action="/panel/avisos/${esc(a.id)}/${quedaApagar ? 'apagar' : 'prender'}" onsubmit="if(this.dataset.enviado){return false}this.dataset.enviado='1'"><input type="hidden" name="csrf" value="${esc(csrf)}"><button type="submit"${quedaApagar ? ' class="claro"' : ''}>${quedaApagar ? '⏸️ Apagar' : '▶️ Prender'}</button></form></li>`;
  };
  const casillas = LUGARES.map((l) => `<label class="sala"><input type="checkbox" name="lugares" value="${l}"${v.lugares.includes(l) ? ' checked' : ''} ${CASILLA}> ${esc(NOMBRE_DE_LUGAR[l])}</label>`).join('\n');
  const cuerpo = `<h1>Avisos</h1>
${ok ? `<p class="ok" role="status">${esc(ok)}</p>` : ''}${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
<section class="caja"><h2>Los avisos</h2>${avisos.length ? `<ul class="lista">${avisos.map(fila).join('\n')}</ul>` : '<p>Todavía no hay avisos cargados.</p>'}
<p class="nota-chica">Apagar no borra: queda guardado y se puede prender de nuevo. Los cambios se ven en el sitio en hasta 5 minutos.</p></section>
${previa ? vistaPrevia(previa) : ''}
<form method="post" action="/panel/avisos" enctype="multipart/form-data" class="caja" onsubmit="if(this.dataset.enviado){return false}this.dataset.enviado='1'">
<h2>Aviso nuevo</h2>
<input type="hidden" name="csrf" value="${esc(csrf)}">
<label for="av-comercio">Comercio (si ya existe uno con ese nombre, se actualiza)</label><input type="text" id="av-comercio" name="comercio" value="${esc(v.comercio)}" maxlength="80" required>
<label for="av-texto">Texto corto (hasta 120 letras; sin imagen es lo que se ve)</label><input type="text" id="av-texto" name="texto" value="${esc(v.texto)}" maxlength="120">
<label for="av-enlace">Enlace (empieza con https://, por ejemplo su Instagram o https://wa.me/549…)</label><input type="text" id="av-enlace" name="enlace" value="${esc(v.enlace)}" maxlength="500" inputmode="url" placeholder="https://…">
<label for="av-plan">Plan (marca los lugares sugeridos al guardar si no tildás ninguno)</label><select id="av-plan" name="plan">${PLANES.map(plan).join('')}</select>
<fieldset><legend>Lugares</legend>${casillas}</fieldset>
<label for="av-desde">Desde (opcional)</label><input type="date" id="av-desde" name="desde" value="${esc(v.desde)}">
<label for="av-hasta">Hasta (opcional, inclusive)</label><input type="date" id="av-hasta" name="hasta" value="${esc(v.hasta)}">
<label for="av-imagen">Imagen (JPG o PNG, menos de 300 KB; opcional)</label><input type="file" id="av-imagen" name="imagen" accept="image/jpeg,image/png">
<p class="nota-chica"><strong>Medidas:</strong> fijo, postales, pie y notas: <strong>1200 × 300 px</strong> (4:1). Columna de la tapa (T3): <strong>600 × 500 px</strong> (6:5). Texto grande, que en el celular se ve a unos 360 px de ancho. Sin imagen, se arma una caja con el nombre y el texto. <strong>El clima es un auspiciante por día:</strong> si ya hay otro comercio con «clima» en esas fechas, el sitio muestra uno solo; no los juntes.</p>
<button type="submit" name="accion" value="vista" class="claro">👁️ Ver cómo queda</button>
<button type="submit" name="accion" value="guardar">💾 Guardar el aviso</button>
</form>`;
  return marco('Avisos', cuerpo, { csrf, rol, activa: 'avisos' });
}

/**
 * Atiende /panel/avisos y /panel/avisos/<id>/(prender|apagar). `x`: { csrf, rol, ahora, html, irA, tipoDeImagen }. Devuelve una Response o null.
 */
export async function atenderAvisos(env, ruta, metodo, form, x) {
  const { csrf, rol, html, irA, ahora } = x;
  const hoy = diaDeBalcarce(ahora);
  const pagina = async (extra = {}, estado = 200) => html(paginaAvisos({ csrf, rol, hoy, avisos: await listarAvisos(env.DB, hoy), ...extra }), estado);
  if (ruta === '/panel/avisos') {
    if (metodo === 'GET') return pagina({ ok: x.url?.searchParams.get('ok') === 'guardado' ? 'Aviso guardado.' : x.url?.searchParams.get('ok') === 'cambiado' ? 'Listo.' : null });
    const valores = { comercio: String(form.get('comercio') ?? ''), texto: String(form.get('texto') ?? ''), enlace: String(form.get('enlace') ?? ''), plan: String(form.get('plan') ?? '5000'), lugares: form.getAll('lugares').map(String), desde: String(form.get('desde') ?? ''), hasta: String(form.get('hasta') ?? '') };
    const subida = form.get('imagen');
    const hayImagen = subida && typeof subida === 'object' && typeof subida.arrayBuffer === 'function' && subida.size > 0;
    // Sin tildar ningún lugar, se usan los del plan (como el script).
    if (!valores.lugares.length && valores.plan in LUGARES_DEL_PLAN) { valores.lugares = LUGARES_DEL_PLAN[valores.plan]; for (const l of valores.lugares) form.append('lugares', l); }
    const mal = (error) => pagina({ error: `${error} No se guardó nada.`, valores }, 400);
    const primera = avisoDelFormulario(form, hayImagen ? '/fotos-notas/pendiente.jpg' : '');
    let previo = null;
    try { previo = primera.aviso ? await env.DB.prepare('SELECT imagen FROM avisos WHERE id = ?').bind(primera.aviso.id).first() : null; } catch { /* sin tabla */ }
    const imagenActual = hayImagen ? '' : (previo?.imagen ?? '');
    let bytes = null;
    let tipo = null;
    if (hayImagen) {
      if (subida.size > MAX_BYTES_AVISO) return mal('La imagen pesa más de 1 MB: achicala (lo ideal es menos de 300 KB).');
      bytes = new Uint8Array(await subida.arrayBuffer());
      tipo = x.tipoDeImagen(bytes);
      if (!tipo || !['jpg', 'png'].includes(tipo.ext)) return mal('La imagen tiene que ser JPG o PNG.');
    }
    const clave = hayImagen ? `aviso-${primera.aviso?.id ?? 'x'}-${ahora.getTime().toString(36)}.${tipo.ext}` : '';
    const { aviso, errores } = avisoDelFormulario(form, hayImagen ? `/fotos-notas/${clave}` : imagenActual);
    if (errores.length) return mal(errores.join(' '));
    if (String(form.get('accion') ?? '') === 'vista') return pagina({ valores, previa: { ...aviso, imagen: hayImagen ? '' : aviso.imagen, conImagenNueva: hayImagen } });
    if (hayImagen) {
      if (!env.FOTOS) return mal('Al sitio le falta el depósito de fotos (FOTOS): hay que desplegarlo de nuevo.');
      await env.FOTOS.put(`fotos-notas/${clave}`, bytes, { httpMetadata: { contentType: tipo.mime } });
    }
    await env.DB.prepare(`INSERT INTO avisos (id, comercio, texto, imagen, enlace, plan, lugares, desde, hasta, activo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
ON CONFLICT(id) DO UPDATE SET comercio = excluded.comercio, texto = excluded.texto, imagen = excluded.imagen, enlace = excluded.enlace, plan = excluded.plan, lugares = excluded.lugares, desde = excluded.desde, hasta = excluded.hasta, activo = 1`)
      .bind(aviso.id, aviso.comercio, aviso.texto || null, aviso.imagen || null, aviso.enlace || null, aviso.plan, JSON.stringify(aviso.lugares), aviso.desde || null, aviso.hasta || null).run();
    return irA('/panel/avisos?ok=guardado');
  }
  const m = /^\/panel\/avisos\/([a-z0-9][a-z0-9-]{0,40})\/(prender|apagar)$/.exec(ruta);
  if (!m) return null;
  if (metodo !== 'POST') return irA('/panel/avisos');
  const r = await env.DB.prepare('UPDATE avisos SET activo = ? WHERE id = ?').bind(m[2] === 'prender' ? 1 : 0, m[1]).run();
  if (r?.meta && r.meta.changes === 0) return pagina({ error: 'No encuentro ese aviso.' }, 404);
  return irA('/panel/avisos?ok=cambiado');
}
