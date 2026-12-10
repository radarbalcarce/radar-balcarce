// La nota propia por Telegram (Radar 3.0, etapa E). Hernán manda texto, audios, fotos y/o un enlace; el bot lo junta, arma la nota con el perfil
// y la redacción, muestra la vista previa, la corrige las veces que haga falta, la guarda en D1 con su «ok» y pregunta qué hacer en redes.
//
// Todo lo que toca el mundo (Telegram, Gemini, D1, R2, el KV, el reloj) entra por `dep`, así las pruebas corren sin red:
//   dep = { chat, kv, db, fotos?, gemini, fetch, ahora(), enviar(texto, {botones?}), descargar(file_id) → {bytes, mime},
//           responderBoton(id, texto?), quitarBotones(message_id), iaHoy() → n, perfil, redaccion, sitio? }
//
// Estado (KV `ESTADO`):
//   mat:<ISO>:<message_id>   cada cosa que mandó (una clave por mensaje, para que dos mensajes que llegan a la vez no se pisen). 3 horas.
//   pedido                   {fase: 'vista'|'redes', …}: la nota esperando su «ok» (24 h) o la pregunta de las redes (1 hora, después «Sólo la web»).
// Las reglas, en palabras de persona, están en REGLAS.md.

import { validar, SECCIONES } from '../../nucleo/redactar/redactar.mjs';
import { textoDePagina } from '../../nucleo/leer/pagina.mjs';
import { marcaDeBienvenida, instruccionesSiBienvenida, SECCION_BIENVENIDA } from '../bienvenida-comercio.mjs';

export const VENTANA_MS = 10 * 60 * 1000; // lo que llega con menos de 10 minutos entre un mensaje y el siguiente es el mismo pedido
export const ULTIMO_MATERIAL_MS = 60 * 60 * 1000; // «armala» sobre algo de hace más de una hora no se arma solo
export const ESPERA_REDES_MS = 60 * 60 * 1000;
export const TOPE_PEDIDOS_IA = 20;
export const FIRMA = 'Hernán Accomo';
export const SITIO = 'https://radarbalcarce.com';
const TTL_MATERIAL = 3 * 3600;
const TTL_PEDIDO = 24 * 3600;
const MAX_AUDIOS = 8;
const MAX_ENLACES = 2;
const MAX_TEXTO_ENLACE = 6000;

// Cómo sale una nota propia (10/11, Hernán: «no hace falta que sean individuales para cada red social»; y no entra en los repasos).
// posteo = el posteo con foto en todas las redes; historia y reel = las piezas de esa nota. Sin carrusel (Hernán, 11/11: el único carrusel aprobado es el resumen del domingo).
export const REDES_ELEGIBLES = [
  { clave: 'posteo', etiqueta: 'Posteo' },
  { clave: 'historia', etiqueta: 'Historia' },
  { clave: 'reel', etiqueta: 'Reel' },
];
const TODAS = REDES_ELEGIBLES.map((r) => r.clave);
export const REDES = {
  todo: { etiqueta: 'Todo', detalle: 'posteo, historia y reel', lista: TODAS },
  'posteo-historia': { etiqueta: 'Posteo e historia', detalle: 'posteo con foto e historia, sin reel', lista: ['posteo', 'historia'] },
  'solo-web': { etiqueta: 'Sólo la web', detalle: 'nada en las redes', lista: [] },
};
export const REDES_POR_DEFECTO = 'solo-web';
const nombresDe = (lista) => REDES_ELEGIBLES.filter((r) => lista.includes(r.clave)).map((r) => r.etiqueta).join(', ');

// ------------------------------------------------------------------------------------------------------------ cosas chicas

