// «Cargar una nota» desde el panel (etapa 4 del plan, versión SIN IA): título, bajada, sección, cuerpo, firma, fuente, video propio de YouTube y fotos.
// La nota se guarda como BORRADOR (`notas.estado = 'borrador'`, origen `redaccion`): el sitio sólo lista, sirve y mapea notas `publicada` (db/consultas.mjs), así que un borrador no se ve
// ni entra al mapa ni a las redes (sin historia en el núcleo, ninguna vuelta lo pasa a publicada; las redes sólo leen propias ya publicadas). «Publicar» la deja igual que una nota propia
// cargada a mano (v3/nucleo/notas-manuales/cargar.mjs): origen `redaccion`, redes `solo-web` hasta que se pida un reel. «Descartar» la marca `descartada` (no se borra nada).
// «Gráfico propio» (19/11, opcional, sin IA): título, tipo, unidad, fuente y de 3 a 8 filas «etiqueta: valor» escritas a mano; se guarda en `ficha.grafico` (la misma forma que usa el núcleo, v3/nucleo/redactar/grafico.mjs)
// y el sitio lo dibuja con vistas/grafico-nota.mjs si NOTAS_CON_GRAFICO = "si".
// «Pasarla por el criterio de Radar (IA)» NO llama a ninguna IA: sólo guarda `ficha.pideCriterio` (pendiente; por ahora la revisa la redacción).
import { SECCIONES, slugDe, jsonONull, parrafosDe } from './util.mjs';
import { normalizarGrafico, parsearFilas } from '../nucleo/redactar/grafico.mjs';
import { numeroAR } from './vistas/grafico-nota.mjs';
import { ENCUADRES, encuadreDe } from './vistas/panel.mjs';

export const POR_DEFECTO_FIRMA = 'Hernán Accomo';
export const MIN_PARRAFOS = 3;
const NOMBRES_DE_SECCION = SECCIONES.map((s) => s.nombre);
const ID_DE_VIDEO = /^[A-Za-z0-9_-]{11}$/;
const limpio = (v) => String(v ?? '').replace(/\r\n?/g, '\n');
const unaLinea = (v) => limpio(v).replace(/\s+/g, ' ').trim();
const parrafosDelFormulario = (t) => limpio(t).split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);

/** El id de 11 caracteres de un video de YouTube a partir de lo que se pegó (dirección completa, corta, de shorts, de embed, o el id solo). null si no es de YouTube. */
export function idDeVideoDe(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  if (ID_DE_VIDEO.test(t)) return t;
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(t) ? t : `https://${t}`); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const m = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(u.pathname);
    id = m ? m[1] : u.pathname === '/watch' ? u.searchParams.get('v') : null;
  }
  return id && ID_DE_VIDEO.test(id) ? id : null;
}

/** 7 letras y números al azar (el mismo formato de id de las notas propias). */
export function idNuevo() {
  const bytes = new Uint8Array(7);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => (b % 36).toString(36)).join('');
}

/** El corte del titular para la dirección (igual que cargar.mjs y el bot: hasta 70 letras, sin cortar una palabra). */
function slugDeNota(titulo) {
  const slug = slugDe(titulo);
  return slug || 'nota';
}

/**
 * Lo que dice el formulario → { datos } o { error } (código de texto fijo). `valores` siempre vuelve para dibujar el formulario de nuevo sin perder lo escrito.
 * Reglas: título entero (3 a 300, nunca termina en «…» ni en puntos suspensivos), bajada (1 a 600), sección de las 14, al menos 3 párrafos, firma (1 a 80), fuente con https, video de YouTube.
 */
/** El largo máximo del resumen «En dos líneas» (3/12/2026). Vacío = se usa la bajada. */
export const MAX_DOS_LINEAS = 400;

