// Las pantallas nuevas del panel (etapas 2, 4 y 5 del plan): «Redes de hoy», «Estado» y «Cargar una nota» (formulario, vista previa de un borrador).
// Mismas reglas que vistas/panel.mjs: HTML armado en el servidor, todo lo que viene de la base o del formulario pasa por `esc`, botones de 44 px, nada de afuera.
import { esc, SECCIONES, fechaCorta } from '../util.mjs';
import { marco, aviso, opciones, fotoMostrable, badge, DESTINOS_DEL_REEL, campoDeFotos, casillaDePlaca, selectorDeEncuadre, graficoBloque, datosBloque, casillaYa } from './panel.mjs';
import { nombreDeRed } from '../panel-redes.mjs';
import { REGLAS_PIEZAS } from '../../redes/piezas-plan.mjs';
import { graficoHtml } from './grafico-nota.mjs';
import { valoresDeGrafico, enlaceDeBorrador } from '../panel-pedir.mjs';
import { BASE } from '../util.mjs';
import { PREGUNTAS_BIENVENIDA } from '../../redaccion/bienvenida-comercio.mjs';
import { vozDeLaNota, NOMBRE_DE_VOZ } from '../../redes/voz-de-nota.mjs';

const hora = (iso) => { const d = new Date(Date.parse(iso) - 3 * 3600 * 1000); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(11, 16); };
const FECHA_LARGA = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const diaEnLetras = (dia) => { try { return FECHA_LARGA.format(new Date(`${dia}T12:00:00Z`)); } catch { return dia; } };

const SIMBOLO = { ok: '✔', error: '✖', simulada: '·', simulado: '·' };
const accionesHtml = (acciones) => (acciones.length
  ? `<div class="cinta">${acciones.map((a) => `<span class="chip ${a.estado === 'ok' ? 'ok' : a.estado === 'error' ? 'mal' : 'ensayo'}">${esc(nombreDeRed(a.red))} ${SIMBOLO[a.estado] ?? '·'}${a.tipo ? ` ${esc(a.tipo.toLowerCase())}` : ''}</span>`).join('')}</div>${acciones.filter((a) => a.error).map((a) => `<p class="nota-chica">${esc(nombreDeRed(a.red))}: ${esc(a.error)}</p>`).join('')}`
  : '');
const MOTIVO_DE_FALLA = { error: 'No salió por un error', 'sin-datos': 'No salió: no había datos para armarla', 'sin-cupo': 'No salió: se acabó el cupo de voz del día' };

const ESTADO_DE_PIEZA = { publicada: ['salió', 'ok'], lista: ['armada en ensayo', 'ensayo'], 'en-curso': ['se está armando', ''], error: ['falló', 'mal'], 'sin-datos': ['sin datos', 'mal'], 'sin-cupo': ['sin cupo de voz', 'mal'] };

function filaDePieza(p, { conTituloDeNota = false } = {}) {
  const nota = conTituloDeNota && p.idNota ? `<br><a href="/panel/nota/${encodeURIComponent(p.idNota)}">«${esc(p.tituloNota || p.idNota)}»</a>` : '';
  const ensayo = p.simulado ? ' <span class="chip ensayo">ensayo</span>' : '';
  const [textoEstado, claseEstado] = ESTADO_DE_PIEZA[p.estado] ?? [p.estado, ''];
  const estado = conTituloDeNota ? ` <span class="chip ${claseEstado}">${esc(textoEstado)}</span>` : '';
  const falla = MOTIVO_DE_FALLA[p.estado];
  return `<li><div><span class="titulo">${esc(p.hora)} ${esc(p.nombre)}</span>${estado}${ensayo}${nota}
${falla ? `<p class="nota-chica" style="color:var(--rojo)">${esc(falla)}${p.error ? `: ${esc(p.error)}` : ''}</p>` : ''}${accionesHtml(p.acciones)}</div></li>`;
}
const lista = (items) => `<ul class="lista">${items.join('\n')}</ul>`;
const MOMENTO = { espera: 'todavía no es la hora', ahora: 'le toca ahora', paso: 'pasó su hora y no salió' };