/** Para comparar lo que escribió: sin tildes, sin signos, en minúscula. Conserva la barra de los comandos. */
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .replace(/@\w+$/, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ES_ARMAR = /^(\/nota|arma(la|lo|r)?|arma la|arma la nota|armame la nota|armala ya|ya esta armala|listo armala|armala por favor)$/;
const ES_OK = /^(?:(?:ok|okey|oka|dale|si|sii|publica|publicala|publicalo|publicar|perfecto|joya|listo|de una|mandala|mandale|va)(?: |$))+$/;
const ES_NO = /^(\/cancelar|no|nop|cancelar|cancela|cancelala|descarta|descartala|descartar|olvidalo|borrala)$/;

export const esArmar = (t) => ES_ARMAR.test(normalizar(t));
export const esOk = (t) => ES_OK.test(normalizar(t));
export const esNo = (t) => ES_NO.test(normalizar(t));

/** «todo», «posteo e historia», «sólo la web»… escritos a mano en vez de apretar el botón. */
export function redesDeTexto(t) {
  const n = normalizar(t);
  if (/^(todo|todas|todo todo)$/.test(n)) return 'todo';
  if (/^(posteo e historia|posteo y historia|posteo|historia)$/.test(n)) return 'posteo-historia';
  if (/^(solo la web|solo web|web|solo en la web|nada)$/.test(n)) return 'solo-web';
  return null;
}

export function slugDe(titulo) {
  const base = String(titulo ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (base.length <= 70) return base || 'nota';
  const corte = base.slice(0, 70);
  const guion = corte.lastIndexOf('-');
  return (guion > 30 ? corte.slice(0, guion) : corte).replace(/-+$/, '');
}

export function idNuevo() {
  const bytes = new Uint8Array(7);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => (b % 36).toString(36)).join('');
}

export function aBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const ocultar = (e) => String(e?.message ?? e).replace(/\b\d{6,}:[\w-]{20,}\b/g, '***').replace(/AIza[\w-]{20,}/g, '***').slice(0, 200);

/** Un mensaje de Telegram como pieza de material. Función pura. */
export function itemDe(m, ahora = new Date()) {
  const audio = m.voice ?? m.audio;
  const foto = Array.isArray(m.photo) && m.photo.length ? [...m.photo].sort((a, b) => (a.file_size ?? 0) - (b.file_size ?? 0)).at(-1) : null;
  const docFoto = m.document && /^image\//.test(m.document.mime_type ?? '') ? m.document : null;
  const cuando = Number.isFinite(m.date) ? new Date(m.date * 1000).toISOString() : ahora.toISOString();
  const texto = (m.text ?? m.caption ?? '').trim();
  const item = { cuando, id: m.message_id ?? 0, tipo: 'otro' };
  if (audio) Object.assign(item, { tipo: 'audio', file_id: audio.file_id, mime: m.voice ? 'audio/ogg' : (audio.mime_type || 'audio/mpeg'), duracion: audio.duration ?? 0 });
  else if (foto || docFoto) Object.assign(item, { tipo: 'foto', file_id: (foto ?? docFoto).file_id, mime: docFoto?.mime_type || 'image/jpeg' });
  else if (m.text) item.tipo = 'texto';
  else if (m.video || m.video_note || m.animation) item.tipo = 'video';
  if (texto) item.texto = texto;
  if (m.media_group_id) item.grupo = String(m.media_group_id);
  return item;
}

/**
 * «Es flyer o placa» desde Telegram (27/11/2026): una foto con el pie «flyer», «placa» o «afiche» (sólo esa palabra) o con #flyer, #placa o #afiche en el pie es una imagen con texto:
 * se muestra entera, sin recortar ni texto encima, en el sitio y en los reels (`esPlaca: true` en la foto). Devuelve { esPlaca, resto } (el pie sin la marca).
 * Un pie que sólo nombra una placa («Placa en homenaje a…») no cuenta: hace falta la palabra sola o con #.
 */
export function marcaDePlaca(texto) {
  const t = String(texto ?? '').trim();
  if (/^(flyer|placa|afiche)[.!]?$/i.test(t)) return { esPlaca: true, resto: '' };
  if (/(^|\s)#(flyer|placa|afiche)\b/i.test(t)) return { esPlaca: true, resto: t.replace(/(^|\s)#(flyer|placa|afiche)\b/gi, ' ').replace(/\s+/g, ' ').trim() };
  return { esPlaca: false, resto: t };
}

/** Una foto recibida como la guarda el pedido: su archivo de Telegram y, si el pie lo dice, la marca de flyer o placa. */
export const fotoDelMaterial = (f) => ({ file_id: f.file_id, mime: f.mime, ...(marcaDePlaca(f.texto).esPlaca ? { esPlaca: true } : {}) });

const claveDeMaterial = (i) => `mat:${i.cuando}:${String(i.id).padStart(10, '0')}`;

async function listarClaves(kv, prefijo) {
  const claves = [];
  let cursor;
  do {
    const l = await kv.list({ prefix: prefijo, cursor });
    for (const k of l.keys) claves.push(k.name);
    cursor = l.list_complete ? undefined : l.cursor;
  } while (cursor);
  return claves.sort();
}

/** Lo que juntó Hernán para el pedido en curso: desde lo último, hacia atrás, mientras no haya más de 10 minutos entre un mensaje y el anterior. */
export async function materialDelPedido(dep) {
  const claves = await listarClaves(dep.kv, 'mat:');
  const todos = [];
  for (const c of claves) {
    const v = await dep.kv.get(c, 'json');
    if (v) todos.push({ clave: c, ...v });
  }
  todos.sort((a, b) => (a.cuando < b.cuando ? -1 : a.cuando > b.cuando ? 1 : a.id - b.id));
  const lote = [];
  for (let i = todos.length - 1; i >= 0; i--) {
    if (lote.length && new Date(lote[0].cuando) - new Date(todos[i].cuando) > VENTANA_MS) break;
    lote.unshift(todos[i]);
  }
  return lote;
}

async function borrarMaterial(dep, lote) {
  for (const i of lote) await dep.kv.delete(i.clave);
}

// ------------------------------------------------------------------------------------------------------------ la entrada

/** Un mensaje del dueño (el Worker ya comprobó que es él). */
export async function procesar(dep, actualizacion) {
  try {
    if (actualizacion?.callback_query) return await alApretarBoton(dep, actualizacion.callback_query);
    const m = actualizacion?.message;
    if (m) return await alLlegarUnMensaje(dep, m);
  } catch (e) {
    console.error(`nota propia: ${ocultar(e)}`);
    await dep.enviar(`Tuve un problema con ese mensaje (${ocultar(e)}). Probá de nuevo; lo que mandaste sigue guardado.`);
  }
}

async function alLlegarUnMensaje(dep, m) {
  const item = itemDe(m, dep.ahora());
  const texto = item.texto ?? '';
  const pedido = await dep.kv.get('pedido', 'json');

  if (pedido?.fase === 'vista') {
    if (item.tipo === 'texto' && esOk(texto)) return publicar(dep, pedido);
    if (item.tipo === 'texto' && esNo(texto)) return descartar(dep);
    return corregir(dep, pedido, item);
  }

  if (pedido?.fase === 'redes') {
    const menciones = item.tipo === 'texto' ? mencionesDeTexto(texto) : [];
    if (menciones.length) {
      pedido.menciones = menciones;
      await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: ESPERA_REDES_MS / 1000 + 3600 });
      return dep.enviar(`Anotado para las redes: ${menciones.join(' ')}. Ahora elegí el formato y tocá «Confirmar».`);
    }
    const r = item.tipo === 'texto' ? redesDeTexto(texto) : null;
    if (r) return elegirRedes(dep, pedido, REDES[r].lista);
    if (item.tipo === 'texto' && esNo(texto)) return elegirRedes(dep, pedido, []);
    if (item.tipo === 'texto' && esOk(texto)) return dep.enviar('Elegí en qué redes sale con los botones y tocá «Confirmar» (o escribí «todo», «posteo e historia» o «sólo la web»).');
    await dep.kv.delete('pedido'); // empezó otro pedido: la pregunta de redes queda como estaba («Sólo la web»)
  }

  if (item.tipo === 'texto' && esArmar(texto)) return armar(dep);
  if (item.tipo === 'texto' && esNo(texto)) {
    const lote = await materialDelPedido(dep);
    await borrarMaterial(dep, lote);
    return dep.enviar(lote.length ? 'Listo, descarté lo que me habías mandado.' : 'No tenía nada guardado para descartar.');
  }
  if (item.tipo === 'video') return dep.enviar('Los videos todavía no los sé leer. Mandame texto, audio, fotos o un enlace.');
  if (item.tipo === 'otro') return dep.enviar('Eso no lo sé leer. Mandame texto, audio, fotos o un enlace.');

  await dep.kv.put(claveDeMaterial(item), JSON.stringify(item), { expirationTtl: TTL_MATERIAL });
  // Un álbum de fotos llega como varios mensajes: se contesta una sola vez.
  if (item.grupo) {
    if (await dep.kv.get(`grupo:${item.grupo}`)) return;
    await dep.kv.put(`grupo:${item.grupo}`, '1', { expirationTtl: 120 });
  }
  if (marcaDeBienvenida(texto).es) return dep.enviar('Recibido como bienvenida de un comercio (sección Balcarce, sólo con lo que ellos dijeron). Mandá los audios, el texto y las fotos, y decí «armala».');
  return dep.enviar('Recibido, mandá más o decí «armala».');
}