/** Lo que dice el formulario en los campos que comparten «Cargar una nota» y la edición de una nota publicada (3/12/2026): firma, fuente, video de YouTube y gráfico propio. */
export function leerComplementos(form) {
  return {
    firma: unaLinea(form.get('firma')) || POR_DEFECTO_FIRMA, fuenteMedio: unaLinea(form.get('fuente_medio')), fuenteUrl: String(form.get('fuente_url') ?? '').trim(),
    video: String(form.get('video') ?? '').trim(), videoTitulo: unaLinea(form.get('video_titulo')),
    graficoTipo: String(form.get('grafico_tipo') ?? 'barras'), graficoTitulo: unaLinea(form.get('grafico_titulo')), graficoUnidad: unaLinea(form.get('grafico_unidad')),
    graficoFuente: unaLinea(form.get('grafico_fuente')), graficoFilas: limpio(form.get('grafico_filas')).slice(0, 2000),
  };
}

/**
 * Las reglas de esos campos (las mismas para el borrador y para la nota publicada): firma de 1 a 80, fuente con https, video de YouTube, gráfico completo o vacío.
 * `v`: lo que devuelve leerComplementos. `titulo`: el de la nota (el video lo usa si no se le puso uno). Devuelve { error } (código de texto fijo) o { datos: { firma, fuentes, video, grafico } }.
 */
export function revisarComplementos(v, titulo) {
  if (v.firma.length > 80) return { error: 'firma' };
  if (v.fuenteMedio.length > 80) return { error: 'fuente-medio' };
  let fuente = null;
  if (v.fuenteUrl) {
    let u = null;
    try { u = new URL(v.fuenteUrl); } catch { u = null; }
    if (!u || u.protocol !== 'https:' || v.fuenteUrl.length > 500 || /\s/.test(v.fuenteUrl)) return { error: 'fuente-enlace' };
    fuente = { medio: v.fuenteMedio || u.hostname.replace(/^www\./, ''), url: u.toString() };
  } else if (v.fuenteMedio) fuente = { medio: v.fuenteMedio };
  let video = null;
  if (v.video) {
    const id = idDeVideoDe(v.video);
    if (!id) return { error: 'video' };
    video = { youtube: id, titulo: (v.videoTitulo || titulo).slice(0, 120) };
  }
  // Gráfico propio: todo vacío = sin gráfico; si se escribió algo, tiene que estar completo y bien (si no, no se guarda nada y se avisa).
  let grafico = null;
  if (v.graficoTitulo || v.graficoUnidad || v.graficoFuente || v.graficoFilas.trim()) {
    const filas = parsearFilas(v.graficoFilas);
    if (!Array.isArray(filas)) return { error: 'grafico-fila' };
    const r = normalizarGrafico({ tipo: v.graficoTipo, titulo: v.graficoTitulo, unidad: v.graficoUnidad, fuente: v.graficoFuente, datos: filas });
    if (!r.grafico) return { error: r.motivo === 'pocas-filas' ? 'grafico-pocas-filas' : r.motivo === 'muchas-filas' ? 'grafico-muchas-filas' : 'grafico' };
    grafico = r.grafico;
  }
  return { datos: { firma: v.firma, fuentes: fuente ? [fuente] : [], video, grafico } };
}

export function validarNota(form, { minParrafos = MIN_PARRAFOS } = {}) {
  const v = {
    titulo: unaLinea(form.get('titulo')), bajada: unaLinea(form.get('bajada')), enDosLineas: unaLinea(form.get('en_dos_lineas')), seccion: String(form.get('seccion') ?? ''), cuerpo: limpio(form.get('cuerpo')),
    pideCriterio: String(form.get('pide_criterio') ?? '') === 'si', ...leerComplementos(form),
  };
  const error = (e) => ({ error: e, valores: v });
  if (v.titulo.length < 3 || v.titulo.length > 300) return error('titulo');
  if (/(…|\.{2,})\s*$/.test(v.titulo)) return error('titulo-puntos');
  if (!v.bajada) return error('bajada-vacia');
  if (v.bajada.length > 600) return error('bajada');
  if (v.enDosLineas.length > MAX_DOS_LINEAS) return error('dos-lineas');
  if (!NOMBRES_DE_SECCION.includes(v.seccion)) return error('seccion');
  if (v.cuerpo.length > 40000) return error('cuerpo');
  const parrafos = parrafosDelFormulario(v.cuerpo);
  if (parrafos.length < minParrafos) return error('pocos-parrafos');
  const c = revisarComplementos(v, v.titulo);
  if (c.error) return error(c.error);
  const { firma, fuentes, video, grafico } = c.datos;
  return { datos: { titulo: v.titulo, bajada: v.bajada, enDosLineas: form.get('en_dos_lineas') === null ? null : v.enDosLineas, seccion: v.seccion, parrafos, firma, fuentes, video, pideCriterio: v.pideCriterio, grafico }, valores: v };
}