/** GET /panel/redes: qué salió hoy, qué falló y por qué, qué está programado y qué salió de las notas. Sólo lectura. */
export function paginaRedesDeHoy({ datos, csrf, rol = 'dueno' }) {
  const d = datos;
  const sec = (titulo, cuerpo) => `<section class="caja"><h2>${titulo}</h2>${cuerpo}</section>`;
  const salio = d.yaSalio.length ? lista(d.yaSalio.map((p) => filaDePieza(p))) : '<p class="nota-chica">Todavía no salió ninguna pieza de video hoy.</p>';
  const partes = [
    sec('Ya salió', salio),
    d.enEnsayo.length ? sec('Armadas en ensayo (no se publicaron)', lista(d.enEnsayo.map((p) => filaDePieza(p)))) : '',
    d.fallaron.length ? sec('No salió', `${lista(d.fallaron.map((p) => filaDePieza(p)))}<p class="nota-chica">Una pieza que falló por un error se vuelve a intentar mientras siga dentro de su horario, hasta ${REGLAS_PIEZAS.intentosPorPieza} veces por día.</p>`) : '',
    d.enCurso.length ? sec('Armándose ahora', lista(d.enCurso.map((p) => filaDePieza(p)))) : '',
    sec('Programado', d.programadas.length
      ? lista(d.programadas.map((p) => `<li><div><span class="titulo">${esc(p.hora)} ${esc(p.nombre)}</span><p class="nota-chica">${esc(MOMENTO[p.momento])}${p.condicional ? ' · sale sólo si hay algo que contar' : ''}</p></div></li>`))
      : '<p class="nota-chica">No queda nada programado para hoy.</p>'),
    sec('Salen de notas (reels y fotos pedidos)', d.deNota.length || d.sinArmar.length
      ? lista([
        ...d.deNota.map((p) => filaDePieza(p, { conTituloDeNota: true })),
        ...d.sinArmar.map((n) => `<li><div><span class="titulo">Pedido: <a href="/panel/nota/${encodeURIComponent(n.id)}">«${esc(n.titulo || n.id)}»</a></span> <span class="chip">esperando su turno</span><p class="nota-chica">Lo toma el reloj de las piezas en su próxima vuelta (cada hora, a los :07).</p></div></li>`),
      ])
      : '<p class="nota-chica">Hoy no hay reels de notas.</p>'),
    sec('Posteos de notas', d.posteos.length
      ? `<table><tr><th>Hora</th><th>Red</th><th>Nota</th><th>Cómo</th></tr>${d.posteos.map((p) => `<tr><td>${esc(hora(p.cuando))}</td><td>${esc(nombreDeRed(p.red))}</td><td><a href="/panel/nota/${encodeURIComponent(p.notaId)}">${esc(p.titulo || p.notaId)}</a></td><td>${p.simulado ? '<span class="chip ensayo">ensayo</span>' : p.estado === 'ok' ? '<span class="chip ok">salió</span>' : p.estado === 'error' ? '<span class="chip mal">falló</span>' : esc(p.estado)}${p.error ? `<br><span class="nota-chica">${esc(p.error)}</span>` : ''}</td></tr>`).join('')}</table>`
      : '<p class="nota-chica">Hoy no salió ningún posteo de notas.</p>'),
    sec('Cupo de voz', `<p><span class="cuenta">${d.cupo.usado} de ${d.cupo.tope}</span> audios usados hoy.</p>`),
  ].filter(Boolean).join('\n');
  const cuerpo = `<h1>Redes de hoy · ${esc(diaEnLetras(d.dia))}</h1>
${d.hayTablas ? '' : '<p class="nota-chica">Todavía no hay nada anotado hoy (o la base no tiene las tablas de las redes).</p>'}
${partes}
<p class="nota-chica">Esta pantalla sólo muestra: no cambia nada. La hora es la de Balcarce.</p>`;
  return marco('Redes de hoy', cuerpo, { csrf, rol, activa: 'redes' });
}

/** GET /panel/ajustes: el estado (sólo lectura, sin interruptores). Sólo para dueños. */
export function paginaEstado({ datos, csrf, rol = 'dueno' }) {
  const d = datos;
  const p = d.publica;
  const publica = p.valor === 'si' ? '<span class="chip ok">Publican de verdad</span>' : p.valor === 'no' ? '<span class="chip ensayo">En ensayo: no publican</span>' : '<span class="chip">No se sabe todavía</span>';
  const de = { variable: 'Según la variable REDES_ACTIVAS.', 'lo-ultimo-que-salio': 'Se deduce de lo último que armaron las redes (el interruptor vive en el Worker de las redes: REDES_ACTIVAS en su wrangler.toml).', 'sin-datos': 'No hay piezas ni posteos de los últimos días para saberlo.' }[p.fuente];
  const errores = d.errores.map((e) => `<tr><td>${esc(e.nombre)}</td><td>${e.error ? `${esc(fechaCorta(e.error.cuando))} ${esc(hora(e.error.cuando))}<br><span class="nota-chica">${esc(e.error.mensaje)} (${esc(e.error.de)})</span>` : '<span class="nota-chica">sin errores anotados</span>'}</td></tr>`).join('');
  const cuerpo = `<h1>Estado</h1>
<section class="caja"><h2>Las redes</h2><p>${publica}</p><p class="nota-chica">${esc(de)}</p></section>
<section class="caja"><h2>Cupo de voz de hoy</h2><p><span class="cuenta">${d.cupo.usado} de ${d.cupo.tope}</span> audios usados.</p></section>
<section class="caja"><h2>Notas publicadas hoy</h2><p><span class="cuenta">${d.notasHoy.total}</span> en total · ${d.notasHoy.propias} propias · ${d.notasHoy.automaticas} automáticas</p></section>
<section class="caja"><h2>Último error de cada red</h2><table><tr><th>Red</th><th>Último error</th></tr>${errores}</table></section>
<p class="nota-chica">Esta pantalla sólo muestra: no tiene interruptores ni cambia nada.</p>`;
  return marco('Estado', cuerpo, { csrf, rol, activa: 'ajustes' });
}

