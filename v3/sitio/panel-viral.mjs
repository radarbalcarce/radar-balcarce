// La pestaña «Reel viral» del panel («Radar sin Claude», etapa 2, 27/11/2026): pedir un reel viral desde un link o un video subido, ver la lista de pedidos y, en cada uno, el video,
// la nota en borrador y los mismos botones que el bot (Publicar, Otro corte, Recortar logo, Con locutora, Sin nota, Descartar). La lógica es la del bot: v3/redes/viral/pedidos.mjs.
// Necesita RENDER (R2 radar-render) y el secreto GITHUB_TOKEN_ACCIONES. Reglas: REGLAS.md, «El panel» § Reel viral.
import { esc } from './util.mjs';
import { marco, opciones } from './vistas/panel.mjs';
import {
  pedirViral, derivarViral, publicarViral, descartarViral, sinNotaViral, leerPedido, listarPedidos, leerResumen, leerNotaDelPedido, nuevoIdDeViral, linkDelTexto, tramoDelTexto,
  ESTADOS, ID_DE_PEDIDO, MAX_BYTES_PANEL, PREFIJO_R2, VOCES_DEL_VIRAL,
} from '../redes/viral/pedidos.mjs';
import { leerRecorte } from '../redes/viral/recorte.mjs';
import { opcionesDeAudio, leerAudio } from '../redes/musica/biblioteca.mjs';