/** Cuántas fotos puede llevar el reel de una nota (hasta 5 desde el 25/11/2026, Hernán; lo mismo que v3/redes/piezas/variables.mjs NOTA_PROPIA.fotosMax). */
export const MAX_FOTOS_REEL = 5;

/**
 * Las fotos subidas en un formulario, cada una con su marca «Es flyer o placa» (27/11/2026): la casilla `placa` lleva el lugar de la foto (0, 1, 2…) en el orden en que se eligieron.
 * Devuelve [{ archivo, esPlaca }] sólo con los archivos de verdad (los vacíos se saltean).
 */
export function fotosDelFormulario(form) {
  const placas = new Set(form.getAll('placa').map(String).filter((x) => /^\d{1,2}$/.test(x)).map(Number));
  // El encuadre de cada foto (3/12/2026): un selector `encuadre` por foto, en el mismo orden; una que no se entiende queda en «centro» (lo de siempre).
  const encuadres = form.getAll('encuadre').map(String);
  return form.getAll('fotos').map((archivo, k) => ({ archivo, esPlaca: placas.has(k), encuadre: ENCUADRES.some(([c]) => c === encuadres[k]) ? encuadres[k] : 'centro' }))
    .filter(({ archivo: x }) => x && typeof x === 'object' && typeof x.arrayBuffer === 'function' && x.size > 0);
}

/** Una foto guardada como la muestra el panel: dirección, crédito, si es flyer o placa y su encuadre en el sitio. */
export const fotoParaElPanel = (x) => ({ url: x.url ?? x.copia ?? '', credito: x.credito ?? '', esPlaca: x.esPlaca === true, encuadre: encuadreDe(x) });

/**
 * Le pone a una foto su encuadre (3/12/2026): `centro` saca las marcas (lo de siempre), `arriba` o `abajo` guardan `foco` y `entera` guarda `entera: true`. Cualquier otro valor no cambia nada.
 * Devuelve la misma foto con la marca puesta (muta el objeto que le pasan).
 */
export function conEncuadre(foto, encuadre) {
  if (!ENCUADRES.some(([c]) => c === encuadre)) return foto;
  delete foto.foco;
  delete foto.entera;
  if (encuadre === 'arriba' || encuadre === 'abajo') foto.foco = encuadre;
  if (encuadre === 'entera') foto.entera = true;
  return foto;
}

const analizar = (s, def) => { const x = jsonONull(s); return x === null ? def : x; };
const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? { ...x } : {});

/** El borrador de una nota hecha en el panel (estado borrador y origen redacción), o null. */
export async function filaDeBorrador(env, id) {
  const f = await env.DB.prepare(`SELECT n.id, n.titulo, n.bajada, n.cuerpo, n.seccion, n.en_dos_lineas, n.estado, n.foto, n.ficha, n.fuentes, n.firma, n.creada, n.origen, n.slug, n.redes, s.slug AS s_slug, s.extra AS s_extra
    FROM notas n LEFT JOIN sitio_notas s ON s.id = n.id WHERE n.id = ? AND n.estado = 'borrador' AND n.origen = 'redaccion'`).bind(id).first();
  return f || null;
}

