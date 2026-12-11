// El reel viral desde el bot («Radar sin Claude», etapa 2, 27/11/2026): «viral <link> [tramo]», o un video adjunto (hasta 20 MB, lo que Telegram deja bajar), lanza el workflow
// «Radar 3.0: viral desde link». Cuando el video está listo, el workflow avisa por POST /viral-aviso y el bot manda el mensaje con los botones:
//   Solo el reel · Publicar · Otro corte · Recortar logo · Sonido y voz · Sin nota · Descartar
// La lógica común con el panel (pedir, derivar, publicar, descartar) está en v3/redes/viral/pedidos.mjs. Reglas: REGLAS.md de esta carpeta, «El reel viral».
// Nunca usa IA acá: la IA (tramos y nota) y la voz las usa el workflow. Nada sale a redes sin el botón «Publicar».
import {
  pedirViral, derivarViral, publicarViral, descartarViral, sinNotaViral, leerPedido, leerResumen, leerNotaDelPedido, leerPedidoEscrito, MAX_BYTES_TELEGRAM, nuevoIdDeViral, ESTADOS, ID_DE_PEDIDO,
} from '../../redes/viral/pedidos.mjs';
import { CATEGORIAS, leerAudio, palabraDeAudio, audioEnPalabras } from '../../redes/musica/biblioteca.mjs';

export const POR = 'Hernán (Telegram)';
const CLAVE_ESPERA = 'viral:espera';
const TTL_ESPERA = 30 * 60;