// ------------------------------------------------------------------------------------------------------------ armar

async function transcribir(dep, audios) {
  if (!audios.length) return [];
  const imagenes = [];
  for (const a of audios) {
    const { bytes } = await dep.descargar(a.file_id);
    imagenes.push({ mime: a.mime || 'audio/ogg', base64: aBase64(bytes) });
  }
  const prompt = [
    `Te paso ${audios.length} audio${audios.length > 1 ? 's' : ''} en castellano rioplatense, en orden.`,
    'Transcribí cada uno textualmente, sin resumir, sin corregir lo que dice y sin agregar nada. Si una parte no se entiende, escribí [inaudible].',
    'Devolvé SOLO un JSON: {"transcripciones": ["texto del audio 1", "texto del audio 2", …]} con una cadena por audio, en el mismo orden.',
  ].join('\n');
  const r = await dep.gemini.texto(prompt, { json: true, imagenes });
  let lista = Array.isArray(r?.transcripciones) ? r.transcripciones.map((t) => String(t ?? '').trim()) : null;
  if (!lista) throw new Error('la transcripción no vino en la forma esperada');
  if (lista.length !== audios.length) lista = [lista.join('\n')];
  return lista;
}

const esHostInterno = (h) => /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/i.test(h);

export function enlacesDe(textos) {
  const vistos = new Set();
  for (const t of textos) {
    for (const m of String(t).matchAll(/https?:\/\/[^\s<>"')\]]+/gi)) {
      const url = m[0].replace(/[.,;:!?]+$/, '');
      try { if (!esHostInterno(new URL(url).hostname)) vistos.add(url); } catch { /* enlace roto */ }
    }
  }
  return [...vistos].slice(0, MAX_ENLACES);
}

async function leerEnlaces(dep, urls) {
  const salida = [];
  for (const url of urls) {
    try {
      const r = await dep.fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; RadarBalcarce/3.0)', accept: 'text/html' }, signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(`respondió ${r.status}`);
      const texto = textoDePagina(await r.text()).slice(0, MAX_TEXTO_ENLACE);
      salida.push(texto.length >= 100 ? { url, texto } : { url, texto: '', error: 'no pude sacar el texto de esa página' });
    } catch (e) {
      salida.push({ url, texto: '', error: ocultar(e) });
    }
  }
  return salida;
}

async function armar(dep) {
  const lote = await materialDelPedido(dep);
  if (!lote.length) return dep.enviar('No tengo nada para armar. Mandame primero el texto, los audios, las fotos o el enlace, y después decí «armala».');
  if (dep.ahora() - new Date(lote.at(-1).cuando) > ULTIMO_MATERIAL_MS) {
    return dep.enviar('Lo último que me mandaste es de hace más de una hora. Mandalo de nuevo (o completalo) y decí «armala».');
  }
  if ((await dep.iaHoy()) >= TOPE_PEDIDOS_IA) return dep.enviar(`Hoy ya usé los ${TOPE_PEDIDOS_IA} pedidos de IA que tengo para las notas propias. Lo que mandaste queda guardado: decí «armala» mañana.`);

  const audios = lote.filter((i) => i.tipo === 'audio');
  let textos = lote.filter((i) => i.tipo === 'texto').map((i) => i.texto);
  const fotos = lote.filter((i) => i.tipo === 'foto');
  // Modo «bienvenida de un comercio»: un mensaje que empieza con «bienvenida» o «/bienvenida» (la palabra no va a la nota).
  const marcados = textos.map(marcaDeBienvenida);
  const bienvenida = marcados.some((m) => m.es);
  if (bienvenida) textos = marcados.map((m) => m.resto).filter(Boolean);
  if (audios.length > MAX_AUDIOS) return dep.enviar(`Me mandaste ${audios.length} audios y puedo con ${MAX_AUDIOS} por nota. Descartá con «no» y juntalos en menos.`);
  // El texto que acompaña a una foto también cuenta (sin la marca de flyer o placa).
  for (const f of fotos) { const { resto } = marcaDePlaca(f.texto); if (resto) textos.push(resto); }

  await dep.enviar('Armando la nota… tarda un minuto.');
  const transcripciones = await transcribir(dep, audios);
  const enlaces = await leerEnlaces(dep, enlacesDe([...textos, ...transcripciones]));
  const material = { textos, transcripciones, enlaces, fotos: fotos.map(fotoDelMaterial), audios: audios.length, ...(bienvenida ? { bienvenida: true } : {}) };
  if (!textos.length && !transcripciones.length && !enlaces.some((e) => e.texto)) {
    return dep.enviar('Con las fotos solas no alcanzo a armar una nota: contame qué pasó (texto o audio) o pasame un enlace.');
  }

  const r = await redactarPropia(dep, { material });
  if (r.noPublicar) return dep.enviar(`No armé la nota: ${r.noPublicar.motivo}. Mandame más material y decí «armala» de nuevo (lo anterior sigue guardado).`);
  const pedido = { fase: 'vista', id: idNuevo(), nota: r.nota, material, correcciones: [], pedidos: r.pedidos, creado: dep.ahora().toISOString() };
  await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: TTL_PEDIDO });
  await borrarMaterial(dep, lote);
  return mostrarVistaPrevia(dep, pedido);
}