/** Los borradores a medio hacer (los últimos 10), del más nuevo al más viejo. */
export async function borradoresRecientes(env) {
  try {
    const r = await env.DB.prepare("SELECT id, titulo, seccion, creada FROM notas WHERE estado = 'borrador' AND origen = 'redaccion' ORDER BY creada DESC LIMIT 10").all();
    return r.results || [];
  } catch { return []; }
}

/** Los valores del bloque «Gráfico propio» del formulario a partir de un gráfico guardado. */
export function valoresDeGrafico(g) {
  if (!g) return { graficoTipo: 'barras', graficoTitulo: '', graficoUnidad: '', graficoFuente: '', graficoFilas: '' };
  return { graficoTipo: g.tipo, graficoTitulo: g.titulo, graficoUnidad: g.unidad, graficoFuente: g.fuente, graficoFilas: g.datos.map((d) => `${d.etiqueta}: ${numeroAR(d.valor)}`).join('\n') };
}

/** Lo que se pidió para las redes en el formulario de un borrador (`redes.pedidoPanel`, se aplica al publicar), o null. */
export function pedidoGuardado(crudo) {
  const p = objeto(analizar(crudo, {})).pedidoPanel;
  return p && typeof p === 'object' && !Array.isArray(p) && Array.isArray(p.lista) && p.lista.length ? p : null;
}

/** Un borrador como lo muestra el formulario y la vista previa. */
export function borradorParaVer(f) {
  const ficha = objeto(analizar(f.ficha, {}));
  const extra = objeto(analizar(f.s_extra, {}));
  const fuente = (Array.isArray(analizar(f.fuentes, [])) ? analizar(f.fuentes, []) : [])[0] ?? null;
  const fotos = analizar(f.foto, null);
  return {
    id: f.id, titulo: f.titulo || '', bajada: f.bajada || '', seccion: f.seccion || 'Balcarce', parrafos: parrafosDe(f.cuerpo), firma: f.firma || POR_DEFECTO_FIRMA,
    fuenteMedio: fuente?.medio ?? '', fuenteUrl: fuente?.url ?? '', video: extra.video?.youtube ?? '', videoTitulo: extra.video?.titulo ?? '',
    pideCriterio: ficha.pideCriterio === true,
    grafico: normalizarGrafico(ficha.grafico).grafico ?? null,
    fotos: (Array.isArray(fotos) ? fotos : fotos ? [fotos] : []).filter((x) => x && typeof x === 'object').map(fotoParaElPanel),
    carga: ficha.carga ?? null,
    codigo: typeof ficha.vista?.token === 'string' ? ficha.vista.token : null, // el código del enlace privado (/borrador/<id>/<código>), sólo se muestra en el panel
    redes: objeto(analizar(f.redes, {})),
    pedidoRedes: pedidoGuardado(f.redes),
    enDosLineas: f.en_dos_lineas || '',
    ficha: { que: ficha.que ?? '', quien: ficha.quien ?? '', donde: ficha.donde ?? '', cuando: ficha.cuando ?? '', numeros: Array.isArray(ficha.numeros) ? ficha.numeros : [], faltaSaber: Array.isArray(ficha.faltaSaber) ? ficha.faltaSaber : [] },
    crudo: ficha.crudo && typeof ficha.crudo === 'object' ? ficha.crudo : null,
  };
}

const COLUMNAS = 'id, historia_id, creada, titulo, bajada, cuerpo, seccion, en_dos_lineas, ficha, no_publicar, verificacion, foto, fuentes, fecha_hecho, firma, pedidos, estado, origen, slug, publicada_en, redes';