// ------------------------------------------------------------------------------------------------------------ cargar una nota

const CASILLA = 'style="width:22px;height:22px"';

/** Lo que se pidió para las redes por defecto: sólo el sitio (3/12/2026). */
export const VALORES_REDES_VACIOS = Object.freeze({ modo: 'solo-web', lista: [], destinos: ['instagram', 'facebook', 'tiktok', 'youtube'], fotos: '1', voz: 'locutora', sinHistoria: false, repaso: false, menciones: '', ya: false });

/** El pedido de redes guardado en un borrador (`redes.pedidoPanel`) → los valores del bloque de redes del formulario. */
export function valoresDeRedes(p) {
  if (!p) return VALORES_REDES_VACIOS;
  return { modo: 'elegidas', lista: p.lista, destinos: Array.isArray(p.destinos) && p.destinos.length ? p.destinos : VALORES_REDES_VACIOS.destinos, fotos: String(p.fotos ?? 1), voz: p.voz ?? 'locutora', sinHistoria: p.sinHistoria === true, repaso: p.repaso === true, menciones: p.menciones ?? '', ya: p.ya === true };
}

const NOMBRES_DE_FORMATO = { posteo: 'posteo', historia: 'historia', reel: 'reel' };
/** Lo que se pidió para las redes, en una frase para personas (vista previa y cuadro de confirmación de «Publicar»). */
export function resumenDelPedido(p) {
  const conVideo = p.lista.includes('reel') || p.lista.includes('historia');
  const dest = (p.destinos ?? []).map((d) => (DESTINOS_DEL_REEL.find(([c]) => c === d) ?? [d, d])[1]);
  const partes = [p.lista.map((c) => NOMBRES_DE_FORMATO[c] ?? c).join(', ')];
  if (conVideo && dest.length) partes.push(`en ${dest.join(', ')}`);
  if (conVideo) partes.push(`${Number(p.fotos) || 1} foto${(Number(p.fotos) || 1) === 1 ? '' : 's'}`);
  if (conVideo) partes.push(`voz: ${NOMBRE_DE_VOZ[p.voz] ?? NOMBRE_DE_VOZ.locutora}`);
  if (p.sinHistoria) partes.push('sin historia');
  if (p.repaso) partes.push('al próximo repaso');
  if (p.ya) partes.push('que salga ya');
  return partes.join(' · ');
}

/**
 * El bloque de redes de «Cargar una nota» y «Seguir editando» (3/12/2026): «Sólo el sitio» por defecto. Lo elegido se guarda en el borrador y se aplica al tocar «Publicar», con las mismas reglas de
 * «Redes» y «Que salga en reel» de la nota (panel.mjs, aplicarPedidoDeRedes). `r`: valores (VALORES_REDES_VACIOS).
 */
function redesBloque(r) {
  const elegidas = r.modo === 'elegidas';
  const casilla = (nombre, valor, etiqueta, marcada) => `<label class="sala"><input type="checkbox" name="${nombre}" value="${esc(valor)}"${marcada ? ' checked' : ''} ${CASILLA}> ${etiqueta}</label>`;
  return `<details class="caja" id="redes"${elegidas ? ' open' : ''}><summary>Redes: qué sale cuando publiques</summary>
<label class="sala"><input type="radio" name="redes_modo" value="solo-web"${elegidas ? '' : ' checked'} ${CASILLA}> Sólo el sitio (no sale a las redes)</label>
<label class="sala"><input type="radio" name="redes_modo" value="elegidas"${elegidas ? ' checked' : ''} ${CASILLA}> Que salga en las redes que elijo acá abajo</label>
<p><strong>Formato</strong></p>
${[['posteo', 'Posteo'], ['historia', 'Historia'], ['reel', 'Reel']].map(([c, t]) => casilla('lista', c, esc(t), r.lista.includes(c))).join('\n')}
<p><strong>¿Dónde sale el reel o la historia?</strong></p>
${DESTINOS_DEL_REEL.map(([c, t]) => casilla('destinos', c, esc(t), r.destinos.includes(c))).join('\n')}
<label for="reel-fotos-nota">Fotos del reel y la historia (las primeras de las que subas)</label><select id="reel-fotos-nota" name="reel_fotos">${opciones([['1', '1 foto'], ['2', '2 fotos'], ['3', '3 fotos'], ['4', '4 fotos'], ['5', '5 fotos']], String(r.fotos))}</select>
<p><strong>¿Con qué voz habla? (reel e historia)</strong></p>
${[['locutora', 'La locutora de siempre'], ['locutor', 'El locutor (voz de hombre)'], ['mia', 'La voz de Hernán (clonada)']].map(([v, t]) => `<label class="sala"><input type="radio" name="voz" value="${v}"${r.voz === v ? ' checked' : ''} ${CASILLA}> ${esc(t)}</label>`).join('\n')}
${casilla('sin_historia', 'si', 'Sin historia: con el reel solo, no sale la historia de Instagram y Facebook', r.sinHistoria)}
${casilla('repaso', 'si', 'Sumarla al próximo repaso en video (10, 15 o 21 h)', r.repaso)}
<label for="menciones-nota">Cuentas que se nombran (@fulano @otra)</label><input type="text" id="menciones-nota" name="menciones" value="${esc(r.menciones)}" maxlength="400">
${casillaYa(r.ya)}
<p class="nota-chica">Nada sale mientras sea borrador: se pide recién cuando tocás «Publicar». El reel y la historia necesitan al menos una foto de las que subas. Con la voz de Hernán la máquina no arma el video.</p></details>`;
}