// ------------------------------------------------------------------------------------------------------------ la redacción

export const REGLAS_DE_LA_NOTA_PROPIA = `# Esta es una NOTA PROPIA (manda sobre lo anterior si se contradicen)

- Va firmada «${FIRMA}», dueño y director de Radar. Escribís en su nombre, de vos, con su impronta y su postura (la del PERFIL: ameno, cercano, correcto; críticos de la gestión, positivos, pro diversidad). Acá SÍ se opina, y el cierre es una idea fuerte, no un resumen.
- La postura se apoya SOLO en lo que él contó o en el enlace. No inventes datos, nombres, cifras, fechas, cargos, citas ni lugares que no estén en el material, y no completes de memoria: si algo no está, no lo digas. Si dijo una opinión, es suya; si el material no tiene postura, informá con tono propio sin inventarle una.
- Un «según la denuncia» o «dicen» no se convierte en hecho. Nada con malicia contra un tercero. Nunca identificar a un menor ni a una víctima que no sea pública.
- Si el material cita a otro medio o al enlace, atribuilo. No copies frases del enlace: contalas con tus palabras.
- Si lo que mandó no alcanza para una nota que se sostenga, devolvé noPublicar con motivo "sin-material".
- Sección: «Balcarce» sólo si pasa en Balcarce o su zona. Una noticia de otro lugar del país que no encaja en una sección temática clara (deportes, salud, economía…) va a «Argentina»; la gente de otro pueblo que viaja o compite en algo cultural o social, también.`;