/** Guarda un borrador ya validado (lo comparten «Cargar una nota» y «Nota desde el material crudo»): la fila de notas (estado borrador, origen redacción) y la de sitio_notas. Devuelve el id. */
export async function insertarBorrador(env, { datos, ficha, dosLineas, verificacion, pedidos = 0, pedidoPanel = null }, { ahora }) {
  let id = idNuevo();
  for (let i = 0; i < 5 && await env.DB.prepare('SELECT 1 AS x FROM notas WHERE id = ?').bind(id).first(); i++) id = idNuevo();
  const cuando = ahora.toISOString();
  const slug = slugDeNota(datos.titulo);
  const redes = { eleccion: 'solo-web', lista: [], confirmada: true, elegida: cuando };
  // Lo que se pidió para las redes en el formulario se guarda acá y se aplica recién al publicar (lista vacía: mientras es borrador no sale nada).
  if (pedidoPanel) redes.pedidoPanel = pedidoPanel;
  await env.DB.prepare(`INSERT INTO notas (${COLUMNAS}) VALUES (${COLUMNAS.split(', ').map(() => '?').join(', ')})`).bind(
    id, `redaccion-${id}`, cuando, datos.titulo, datos.bajada, JSON.stringify(datos.parrafos), datos.seccion, dosLineas || datos.bajada, JSON.stringify(ficha), null,
    JSON.stringify(verificacion), null, JSON.stringify(datos.fuentes), cuando, datos.firma, pedidos,
    'borrador', 'redaccion', slug, null, JSON.stringify(redes),
  ).run();
  await env.DB.prepare('INSERT INTO sitio_notas (id, slug, publicada_en, origen, extra) VALUES (?, ?, ?, ?, ?)')
    .bind(id, slug, cuando, 'redaccion', datos.video ? JSON.stringify({ video: datos.video }) : null).run();
  return id;
}

/** Crea el borrador. Devuelve { id } (y `fotos` con el resultado de subirlas, si había) o { error, valores }. `subirFotos(fila, elegidas, credito)` la pone el panel (la misma subida de la ficha; `elegidas` = fotosDelFormulario). */
export async function crearBorrador(env, form, { por, ahora, subirFotos, pedidoRedes = null }) {
  const v = validarNota(form);
  if (v.error) return v;
  const { datos } = v;
  const ficha = { pideCriterio: datos.pideCriterio, carga: { por, cuando: ahora.toISOString() } };
  if (datos.grafico) ficha.grafico = datos.grafico;
  const id = await insertarBorrador(env, { datos, ficha, dosLineas: datos.enDosLineas || datos.bajada, verificacion: { oracionesQuitadas: [], reescrita: false, propia: true, panel: true }, pedidos: 0, pedidoPanel: pedidoRedes }, { ahora });
  let fotos = null;
  const elegidas = fotosDelFormulario(form);
  if (elegidas.length && subirFotos) {
    const fila = await filaDeBorrador(env, id);
    fotos = await subirFotos(fila, elegidas, unaLinea(form.get('credito')) || 'Radar Balcarce');
  }
  return { id, fotos };
}