/** El formulario de una nota (nueva o un borrador). `valores`: lo escrito. `borrador`: { id, fotos } si se está editando uno. */
function formulario({ csrf, accion, valores, borrador = null }) {
  const v = valores;
  const campos = `<input type="hidden" name="csrf" value="${esc(csrf)}">
<label for="titulo">Título (entero, sin «…» al final)</label><input type="text" id="titulo" name="titulo" value="${esc(v.titulo)}" maxlength="300" required>
<label for="bajada">Bajada</label><textarea class="bajada" id="bajada" name="bajada" maxlength="600" required>${esc(v.bajada)}</textarea>
<label for="en-dos-lineas">En dos líneas (opcional)</label><textarea class="bajada" id="en-dos-lineas" name="en_dos_lineas" maxlength="400">${esc(v.enDosLineas ?? '')}</textarea>
<p class="nota-chica">Resumen que aparece en el cuadro "En dos líneas" de la nota y en el texto de Facebook. Si lo dejás vacío se usa la bajada.</p>
<label for="seccion-nota">Sección</label><select id="seccion-nota" name="seccion">${opciones(SECCIONES.map((s) => [s.nombre, s.nombre]), v.seccion)}</select>
<label for="cuerpo">Cuerpo <span class="nota-chica">(al menos 3 párrafos; dejá una línea en blanco entre uno y otro)</span></label><textarea id="cuerpo" name="cuerpo" maxlength="40000" required>${esc(v.cuerpo)}</textarea>
<label for="firma">Firma</label><input type="text" id="firma" name="firma" value="${esc(v.firma)}" maxlength="80" required>
<label for="fuente_medio">Fuente (opcional): medio</label><input type="text" id="fuente_medio" name="fuente_medio" value="${esc(v.fuenteMedio)}" maxlength="80">
<label for="fuente_url">Fuente (opcional): enlace</label><input type="text" id="fuente_url" name="fuente_url" value="${esc(v.fuenteUrl)}" maxlength="500" inputmode="url" placeholder="https://…">
<label for="video">Video de YouTube propio (opcional): pegá la dirección</label><input type="text" id="video" name="video" value="${esc(v.video)}" maxlength="200" inputmode="url">
<label for="video_titulo">Título del video (opcional)</label><input type="text" id="video_titulo" name="video_titulo" value="${esc(v.videoTitulo)}" maxlength="120">
<p class="nota-chica">Sólo videos del canal de Radar o de Se hace. Se guarda nada más que el código del video; sale después del primer párrafo.</p>
${datosBloque(v)}
${graficoBloque(v)}
${redesBloque(v.redes ?? VALORES_REDES_VACIOS)}
<label class="sala"><input type="checkbox" name="pide_criterio" value="si"${v.pideCriterio ? ' checked' : ''} ${CASILLA}> Pasarla por el criterio de Radar (IA)</label>
<p class="nota-chica">Esta casilla todavía no llama a la IA: sólo queda anotada. Si querés que la IA arme la nota con tu criterio y la verifique, usá «Nota con IA» (arriba).</p>`;
  const fotos = borrador ? '' : `${campoDeFotos('fotos-nuevas', 'Fotos (opcional; JPG, PNG o WEBP, hasta 10, de 8 MB cada una; la primera es la de portada)')}
<label for="credito-fotos">Crédito de las fotos</label><input type="text" id="credito-fotos" name="credito" value="Radar Balcarce" maxlength="200">`;
  const enctype = borrador ? '' : ' enctype="multipart/form-data"';
  return `<form method="post" action="${accion}"${enctype}>${campos}${fotos}
<button type="submit">${borrador ? 'Guardar los cambios' : 'Guardar como borrador y ver la vista previa'}</button>
<p class="nota-chica">Se guarda como borrador: no se ve en el sitio, ni en el mapa del sitio, ni sale a las redes hasta que toques «Publicar».</p></form>`;
}

export const VALORES_VACIOS = Object.freeze({ titulo: '', bajada: '', enDosLineas: '', redes: VALORES_REDES_VACIOS, seccion: 'Balcarce', cuerpo: '', firma: 'Hernán Accomo', fuenteMedio: '', fuenteUrl: '', video: '', videoTitulo: '', pideCriterio: false, datoQue: '', datoQuien: '', datoDonde: '', datoCuando: '', faltaSaber: '', graficoTipo: 'barras', graficoTitulo: '', graficoUnidad: '', graficoFuente: '', graficoFilas: '' });

