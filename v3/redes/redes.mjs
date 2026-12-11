// Radar 3.0, las redes (etapa D, primera parte: los posteos de notas en Facebook y su espejo en Instagram). La lógica del Worker `radar-redes`
// (worker.mjs la arma con las dependencias de verdad). Todo se inyecta (fetch, reloj, cliente de Meta) para poder probarlo sin red.
//
//   Cron: cada 15 minutos de 7 a 23 de Balcarce una vuelta (elegir una nota y publicarla); a las 22:05 el resumen del día por Telegram.
//   REDES_ACTIVAS = «no» (por defecto): simula. Elige, arma el texto, lo anota en `publicaciones` con simulado = 1 y NO llama a Meta.
//   Secretos: META_TOKEN (para publicar de verdad) y TELEGRAM_TOKEN (para avisar). Binding DB (D1) y TELEGRAM (service binding a radar-telegram).

import { elegirParaFacebook, elegirEspejo, diaDeBalcarce, minutoDelDia, rangoDelDia, motivoDeExclusion, tipoDeNota, sePuedeConPlacaSola, saleEn } from './elegir.mjs';
import { conPlaca, nombreDePlaca, claveR2DePlaca, urlDePlaca, bajadaDeLaPlaca, PREFIJO_DE_PLACAS, NOMBRE_VALIDO, DIRECCION_DE_LAS_REDES } from './placa-clave.mjs';
import { textoFacebook, textoFacebookTarjeta, textoInstagram, SITIO } from './texto.mjs';
import { saleComoTarjeta, textoConMarca, esTarjeta, rangoDeLaPrueba } from './prueba-tarjeta.mjs';
import { publicarEnFacebook } from './facebook/publicar.mjs';
import { publicarEnInstagram } from './instagram/publicar.mjs';
import { crearCliente, ErrorMeta, PAGINA_DE_FACEBOOK, sinToken } from './meta.mjs';
import * as db from './db.mjs';
import * as dbp from './piezas-db.mjs';
import { planear, registrarResultado, lineasDeLasPiezas, validarRehacer, avisarVozPropia, reelsValidos } from './piezas-plan.mjs';
import { planearEnlaces, registrarEnlace } from './enlaces.mjs';
import { medirDia, compararSemanas, lineasDeLaComparacion } from './estadisticas.mjs';
import { claveDeVideo, servirVideo } from './video-publico.mjs';
import { esCronDeDisparo, dispararAcciones } from './disparar-acciones.mjs';
import { vigilarTokenDelReloj } from './vigilar-token-reloj.mjs';
import { correrProgramadas } from './programadas.mjs';
import { parteDelDia } from './parte.mjs';
import { youtubeMasVistos } from './youtube-tendencias.mjs';
import { cargarSiNoHay, leerToken, renovarSiToca, estadoPublico as estadoDelTokenDeThreads } from './threads-token.mjs';

/** El cron del resumen del día: 01:05 UTC = 22:05 de Balcarce. Cualquier otro cron es una vuelta. */
export const CRON_DEL_RESUMEN = '5 1 * * *';

/** Dónde vive el bot (el mismo de v3/redaccion/telegram/worker.mjs; una prueba controla que digan lo mismo). */
export const DIRECCION_TELEGRAM = 'https://radar-telegram.radarbalcarce.workers.dev';