const ARCHIVO_VALIDO = /^opcion-[1-3](?:\.mp4|-tapa\.jpg|-foto\.jpg)$/;
const reloj = (s) => { const t = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const ruta = (id) => `/panel/viral/${encodeURIComponent(id)}`;

/** ¿Es un video? mp4/mov («ftyp» en los bytes 4 a 8) o webm/mkv. */
export function esVideo(b) {
  if (b.length >= 12 && String.fromCharCode(...b.slice(4, 8)) === 'ftyp') return true;
  return b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
}

/** Lo que dice el formulario «Pedir un reel viral» → el pedido (o { error }). */
export function pedidoDelFormulario(form) {
  const link = linkDelTexto(form.get('link'));
  const crudoTramo = String(form.get('tramo') ?? '').trim();
  const tramo = crudoTramo ? tramoDelTexto(crudoTramo) : null;
  if (crudoTramo && !tramo) return { error: 'No entiendo el tramo: escribilo así, 1:10-1:40.' };
  const aMano = String(form.get('recorte_mano') ?? '').trim();
  const rec = leerRecorte(aMano || String(form.get('recorte') ?? 'no'));
  if (rec.error) return { error: rec.error };
  const conLocutora = String(form.get('con_locutora') ?? '') === 'si';
  const voz = conLocutora ? (VOCES_DEL_VIRAL.includes(String(form.get('voz'))) ? String(form.get('voz')) : 'locutora') : null;
  const audio = String(form.get('audio') ?? 'original');
  if (leerAudio(audio).error) return { error: leerAudio(audio).error };
  return { link, tramo, audio, hacerNota: String(form.get('hacer_nota') ?? '') === 'si', recorte: rec.recorte, voz, guion: conLocutora ? String(form.get('guion') ?? '').trim() : null };
}

// ------------------------------------------------------------------------------------------------------------ las pantallas

const CASILLA = 'style="width:22px;height:22px"';

export function paginaViral({ csrf, rol = 'dueno', pedidos = [], error = null, valores = {} }) {
  const v = { link: '', tramo: '', audio: 'original', hacerNota: false, recorte: 'no', recorteMano: '', conLocutora: false, guion: '', ...valores };
  const filas = pedidos.map((p) => `<li><a href="${ruta(p.id)}">${esc(p.link ?? p.archivoR2 ?? p.id)}</a> · <strong>${esc(ESTADOS[p.estado] ?? p.estado)}</strong> · <span class="nota-chica">${esc(p.creado.slice(0, 16).replace('T', ' '))} UTC${p.padre ? ' · sale de otro pedido' : ''}</span></li>`);
  const cuerpo = `<h1>Reel viral</h1>
${error ? `<p class="error" role="alert">${esc(error)} No se pidió nada.</p>` : ''}
<p class="nota-chica">Pegá el link de un video (X, YouTube, TikTok, Facebook…) o subí el video. Se arma solo en GitHub (5 a 15 minutos) con nuestro marco, el sonido del video y subtítulos; si marcás «Hacer nota», también la nota en borrador. <strong>No se publica nada</strong> hasta que toques «Publicar». Reglas: mejor la cuenta oficial y vertical, nunca con el logo de otro medio, sin personas privadas reconocibles, sin menores ni víctimas.</p>
<form method="post" action="/panel/viral" enctype="multipart/form-data" class="caja" onsubmit="if(this.dataset.enviado){return false}this.dataset.enviado='1';this.classList.add('trabajando')">
<input type="hidden" name="csrf" value="${esc(csrf)}">
<label for="viral-link">Link del video</label><input type="text" id="viral-link" name="link" value="${esc(v.link)}" maxlength="2000" inputmode="url" placeholder="https://…">
<label for="viral-archivo">…o el video (mp4, hasta 80 MB; si el link no se puede bajar, por ejemplo de Instagram)</label><input type="file" id="viral-archivo" name="archivo" accept="video/mp4,video/quicktime,video/webm">
<label for="viral-tramo">Tramo (opcional, por ejemplo 1:10-1:40; «completo» = el video entero; vacío = hasta 3 opciones de 20 a 40 s)</label><input type="text" id="viral-tramo" name="tramo" value="${esc(v.tramo)}" maxlength="40">
<label for="viral-audio">Sonido y música (la música es propia, sin derechos de nadie)</label><select id="viral-audio" name="audio">${opciones(opcionesDeAudio(), v.audio)}</select>
<label class="sala"><input type="checkbox" name="hacer_nota" value="si"${v.hacerNota ? ' checked' : ''} ${CASILLA}> Armar también una nota con IA (en borrador). Sin tildar: sale solo el reel, que es lo más común</label>
<label for="viral-recorte">Recortar logo</label><select id="viral-recorte" name="recorte">${opciones([['no', 'Sin recorte'], ['centro', 'Recortar al centro (saca las esquinas, donde suelen ir los logos)']], v.recorte)}</select>
<label for="viral-recorte-mano">…o recorte a mano en píxeles del video, ancho:alto:x:y (por ejemplo 580:540:150:0)</label><input type="text" id="viral-recorte-mano" name="recorte_mano" value="${esc(v.recorteMano)}" maxlength="20">
<details class="caja"${v.conLocutora ? ' open' : ''}><summary>Con locutora (opcional; pide 1 audio a la voz, que como pedido tuyo no le saca cupo a las piezas)</summary>
<label class="sala"><input type="checkbox" name="con_locutora" value="si"${v.conLocutora ? ' checked' : ''} ${CASILLA}> Con locutora: la voz cuenta y el sonido del video queda de fondo</label>
<label for="viral-voz">Voz</label><select id="viral-voz" name="voz">${opciones([['locutora', 'La locutora'], ['locutor', 'El locutor']], 'locutora')}</select>
<label for="viral-guion">Guion (lo que dice la voz: de 5 palabras a 600 letras)</label><textarea id="viral-guion" name="guion" maxlength="600">${esc(v.guion)}</textarea>
<p class="nota-chica">Con locutora sale UNA opción (el tramo que pongas, o el comienzo). Si la voz falla, no sale: nunca con otra voz.</p></details>
<button type="submit">🎬 Pedir el reel viral</button>
</form>
<section class="caja"><h2>Pedidos</h2>${filas.length ? `<ul class="lista">${filas.join('\n')}</ul>` : '<p>Todavía no hay pedidos.</p>'}</section>`;
  return marco('Reel viral', cuerpo, { csrf, rol, activa: 'viral' });
}

const boton = (csrf, id, accion, texto, extra = '', clase = '') => `<form method="post" action="${ruta(id)}/${accion}" class="caja" onsubmit="if(this.dataset.enviado){return false}this.dataset.enviado='1'"><input type="hidden" name="csrf" value="${esc(csrf)}">${extra}<button type="submit"${clase ? ` class="${clase}"` : ''}>${texto}</button></form>`;

export function paginaPedidoViral({ p, resumen, nota, csrf, rol = 'dueno', ok = null, error = null }) {
  const listo = resumen?.estado === 'listo' && p.estado !== 'descartado';
  const opcionesHtml = (resumen?.opciones ?? []).map((o) => `<figure class="caja"><figcaption><strong>Opción ${o.n}</strong>: ${reloj(o.desde)} a ${reloj(o.hasta)} (${Math.round(o.duracion)} s)${o.voz ? ` · con ${o.voz === 'locutor' ? 'el locutor' : 'la locutora'}` : ''}${o.subtitulos ? '' : ' · sin subtítulos'}${o.porque ? ` — ${esc(o.porque)}` : ''}</figcaption>
<video controls preload="metadata" playsinline style="width:100%;max-width:360px;aspect-ratio:9/16;background:#000" poster="${ruta(p.id)}/archivo/opcion-${o.n}-tapa.jpg" src="${ruta(p.id)}/archivo/opcion-${o.n}.mp4"></video></figure>`).join('\n');
  const n1 = (resumen?.opciones ?? []).length > 1;
  const elegir = n1 ? `<label>Opción</label><select name="n">${opciones((resumen?.opciones ?? []).map((o) => [String(o.n), `Opción ${o.n}`]), '1')}</select>` : '<input type="hidden" name="n" value="1">';
  const notaHtml = nota?.titulo
    ? `<section class="caja vista-previa"><h2>Nota en borrador${p.sinNota ? ' (no va: «Sin nota»)' : p.notaId ? ' (ya está en la base)' : ''}</h2><p><strong>${esc(nota.titulo)}</strong></p><p>${esc(nota.bajada ?? '')}</p>${(nota.parrafos ?? []).map((x) => `<p>${esc(x)}</p>`).join('')}<p class="nota-chica">Sección ${esc(nota.seccion ?? '')} · Firma ${esc(nota.firma ?? 'Radar Balcarce')}${nota.verificacion?.marcadas?.length ? ` · <strong>la verificación sacó ${nota.verificacion.marcadas.length} frase/s: la nota no sale sola, queda en borrador</strong>` : ''}</p></section>`
    : `<section class="caja"><h2>Nota</h2><p>${p.notaExistente ? `Sin nota nueva: el reel se enlaza a la nota ${esc(p.notaExistente)}.` : 'Este viral no tiene nota. Podés publicar solo el reel (abajo, con su texto) o enlazarlo a una nota ya publicada.'}</p></section>`;
  const conNota = Boolean(nota?.titulo) && !p.sinNota && !p.notaId;
  const acciones = listo ? `<section><h2>¿Qué hacemos?</h2>
${boton(csrf, p.id, 'solo-reel', '📲 Publicar solo el reel (sin nota)', `${elegir}<label>Texto del posteo: la primera línea es el título; abajo, una o dos frases de qué muestra el video</label><textarea name="texto" maxlength="1200" rows="4" required></textarea><p class="nota-chica">No crea ni busca nota. Publica de verdad en Facebook, Instagram, TikTok, YouTube y X.</p>`)}
${boton(csrf, p.id, 'publicar', conNota ? '📰 Publicar con nota' : '✅ Publicar', `${elegir}${conNota ? `<label class="sala"><input type="radio" name="modo" value="nota-publicada" checked ${CASILLA}> La nota sale ya, con el reel</label><label class="sala"><input type="radio" name="modo" value="nota-borrador" ${CASILLA}> La nota queda en borrador (el reel espera a que la publiques)</label>` : '<input type="hidden" name="modo" value="nota-publicada">'}<p class="nota-chica">Publica de verdad en Facebook, Instagram, TikTok, YouTube y X (sin historia ni posteo: reglas de los virales).</p>`)}
${boton(csrf, p.id, 'sonido', '🎚️ Sonido, música y voz', `${elegir}<label>Sonido del video y música (la música es propia, sin derechos de nadie; con voz va bajita debajo)</label><select name="audio">${opciones(opcionesDeAudio(), p.audio || 'original')}</select><label>Voz</label><select name="voz">${opciones([['', `Como está (${p.voz ? (p.voz === 'locutor' ? 'el locutor' : 'la locutora') : 'sin voz'})`], ['no', 'Sin voz'], ['locutora', 'La locutora'], ['locutor', 'El locutor']], '')}</select><label>Guion (sólo si cambia la voz o no tenía: de 5 palabras a 600 letras; pide 1 audio a la voz)</label><textarea name="guion" maxlength="600"></textarea><p class="nota-chica">Sin voz no gasta voz ni IA y no hay locución. Con voz pide 1 audio (pedido tuyo: no le saca cupo a las piezas automáticas).</p>`, 'claro')}
${boton(csrf, p.id, 'corte', '✂️ Otro corte', '<label>Tramo del video original (por ejemplo 1:10-1:40, o «completo» para el video entero)</label><input type="text" name="tramo" maxlength="40" required>', 'claro')}
${resumen.recorte === 'no' ? boton(csrf, p.id, 'recorte', '🔲 Recortar logo', `${elegir}<label>Recorte: vacío = al centro, o a mano ancho:alto:x:y</label><input type="text" name="recorte" maxlength="20">`, 'claro') : ''}
${conNota || !p.notaId ? boton(csrf, p.id, 'sin-nota', '🔗 Enlazar a otra nota ya publicada', '<label>Enlace o código de la nota ya publicada a la que enlaza el reel</label><input type="text" name="nota" maxlength="300" required>', 'claro') : ''}
${boton(csrf, p.id, 'descartar', '🗑️ Descartar', '', 'claro')}</section>` : p.estado === 'espera-nota' ? boton(csrf, p.id, 'publicar', '✅ Publicar (cuando la nota ya esté publicada)', `<input type="hidden" name="n" value="${p.opcion ?? 1}"><input type="hidden" name="modo" value="nota-publicada">`) : '';
  const cuerpo = `<p><a href="/panel/viral">← Reel viral</a></p><h1>${esc(resumen?.datos?.titulo || p.link || p.id)}</h1>
${ok ? `<p class="ok" role="status">${esc(ok)}</p>` : ''}${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
<p><strong>${esc(ESTADOS[p.estado] ?? p.estado)}</strong>${p.error ? ` — ${esc(p.error)}` : ''}${resumen?.error ? ` — ${esc(resumen.error)}` : ''}${(resumen?.frenos ?? []).map((f) => ` — ${esc(f)}`).join('')}</p>
<p class="nota-chica">Pedido ${esc(p.id)}${p.link ? ` · <a href="${esc(p.link)}" rel="noreferrer noopener" target="_blank">el video original</a>` : ''}${resumen?.datos?.autor ? ` · lo subió ${esc(resumen.datos.autor)}` : ''}${p.recorte !== 'no' ? ` · recorte ${esc(p.recorte)}` : ''}${p.voz ? ` · con ${esc(p.voz)}` : ''}</p>
${p.estado === 'armando' ? '<p>Se está armando en GitHub: volvé a esta página en unos minutos (también avisa el bot).</p>' : ''}
${resumen?.sugerirRecorte && resumen.recorte === 'no' && listo ? '<p class="error">Lo subió un medio: si se ve su logo, tocá «Recortar logo». Si el logo sigue, no se usa.</p>' : ''}
${(resumen?.avisos ?? []).length ? `<section class="caja"><h2>Para mirar antes del OK</h2><ul>${resumen.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></section>` : ''}
${opcionesHtml}
${resumen?.estado === 'listo' ? notaHtml : ''}
${acciones}`;
  return marco('Reel viral', cuerpo, { csrf, rol, activa: 'viral' });
}

// ------------------------------------------------------------------------------------------------------------ las rutas

/** Un archivo de la vista previa (video o tapa) desde R2, con «Range» para que el video se pueda adelantar. */
async function archivo(env, pedido, id, nombre, cabeceras) {
  if (!ARCHIVO_VALIDO.test(nombre) || !env.RENDER) return new Response('no', { status: 404, headers: cabeceras });
  const clave = `${PREFIJO_R2}/${id}/${nombre}`;
  const tipo = nombre.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg';
  const m = /^bytes=(\d+)-(\d*)$/.exec(pedido.headers.get('range') ?? '');
  if (m) {
    const desde = Number(m[1]);
    const hasta = m[2] ? Number(m[2]) : null;
    const o = await env.RENDER.get(clave, { range: hasta !== null ? { offset: desde, length: hasta - desde + 1 } : { offset: desde } });
    if (!o) return new Response('no', { status: 404, headers: cabeceras });
    const fin = hasta !== null ? Math.min(hasta, o.size - 1) : o.size - 1;
    return new Response(o.body, { status: 206, headers: { ...cabeceras, 'content-type': tipo, 'accept-ranges': 'bytes', 'content-range': `bytes ${desde}-${fin}/${o.size}`, 'content-length': String(fin - desde + 1) } });
  }
  const o = await env.RENDER.get(clave);
  if (!o) return new Response('no', { status: 404, headers: cabeceras });
  return new Response(o.body, { headers: { ...cabeceras, 'content-type': tipo, 'accept-ranges': 'bytes', ...(o.size ? { 'content-length': String(o.size) } : {}) } });
}

/**
 * Atiende /panel/viral y /panel/viral/<id>[/<acción>]. `x`: { pedido, url, csrf, rol, por, ahora, html, irA, cabeceras, traerGithub }. Devuelve una Response o null (no es de acá).
 */
export async function atenderViral(env, rutaPedida, metodo, form, x) {
  const { csrf, rol, html, irA } = x;
  const ctx = { db: env.DB, render: env.RENDER ?? null, fotos: env.FOTOS ?? null, token: env.GITHUB_TOKEN_ACCIONES ?? null, fetchFn: x.traerGithub ?? globalThis.fetch, ahora: x.ahora, origen: 'panel', por: x.por };
  if (rutaPedida === '/panel/viral') {
    const pedidos = await listarPedidos(env.DB).catch(() => []);
    if (metodo === 'GET') return html(paginaViral({ csrf, rol, pedidos }));
    const v = pedidoDelFormulario(form);
    const valores = { link: String(form.get('link') ?? ''), tramo: String(form.get('tramo') ?? ''), audio: String(form.get('audio') ?? 'original'), hacerNota: v.hacerNota ?? true, recorte: String(form.get('recorte') ?? 'no'), recorteMano: String(form.get('recorte_mano') ?? ''), conLocutora: String(form.get('con_locutora') ?? '') === 'si', guion: String(form.get('guion') ?? '') };
    const mal = (error) => html(paginaViral({ csrf, rol, pedidos, error, valores }), 400);
    if (v.error) return mal(v.error);
    if (!env.RENDER) return mal('Al sitio le falta el depósito de videos (RENDER): hay que desplegarlo de nuevo.');
    const subido = form.get('archivo');
    const hayArchivo = subido && typeof subido === 'object' && typeof subido.arrayBuffer === 'function' && subido.size > 0;
    if (!v.link && !hayArchivo) return mal('Falta el link del video (o el video).');
    const id = nuevoIdDeViral(x.ahora);
    let archivoR2 = null;
    if (!v.link && hayArchivo) {
      if (subido.size > MAX_BYTES_PANEL) return mal('El video pesa más de 80 MB: subí sólo el tramo que va, o mandá el link.');
      const bytes = new Uint8Array(await subido.arrayBuffer());
      if (!esVideo(bytes)) return mal('Ese archivo no es un video mp4, mov o webm.');
      if (!ctx.token) return mal('Al sistema le falta el permiso para lanzar el armado en GitHub (secreto GITHUB_TOKEN_ACCIONES).');
      archivoR2 = `subidos/${id}.mp4`;
      await env.RENDER.put(archivoR2, bytes, { httpMetadata: { contentType: 'video/mp4' } });
    }
    const r = await pedirViral(ctx, { id, link: v.link, archivoR2, tramo: v.tramo, audio: v.audio, hacerNota: v.hacerNota, recorte: v.recorte, voz: v.voz, guion: v.guion });
    if (r.error) return mal(r.error);
    return irA(`${ruta(r.id)}?ok=pedido`);
  }
  const m = /^\/panel\/viral\/([^/]+)(?:\/(archivo\/[^/]+|solo-reel|publicar|sonido|corte|recorte|locutora|sin-nota|descartar))?$/.exec(rutaPedida);
  if (!m) return null;
  let id = '';
  try { id = decodeURIComponent(m[1]); } catch { /* queda vacío */ }
  if (!ID_DE_PEDIDO.test(id)) return null;
  const accion = m[2] ?? '';
  if (accion.startsWith('archivo/')) return metodo === 'GET' ? archivo(env, x.pedido, id, accion.slice('archivo/'.length), x.cabeceras) : null;
  const p = await leerPedido(env.DB, id);
  if (!p) return null;
  const ver = async (extra = {}, estado = 200) => {
    const p2 = await leerPedido(env.DB, id);
    const resumen = await leerResumen(env.RENDER, id);
    const nota = resumen?.estado === 'listo' ? await leerNotaDelPedido(env.RENDER, env.DB, p2) : null;
    return html(paginaPedidoViral({ p: p2, resumen, nota, csrf, rol, ...extra }), estado);
  };
  if (metodo === 'GET') return ver({ ok: x.url.searchParams.get('ok') === 'pedido' ? 'Pedido. Tarda entre 5 y 15 minutos: volvé a esta página (o esperá el aviso del bot).' : null });
  if (!accion) return null;
  const n = Number(form.get('n') ?? 1) || 1;
  let r;
  if (accion === 'solo-reel') r = await publicarViral(ctx, id, { n, modo: 'solo-reel', texto: String(form.get('texto') ?? '') });
  else if (accion === 'publicar') r = await publicarViral(ctx, id, { n, modo: String(form.get('modo') ?? '') === 'nota-borrador' ? 'nota-borrador' : 'nota-publicada' });
  else if (accion === 'sonido') r = await derivarViral(ctx, id, { que: 'audio', n, audio: String(form.get('audio') ?? 'original'), voz: String(form.get('voz') ?? ''), guion: String(form.get('guion') ?? '') });
  else if (accion === 'corte') r = await derivarViral(ctx, id, { que: 'corte', tramo: String(form.get('tramo') ?? '') });
  else if (accion === 'recorte') r = await derivarViral(ctx, id, { que: 'recorte', n, recorte: String(form.get('recorte') ?? '').trim() || 'centro' });
  else if (accion === 'locutora') r = await derivarViral(ctx, id, { que: 'locutora', n, voz: String(form.get('voz') ?? 'locutora'), guion: String(form.get('guion') ?? ''), audio: String(form.get('audio') ?? '') });
  else if (accion === 'sin-nota') r = await sinNotaViral(ctx, id, String(form.get('nota') ?? ''));
  else if (accion === 'descartar') r = await descartarViral(ctx, id);
  if (r.error) return ver({ error: r.error }, 400);
  if (r.id && r.id !== id) return irA(`${ruta(r.id)}?ok=pedido`); // un pedido hijo (otro corte, recorte, locutora)
  return ver({ ok: r.texto });
}