/** GET /panel/pedir (y el mismo formulario con error): nota nueva. `borradores`: los que quedaron a medias. */
export function paginaPedir({ csrf, rol = 'dueno', valores = VALORES_VACIOS, error = null, ok = null, borradores = [] }) {
  const aMedias = borradores.length
    ? `<section class="caja"><h2>Borradores a medias</h2><ul class="lista">${borradores.map((b) => `<li><a class="fila" href="/panel/borrador/${encodeURIComponent(b.id)}"><span><span class="titulo">${esc(b.titulo || '(sin título)')}</span><span class="datos">${esc(b.seccion || '')} · ${esc(fechaCorta(b.creada))}</span></span></a></li>`).join('')}</ul></section>`
    : '';
  const cuerpo = `<h1>Cargar una nota</h1>
${aviso(ok, error)}
${aMedias}
<section class="caja">${formulario({ csrf, accion: '/panel/pedir', valores })}</section>`;
  return marco('Cargar una nota', cuerpo, { csrf, rol, activa: 'pedir' });
}

/** La vista previa de un borrador, con los botones Publicar, Seguir editando y Descartar. `b`: borradorParaVer. */
export function paginaBorrador({ b, csrf, rol = 'dueno', ok = null, error = null, graficoActivo = false }) {
  const base = `/panel/borrador/${encodeURIComponent(b.id)}`;
  const oculto = `<input type="hidden" name="csrf" value="${esc(csrf)}">`;
  const portada = fotoMostrable(b.fotos[0]?.url);
  const video = b.video ? `<p class="nota-chica">🎬 Video de YouTube (${esc(b.video)}): se verá después del primer párrafo.${b.videoTitulo ? ` Título: ${esc(b.videoTitulo)}.` : ''}</p>` : '';
  const fuente = b.fuenteMedio || b.fuenteUrl ? `<p class="nota-chica">Fuente: ${esc(b.fuenteMedio || '')}${b.fuenteUrl ? ` · ${esc(b.fuenteUrl)}` : ''}</p>` : '';
  // El gráfico propio, con la misma vista del sitio (sin botones), después del segundo párrafo como en la nota.
  const graf = b.grafico ? graficoHtml(b.grafico, { seccion: b.seccion, acciones: false }) : '';
  const aGraf = Math.min(2, b.parrafos.length) - 1;
  const avisoGraf = b.grafico && !graficoActivo ? '<p class="nota-chica">El gráfico está guardado, pero el sitio todavía no los dibuja (el interruptor NOTAS_CON_GRAFICO está apagado): al publicar, la nota se ve sin él hasta que se prenda.</p>' : '';
  const vista = `<article class="vista-previa vista"><p>${badge('borrador')} <span class="nota-chica">${esc(b.seccion)} · ${esc(b.firma)}</span></p>
${portada ? `<img src="${esc(portada)}" alt="" style="margin:10px 0;border-radius:8px">` : ''}
<h2>${esc(b.titulo)}</h2>
<p class="baj">${esc(b.bajada)}</p>
${b.parrafos.map((p, i) => `<p>${esc(p)}</p>${i === 0 ? video : ''}${i === aGraf ? graf : ''}`).join('\n')}
${avisoGraf}
${b.parrafos.length ? '' : video}
${fuente}
${b.fotos.length > 1 ? `<p class="nota-chica">Más fotos: ${b.fotos.length - 1}.</p>` : ''}
</article>`;
  // El enlace privado (v3/sitio/REGLAS.md § 14): la nota con su formato real en una dirección con código largo, para pasársela a alguien antes de publicar. No sale en el sitio, el mapa, las redes ni Google.
  const enlace = enlaceDeBorrador(b, BASE);
  const compartir = `<section class="caja"><h2>Pasársela a alguien (enlace privado)</h2>${enlace
    ? `<p>Quien tenga este enlace ve la nota con su formato real, sin que esté publicada. Nadie más la ve: no está en la portada, ni en el mapa, ni en Google.</p>
<p><input type="text" readonly value="${esc(enlace)}" onclick="this.select()" aria-label="Enlace privado" style="width:100%"></p>
<form method="post" action="${base}/dejar-de-compartir" onsubmit="return confirm('¿Apagar el enlace? El que ya mandaste deja de funcionar.')">${oculto}<button class="peligro" type="submit">Apagar el enlace</button></form>`
    : `<p>Todavía no tiene enlace. Al crearlo, la nota se puede ver con su formato real desde una dirección con un código larguísimo que nadie puede adivinar; no se publica nada.</p>
<form method="post" action="${base}/compartir">${oculto}<button type="submit">Crear el enlace privado</button></form>`}</section>`;
  // Qué va a salir a las redes al publicar y con qué voz (sólo si la nota vino con un pedido de redes, p. ej. cargada desde un archivo): se dice antes del OK.
  const lista = Array.isArray(b.redes?.lista) ? b.redes.lista : [];
  const voz = vozDeLaNota(b.redes);
  const pedidoRedes = b.pedidoRedes;
  const salidaARedes = !lista.length && pedidoRedes
    ? `<section class="caja"><h2>Qué sale a las redes al publicar</h2><p>${esc(resumenDelPedido(pedidoRedes))}.</p><p class="nota-chica">Se pide recién cuando tocás «Publicar»; mientras sea borrador no sale nada. Lo cambiás en «Seguir editando».</p></section>`
    : lista.length
    ? `<section class="caja"><h2>Qué sale a las redes al publicar</h2><p>${esc(lista.join(', '))}${lista.some((c) => c === 'historia' || c === 'reel') ? `. Voz: <strong>${esc(voz ? NOMBRE_DE_VOZ[voz] : 'ninguna válida (no sale video)')}</strong>${voz === 'mia' ? ' (la máquina no arma ese video: hay que publicarlo a mano con tu audio)' : ''}.` : ''}</p></section>`
    : '';
  const confirmacion = `¿Publicar la nota? Se va a ver en el sitio.${!lista.length && pedidoRedes ? ' Y sale a las redes: ' + resumenDelPedido(pedidoRedes) : ''}${lista.length ? ' Y sale a las redes: ' + lista.join(', ') + (lista.some((c) => c === 'historia' || c === 'reel') ? ' (voz: ' + (voz ? NOMBRE_DE_VOZ[voz] : 'inválida') + ')' : '') : ''}`;
  const marcadas = b.crudo?.verificacion?.marcadas ?? [];
  const bloqueada = marcadas.length > 0 && !b.crudo?.aceptada;
  const rojo = marcadas.length
    ? `<div class="error" role="alert" style="font-weight:400"><strong>${b.crudo.verificacion.noCorrio ? 'La verificación no pudo correr.' : 'La verificación marcó oraciones que ninguna parte de tu material respalda, y se sacaron del texto:'}</strong><ul>${marcadas.map((m) => `<li>${esc(m)}</li>`).join('')}</ul><p>${bloqueada ? 'No se puede publicar hasta que edites la nota y la guardes, o la aceptes a propósito al publicar.' : 'Ya la revisaste.'}</p></div>`
    : '';
  const graficoSin = b.crudo?.verificacion?.graficoDescartado ? `<p class="nota-chica">La IA propuso un gráfico pero se descartó (una cifra no estaba tal cual en tu material: ${esc(b.crudo.verificacion.graficoDescartado)}). Podés cargarlo a mano en «Seguir editando».</p>` : '';
  const f = b.ficha;
  const filasFicha = [['Qué', f.que], ['Quién', f.quien], ['Dónde', f.donde], ['Cuándo', f.cuando]].filter(([, x]) => x);
  const ficha = b.crudo ? `<details class="caja"><summary>Lo que armó la IA (ficha)</summary>${b.enDosLineas ? `<p><strong>En dos líneas:</strong> ${esc(b.enDosLineas)}</p>` : ''}${filasFicha.map(([k, x]) => `<p><strong>${k}:</strong> ${esc(x)}</p>`).join('')}${f.numeros.length ? `<p><strong>Números:</strong> ${f.numeros.map((n) => esc([n?.valor, n?.unidad, n?.que].filter(Boolean).join(' '))).join(' · ')}</p>` : ''}${f.faltaSaber.length ? `<p><strong>Falta saber:</strong> ${f.faltaSaber.map((x) => esc(x)).join(' · ')}</p>` : ''}${b.crudo.reel ? `<p><strong>Reel pedido:</strong> ${esc(b.crudo.reel.destinos.join(', '))}, con ${esc(String(b.crudo.reel.fotos))} foto(s)${b.crudo.reel.sinHistoria ? ', sin historia' : ''}; se anota al publicar.</p>` : ''}${b.crudo.seccionPorIA ? '<p class="nota-chica">La sección la eligió la IA: cambiala en «Seguir editando» si no va ahí.</p>' : ''}</details>` : '';
  const criterio = b.pideCriterio ? '<p class="error" role="status" style="font-weight:400">Pidió pasar por el criterio de Radar (IA): todavía no lo hace la IA, la revisa la redacción antes de publicar.</p>' : '';
  const fotosActuales = b.fotos.length
    ? `<form method="post" action="${base}/fotos">${oculto}<input type="hidden" name="accion" value="guardar">
${b.fotos.map((f, i) => { const u = fotoMostrable(f.url); return `<div class="foto">${u ? `<img src="${esc(u)}" alt="" loading="lazy">` : ''}
<label class="chequeos" style="margin:0"><span><input type="radio" name="portada" value="${i}"${i === 0 ? ' checked' : ''}> De portada</span></label>
<label for="credito-${i}">Crédito</label><input type="text" id="credito-${i}" name="credito_${i}" value="${esc(f.credito)}" maxlength="200">
${casillaDePlaca(i, f.esPlaca)}
${selectorDeEncuadre(`encuadre_${i}`, f.encuadre)}
<label class="chequeos" style="margin:0"><span><input type="checkbox" name="borrar_${i}" value="si"> Sacar esta foto</span></label></div>`; }).join('\n')}
<button type="submit">Guardar las fotos</button></form>`
    : '<p>Sin fotos: sale con la placa de su sección.</p>';
  const fotos = `<details class="caja" id="fotos"${ok === 'fotos' || ok === 'subidas' || /^(foto|sin-fotos|muchas-fotos$|credito|sin-deposito)/.test(String(error ?? '')) ? ' open' : ''}><summary>Fotos</summary>${fotosActuales}
<form method="post" action="${base}/fotos" enctype="multipart/form-data" style="margin-top:14px">${oculto}<input type="hidden" name="accion" value="subir">
${campoDeFotos('nuevas', 'Sumar fotos (JPG, PNG o WEBP; la nota lleva hasta 10 en total, de 8 MB cada una)')}
<label for="credito-nuevas">Crédito de las fotos nuevas</label><input type="text" id="credito-nuevas" name="credito" value="Radar Balcarce" maxlength="200">
<button type="submit">Subir</button></form></details>`;
  const cuerpo = `<p><a href="/panel/pedir">← Cargar otra nota</a></p>
<h1>Vista previa</h1>
${aviso(ok, error)}
<p class="nota-chica">Así queda el texto. Todavía es un borrador: no se ve en el sitio ni sale a las redes.</p>
${rojo}${graficoSin}
${criterio}
${vista}
${ficha}
${compartir}
${salidaARedes}
<section class="caja"><div class="rapidas">
<form method="post" action="${base}/publicar" onsubmit="return confirm(${JSON.stringify(confirmacion).replace(/"/g, '&quot;')})">${oculto}${bloqueada ? '<label class="sala"><input type="checkbox" name="acepto" value="si" style="width:22px;height:22px"> Lo revisé y la quiero publicar así</label>' : ''}<button type="submit">Publicar</button></form>
<a class="boton claro" href="${base}/editar">Seguir editando</a>
<form method="post" action="${base}/descartar" onsubmit="return confirm('¿Descartar el borrador? Deja de aparecer en el panel.')">${oculto}<button class="peligro" type="submit">Descartar</button></form>
</div><p class="nota-chica">Publicada, queda como una nota propia: firma «${esc(b.firma)}», origen redacción, y ${b.crudo?.reel ? `con el reel que pediste${b.crudo.reel.sinHistoria ? ' (sin historia)' : ''}` : lista.length || pedidoRedes ? 'con lo que dice «Qué sale a las redes al publicar»' : 'sin salir a las redes hasta que pidas un reel desde la nota'}.</p></section>
${fotos}`;
  return marco('Vista previa', cuerpo, { csrf, rol, activa: 'pedir' });
}