/** La contraseña entre Workers, derivada del token del bot (igual que contrasenaDelWebhook del bot; una prueba lo controla). */
export async function contrasenaDelWebhook(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`radar-telegram:${token}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

const json = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

/** REDES_ACTIVAS: sólo «si» (o «sí») prende las redes de verdad. Cualquier otra cosa, o nada, simula. */
export const redesActivas = (env) => /^s[ií]$/i.test(String(env?.REDES_ACTIVAS ?? '').trim());
/** POSTEOS_ACTIVOS = no frena SÓLO los posteos de notas (Facebook y el espejo de Instagram); los reels y las historias siguen. Por defecto, activos. */
export const posteosActivos = (env) => !/^no$/i.test(String(env?.POSTEOS_ACTIVOS ?? 'si').trim());
/** POSTEOS_CON_PLACA (por defecto «si»): el posteo sale con la placa de la marca, nunca con la foto sola. Una nota sin placa dibujada espera a que el programa de GitHub la dibuje. */
export const posteosConPlaca = (env) => !/^no$/i.test(String(env?.POSTEOS_CON_PLACA ?? 'si').trim());
const baseDeLasPlacas = (env) => env?.URL_DE_REDES || DIRECCION_DE_LAS_REDES;
const espejoActivo = (env) => !/^no$/i.test(String(env?.INSTAGRAM_ESPEJO ?? 'si').trim());

const primeraLinea = (t) => String(t ?? '').split('\n')[0].trim();
const hora = (iso) => {
  const d = new Date(new Date(iso).getTime() - 3 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

/** Manda textos al dueño por el bot (POST /decir). Devuelve true si salieron. Sin token no hace nada. */
export async function decirPorTelegram(env, textos, fetchFn = fetch) {
  if (!env.TELEGRAM_TOKEN) return false;
  const lista = (Array.isArray(textos) ? textos : [textos]).filter((t) => typeof t === 'string' && t.trim());
  if (!lista.length) return true;
  try {
    // Con el enlace directo entre Workers (service binding TELEGRAM) si está; si no, por la dirección pública (pruebas).
    const llamar = env.TELEGRAM?.fetch ? (u, o) => env.TELEGRAM.fetch(u, o) : fetchFn;
    const r = await llamar(`${DIRECCION_TELEGRAM}/decir`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) },
      body: JSON.stringify({ textos: lista }),
    });
    return !!r.ok;
  } catch {
    return false;
  }
}

/** El texto del error para guardarlo: con el código de Meta entre corchetes y sin el token. */
function textoDeError(e, env) {
  const base = sinToken(e?.message ?? String(e), env.META_TOKEN);
  return (e instanceof ErrorMeta && e.codigo ? `[${e.codigo}] ${base}` : base).slice(0, 500);
}

/**
 * @param {object} [deps]
 * @param {Function} [deps.fetchFn]
 * @param {() => Date} [deps.ahora]
 * @param {(env) => object} [deps.clienteMeta]  por defecto crearCliente con META_TOKEN
 */
export function crearRedes(deps = {}) {
  const fetchFn = deps.fetchFn ?? fetch;
  const reloj = deps.ahora ?? (() => new Date());
  const clienteMeta = deps.clienteMeta ?? ((env) => crearCliente({ token: env.META_TOKEN, paginaId: env.PAGINA_DE_FACEBOOK || PAGINA_DE_FACEBOOK, fetchFn }));
  const sitioDe = (env) => env.SITIO || SITIO;

  /** Anota y publica (o simula) una nota en una red. Devuelve lo que pasó. */
  async function publicarUna(env, { red, nota, tipo, simulado, ahora, hechas, formato = 'foto' }) {
    const sitio = sitioDe(env);
    // formato 'tarjeta' (sólo Facebook): la prueba de tarjetas de enlace (prueba-tarjeta.mjs). Se anota con su marca para poder compararla.
    const tarjeta = red === 'facebook' && formato === 'tarjeta';
    const texto = tarjeta ? textoConMarca(textoFacebookTarjeta(nota)) : red === 'facebook' ? textoFacebook(nota, sitio) : textoInstagram(nota, sitio);
    const id = await db.anotarIntento(env, {
      red, notaId: nota.id, seccion: nota.seccion, tipo, cuando: ahora.toISOString(), dia: diaDeBalcarce(ahora), estado: simulado ? 'simulado' : 'enviando', simulado, texto,
    });
    const base = { red, notaId: nota.id, titulo: nota.titulo, tipo, texto };
    if (!id) return { ...base, omitida: 'ya-estaba-anotada' };
    if (simulado) return { ...base, simulado: true };
    try {
      const cliente = clienteMeta(env);
      const publicar = red === 'facebook' ? publicarEnFacebook : publicarEnInstagram;
      const r = await publicar({ cliente, nota, sitio, ...(tarjeta ? { formato: 'tarjeta' } : {}) });
      await db.cerrarIntento(env, id, { estado: 'ok', idMeta: r.id });
      return { ...base, ok: true, idMeta: r.id };
    } catch (e) {
      const error = textoDeError(e, env);
      await db.cerrarIntento(env, id, { estado: 'error', error });
      // Un token muerto se avisa una sola vez por día: todo lo demás se ve en el resumen.
      if (e instanceof ErrorMeta && e.tokenMuerto && !hechas.some((h) => h.estado === 'error' && /^\[190\]/.test(h.error ?? ''))) {
        await decirPorTelegram(env, 'Las redes no pueden publicar: el token de Meta (META_TOKEN) venció o lo revocaron. Hay que cargar uno nuevo en GitHub Secrets y volver a subir «redes».', fetchFn);
      }
      return { ...base, error };
    }
  }

  /** Los nombres de las placas que ya están dibujadas en R2 (una sola lectura de la lista). */
  async function placasDibujadas(env) {
    const nombres = new Set();
    let cursor;
    do {
      const r = await env.PLACAS.list({ prefix: PREFIJO_DE_PLACAS, cursor });
      for (const o of r.objects ?? []) nombres.add(o.key.slice(PREFIJO_DE_PLACAS.length));
      cursor = r.truncated ? r.cursor : undefined;
    } while (cursor);
    return nombres;
  }

  /** Las notas con la placa en lugar de la foto; las que todavía no tienen placa dibujada no entran (esperan). Sin el depósito, ninguna entra. */
  async function notasConLaPlaca(env, notas) {
    if (!env.PLACAS?.list) return [];
    const hay = await placasDibujadas(env);
    const base = baseDeLasPlacas(env);
    return notas.filter((n) => (n.foto?.url || sePuedeConPlacaSola(n)) && hay.has(nombreDePlaca(n))).map((n) => conPlaca(n, base));
  }

  /** Los ids de las notas que contó un repaso hoy o ayer (en curso, listo o publicado): una nota sale en UN formato, no como posteo y además en un resumen (Hernán, 23/10). */
  async function notasEnRepasos(env, { ahora, simulado }) {
    const ids = new Set();
    for (const dia of [diaDeBalcarce(ahora), diaDeBalcarce(new Date(ahora.getTime() - 24 * 3600 * 1000))]) {
      const filas = await dbp.piezasDelDia(env, dia, simulado).catch(() => []);
      for (const f of filas) if (['en-curso', 'lista', 'publicada'].includes(f.estado)) for (const id of f.notas ?? []) ids.add(id);
    }
    return [...ids];
  }

  /** Una vuelta: a lo sumo un posteo de Facebook y un espejo de Instagram. */
  async function vuelta(env, { ahora = reloj() } = {}) {
    const simulado = !redesActivas(env);
    const dia = diaDeBalcarce(ahora);
    if (!posteosActivos(env)) return { simulado, dia, notasMiradas: 0, facebook: null, instagram: null, motivo: 'posteos-apagados' };
    let notas = await db.notasParaRedes(env, { desdeISO: new Date(ahora.getTime() - 24 * 3600 * 1000).toISOString(), conBorradores: simulado });
    const todas = notas;
    notas = todas.filter((n) => saleEn(n, 'facebook'));
    const miradas = notas.length;
    if (!simulado && posteosConPlaca(env)) notas = await notasConLaPlaca(env, notas);
    let hechas = await db.publicacionesDelDia(env, dia, simulado);
    const resultado = { simulado, dia, notasMiradas: miradas, conPlaca: notas.length, facebook: null, instagram: null, motivo: null };

    const dec = elegirParaFacebook({ notas, hechas, enRepasos: await notasEnRepasos(env, { ahora, simulado }), ahora, conPlaca: posteosConPlaca(env) });
    if (dec.nota) {
      const formato = saleComoTarjeta({ env, dia, nota: dec.nota, tipo: dec.tipo, hechas }) ? 'tarjeta' : 'foto';
      resultado.facebook = await publicarUna(env, { red: 'facebook', nota: dec.nota, tipo: dec.tipo, simulado, ahora, hechas, formato });
      hechas = await db.publicacionesDelDia(env, dia, simulado);
    } else {
      resultado.motivo = dec.motivo;
      resultado.descartes = dec.descartes ?? null;
    }

    if (espejoActivo(env)) {
      const esp = elegirEspejo({ notas: notas.filter((n) => saleEn(n, 'instagram')), hechas, ahora });
      if (esp.nota) resultado.instagram = await publicarUna(env, { red: 'instagram', nota: esp.nota, tipo: esp.tipo, simulado, ahora, hechas });
    }
    return resultado;
  }

  /** Las notas que podrían salir hoy en Facebook (por si toca), con el nombre de su placa y si ya está dibujada. */
  async function candidatas(env, { ahora = reloj(), id = null } = {}) {
    if (id) {
      const una = (await db.notasParaRedes(env, { desdeISO: new Date(ahora.getTime() - 7 * 24 * 3600 * 1000).toISOString(), conBorradores: false })).find((n) => n.id === id);
      const hay1 = env.PLACAS?.list ? await placasDibujadas(env) : new Set();
      const n = una && (una.foto?.url || sePuedeConPlacaSola(una)) ? una : null;
      return { dia: diaDeBalcarce(ahora), activos: posteosActivos(env), notas: n ? [{ id: n.id, titulo: n.titulo, bajada: bajadaDeLaPlaca(n), enDosLineas: n.enDosLineas, seccion: n.seccion, deBalcarce: tipoDeNota(n) === 'local', foto: n.foto, publicada: n.publicada, nombre: nombreDePlaca(n), dibujada: hay1.has(nombreDePlaca(n)) }] : [] };
    }
    const notas = await db.notasParaRedes(env, { desdeISO: new Date(ahora.getTime() - 24 * 3600 * 1000).toISOString(), conBorradores: false });
    const hechas = await db.publicacionesDelDia(env, diaDeBalcarce(ahora), false);
    const salieron = new Set(hechas.filter((h) => h.red === 'facebook' && h.estado !== 'error').map((h) => h.notaId));
    const hay = env.PLACAS?.list ? await placasDibujadas(env) : new Set();
    const lista = notas.filter((n) => !salieron.has(n.id) && !motivoDeExclusion(n, { ahora, conPlaca: true })).slice(0, 30)
      .map((n) => ({ id: n.id, titulo: n.titulo, bajada: bajadaDeLaPlaca(n), enDosLineas: n.enDosLineas, seccion: n.seccion, deBalcarce: tipoDeNota(n) === 'local', foto: n.foto, publicada: n.publicada, nombre: nombreDePlaca(n), dibujada: hay.has(nombreDePlaca(n)) }));
    return { dia: diaDeBalcarce(ahora), activos: posteosActivos(env), notas: lista };
  }

  /** Vuelve a publicar una nota (a mano) con su placa. La placa tiene que estar dibujada: si no, 409 con el nombre que falta. */
  async function repetir(env, { id, redes = ['facebook', 'instagram'] } = {}, { ahora = reloj() } = {}) {
    if (!id || !/^[A-Za-z0-9_-]{1,40}$/.test(String(id))) return { error: 'falta el id de la nota', status: 400 };
    if (!redesActivas(env)) return { error: 'las redes están en simulación (REDES_ACTIVAS no es «si»): no se repite nada', status: 409 };
    if (!env.PLACAS?.head) return { error: 'el Worker no tiene el depósito de placas (PLACAS)', status: 503 };
    const notas = await db.notasParaRedes(env, { desdeISO: new Date(ahora.getTime() - 7 * 24 * 3600 * 1000).toISOString(), conBorradores: false });
    const nota = notas.find((n) => n.id === id);
    if (!nota) return { error: 'no encuentro esa nota entre las publicadas de los últimos 7 días', status: 404 };
    if (!nota.foto?.url && !sePuedeConPlacaSola(nota)) return { error: 'la nota no tiene foto', status: 409 };
    const nombre = nombreDePlaca(nota);
    if (!(await env.PLACAS.head(claveR2DePlaca(nombre)))) return { error: 'sin-placa', nombre, status: 409, ayuda: 'dibujarla con el workflow «Radar 3.0: piezas de redes» (campo repetir)' };
    const conLaPlaca = conPlaca(nota, baseDeLasPlacas(env));
    const tipo = tipoDeNota(nota) ?? 'local';
    const salida = { id, nombre, placa: urlDePlaca(nota, baseDeLasPlacas(env)), redes: {} };
    for (const red of redes.filter((r) => r === 'facebook' || r === 'instagram')) {
      await db.reemplazarAnteriores(env, { red, notaId: id });
      const r = await publicarUna(env, { red, nota: conLaPlaca, tipo, simulado: false, ahora, hechas: [] });
      if (!r.ok) await db.restaurarAnteriores(env, { red, notaId: id });
      salida.redes[red] = r.ok ? { ok: true, idMeta: r.idMeta } : { ok: false, error: r.error ?? r.omitida };
    }
    return salida;
  }

  /** El resumen del día por Telegram: qué se publicó (o qué se habría publicado) y qué falló. */
  async function resumen(env, { ahora = reloj() } = {}) {
    const simulado = !redesActivas(env);
    const dia = diaDeBalcarce(ahora);
    const filas = await db.publicacionesDelDia(env, dia, simulado);
    const buenas = filas.filter((h) => h.estado === 'ok' || h.estado === 'simulado' || h.estado === 'enviando');
    const errores = filas.filter((h) => h.estado === 'error');
    const fb = buenas.filter((h) => h.red === 'facebook');
    const ig = buenas.filter((h) => h.red === 'instagram');

    // Pulido el 10/12/2026 (Hernán: «es medio raro el resumen de lo que llega a Instagram… mucha información toda junta»): un bloque por tema con su emoji;
    // un posteo que salió en Facebook y en Instagram se nombra una sola vez; la comparación semana contra semana entera, sólo los lunes (los otros días, una línea).
    const [, mes, d] = dia.split('-');
    const lineas = [`📱 Redes de hoy (${Number(d)}/${Number(mes)})${simulado ? ' · SIMULADAS: REDES_ACTIVAS está en «no»' : ''}`, ''];
    const piezas = await dbp.piezasDelDia(env, dia, simulado).catch(() => []);
    lineas.push(...lineasDeLasPiezas(piezas, simulado));
    if (fb.length || ig.length) {
      const porTexto = new Map();
      for (const h of [...fb, ...ig]) {
        const t = primeraLinea(h.texto).slice(0, 90);
        const x = porTexto.get(t) ?? { cuando: h.cuando, redes: new Set() };
        x.redes.add(h.red === 'facebook' ? (esTarjeta(h) ? 'Facebook (enlace)' : 'Facebook') : 'Instagram');
        porTexto.set(t, x);
      }
      lineas.push(`📝 Posteos: ${porTexto.size} (${fb.length} en Facebook, ${ig.length} en Instagram)`);
      for (const [t, x] of porTexto) { const r = [...x.redes].sort().join(' y '); lineas.push(`   ${hora(x.cuando)} · ${t}${r === 'Facebook y Instagram' ? '' : ` · ${r}`}`); }
    }
    const otras = [['bluesky', '🦋 Bluesky'], ['threads', '🧵 Threads']].map(([red, nombre]) => [nombre, buenas.filter((h) => h.red === red).length]).filter(([, n]) => n);
    if (otras.length) lineas.push(otras.map(([nombre, n]) => `${nombre} ${n}`).join(' · '));
    if (errores.length) {
      lineas.push(`❌ Fallaron ${errores.length} ${errores.length === 1 ? 'intento' : 'intentos'}:`);
      for (const h of errores.slice(0, 5)) lineas.push(`   ${hora(h.cuando)} · ${h.red} · ${String(h.error ?? 'sin detalle').slice(0, 120)}`);
    }
    // Las estadísticas del día (visitas, alcance, seguidores, lo publicado) se miden y se guardan. Si algo falla, el resumen sale igual.
    try {
      await medirDia(env, { ahora, dia, simulado, clienteMeta, fetchFn });
      const comp = lineasDeLaComparacion(await compararSemanas(env, dia), { corto: new Date(`${dia}T12:00:00Z`).getUTCDay() !== 1 });
      if (comp.length) lineas.push('', ...comp);
    } catch (e) { console.error(`estadisticas: ${e.message}`); }
    if (!fb.length && !ig.length && !errores.length && !piezas.length) lineas.push('No hubo nada que publicar (ninguna nota con foto, sin tono triste, de Balcarce o muy contada).');
    const salio = await decirPorTelegram(env, lineas.join('\n'), fetchFn);
    return { dia, simulado, facebook: fb.length, instagram: ig.length, errores: errores.length, avisado: salio, lineas };
  }

  async function autorizado(pedido, env) {
    if (!env.TELEGRAM_TOKEN) return json({ error: 'sin token' }, 503);
    const esperada = await contrasenaDelWebhook(env.TELEGRAM_TOKEN);
    const recibida = pedido.headers.get('x-radar-contrasena') ?? '';
    let dif = esperada.length ^ recibida.length;
    for (let i = 0; i < esperada.length; i += 1) dif |= esperada.charCodeAt(i) ^ (recibida.charCodeAt(i) || 0);
    return dif === 0 ? null : json({ error: 'no' }, 403);
  }

  /** GET /salud (abierto) · POST /vuelta y POST /resumen (piden x-radar-contrasena; en simulación aceptan {"ahora": ISO} para ensayar a otra hora). */
  async function manejar(pedido, env) {
    const url = new URL(pedido.url);
    if (pedido.method === 'GET' && url.pathname === '/salud') {
      const ahora = reloj();
      const ultima = await db.ultimaPublicacion(env).catch(() => null);
      return json({
        ok: true, activas: redesActivas(env), espejoEnInstagram: espejoActivo(env), ahora: ahora.toISOString(), dia: diaDeBalcarce(ahora), minutoDelDia: minutoDelDia(ahora),
        ultima, posteosActivos: posteosActivos(env), conPlaca: posteosConPlaca(env), pruebaTarjeta: rangoDeLaPrueba(env), claves: { meta: !!env.META_TOKEN, telegram: !!env.TELEGRAM_TOKEN },
      });
    }
    if (pedido.method === 'POST' && (url.pathname === '/vuelta' || url.pathname === '/resumen')) {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      const opciones = {};
      if (cuerpo?.ahora && !redesActivas(env)) {
        const d = new Date(cuerpo.ahora);
        if (!Number.isNaN(d.getTime())) opciones.ahora = d;
      }
      return json(url.pathname === '/vuelta' ? await vuelta(env, opciones) : await resumen(env, opciones));
    }
    // Las piezas de video: el programa de GitHub Actions (v3/redes/piezas/correr.mjs) pide el plan, arma las piezas con la voz y cuenta cómo salió. Mismo candado que /vuelta.
    if (pedido.method === 'POST' && (url.pathname === '/piezas/plan' || url.pathname === '/piezas/resultado')) {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      if (url.pathname === '/piezas/resultado') {
        const r = await registrarResultado(env, cuerpo, { ahora: reloj(), avisar: (t) => decirPorTelegram(env, t, fetchFn) });
        return json(r, r.error ? 400 : 200);
      }
      const simulado = !redesActivas(env);
      const opciones = { simulado };
      if (cuerpo?.ahora && simulado) { const d = new Date(cuerpo.ahora); if (!Number.isNaN(d.getTime())) opciones.ahora = d; }
      if (!opciones.ahora) opciones.ahora = reloj();
      if (Array.isArray(cuerpo?.solo) && cuerpo.solo.length && simulado) opciones.solo = cuerpo.solo.map(String);
      if (Array.isArray(cuerpo?.conDatos)) opciones.conDatos = cuerpo.conDatos.map(String);
      // `rehacer: [id]` (a mano, sólo con las redes reales): vuelve a armar y publicar esa pieza hoy aunque esté fuera de ventana. El reloj nunca lo manda.
      if (cuerpo?.rehacer !== undefined && !(Array.isArray(cuerpo.rehacer) && !cuerpo.rehacer.length)) {
        const mal = validarRehacer(Array.isArray(cuerpo.rehacer) ? cuerpo.rehacer.map(String) : cuerpo.rehacer);
        if (mal) return json({ error: mal }, 400);
        if (simulado) return json({ error: 'rehacer sólo vale con las redes prendidas (REDES_ACTIVAS = si)' }, 400);
        opciones.rehacer = cuerpo.rehacer.map(String);
      }
      const plan = await planear(env, opciones);
      if (!simulado) { try { await avisarVozPropia(env, plan.avisos, { avisar: (t) => decirPorTelegram(env, t, fetchFn), ahora: reloj() }); } catch { /* el aviso es un extra */ } }
      return json({ activas: !simulado, ...plan });
    }
    // Bluesky y Threads: el programa de GitHub Actions (v3/redes/piezas/enlaces.mjs) pide qué notas toca publicar, dibuja la imagen de enlace, llama a las APIs y cuenta cómo salió.
    if (pedido.method === 'POST' && (url.pathname === '/enlaces/plan' || url.pathname === '/enlaces/resultado')) {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      if (url.pathname === '/enlaces/resultado') {
        const r = await registrarEnlace(env, cuerpo);
        return json(r, r.error ? 400 : 200);
      }
      const simulado = !redesActivas(env);
      const opciones = { simulado, redes: Array.isArray(cuerpo?.redes) ? cuerpo.redes.map(String) : [], ahora: reloj() };
      if (cuerpo?.ahora && simulado) { const d = new Date(cuerpo.ahora); if (!Number.isNaN(d.getTime())) opciones.ahora = d; }
      return json({ activas: !simulado, ...(await planearEnlaces(env, opciones)) });
    }
    // El token de Threads vigente (threads-token.mjs): los programas de GitHub Actions lo piden acá con la contraseña de siempre; si no hay, usan el secreto THREADS_TOKEN.
    // /threads/token/cargar lo usa el workflow de despliegue para el PRIMER token (no pisa uno que ya sirva). Nunca se registra el token.
    if (pedido.method === 'POST' && (url.pathname === '/threads/token' || url.pathname === '/threads/token/cargar')) {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      try {
        if (url.pathname === '/threads/token/cargar') return json(await cargarSiNoHay(env, cuerpo?.token, { ahora: reloj() }));
        const f = await leerToken(env);
        return f?.token ? json({ token: f.token, vence: f.vence, actualizado: f.actualizado }) : json({ error: 'sin token' }, 404);
      } catch { return json({ error: 'no se pudo leer' }, 500); }
    }
    // El video listo para Buffer (TikTok, YouTube, X): listos/<huella>/<nombre>.mp4 del depósito del render; GET, HEAD y Range (video-publico.mjs). Reemplaza la ruta /video/ del Worker viejo de tareas.
    if ((pedido.method === 'GET' || pedido.method === 'HEAD') && url.pathname.startsWith('/video/')) {
      const clave = claveDeVideo(url.pathname);
      if (!clave) return json({ error: 'no encontrado' }, 404);
      return servirVideo(pedido, env.PLACAS, clave);
    }
    // La placa dibujada, para que Meta la baje (pública): placas/<id>-<huella>.jpg en el depósito R2.
    if (pedido.method === 'GET' && url.pathname.startsWith('/placa/')) {
      const nombre = decodeURIComponent(url.pathname.slice('/placa/'.length));
      if (!NOMBRE_VALIDO.test(nombre) || !env.PLACAS?.get) return json({ error: 'no encontrado' }, 404);
      const objeto = await env.PLACAS.get(claveR2DePlaca(nombre));
      if (!objeto) return json({ error: 'no encontrado' }, 404);
      return new Response(objeto.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
    }
    // Qué placas hay que dibujar: las notas que hoy podrían salir a Facebook (el programa de GitHub las dibuja y las sube a R2).
    if (pedido.method === 'POST' && url.pathname === '/posteos/candidatas') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      return json(await candidatas(env, { id: cuerpo?.id ? String(cuerpo.id) : null }));
    }
    // Volver a publicar UNA nota a mano, con su placa: POST /posteos/repetir {"id": "ls3twi6", "redes": ["facebook", "instagram"]}. Salta el «una vez por red».
    if (pedido.method === 'POST' && url.pathname === '/posteos/repetir') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      const r = await repetir(env, cuerpo);
      return json(r, r.error ? (r.status ?? 400) : 200);
    }
    // El enlace al reel en la nota, para los reels subidos a mano (publicar-reel-a-mano.mjs, que corre en GitHub Actions y no tiene la base): POST /reels/enlazar {notaId, facebook, instagram}.
    // Mismas validaciones que el reel de una pieza del sistema (reelsValidos): sólo https de Facebook e Instagram. 404 si la nota no existe.
    if (pedido.method === 'POST' && url.pathname === '/reels/enlazar') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      let cuerpo = {};
      try { cuerpo = await pedido.json(); } catch { /* sin cuerpo */ }
      const notaId = String(cuerpo?.notaId ?? '');
      if (!/^[a-z0-9-]{3,80}$/i.test(notaId)) return json({ error: 'notaId no válido' }, 400);
      const reels = reelsValidos(cuerpo);
      if (!Object.keys(reels).length) return json({ error: 'ninguna dirección válida (https://www.facebook.com/… o https://www.instagram.com/…)' }, 400);
      let hecho = false;
      try { hecho = await dbp.anotarReelEnLaNota(env, notaId, reels); } catch { return json({ error: 'no se pudo anotar' }, 500); }
      return hecho ? json({ ok: true, notaId, reels }) : json({ error: 'la nota no existe' }, 404);
    }
    // Lo que la vigilancia necesita: por red, lo publicado de verdad en las últimas 24 horas (GET, con contraseña). Con las redes apagadas, `activas` es false y no se juzga nada.
    if (pedido.method === 'GET' && url.pathname === '/actividad') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      const ahora = reloj();
      const desde = new Date(ahora.getTime() - 24 * 3600 * 1000).toISOString();
      const redes = await db.actividadDeRedes(env, { desdeISO: desde, redes: ['facebook', 'instagram', 'bluesky', 'threads', 'x'] }).catch(() => null);
      const threadsToken = await estadoDelTokenDeThreads(env, ahora);
      return redes ? json({ ok: true, activas: redesActivas(env), ahora: ahora.toISOString(), desde, redes, threadsToken }) : json({ error: 'no se pudo leer' }, 500);
    }
    // El parte del día para el informe de las 8 de la vigilancia (parte.mjs).
    if (pedido.method === 'GET' && url.pathname === '/parte') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      const dia = url.searchParams.get('dia') || diaDeBalcarce(reloj());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return json({ error: 'dia' }, 400);
      return json(await parteDelDia(env, dia));
    }
    // Lo más visto de YouTube Argentina, para el mensaje de tendencias de la vigilancia (youtube-tendencias.mjs). Sólo lectura; nunca tira.
    if (pedido.method === 'GET' && url.pathname === '/youtube-tendencias') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      return json(await youtubeMasVistos(env, { fetchFn }));
    }
    if (pedido.method === 'GET' && url.pathname === '/piezas/estado') {
      const no = await autorizado(pedido, env);
      if (no) return no;
      const ahora = reloj();
      const dia = url.searchParams.get('dia') || diaDeBalcarce(ahora);
      return json({ dia, simulado: !redesActivas(env), piezas: await dbp.piezasDelDia(env, dia, !redesActivas(env)) });
    }
    return json({ error: 'no encontrado' }, 404);
  }

  async function programado(evento, env) {
    // Los crons que sólo despiertan un workflow de GitHub Actions (piezas y fotos propias; disparar-acciones.mjs): no son una vuelta de posteos.
    if (esCronDeDisparo(evento?.cron)) {
      return dispararAcciones(evento, env, { fetchFn: deps.fetchGithub ?? fetchFn, avisar: (t) => decirPorTelegram(env, t, fetchFn), esperar: deps.esperar,
        acciones: { 'renovar-token-threads': () => renovarSiToca(env, { ahora: reloj(), fetchFn }),
          'vigilar-token-reloj': () => vigilarTokenDelReloj(env, { ahora: reloj(), fetchFn: deps.fetchGithub ?? fetchFn, avisar: (t) => decirPorTelegram(env, t, fetchFn) }) } });
    }
    if (evento?.cron === CRON_DEL_RESUMEN) return resumen(env);
    // Las publicaciones programadas (notas propias y reels a mano a hora fija; programadas.mjs), antes de la vuelta de posteos. Nunca la frenan.
    await correrProgramadas(env, { ahora: reloj(), fetchFn: deps.fetchGithub ?? fetchFn, avisar: (t) => decirPorTelegram(env, t, fetchFn) }).catch(() => {});
    return vuelta(env);
  }

  return { vuelta, resumen, manejar, programado, publicarUna, repetir, candidatas };
}

export { rangoDelDia };