const ESQUEMA = `{
  "titulo": "string, propio, informa qué pasó",
  "bajada": "string, una sola oración",
  "cuerpo": ["párrafo corto", "párrafo corto"],
  "seccion": "una de: ${SECCIONES.join(', ')}",
  "enDosLineas": "string: qué pasó y qué sigue, en dos líneas",
  "ficha": { "que": "string", "quien": "string", "donde": "string", "cuando": "string", "numeros": [], "cronologia": [], "faltaSaber": [] },
  "noPublicar": null
}`;

function bloqueDeMaterial(material) {
  const partes = [];
  if (material.textos?.length) partes.push(`## Lo que escribió\n${material.textos.join('\n\n')}`);
  if (material.transcripciones?.length) partes.push(`## Lo que dijo en los audios (transcripción)\n${material.transcripciones.join('\n\n')}`);
  for (const e of material.enlaces ?? []) {
    partes.push(`## Enlace que pasó: ${e.url}\n${e.texto || `(no se pudo leer: ${e.error || 'sin texto'})`}`);
  }
  partes.push(material.fotos?.length ? `## Fotos\nMandó ${material.fotos.length}. No las ves; la primera es la de portada.` : '## Fotos\nNo mandó ninguna.');
  return partes.join('\n\n');
}

export function armarPedidoPropio(dep, { material, previo = null, correccion = '' }) {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(dep.ahora());
  const prompt = [
    `Hoy es ${hoy}. Nota propia de ${FIRMA}.`,
    'Todo lo que podés afirmar está en este material y nada más:',
    bloqueDeMaterial(material),
    previo ? `## La nota que armaste antes (la vio y quiere cambios)\n${JSON.stringify({ titulo: previo.titulo, bajada: previo.bajada, cuerpo: previo.cuerpo, seccion: previo.seccion })}` : '',
    correccion ? `## Lo que pidió cambiar (hacelo, y mantené el resto salvo que lo contradiga)\n${correccion}` : '',
    'Escribí la nota. Devolvé SOLO un JSON con exactamente esta forma:',
    ESQUEMA,
  ].filter(Boolean).join('\n\n');
  return { sistema: [dep.perfil ?? '', dep.redaccion ?? '', REGLAS_DE_LA_NOTA_PROPIA, ...instruccionesSiBienvenida(material.bienvenida)].join('\n\n').trim(), prompt };
}

/** Pide la nota a Gemini; si no valida, un reintento con el error. Devuelve {nota, pedidos} o {noPublicar}. */
export async function redactarPropia(dep, { material, previo = null, correccion = '' }) {
  let aviso = '';
  let ultimoError = '';
  for (let pedidos = 1; pedidos <= 2; pedidos++) {
    const p = armarPedidoPropio(dep, { material, previo, correccion });
    const prompt = aviso ? `${p.prompt}\n\nAVISO: ${aviso}` : p.prompt;
    let respuesta;
    try {
      respuesta = await dep.gemini.texto(prompt, { json: true, sistema: p.sistema });
    } catch (e) {
      if (e.message !== 'json-invalido') throw e;
      ultimoError = 'la respuesta no era JSON válido';
      aviso = `Tu respuesta anterior fue rechazada: ${ultimoError}. Devolvé sólo el JSON.`;
      continue;
    }
    const v = validar(respuesta);
    if (v.nota?.noPublicar) return { noPublicar: v.nota.noPublicar, pedidos };
    if (v.nota) return { nota: material.bienvenida ? { ...v.nota, seccion: SECCION_BIENVENIDA } : v.nota, pedidos };
    ultimoError = v.error;
    aviso = `Tu respuesta anterior fue rechazada: ${v.error}. Corregilo y devolvé sólo el JSON.`;
  }
  return { noPublicar: { motivo: `no me alcanzó el material para una nota que se sostenga (${ultimoError})` }, pedidos: 2 };
}

// ------------------------------------------------------------------------------------------------------------ vista previa y correcciones

export function textoDeVistaPrevia(pedido) {
  const n = pedido.nota;
  const f = pedido.material.fotos?.length;
  const placas = (pedido.material.fotos ?? []).slice(0, pedido.fotosModo === 'portada' ? 1 : MAX_FOTOS).map((x, i) => (x?.esPlaca === true ? i + 1 : 0)).filter(Boolean);
  return [
    'VISTA PREVIA',
    `Sección: ${n.seccion} (tocá otra abajo si va en otra) · Firma: ${FIRMA}`,
    f > 1 ? `Fotos: ${pedido.fotosModo === 'portada' ? 'sólo la portada' : `las ${Math.min(f, 10)} (la primera de portada)`}` : f ? 'Foto: la primera que mandaste (1 en total)' : 'Foto: ninguna (saldría la placa)',
    ...(placas.length ? [`Flyer o placa (va entera, sin recortar): ${placas.length === 1 ? `la foto ${placas[0]}` : `las fotos ${placas.join(', ')}`}`] : []),
    '',
    n.titulo,
    n.bajada,
    '',
    n.cuerpo.join('\n\n'),
    '',
    '— Respondé «ok» para publicarla, «no» para descartarla, o mandame la corrección (texto o audio) y la rehago.',
  ].join('\n');
}