/** ¿Este mensaje es un pedido de viral? «viral <link>» o «/viral …», o un video (o un archivo de video). */
export function esPedidoViral(m) {
  if (!m) return false;
  if (m.video || (m.document && /^video\//.test(m.document.mime_type ?? ''))) return true;
  return /^\/?viral\b/i.test(String(m.text ?? '').trim());
}

/** ¿Hay una pregunta del viral esperando respuesta (el tramo, el guion o la nota)? */
export async function hayEsperaViral(kv) {
  return Boolean(await kv.get(CLAVE_ESPERA));
}

/** Los botones del mensaje «Viral listo». `recorte`: el que ya tiene (sin «Recortar logo» si ya está recortado); `conNota`: si hay una nota para sacar. */
export function botonesDelViral(id, { recorte = 'no', conNota = true } = {}) {
  const b = (text, accion) => ({ text, callback_data: `vr:${accion}:${id}` });
  // «Solo el reel» va primero (Hernán, dic 2026: «mayormente los virales van sin nota»): pide el texto del posteo y publica, sin crear ni buscar nota.
  return [
    [b('📲 Solo el reel (sin nota)', 'solo')],
    [b(conNota ? '📰 Publicar con nota' : '✅ Publicar', 'pub'), b('✂️ Otro corte', 'corte')],
    [...(recorte === 'no' ? [b('🔲 Recortar logo', 'rec')] : []), b('🎚️ Sonido y voz', 'son')],
    [...(conNota ? [b('🔗 Enlazar a otra nota', 'sn')] : []), b('🗑️ Descartar', 'des')],
  ];
}

/**
 * El menú de sonido y voz (Hernán, 10/12/2026): tres preguntas en filas, cualquier combinación (2 × 6 × 3 = 36 con las categorías; 12 sin elegir cuál música).
 *   fila 1: el sonido del video (con / sin) · filas 2 y 3: la música propia (ninguna o una categoría) · fila 4: la voz (ninguna / locutora / locutor) · «Armar así».
 * El estado viaja en el botón: «vr:sd:<id>:<n>:<OMV>» (O = 1 con el sonido del video o 0; M = 0 sin música o el número de la categoría; V = n ninguna, a locutora, o locutor),
 * «vr:sg:<id>:<n>:<OMV>» arma. Cada toque cambia sólo los botones del mismo mensaje. Todo cabe en 64 bytes.
 */
const VOCES_DEL_MENU = [['n', 'Sin voz'], ['a', '🎙️ Locutora'], ['o', '🎙️ Locutor']];
export const estadoDeSonido = (cod) => {
  const m = /^([01])([0-9])([nao])$/.exec(String(cod ?? ''));
  const cats = Object.keys(CATEGORIAS);
  if (!m || Number(m[2]) > cats.length) return null;
  return { original: m[1] === '1', musica: Number(m[2]) ? cats[Number(m[2]) - 1] : null, voz: m[3] === 'n' ? null : m[3] === 'a' ? 'locutora' : 'locutor' };
};
export const codigoDeSonido = ({ original = true, musica = null, voz = null } = {}) => `${original ? 1 : 0}${musica ? Object.keys(CATEGORIAS).indexOf(musica) + 1 : 0}${voz === 'locutora' ? 'a' : voz === 'locutor' ? 'o' : 'n'}`;
/** El estado de un pedido (su palabra de audio y su voz) → el del menú. */
export const estadoDePedido = (p) => {
  const a = leerAudio(p?.audio);
  const cat = a.musica ? Object.entries(CATEGORIAS).find(([, c]) => c.temas.includes(a.musica))?.[0] ?? null : null;
  return { original: a.error ? true : a.original, musica: cat, voz: p?.voz === 'locutora' || p?.voz === 'locutor' ? p.voz : null };
};
export const textoDelEstado = (e) => `Sonido del video: ${e.original ? 'sí' : 'no'} · Música: ${e.musica ? CATEGORIAS[e.musica].nombre : 'ninguna'} · Voz: ${e.voz === 'locutor' ? 'locutor' : e.voz === 'locutora' ? 'locutora' : 'ninguna'}`;

export function botonesDeSonido(id, n = 1, estado = { original: true, musica: null, voz: null }) {
  const b = (text, e) => ({ text, callback_data: `vr:sd:${id}:${n}:${codigoDeSonido({ ...estado, ...e })}` });
  const x = (activo) => (activo ? '✅ ' : '');
  const cats = Object.entries(CATEGORIAS);
  return [
    [b(`${x(estado.original)}🔊 Con el sonido del video`, { original: true }), b(`${x(!estado.original)}🔇 Sin el sonido del video`, { original: false })],
    [b(`${x(!estado.musica)}🔕 Sin música`, { musica: null }), ...cats.slice(0, 2).map(([k, c]) => b(`${x(estado.musica === k)}🎵 ${c.nombre}`, { musica: k }))],
    cats.slice(2).map(([k, c]) => b(`${x(estado.musica === k)}🎵 ${c.nombre}`, { musica: k })),
    VOCES_DEL_MENU.map(([c, t]) => b(`${x((estado.voz ?? null) === (c === 'n' ? null : c === 'a' ? 'locutora' : 'locutor'))}${t}`, { voz: c === 'n' ? null : c === 'a' ? 'locutora' : 'locutor' })),
    [{ text: '▶️ Armar así', callback_data: `vr:sg:${id}:${n}:${codigoDeSonido(estado)}` }, { text: 'Cancelar', callback_data: `vr:no:${id}` }],
  ];
}

const botonesDeOpciones = (id, accion, opciones) => [opciones.map((o) => ({ text: `Opción ${o.n}`, callback_data: `vr:${accion}:${id}:${o.n}` }))];

/** El mensaje y los botones del aviso del workflow (POST /viral-aviso). */
export async function mensajeDelAviso(dep, { id, estado, texto }) {
  if (estado !== 'listo') return { texto, botones: null };
  const resumen = await leerResumen(dep.render, id);
  const p = await leerPedido(dep.db, id);
  const conNota = Boolean(p && !p.sinNota && !p.notaId && (await leerNotaDelPedido(dep.render, dep.db, p)));
  return { texto: `${texto}\n\nPedido ${id}.`, botones: botonesDelViral(id, { recorte: resumen?.recorte ?? 'no', conNota }) };
}

const ctxDe = (dep) => ({ db: dep.db, render: dep.render, fotos: dep.fotos, token: dep.githubToken, fetchFn: dep.fetch, ahora: dep.ahora(), origen: 'bot', por: POR });

export async function procesarViral(dep, actualizacion) {
  try {
    if (actualizacion?.callback_query) return await alApretar(dep, actualizacion.callback_query);
    const m = actualizacion?.message;
    if (m) return await alLlegar(dep, m);
  } catch (e) {
    console.error(`viral: ${String(e?.message ?? e).slice(0, 300)}`);
    await dep.enviar(`Tuve un problema con el viral (${String(e?.message ?? e).slice(0, 200)}). Probá de nuevo.`);
  }
}

const respuestaDePedido = (r) => (r.error ? r.error : `Pedido el viral (${r.id}). Tarda entre 5 y 15 minutos: te aviso acá con el video y los botones. No se publica nada sin tu OK.`);

async function alLlegar(dep, m) {
  if (!dep.render) return dep.enviar('Al bot le falta el depósito de videos (RENDER) para el viral: hay que desplegarlo de nuevo.');
  const texto = String(m.text ?? m.caption ?? '').trim();

  // 1. Un video adjunto: a R2 (subidos/<id>.mp4) y el workflow con archivo_r2.
  const video = m.video ?? (m.document && /^video\//.test(m.document.mime_type ?? '') ? m.document : null);
  if (video) {
    if ((video.file_size ?? 0) > MAX_BYTES_TELEGRAM) return dep.enviar('Ese video pesa más de 20 MB y Telegram no me deja bajarlo. Subilo desde el panel (Reel viral, hasta 80 MB) o mandame el link.');
    const escrito = leerPedidoEscrito(texto);
    const id = nuevoIdDeViral(dep.ahora());
    const { bytes } = await dep.descargar(video.file_id);
    const clave = `subidos/${id}.mp4`;
    await dep.render.put(clave, bytes, { httpMetadata: { contentType: 'video/mp4' } });
    const r = await pedirViral(ctxDe(dep), { id, archivoR2: clave, tramo: escrito.tramo, hacerNota: escrito.hacerNota, recorte: escrito.recorte });
    return dep.enviar(respuestaDePedido(r));
  }

  // 2. La respuesta a una pregunta en curso (tramo, guion o nota).
  const espera = await dep.kv.get(CLAVE_ESPERA, 'json');
  if (espera && !/^\/?viral\b/i.test(texto)) {
    await dep.kv.delete(CLAVE_ESPERA);
    if (/^\/?(cancelar|no|nada)\b/i.test(texto)) return dep.enviar('Listo, no hago nada.');
    if (espera.que === 'tramo') return dep.enviar(respuestaDePedido(await derivarViral(ctxDe(dep), espera.id, { que: 'corte', tramo: texto })));
    if (espera.que === 'guion') {
      const locutor = /^locutor\s*:/i.test(texto) || (espera.voz === 'locutor' && !/^locutora\s*:/i.test(texto));
      const guion = texto.replace(/^locutor[a]?\s*:\s*/i, '').trim();
      return dep.enviar(respuestaDePedido(await derivarViral(ctxDe(dep), espera.id, { que: 'locutora', n: espera.n, voz: locutor ? 'locutor' : 'locutora', guion, audio: espera.audio })));
    }
    if (espera.que === 'texto') {
      const r = await publicarViral(ctxDe(dep), espera.id, { n: espera.n ?? 1, modo: 'solo-reel', texto });
      if (r.error) await dep.kv.put(CLAVE_ESPERA, JSON.stringify(espera), { expirationTtl: TTL_ESPERA }); // sigue esperando el texto bien escrito
      return dep.enviar(r.error ? `${r.error} Mandámelo de nuevo, o «cancelar».` : r.texto);
    }
    if (espera.que === 'nota') {
      const r = await sinNotaViral(ctxDe(dep), espera.id, texto);
      return dep.enviar(r.error ?? r.texto, r.ok ? { botones: [[{ text: '✅ Publicar', callback_data: `vr:pub:${espera.id}` }]] } : {});
    }
  }

  // 3. «viral <link> [tramo] [sin nota] [recortar]».
  const escrito = leerPedidoEscrito(texto);
  if (!escrito.link) return dep.enviar('Para un reel viral mandame «viral» y el link, por ejemplo: viral https://x.com/… 1:10-1:40 (el tramo es opcional, o «completo» para que vaya entero sin cortar; «recortar» para sacar un logo). También podés mandarme el video (hasta 20 MB). Cuando esté listo te pregunto si sale solo el reel o con nota.');
  return dep.enviar(respuestaDePedido(await pedirViral(ctxDe(dep), { link: escrito.link, tramo: escrito.tramo, hacerNota: escrito.hacerNota, recorte: escrito.recorte, forzar: escrito.forzar })));
}

async function alApretar(dep, cb) {
  await dep.responderBoton(cb.id);
  const [, accion, id, nCrudo] = String(cb.data ?? '').split(':');
  if (!ID_DE_PEDIDO.test(id ?? '')) return null;
  const n = nCrudo ? Number(nCrudo) : null;
  const ctx = ctxDe(dep);
  const p = await leerPedido(dep.db, id);
  if (!p) return dep.enviar('No encuentro ese pedido de viral.');
  const resumen = await leerResumen(dep.render, id);
  const opciones = resumen?.opciones ?? [];
  const necesitaOpcion = !n && opciones.length > 1;

  if (accion === 'pub') {
    if (necesitaOpcion) return dep.enviar('¿Cuál de las opciones se publica?', { botones: botonesDeOpciones(id, 'pub', opciones) });
    const k = n ?? 1;
    const borrador = !p.notaId && !p.sinNota ? await leerNotaDelPedido(dep.render, dep.db, p) : null;
    if (borrador) {
      return dep.enviar(`Opción ${k}. La nota «${borrador.titulo}»: ¿sale ya con el reel o queda en borrador para revisarla en el panel?`, {
        botones: [[{ text: '📰 Nota y reel ahora', callback_data: `vr:np:${id}:${k}` }], [{ text: '📝 Nota en borrador', callback_data: `vr:nb:${id}:${k}` }, { text: 'Cancelar', callback_data: `vr:no:${id}` }]],
      });
    }
    const r = await publicarViral(ctx, id, { n: k, modo: 'nota-publicada' });
    return dep.enviar(r.error ?? r.texto);
  }
  if (accion === 'solo') {
    if (necesitaOpcion) return dep.enviar('¿Cuál de las opciones sale?', { botones: botonesDeOpciones(id, 'solo', opciones) });
    await dep.kv.put(CLAVE_ESPERA, JSON.stringify({ que: 'texto', id, n: n ?? 1 }), { expirationTtl: TTL_ESPERA });
    return dep.enviar('Solo el reel, sin nota. Mandame el texto del posteo: la primera línea es el título y abajo una o dos frases de qué muestra el video. Si hay que nombrar a alguien o una cuenta, ponela. «cancelar» para dejarlo.');
  }
  if (accion === 'np' || accion === 'nb') {
    if (cb.message?.message_id) await dep.quitarBotones(cb.message.message_id);
    const r = await publicarViral(ctx, id, { n: n ?? 1, modo: accion === 'np' ? 'nota-publicada' : 'nota-borrador' });
    return dep.enviar(r.error ?? r.texto);
  }
  if (accion === 'son') {
    if (necesitaOpcion) return dep.enviar('¿A qué opción le cambio el sonido o la voz?', { botones: botonesDeOpciones(id, 'son', opciones) });
    const e = estadoDePedido(p);
    return dep.enviar(`Sonido y voz. Elegí las tres cosas y tocá «Armar así». La música es propia, sin derechos de nadie; con voz, la música y el sonido del video van bajitos debajo; sin voz no hay locución. Sin voz no gasta voz ni IA; con voz pide 1 audio (pedido tuyo: no le saca cupo a las piezas automáticas).\n\n${textoDelEstado(e)}`, { botones: botonesDeSonido(id, n ?? 1, e) });
  }
  if (accion === 'sd') {
    const e = estadoDeSonido(String(cb.data ?? '').split(':')[4]);
    if (!e) return null;
    if (cb.message?.message_id && dep.editarBotones) await dep.editarBotones(cb.message.message_id, botonesDeSonido(id, n ?? 1, e));
    return null;
  }
  if (accion === 'sg') {
    const e = estadoDeSonido(String(cb.data ?? '').split(':')[4]);
    if (!e) return null;
    const audio = palabraDeAudio({ original: e.original, musica: e.musica ? CATEGORIAS[e.musica].temas[0] : null });
    if (cb.message?.message_id) await dep.quitarBotones(cb.message.message_id);
    if (!e.voz) return dep.enviar(respuestaDePedido(await derivarViral(ctx, id, { que: 'audio', n: n ?? 1, audio, voz: 'no' })));
    // Con la misma voz y el mismo guion de antes, se repite (la memoria de voz no gasta cupo); si no, pide el guion.
    if (p.voz === e.voz && p.guion) return dep.enviar(respuestaDePedido(await derivarViral(ctx, id, { que: 'audio', n: n ?? 1, audio, voz: e.voz })));
    await dep.kv.put(CLAVE_ESPERA, JSON.stringify({ que: 'guion', id, n: n ?? 1, voz: e.voz, audio }), { expirationTtl: TTL_ESPERA });
    return dep.enviar(`Sale ${audioEnPalabras(leerAudio(audio))}, con ${e.voz === 'locutor' ? 'el locutor' : 'la locutora'}. Mandame el guion que lee (de 5 palabras a 600 letras). Pide 1 audio a la voz (pedido tuyo: no le saca cupo a las piezas automáticas). «cancelar» para dejarlo.`);
  }
  if (accion === 'au') {
    // Botones viejos de mensajes anteriores (antes del menú de sonido y voz): sólo el sonido, sin tocar la voz.
    const cod = String(cb.data ?? '').split(':')[4] ?? '';
    const audio = cod.startsWith('+') ? `original${cod}` : cod;
    if (cb.message?.message_id) await dep.quitarBotones(cb.message.message_id);
    return dep.enviar(respuestaDePedido(await derivarViral(ctx, id, { que: 'audio', n: n ?? 1, audio })));
  }
  if (accion === 'corte') {
    await dep.kv.put(CLAVE_ESPERA, JSON.stringify({ que: 'tramo', id }), { expirationTtl: TTL_ESPERA });
    return dep.enviar('¿Qué tramo? Escribilo así: 1:10-1:40 (minuto y segundo del video original), o «completo» para el video entero sin cortar (hasta 90 s). «cancelar» para dejarlo.');
  }
  if (accion === 'rec') {
    if (necesitaOpcion) return dep.enviar('¿Qué opción recorto?', { botones: botonesDeOpciones(id, 'rec', opciones) });
    return dep.enviar(respuestaDePedido(await derivarViral(ctx, id, { que: 'recorte', n: n ?? 1, recorte: 'centro' })));
  }
  if (accion === 'loc') {
    if (necesitaOpcion) return dep.enviar('¿Sobre qué opción va la locutora?', { botones: botonesDeOpciones(id, 'loc', opciones) });
    await dep.kv.put(CLAVE_ESPERA, JSON.stringify({ que: 'guion', id, n: n ?? 1 }), { expirationTtl: TTL_ESPERA });
    return dep.enviar('Mandame el guion que lee la locutora (de 5 palabras a 600 letras; el sonido del video queda de fondo). Para el locutor, empezá con «locutor:». Pide 1 audio a la voz (pedido tuyo: no le saca cupo a las piezas automáticas). «cancelar» para dejarlo.');
  }
  if (accion === 'sn') {
    await dep.kv.put(CLAVE_ESPERA, JSON.stringify({ que: 'nota', id }), { expirationTtl: TTL_ESPERA });
    return dep.enviar('Sin nota nueva: ¿a qué nota ya publicada enlaza el reel? Mandame el enlace o el código del final. «cancelar» para dejarlo.');
  }
  if (accion === 'des') {
    const r = await descartarViral(ctx, id);
    if (r.ok && cb.message?.message_id) await dep.quitarBotones(cb.message.message_id);
    return dep.enviar(r.error ?? r.texto);
  }
  if (accion === 'no') return dep.enviar('Cancelado: no se publicó nada.');
  return dep.enviar(`Ese botón no lo conozco (pedido «${ESTADOS[p.estado] ?? p.estado}»).`);
}