/** Seguir editando un borrador: el mismo formulario, con lo ya escrito. */
export function paginaEditarBorrador({ b, valores = null, csrf, rol = 'dueno', error = null }) {
  const v = valores ?? { titulo: b.titulo, bajada: b.bajada, enDosLineas: b.enDosLineas && b.enDosLineas !== b.bajada ? b.enDosLineas : '', redes: valoresDeRedes(b.pedidoRedes), seccion: b.seccion, cuerpo: b.parrafos.join('\n\n'), firma: b.firma, fuenteMedio: b.fuenteMedio, fuenteUrl: b.fuenteUrl, video: b.video, videoTitulo: b.videoTitulo, pideCriterio: b.pideCriterio, ...b.datosValores, ...valoresDeGrafico(b.grafico) };
  const cuerpo = `<p><a href="/panel/borrador/${encodeURIComponent(b.id)}">← Volver a la vista previa</a></p>
<h1>Seguir editando</h1>
${aviso(null, error)}
<section class="caja">${formulario({ csrf, accion: `/panel/borrador/${encodeURIComponent(b.id)}/editar`, valores: v, borrador: b })}</section>
<p class="nota-chica">Las fotos se cambian desde la vista previa («Fotos»).</p>`;
  return marco('Seguir editando', cuerpo, { csrf, rol, activa: 'pedir' });
}