/** Guarda lo que se cambió en el formulario de un borrador (texto, firma, fuente, video, casilla del criterio). Devuelve { ok } o { error, valores }. */
export async function guardarBorrador(env, f, form, { por, ahora, pedidoRedes }) {
  const ficha = objeto(analizar(f.ficha, {}));
  // Una nota armada por la IA puede tener menos de 3 párrafos (el mínimo de ella son 70 palabras): editarla no puede pedirle más que eso.
  const v = validarNota(form, { minParrafos: ficha.crudo ? 1 : MIN_PARRAFOS });
  if (v.error) return v;
  const { datos } = v;
  ficha.pideCriterio = datos.pideCriterio;
  // Editar y guardar es revisar: levanta el freno de «la verificación marcó algo» (la persona vio el texto y lo dejó como quiso).
  if (ficha.crudo?.verificacion?.marcadas?.length && !ficha.crudo.aceptada) ficha.crudo = { ...ficha.crudo, aceptada: { por, cuando: ahora.toISOString(), como: 'edicion' } };
  if (datos.grafico) ficha.grafico = datos.grafico; else delete ficha.grafico;
  ficha.editada = { por, cuando: ahora.toISOString() };
  // El slug (dirección) se fija a gusto mientras es borrador: sigue al título.
  const slug = slugDeNota(datos.titulo);
  await env.DB.prepare('UPDATE notas SET titulo = ?, bajada = ?, cuerpo = ?, seccion = ?, en_dos_lineas = ?, ficha = ?, fuentes = ?, firma = ?, slug = ? WHERE id = ? AND estado = ?')
    .bind(datos.titulo, datos.bajada, JSON.stringify(datos.parrafos), datos.seccion, datos.enDosLineas === null ? (!f.en_dos_lineas || f.en_dos_lineas === f.bajada ? datos.bajada : f.en_dos_lineas) : (datos.enDosLineas || datos.bajada), JSON.stringify(ficha), JSON.stringify(datos.fuentes), datos.firma, slug, f.id, 'borrador').run();
  const extra = objeto(analizar(f.s_extra, {}));
  if (datos.video) extra.video = datos.video; else delete extra.video;
  await env.DB.prepare('INSERT INTO sitio_notas (id, slug, publicada_en, origen, extra) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, extra = excluded.extra')
    .bind(f.id, slug, f.creada, 'redaccion', Object.keys(extra).length ? JSON.stringify(extra) : null).run();
  // Lo pedido para las redes (`pedidoRedes`: un pedido, o null = «Sólo el sitio»; sin el dato no se toca nada).
  if (pedidoRedes !== undefined) {
    const redes = objeto(analizar(f.redes, {}));
    if (pedidoRedes || 'pedidoPanel' in redes) {
      if (pedidoRedes) redes.pedidoPanel = pedidoRedes; else delete redes.pedidoPanel;
      await env.DB.prepare("UPDATE notas SET redes = ? WHERE id = ? AND estado = 'borrador'").bind(JSON.stringify(redes), f.id).run();
    }
  }
  return { ok: 'borrador-guardado' };
}

/** Publica un borrador: pasa a `publicada` con la hora de ahora (también en sitio_notas, que ordena el sitio) y las redes en `solo-web`. Devuelve { ok, purgar } o { error }. */
export async function publicarBorrador(env, f, { por, ahora, aceptado = false, aplicarRedes = null }) {
  const cuando = ahora.toISOString();
  const ficha = objeto(analizar(f.ficha, {}));
  // Una nota armada por la IA cuya verificación marcó algo no sale hasta que la persona la edite o la acepte a propósito (casilla del botón Publicar).
  const crudo = ficha.crudo && typeof ficha.crudo === 'object' ? { ...ficha.crudo } : null;
  if (crudo?.verificacion?.marcadas?.length && !crudo.aceptada) {
    if (!aceptado) return { error: 'verificacion-pendiente' };
    crudo.aceptada = { por, cuando, como: 'casilla' };
  }
  ficha.publicada = { por, cuando };
  let redes = { eleccion: 'solo-web', lista: [], confirmada: true, elegida: cuando };
  // Un borrador cargado con lo que Hernán quiere para las redes (v3/nucleo/notas-manuales/cargar.mjs: redes.lista y redes.voz) lo conserva al publicarse: el OK del botón es el de ese pedido, sin recargar la nota.
  const previa = objeto(analizar(f.redes, {}));
  if (Array.isArray(previa.lista) && previa.lista.length) redes = { ...previa, confirmada: true, elegida: cuando, ...(previa.forzada === true ? { forzada: true, pedida: cuando } : {}) };
  // «Que salga en reel» pedido en el formulario del material crudo: se aplica recién al publicar (lo mismo que guarda la pantalla del reel de la nota).
  if (crudo?.reel?.destinos?.length) {
    const fotos = analizar(f.foto, null);
    const lista = (Array.isArray(fotos) ? fotos : fotos ? [fotos] : []).filter((x) => x && typeof x === 'object');
    const usables = lista.map((x, i) => [i, String(x.url ?? '')]).filter(([, u]) => u.toLowerCase().startsWith('https://')).map(([i]) => i).slice(0, Math.min(MAX_FOTOS_REEL, Math.max(1, Number(crudo.reel.fotos) || 1)));
    // «Sin historia» (27/11/2026): sale el reel solo, sin la historia de Instagram y Facebook (v3/redes/piezas-carruseles.mjs, sinHistoriaPedida).
    if (usables.length) redes = { eleccion: 'elegidas', lista: ['reel'], confirmada: true, elegida: cuando, forzada: true, pedida: cuando, destinos: crudo.reel.destinos, fotos: usables, ...(crudo.reel.sinHistoria === true ? { sinHistoria: true } : {}) };
    else crudo.reel = { ...crudo.reel, sinFoto: true };
  }
  if (crudo) ficha.crudo = crudo;
  // Primero la fila de sitio_notas (la hora de orden), después el estado: si algo falla entre los dos pasos, la nota sigue siendo borrador y no se ve.
  const slug = f.slug || slugDeNota(f.titulo);
  await env.DB.prepare('INSERT INTO sitio_notas (id, slug, publicada_en, origen) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET publicada_en = excluded.publicada_en').bind(f.id, slug, cuando, 'redaccion').run();
  await env.DB.prepare("UPDATE notas SET estado = 'publicada', publicada_en = ?, fecha_hecho = ?, ficha = ?, redes = ? WHERE id = ? AND estado = 'borrador' AND origen = 'redaccion'")
    .bind(cuando, cuando, JSON.stringify(ficha), JSON.stringify(redes), f.id).run();
  // Lo que se pidió para las redes en el formulario (redes.pedidoPanel) se aplica ahora, con las mismas reglas que «Redes» y «Que salga en reel» de la nota (`aplicarRedes` la pone panel.mjs).
  // Si no se puede (por ejemplo, un reel sin foto), la nota queda publicada igual, sólo para el sitio, y se avisa el motivo.
  const pedido = pedidoGuardado(f.redes);
  const redesPedidas = pedido && typeof aplicarRedes === 'function' ? await aplicarRedes(pedido) : null;
  return { ok: 'publicada-nueva', slug, redes: redesPedidas };
}