export function botonesDeSeccion(pedido) {
  const filas = [];
  SECCIONES.forEach((sec, i) => {
    if (i % 3 === 0) filas.push([]);
    filas.at(-1).push({ text: sec === pedido.nota.seccion ? `✅ ${sec}` : sec, callback_data: `sec:${pedido.id}:${i}` });
  });
  if ((pedido.material.fotos?.length ?? 0) > 1) filas.push([{ text: `${pedido.fotosModo === 'portada' ? '⬜' : '✅'} Todas las fotos (${Math.min(pedido.material.fotos.length, MAX_FOTOS)})`, callback_data: `fo:${pedido.id}:t` }, { text: `${pedido.fotosModo === 'portada' ? '✅' : '⬜'} Sólo la portada`, callback_data: `fo:${pedido.id}:p` }]);
  return filas;
}

const mostrarVistaPrevia = (dep, pedido) => dep.enviar(textoDeVistaPrevia(pedido), { botones: botonesDeSeccion(pedido) });

async function corregir(dep, pedido, item) {
  // Una foto sola (sin texto): pasa a ser la de portada. No gasta IA.
  if (item.tipo === 'foto' && !marcaDePlaca(item.texto).resto) {
    pedido.material.fotos = [fotoDelMaterial(item), ...(pedido.material.fotos ?? [])];
    await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: TTL_PEDIDO });
    await dep.enviar('Listo, esa pasa a ser la foto de portada.');
    return mostrarVistaPrevia(dep, pedido);
  }
  if (item.tipo === 'video' || item.tipo === 'otro') return dep.enviar('Eso no lo sé leer. Corregime con texto o audio, o decí «ok» o «no».');
  if ((await dep.iaHoy()) >= TOPE_PEDIDOS_IA) return dep.enviar(`Hoy ya usé los ${TOPE_PEDIDOS_IA} pedidos de IA de las notas propias. Podés decir «ok» para publicarla como está o «no».`);

  if (item.tipo === 'foto') pedido.material.fotos = [fotoDelMaterial(item), ...(pedido.material.fotos ?? [])];
  let correccion = item.tipo === 'foto' ? marcaDePlaca(item.texto).resto : item.texto ?? '';
  if (item.tipo === 'audio') {
    const [t] = await transcribir(dep, [item]);
    correccion = [t, correccion].filter(Boolean).join('\n');
  }
  await dep.enviar('Rehaciendo la nota…');
  const r = await redactarPropia(dep, { material: pedido.material, previo: pedido.nota, correccion });
  if (r.noPublicar) return dep.enviar(`No pude rehacerla: ${r.noPublicar.motivo}. La anterior sigue en pie: decime otra corrección, «ok» o «no».`);
  pedido.nota = r.nota;
  pedido.pedidos = (pedido.pedidos ?? 0) + r.pedidos;
  pedido.correcciones = [...(pedido.correcciones ?? []), correccion.slice(0, 500)];
  await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: TTL_PEDIDO });
  return mostrarVistaPrevia(dep, pedido);
}

async function descartar(dep) {
  await dep.kv.delete('pedido');
  return dep.enviar('Listo, descarté la nota. Cuando quieras, mandame otra cosa.');
}

// ------------------------------------------------------------------------------------------------------------ publicar

export const MAX_FOTOS = 10;

// Guarda todas las fotos de la nota (hasta 10) en el depósito del sitio, con dirección pública: la primera es la de portada. Si una descarga falla, se guardan las demás.
async function guardarFoto(dep, pedido, nota, id) {
  const lista = (pedido.material.fotos ?? []).slice(0, pedido.fotosModo === 'portada' ? 1 : MAX_FOTOS);
  if (!lista.length) return null;
  const base = { url: null, credito: 'Radar Balcarce', alt: nota.titulo, ancho: null, alto: null };
  const marca = (f) => (f.esPlaca === true ? { esPlaca: true } : {}); // flyer o placa: entera en el sitio y en el reel
  if (!dep.fotos) return [{ ...base, telegram_file_id: lista[0].file_id, mime: lista[0].mime, pendiente: true, ...marca(lista[0]) }];
  const guardadas = [];
  for (const f of lista) {
    try {
      const { bytes, mime } = await dep.descargar(f.file_id);
      const n = guardadas.length + 1;
      const nombre = `redaccion-${id}-${n}.jpg`;
      const clave = `fotos-notas/${nombre}`;
      await dep.fotos.put(clave, bytes, { httpMetadata: { contentType: mime || f.mime || 'image/jpeg' } });
      guardadas.push({ ...base, url: `${SITIO}/fotos-notas/${nombre}`, r2: clave, pendiente: false, ...marca(f) });
    } catch { /* una foto que no baja no frena la nota */ }
  }
  return guardadas.length ? guardadas : null;
}