// ------------------------------------------------------------------------------------------------------------ nota desde el material crudo

const MOTIVOS_DE_FRENO = { menor: 'identifica a un menor', victima: 'identifica a una víctima', sepelios: 'es una lista de sepelios', 'sin-material': 'el material no alcanza para una nota que se sostenga', extranjero: 'pasó afuera y no toca a la Argentina', verificacion: 'la verificación sacó casi todo el texto: lo que pegaste no respalda lo que armó la IA', otro: 'tiene un freno legal o editorial' };

export const VALORES_CRUDO_VACIOS = Object.freeze({ crudo: '', seccion: 'ia', firma: 'Hernán Accomo', origen: '', fuenteUrl: '', credito: 'Radar Balcarce', reel: false, destinos: ['instagram', 'facebook', 'tiktok', 'youtube'], reelFotos: 1, sinHistoria: false, bienvenida: false });

/** GET /panel/crudo: un campo grande para pegar todo el material, las fotos y un botón. Termina siempre en un borrador (nunca publica). */
export function paginaCrudo({ csrf, rol = 'dueno', valores = VALORES_CRUDO_VACIOS, error = null, motivo = null }) {
  const v = { ...VALORES_CRUDO_VACIOS, ...valores };
  const freno = error === 'no-publicar'
    ? `<p class="error" role="alert">La IA no armó la nota: ${esc(MOTIVOS_DE_FRENO[String(motivo)] ?? 'tiene un freno legal o editorial')}. Nada se guardó ni se publicó. Lo que pegaste sigue acá abajo.</p>`
    : aviso(null, error);
  const casilla = (nombre, valor, etiqueta, marcada) => `<label class="sala"><input type="checkbox" name="${nombre}" value="${esc(valor)}"${marcada ? ' checked' : ''} ${CASILLA}> ${etiqueta}</label>`;
  const cuerpo = `<h1>Nota con IA</h1>
${freno}
<p class="nota-chica">Pegá todo lo que tengas del tema (gacetilla, notas sueltas, audio pasado a texto, datos) y sumá las fotos. La IA arma la nota con el criterio de Radar y la verifica contra lo que pegaste. Queda como <strong>borrador</strong>: la ves, la editás y recién ahí la publicás.</p>
<form method="post" action="/panel/crudo" enctype="multipart/form-data" class="caja" onsubmit="if(this.dataset.enviado){return false}this.dataset.enviado='1';this.classList.add('trabajando')">
<input type="hidden" name="csrf" value="${esc(csrf)}">
<label for="crudo">Todo el material <span class="nota-chica">(entre 200 y 16.000 letras)</span></label>
<textarea id="crudo" name="crudo" maxlength="16000" required style="min-height:340px">${esc(v.crudo)}</textarea>
${campoDeFotos('fotos-crudo', 'Fotos (opcional; JPG, PNG o WEBP, hasta 10, de 8 MB cada una; la primera es la de portada)')}
<details class="caja"${v.bienvenida ? ' open' : ''}><summary>Bienvenida de un comercio (opcional)</summary>
${casilla('bienvenida', 'si', 'Es la bienvenida de un comercio', v.bienvenida)}
<p class="nota-chica">Nota de redacción firmada por vos, sin rótulo de publicidad, siempre en Balcarce: sólo con lo que el comercio dijo (lo suyo va entre comillas y atribuido), sin promesas de precios ni «el mejor», y al final dónde encontrarlos si dieron dirección, horarios y redes. Ignora la sección que elijas abajo. Pegá acá lo que contestó el comercio (audios pasados a texto o escritos). Las preguntas que hay que hacerle:</p>
<ol class="nota-chica">${PREGUNTAS_BIENVENIDA.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
<p class="nota-chica">También pedile el logo y 5 a 10 fotos horizontales (sin chicos). Y si te resulta más cómodo, reenviale todo al bot de Telegram empezando el mensaje con «bienvenida» y decí «armala».</p></details>
<label for="credito-crudo">Crédito de las fotos</label><input type="text" id="credito-crudo" name="credito" value="${esc(v.credito)}" maxlength="200">
<label for="seccion-crudo">Sección</label><select id="seccion-crudo" name="seccion">${opciones([['ia', 'Que decida la IA'], ...SECCIONES.map((s) => [s.nombre, s.nombre])], v.seccion)}</select>
<label for="firma-crudo">Firma</label><input type="text" id="firma-crudo" name="firma" value="${esc(v.firma)}" maxlength="80" required>
<details class="caja" style="margin-top:12px"><summary>De dónde sale el material (opcional)</summary>
<label for="origen-crudo">Quién lo dio (por ejemplo «Municipalidad de Balcarce»)</label><input type="text" id="origen-crudo" name="origen" value="${esc(v.origen)}" maxlength="80">
<label for="fuente-crudo">Enlace (https://…)</label><input type="text" id="fuente-crudo" name="fuente_url" value="${esc(v.fuenteUrl)}" maxlength="500" inputmode="url">
<p class="nota-chica">Si lo completás, sale en «Fuentes» de la nota y como fuente del gráfico. Si no, la nota no lleva fuentes.</p></details>
<details class="caja"${v.reel ? ' open' : ''}><summary>Que salga en reel (opcional)</summary>
${casilla('reel', 'si', 'Pedir un reel cuando publique la nota', v.reel)}
${DESTINOS_DEL_REEL.map(([c, t]) => casilla('destinos', c, esc(t), v.destinos.includes(c))).join('\n')}
<label for="reel-fotos">Fotos del reel (las primeras de las que subas)</label><select id="reel-fotos" name="reel_fotos">${opciones([['1', '1 foto'], ['2', '2 fotos'], ['3', '3 fotos'], ['4', '4 fotos'], ['5', '5 fotos']], String(v.reelFotos))}</select>
${casilla('sin_historia', 'si', 'Sin historia: sólo el reel (no sale la historia de Instagram y Facebook)', v.sinHistoria)}
<p class="nota-chica">El reel se pide recién cuando publiques la nota, y necesita al menos una foto.</p></details>
<button type="submit">Que la IA arme la nota</button>
<p class="nota-chica">Tarda hasta un minuto: tocá el botón una sola vez (un segundo toque no hace nada). Hace dos pedidos a la IA (escribir y verificar) y cuenta para el gasto del mes. No publica nada.</p>
</form>`;
  return marco('Nota con IA', cuerpo, { csrf, rol, activa: 'crudo' });
}