/** El código largo del enlace privado: 32 bytes al azar en base64url (43 caracteres), imposible de adivinar. */
export function codigoNuevo() {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** La dirección completa del enlace privado de un borrador (/borrador/<id>/<código>), o null si no tiene. */
export const enlaceDeBorrador = (b, base) => (b.codigo ? `${base}/borrador/${encodeURIComponent(b.id)}/${b.codigo}` : null);

/** Crea el enlace privado del borrador (si ya tiene uno, lo deja: el que ya se mandó sigue valiendo). */
export async function compartirBorrador(env, f, { por, ahora }) {
  const ficha = objeto(analizar(f.ficha, {}));
  if (typeof ficha.vista?.token === 'string') return { ok: 'enlace-listo' };
  ficha.vista = { token: codigoNuevo(), creada: ahora.toISOString(), por };
  await env.DB.prepare("UPDATE notas SET ficha = ? WHERE id = ? AND estado = 'borrador' AND origen = 'redaccion'").bind(JSON.stringify(ficha), f.id).run();
  return { ok: 'enlace-creado' };
}

/** Apaga el enlace privado: el código se borra y ese enlace deja de andar (da 404). Se puede crear otro después, distinto. */
export async function dejarDeCompartirBorrador(env, f) {
  const ficha = objeto(analizar(f.ficha, {}));
  delete ficha.vista;
  await env.DB.prepare("UPDATE notas SET ficha = ? WHERE id = ? AND estado = 'borrador' AND origen = 'redaccion'").bind(JSON.stringify(ficha), f.id).run();
  return { ok: 'enlace-apagado' };
}

/** Descartar: queda `descartada` (no se ve ni en la lista del panel ni en el sitio); no se borra nada. */
export async function descartarBorrador(env, f) {
  await env.DB.prepare("UPDATE notas SET estado = 'descartada' WHERE id = ? AND estado = 'borrador' AND origen = 'redaccion'").bind(f.id).run();
  return { ok: 'descartada' };
}