const SQL_NOTA = `INSERT INTO notas (id, historia_id, creada, titulo, bajada, cuerpo, seccion, en_dos_lineas, ficha, no_publicar, verificacion, foto, fuentes, fecha_hecho, firma, pedidos, estado, origen, slug, publicada_en, redes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

async function publicar(dep, pedido) {
  const n = pedido.nota;
  const id = pedido.id;
  const ahora = dep.ahora().toISOString();
  const slug = slugDe(n.titulo);
  const foto = await guardarFoto(dep, pedido, n, id);
  const fuentes = (pedido.material.enlaces ?? []).map((e) => ({ medio: new URL(e.url).hostname.replace(/^www\./, ''), url: e.url }));
  const redes = { eleccion: REDES_POR_DEFECTO, lista: [], confirmada: false, preguntada: ahora };
  await dep.db.prepare(SQL_NOTA).bind(
    id, `redaccion-${id}`, ahora, n.titulo, n.bajada, JSON.stringify(n.cuerpo), n.seccion, n.enDosLineas, JSON.stringify(n.ficha), null,
    JSON.stringify({ oracionesQuitadas: [], reescrita: false, propia: true }), foto ? JSON.stringify(foto) : null, JSON.stringify(fuentes), ahora, FIRMA,
    pedido.pedidos ?? 0, 'publicada', 'redaccion', slug, ahora, JSON.stringify(redes),
  ).run();

  const nuevo = { fase: 'redes', id, titulo: n.titulo, preguntada: ahora, marcadas: [...TODAS] };
  await dep.kv.put('pedido', JSON.stringify(nuevo), { expirationTtl: ESPERA_REDES_MS / 1000 + 3600 });
  const enlace = `${SITIO}/nota/${slug}-${id}`;
  await dep.enviar([
    'Publicada.',
    enlace,
    '(Todavía no hay corte: el enlace se va a ver cuando el sitio nuevo esté en línea.)',
    foto?.[0]?.pendiente ? '(La foto quedó guardada en Telegram, pendiente de subir al sitio.)' : '',
  ].filter(Boolean).join('\n'));
  return dep.enviar(textoDeRedes(), { botones: botonesDeRedes(id, nuevo.marcadas) });
}

export const textoDeRedes = () => '¿Cómo sale esta nota en las redes? Tocá cada formato para marcarlo o desmarcarlo y después «Confirmar» (no hace falta elegir red por red: el posteo va a todas; con «Reel» y sin «Historia», sale el reel solo). Si querés nombrar cuentas en las redes (por ejemplo la de la persona de la nota), mandámelas en un mensaje con @ antes de confirmar: @fulano @otra. Si no elegís en 1 hora, queda sólo en la web.';

/** Las cuentas (@usuario, estilo Instagram) que hay en un texto, sin repetir y como se escribieron. */
export function mencionesDeTexto(texto) {
  const vistas = new Set();
  const salida = [];
  for (const m of String(texto ?? '').matchAll(/(?<![\w.@])@([A-Za-z0-9._]{1,30})/g)) {
    const h = `@${m[1].replace(/\.+$/, '')}`;
    if (h.length < 2 || vistas.has(h.toLowerCase())) continue;
    vistas.add(h.toLowerCase());
    salida.push(h);
  }
  return salida;
}

/** Las menciones que se guardan con la nota: las pedidas más la cuenta del medio. */
export const conCuentaDelMedio = (lista) => (lista.some((h) => h.toLowerCase() === '@radarbalcarce') ? lista : [...lista, '@radarbalcarce']);

export function botonesDeRedes(id, marcadas = TODAS) {
  const filas = REDES_ELEGIBLES.map((r) => [{ text: `${marcadas.includes(r.clave) ? '✅' : '⬜'} ${r.etiqueta}`, callback_data: `rt:${id}:${r.clave}` }]);
  filas.push([{ text: 'Todo', callback_data: `rt:${id}:todo` }]);
  filas.push([{ text: 'Confirmar', callback_data: `rc:${id}` }, { text: 'Sólo la web', callback_data: `rw:${id}` }]);
  return filas;
}

// ------------------------------------------------------------------------------------------------------------ redes

export const nombreDeLaEleccion = (l) => (!l.length ? 'solo-web' : l.length === TODAS.length ? 'todo' : l.length === 2 && !l.includes('reel') ? 'posteo-historia' : 'elegidas');

/** Guarda dónde sale la nota. `lista` = las claves de REDES_ELEGIBLES; vacía = sólo la web. */
async function elegirRedes(dep, pedido, lista, { porDefecto = false } = {}) {
  const limpia = TODAS.filter((c) => lista.includes(c));
  // «Sin historia» (27/11/2026): con «Reel» marcado y «Historia» no, sale sólo el reel (v3/redes/piezas-carruseles.mjs, sinHistoriaPedida).
  const sinHistoria = limpia.includes('reel') && !limpia.includes('historia');
  const redes = { eleccion: nombreDeLaEleccion(limpia), lista: limpia, confirmada: true, elegida: dep.ahora().toISOString(), ...(sinHistoria ? { sinHistoria: true } : {}), ...(porDefecto ? { por: 'defecto' } : {}), ...(pedido.menciones?.length ? { menciones: conCuentaDelMedio(pedido.menciones) } : {}) };
  await dep.db.prepare('UPDATE notas SET redes = ? WHERE id = ?').bind(JSON.stringify(redes), pedido.id).run();
  await dep.kv.delete('pedido');
  const donde = limpia.length ? `sale como: ${nombresDe(limpia)}` : 'queda sólo en la web';
  return dep.enviar(porDefecto
    ? `No elegiste a tiempo: «Sólo la web», ${donde}.`
    : `Anotado: ${donde}. El posteo sale en la próxima vuelta de las redes; ${sinHistoria ? 'el reel con voz (con 1 a 5 fotos y sin historia, como elegiste) lo arma' : 'el reel con voz y su historia (con 1 a 5 fotos) los arma'} el reloj de 8 a 22 h, una vez por nota. Esta nota no entra en los repasos.`);
}

async function alApretarBoton(dep, cb) {
  const pedido = await dep.kv.get('pedido', 'json');
  const [tipo, id, dato] = String(cb.data ?? '').split(':');
  await dep.responderBoton(cb.id);
  const mensaje = cb.message?.message_id;

  if (tipo === 'sec') {
    if (pedido?.fase !== 'vista' || pedido.id !== id || !SECCIONES[Number(dato)]) return dep.enviar('Esa nota ya no está esperando su sección.');
    pedido.nota.seccion = SECCIONES[Number(dato)];
    await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: TTL_PEDIDO });
    const nuevos = botonesDeSeccion(pedido);
    if (mensaje && dep.editarBotones) await dep.editarBotones(mensaje, nuevos);
    return dep.enviar(`Sección: ${pedido.nota.seccion}. Respondé «ok» para publicarla.`);
  }

  if (tipo === 'fo') {
    if (pedido?.fase !== 'vista' || pedido.id !== id) return dep.enviar('Esa nota ya no está esperando.');
    pedido.fotosModo = dato === 'p' ? 'portada' : 'todas';
    await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: TTL_PEDIDO });
    if (mensaje && dep.editarBotones) await dep.editarBotones(mensaje, botonesDeSeccion(pedido));
    return dep.enviar(pedido.fotosModo === 'portada' ? 'Va sólo la foto de portada.' : `Van todas las fotos (${Math.min(pedido.material.fotos?.length ?? 0, MAX_FOTOS)}): la primera de portada y el resto dentro de la nota.`);
  }

  // Los botones viejos («redes:<id>:todo») siguen andando por si quedó alguno en el chat.
  if (tipo === 'redes' && REDES[dato]) {
    if (mensaje) await dep.quitarBotones(mensaje);
    if (pedido?.fase !== 'redes' || pedido.id !== id) return dep.enviar('Esa pregunta de las redes ya está contestada o venció.');
    return elegirRedes(dep, pedido, REDES[dato].lista);
  }
  if (!['rt', 'rc', 'rw'].includes(tipo)) return;
  if (pedido?.fase !== 'redes' || pedido.id !== id) {
    if (mensaje) await dep.quitarBotones(mensaje);
    return dep.enviar('Esa pregunta de las redes ya está contestada o venció.');
  }
  if (tipo === 'rw') { if (mensaje) await dep.quitarBotones(mensaje); return elegirRedes(dep, pedido, []); }
  if (tipo === 'rc') { if (mensaje) await dep.quitarBotones(mensaje); return elegirRedes(dep, pedido, pedido.marcadas ?? []); }
  if (dato !== 'todo' && !TODAS.includes(dato)) return;
  const marcadas = new Set(pedido.marcadas ?? []);
  if (dato === 'todo') TODAS.forEach((c) => marcadas.add(c));
  else if (marcadas.has(dato)) marcadas.delete(dato); else marcadas.add(dato);
  pedido.marcadas = [...marcadas];
  await dep.kv.put('pedido', JSON.stringify(pedido), { expirationTtl: ESPERA_REDES_MS / 1000 + 3600 });
  if (mensaje && dep.editarBotones) return dep.editarBotones(mensaje, botonesDeRedes(id, pedido.marcadas));
  return dep.enviar(`Marcadas: ${nombresDe(pedido.marcadas) || 'ninguna'}. Tocá «Confirmar» cuando estén.`);
}

/** Lo corre el cron: si pasó más de una hora sin elegir las redes, queda «Sólo la web». */
export async function vencerPreguntaDeRedes(dep) {
  const pedido = await dep.kv.get('pedido', 'json');
  if (pedido?.fase !== 'redes') return false;
  if (dep.ahora() - new Date(pedido.preguntada) < ESPERA_REDES_MS) return false;
  await elegirRedes(dep, pedido, [], { porDefecto: true });
  return true;
}
