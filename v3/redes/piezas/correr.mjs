// El programa que arma las piezas de video del día (Radar 3.0, etapa D). Corre en GitHub Actions (workflow «Radar 3.0: piezas de redes», v3-piezas.yml), porque dibujar (resvg) y
// juntar (ffmpeg) no entra en un Worker. NO decide qué toca: se lo pide al Worker `radar-redes` (POST /piezas/plan, que lo saca de la tabla de horarios y de la base del núcleo y
// lo reserva), y después le cuenta cómo salió (POST /piezas/resultado). Para cada pieza del plan:
//   1. junta los datos que no están en la base (clima, farmacia, efeméride) y la arma (armadores.mjs);
//   2. pide la voz a Gemini (la de hoy, CRITERIO-REDES.md § 6; cupo 10 audios por día; si no hay cupo, la pieza NO sale, nunca con otra voz);
//   3. dibuja el video con la voz y los subtítulos de la voz (render.mjs);
//   4. ENSAYO (REDES_ACTIVAS «no» en el Worker): sin GEMINI_API_KEY_REDES_V3 el video sale MUDO (subtítulos estimados, el .json dice «sin voz: ensayo»); guarda el mp4 y el registro de lo que HABRÍA publicado y cuándo, y NO llama a Meta. REAL («si»): publica reel e historia en las dos redes.
// Ninguna clave va en el código: GEMINI_API_KEY_REDES (o GEMINI_API_KEY_REDES_V3), META_TOKEN y TELEGRAM_TOKEN llegan por el entorno desde GitHub Secrets.
//
//   node v3/redes/piezas/correr.mjs                 lo que toca ahora
//   SOLO=clima-manana,noticia1 node …/correr.mjs    ensayar esas piezas a mano (sólo con las redes apagadas; no mira el horario pero sí el cupo de voz)
//   AHORA=2026-11-03T13:00:00Z node …/correr.mjs    ensayar a otra hora (sólo con las redes apagadas)
//   REHACER=efemeride node …/correr.mjs             volver a armar y PUBLICAR esa pieza hoy, fuera de ventana (sólo con las redes prendidas; la anterior queda «rehecha»)
//   PLAN_PIEZAS=plan.json node …/correr.mjs --que-toca   pide el plan, lo guarda en plan.json y dice cuántas piezas tocan (hay=si/no) sin armar nada; después, con el mismo PLAN_PIEZAS, la corrida de verdad usa ese plan
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import {
  armarClima, armarRepaso, armarEfemeride, armarFarmacia, armarParticipa, armarAgenda, armarUtiles, armarFeriado, armarAviso, armarNotaPropia, armarNumeroDelDia, armarPiezaEscrita, armarCarrusel, armarCarruselSemana, armarCarruselFinde, armarCarruselClima,
} from './armadores.mjs';
import {
  avisoDelClima, datosDelFeriado, efemerideDelDia, eventosParaLaAgenda, fechaLarga, feriadoDelDia, leerClima, leerClimaSemana, leerFarmaciaDeTurno,
} from './datos.mjs';
import { datosDelClimaSemanal } from './clima-semanal.mjs';
import { condicionalesQueTocan, relojDeBalcarce } from '../piezas-del-dia.mjs';
import {
  accionesConTexto, accionesDeCarrusel, nombreDeLamina, publicarCarrusel, publicarPieza, publicarPorBuffer, simularBuffer, simularPublicacion, tapaDeLaPieza, textoDePieza,
} from './publicar.mjs';
import { claveR2DePlaca } from '../placa-clave.mjs';
import { contrasenaDelWebhook } from '../redes.mjs';
import { diaDeBalcarce } from '../elegir.mjs';
import { contarPalabras } from './voz.mjs';
import { kit3Prendido } from '../kit3/variables.mjs';
import { CIERRE_DESPUES_DE_LA_VOZ, FINDE } from './variables.mjs';
import { tarjetaDeServicio, tarjetasPrendidas, REDES_DE_TARJETA } from './tarjeta-servicio.mjs';
import { sinSecretos, crearClienteBluesky, HANDLE_BLUESKY } from '../bluesky.mjs';
import { crearClienteThreads } from '../threads.mjs';
import { tokenVigente } from '../threads-token.mjs';
import { publicarVideosSociales, simularVideosSociales } from './videos-sociales.mjs';
import { hayCredencialesDeYoutube, crearClienteDeYoutube } from '../youtube.mjs';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
export const DIRECCION_DE_LAS_REDES = 'https://radar-redes.radarbalcarce.workers.dev';

/** Falta un dato de afuera (el clima no responde, no hay farmacia ni efeméride preparada): la pieza no sale ahora y se vuelve a intentar. */
export class SinDatos extends Error {}
/** No hay cupo de voz (Google dice que se acabó el del día): la pieza no sale, nunca con otra voz. El cupo propio de 10 lo cuida el Worker al hacer el plan: cada pieza que llega ya tiene su audio reservado. */
export class SinCupo extends Error {}

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);

/** Las notas de AFUERA de la pieza (no de Balcarce) cuya foto no bajó: con la placa de la sección no pueden salir (REGLAS § 3). `urlsQueNoBajaron`: las direcciones que `resolverFotos` no pudo traer. */
export function notasDeAfueraConFotoCaida(item, urlsQueNoBajaron = []) {
  const caidas = new Set((urlsQueNoBajaron ?? []).filter(Boolean));
  if (!caidas.size) return [];
  return (item?.datos?.notas ?? []).filter((n) => n && n.deBalcarce !== true && n.seccion !== 'Balcarce' && (caidas.has(n.foto?.url) || caidas.has(n.foto?.copia)));
}

/** La pieza armada (datos puros) de una entrada del plan. Tira `SinDatos` si falta algo de afuera. */
export function armarDelPlan(item, {
  dia, ahora = new Date(), clima = null, farmacia = null, efemeride = null, agenda = null, feriado = null, aviso = null, finde = null, climaSemana = null,
}) {
  const op = { hora: item.horaDelDia, primeraDelBloque: item.primeraDelBloque };
  switch (item.arma) {
    case 'clima':
      if (!clima) throw new SinDatos('no hay clima (Open-Meteo no respondió)');
      return armarClima(clima, { auspicio: item.datos?.auspicio ?? null, fecha: dia, momento: item.id === 'clima-noche' ? 'noche' : 'manana', ...op });
    case 'farmacia':
      if (!farmacia) throw new SinDatos('no hay farmacia de turno para hoy');
      return armarFarmacia(farmacia.farmacias, { fecha: farmacia.fecha, ...op });
    case 'efemeride':
      if (!efemeride) throw new SinDatos(`no hay efeméride preparada para ${dia}`);
      return armarEfemeride(efemeride, { fecha: dia, anioActual: Number(dia.slice(0, 4)), ...op });
    case 'participa':
      return armarParticipa(item.variante, op);
    case 'agenda':
      if (!agenda?.length) throw new SinDatos('no hay eventos en la agenda de los próximos días');
      return armarAgenda(agenda, op);
    case 'utiles':
      return armarUtiles(op);
    case 'feriado':
      if (!feriado) throw new SinDatos(`hoy (${dia}) no hay un feriado con datos verificados`);
      return armarFeriado({ ...feriado, fecha: dia }, { datos: datosDelFeriado(feriado, 220), ...op });
    case 'aviso':
      if (!clima) throw new SinDatos('no hay clima (Open-Meteo no respondió)');
      if (!aviso || aviso.nombre !== item.id) throw new SinDatos(`ya no hay un ${item.id} para dar`);
      return armarAviso(aviso, clima, { fecha: dia, ...op });
    case 'carrusel-semana':
      if (!item.datos?.notas?.length) throw new SinDatos('no hay notas de Balcarce para el resumen de la semana');
      return armarCarruselSemana(item.datos.notas, { desde: item.datos.desde, hasta: item.datos.hasta });
    case 'carrusel-finde':
      if (!finde?.length) throw new SinDatos('no hay eventos en la agenda de los próximos días');
      return armarCarruselFinde(finde, { fechaTexto: `Desde el ${fechaLarga(ahora).toLowerCase()}` });
    case 'carrusel-clima': {
      // La semana del clima (10/12/2026): con lo que leyó el programa de Open-Meteo; sin al menos dos días de pronóstico no sale y se reintenta en la hora siguiente.
      const c = climaSemana ? datosDelClimaSemanal({ clima: climaSemana.clima, extendido: climaSemana.extendido, hoy: dia, minutos: relojDeBalcarce(ahora).minuto }) : null;
      if (!c) throw new SinDatos('no hay pronóstico de la semana (Open-Meteo no respondió)');
      return armarCarruselClima(c);
    }
    case 'nota-propia':
      if (!item.datos?.nota) throw new SinDatos('falta la nota del reel');
      if (![item.datos.nota.foto, ...(item.datos.nota.fotos ?? [])].some((f) => f && (f.url || f.ruta))) throw new SinDatos('nota propia sin foto: el reel no se arma'); // REGLAS § 27: todo lleva foto
      return armarNotaPropia(item.datos.nota, { ...op, ...(item.datos.nota.voz === 'locutor' ? { voz: 'locutor' } : {}) }); // la voz que eligió Hernán para esa nota (voz-de-nota.mjs); la locutora es la de siempre
    case 'numero-del-dia':
      if (!item.datos?.nota || !item.datos?.numero) throw new SinDatos('falta la nota o la cifra del número del día');
      return armarNumeroDelDia(item.datos.nota, item.datos.numero, op);
    case 'pieza-escrita':
      if (!item.datos?.pieza) throw new SinDatos('falta el guion escrito de la pieza');
      return armarPiezaEscrita(item.datos.pieza, op);
    case 'carrusel-nota':
      if (!item.datos?.nota) throw new SinDatos('falta la nota del carrusel');
      return armarCarrusel(item.datos.nota);
    case 'repaso':
      return armarRepaso(item.datos?.notas ?? [], { fecha: fechaLarga(ahora), momento: item.momento, sinBalcarce: item.datos?.sinBalcarce === true, ...op });
    default:
      throw new Error(`no conozco el armador «${item.arma}»`);
  }
}

/**
 * La misma pieza con la duración que sale de la VOZ de verdad (Hernán, 3/11: «el audio termina antes que la animación»): el video dura la voz + `CIERRE_DESPUES_DE_LA_VOZ` (1,5 s),
 * nunca menos que la voz y nunca más de 2 s de silencio al final. La voz se reparte entre las escenas según las palabras que dice cada una (las que no dicen nada cuentan como una
 * palabra): si la voz es más corta que lo previsto, las escenas se acortan; si es más larga, se estiran. El cierre se suma a la última. Vale para todas las piezas con voz.
 */
export function ajustarALaVoz(pieza, segundosDeVoz, palabras = null) {
  if (!(segundosDeVoz > 0) || !pieza.escenas?.length) return pieza;
  const pesos = pieza.escenas.map((e) => Math.max(1, contarPalabras(e.voz ?? '')));
  const suma = pesos.reduce((a, b) => a + b, 0);
  const total = Number((segundosDeVoz + CIERRE_DESPUES_DE_LA_VOZ).toFixed(2));
  // Con la hora real de cada palabra de la voz (`palabras`: desde), cada escena empieza cuando su primera palabra se dice: la imagen y el subtítulo acompañan a la voz (Hernán, 13/11: «las imágenes no coinciden»).
  const conHoras = Array.isArray(palabras) && palabras.length >= pieza.escenas.length && palabras.every((w) => Number.isFinite(w?.desde));
  const inicios = [];
  if (conHoras) {
    let acum = 0;
    for (let i = 0; i < pieza.escenas.length; i++) {
      inicios.push(i === 0 ? 0 : Number(palabras[Math.min(palabras.length - 1, Math.round((acum * palabras.length) / suma))].desde.toFixed(2)));
      acum += pesos[i];
    }
  }
  let usado = 0;
  const escenas = pieza.escenas.map((e, i) => {
    const ultima = i === pieza.escenas.length - 1;
    const duracion = ultima ? Number((total - usado).toFixed(2)) : conHoras ? Number((inicios[i + 1] - inicios[i]).toFixed(2)) : Number(((segundosDeVoz * pesos[i]) / suma).toFixed(2));
    usado += duracion;
    return { ...e, duracion };
  });
  return { ...pieza, escenas, duracion: total };
}

/** El resumen de lo que hay que mirar para saber si dos corridas armaron lo mismo (el guion, las escenas sin las fotos bajadas). */
export const huellaDeLaPieza = (pieza) => hash(JSON.stringify([pieza.id, pieza.guion, pieza.escenas.map((e) => [e.tipo, e.duracion, e.datos?.titulo ?? null])]));

/**
 * Un carrusel (varias imágenes 4:5, sin voz): dibuja las láminas, arma el texto y, ENSAYO, las deja en la carpeta y anota lo que se habría publicado; REAL, sube cada lámina como JPEG al
 * depósito público de placas y publica el álbum en Facebook y el carrusel en Instagram. Si una lámina no se puede subir no se publica nada (un carrusel a medias no sirve).
 * Completa `informe` (estado, texto, archivos, acciones); un error se tira y lo anota quien llama.
 */
async function hacerCarrusel({ pieza, item, plan, carpeta, env, deps, informe, reloj }) {
  const r = await deps.renderizarCarrusel(pieza, carpeta, item.id);
  if (r.fotosQueNoBajaron?.length) informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}fotos que no bajaron (van con la placa): ${r.fotosQueNoBajaron.join(' | ')}`;
  const acciones = accionesDeCarrusel(pieza, item);
  informe.texto = acciones[0].pie;
  informe.laminas = r.archivos.length;
  informe.archivos = [...r.archivos.map((a) => path.basename(a)), `${item.id}.json`];
  if (plan.activas) {
    const clave = item.arma === 'carrusel-semana' ? 'sem' : item.arma === 'carrusel-finde' ? 'fin' : item.arma === 'carrusel-clima' ? 'cli' : `n${item.datos?.nota?.id ?? 'x'}`;
    const urls = [];
    for (const [i, png] of r.archivos.entries()) urls.push(await deps.subirLamina(png, { prefijo: `lam-${String(plan.dia).replace(/-/g, '')}-${clave}-${i + 1}` }));
    informe.acciones = await publicarCarrusel({ cliente: deps.clienteMeta(), urls, acciones, sinToken: (t) => String(t).split(env.META_TOKEN || '\u0000').join('[token]') });
    const buenas = informe.acciones.filter((a) => a.estado === 'ok').length;
    informe.estado = buenas ? 'publicada' : 'error';
    if (!buenas) informe.error = `Meta rechazó todo: ${informe.acciones.map((a) => `${a.red}/${a.tipo}: ${a.error}`).join(' | ').slice(0, 400)}`;
  } else {
    informe.acciones = acciones.map((a) => ({ red: a.red, tipo: a.tipo, estado: 'simulada' }));
    informe.estado = 'lista';
  }
  fs.writeFileSync(path.join(carpeta, `${item.id}.json`), JSON.stringify({ ...informe, habriaPublicadoA: reloj.toISOString(), programada: item.hora, pieza: item.id, laminas: r.archivos.length }, null, 2));
}

/**
 * La tarjeta de servicio (clima, farmacia, efeméride; REGLAS § 19) de una pieza que ya salió: una imagen fija con la marca y el enlace, para Bluesky y Threads. ENSAYO: deja imagen y texto en
 * `tarjetas/` y no llama a nadie. REAL: sólo las redes con sus secretos; una red sin ellos no publica. Nunca cambia el estado de la pieza: lo que falle queda en `informe.tarjetas`.
 */
export async function hacerTarjetas({ item, datos, plan, carpeta, env, deps, informe }) {
  if (!deps.imagenDeTarjeta || !tarjetasPrendidas(env)) return;
  const t = tarjetaDeServicio(item, { dia: plan.dia, clima: datos.clima, farmacia: datos.farmacia, efemeride: datos.efemeride });
  if (!t) return;
  const log = deps.log ?? console.log;
  log(`${item.id}: tarjeta ${t.id}: dibujando la imagen`);
  const imagen = await deps.imagenDeTarjeta(t.nota);
  log(`${item.id}: tarjeta ${t.id}: imagen lista (${imagen.bytes?.length ?? 0} bytes)`);
  fs.mkdirSync(path.join(carpeta, 'tarjetas'), { recursive: true });
  const secretos = [env.BLUESKY_APP_PASSWORD, env.THREADS_TOKEN];
  const salida = [];
  if (!plan.activas) {
    fs.writeFileSync(path.join(carpeta, 'tarjetas', `${t.id}.${imagen.mime === 'image/png' ? 'png' : 'jpg'}`), imagen.bytes);
    fs.writeFileSync(path.join(carpeta, 'tarjetas', `${t.id}.json`), JSON.stringify({ id: t.id, enlace: t.enlace, titulo: t.nota.titulo, textos: t.textos }, null, 2));
    informe.tarjetas = REDES_DE_TARJETA.map((red) => ({ red, estado: 'simulada' }));
    return;
  }
  informe.tarjetas = salida; // se va llenando red por red: si un tope corta a media tarjeta, lo que ya salió queda anotado
  for (const red of REDES_DE_TARJETA) {
    try {
      if (red === 'bluesky') {
        if (!env.BLUESKY_APP_PASSWORD) { salida.push({ red, estado: 'sin-secretos' }); log(`${item.id}: tarjeta bluesky: sin secretos`); continue; }
        log(`${item.id}: tarjeta bluesky: publicando`);
        const r = await deps.clienteBluesky().publicarEnlace({ texto: t.textos.bluesky, enlace: t.enlace, titulo: t.nota.titulo, descripcion: '', imagen });
        salida.push({ red, estado: 'ok', id: r.uri });
        log(`${item.id}: tarjeta bluesky: ok`);
      } else {
        if (!env.THREADS_TOKEN || !env.THREADS_USER_ID) { salida.push({ red, estado: 'sin-secretos' }); log(`${item.id}: tarjeta threads: sin secretos`); continue; }
        log(`${item.id}: tarjeta threads: subiendo la imagen pública`);
        const url = await deps.subirImagenPublica(imagen, { prefijo: `tar-${String(plan.dia).replace(/-/g, '')}-${item.id}` });
        log(`${item.id}: tarjeta threads: imagen subida, publicando`);
        const r = await (await deps.clienteThreads()).publicarEnlace({ texto: t.textos.threads, enlace: t.enlace, imagen: url });
        salida.push({ red, estado: 'ok', id: r.id });
        log(`${item.id}: tarjeta threads: ok`);
      }
    } catch (e) {
      salida.push({ red, estado: 'error', error: sinSecretos(String(e?.message ?? e), secretos).slice(0, 300) });
      log(`${item.id}: tarjeta ${red}: error ${salida[salida.length - 1].error}`);
    }
  }
}

/** Cuánto puede tardar todo lo posterior a publicar, por pieza (R42). Se cambia con TOPE_DE_EXTRAS_MS. */
export const TOPE_DE_EXTRAS_MS = 60_000;
/** Threads y Bluesky procesan el video unos minutos cada uno (hasta ~3 min de espera por red): tope de los dos juntos, por pieza. */
export const TOPE_DE_VIDEOS_SOCIALES_MS = 540_000;

/**
 * Corre un trabajo extra (lo que va DESPUÉS de publicar y de contarle al Worker) con un tope duro: si la promesa no resuelve, se la abandona. Nunca tira: devuelve { ok, error? }.
 * El temporizador mantiene vivo el programa hasta que vence, así una promesa colgada nunca termina en «unsettled top-level await» (el 13/11 el clima salió 3 veces por eso).
 */
export async function conTope(trabajo, ms, nombre, log = console.log) {
  let reloj;
  const tope = new Promise((_, no) => { reloj = setTimeout(() => no(new Error(`${nombre}: pasó el tope de ${Math.round(ms / 1000)} s y se abandonó`)), ms); });
  try {
    await Promise.race([Promise.resolve().then(trabajo), tope]);
    return { ok: true };
  } catch (e) {
    const error = String(e?.message ?? e).slice(0, 300);
    try { log(`${nombre}: no terminó: ${error}`); } catch { /* el log tampoco puede romper nada */ }
    return { ok: false, error };
  } finally { clearTimeout(reloj); }
}

async function pedirAlWorker(url, ruta, cuerpo, { contrasena, fetchFn }) {
  const r = await fetchFn(`${url}${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-radar-contrasena': contrasena }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

/**
 * Una corrida completa. Todo lo de afuera entra por `deps` (en las pruebas son de mentira; `dependenciasReales` arma las de verdad).
 * @param {object} o  { env, ahora, carpeta, deps: { fetchFn, leerClima, leerFarmacia, leerEfemerides, decir, renderizar, subtitulos, clienteMeta, log }, soloPlan }
 * `soloPlan` (bandera `--que-toca`): pide el plan, lo guarda en el archivo `env.PLAN_PIEZAS` y termina SIN armar nada; el plan RESERVA las piezas, así que la corrida de verdad tiene que
 * usar ese mismo archivo (si `env.PLAN_PIEZAS` existe, `correr` lo lee en vez de pedir otro plan, que ya no traería esas piezas).
 */
export async function correr({ env = {}, ahora = new Date(), carpeta, deps, soloPlan = false }) {
  const log = deps.log ?? console.log;
  const url = (env.REDES_URL || DIRECCION_DE_LAS_REDES).replace(/\/$/, '');
  if (!env.TELEGRAM_TOKEN) throw new Error('falta TELEGRAM_TOKEN (la contraseña entre el programa y el Worker de redes se deriva de ahí)');
  const contrasena = await contrasenaDelWebhook(env.TELEGRAM_TOKEN);
  const llamar = (ruta, cuerpo) => pedirAlWorker(url, ruta, cuerpo, { contrasena, fetchFn: deps.fetchFn });

  const solo = String(env.SOLO ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  // Las piezas condicionales (feriado, agenda, avisos de clima) sólo se piden si hay algo para contar: se mira ANTES de pedir el plan, para no reservarles lugar en el cupo de voz de balde.
  const cuando = env.AHORA ? new Date(env.AHORA) : ahora;
  const diaDeHoy = diaDeBalcarce(cuando);
  // REHACER (20/11/2026, a mano): ids de piezas que se arman y publican una vez más hoy, fuera de ventana y con las redes REALES. El Worker lo valida y lo rechaza con las redes apagadas. El reloj nunca lo manda.
  const rehacer = String(env.REHACER ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const queMirar = condicionalesQueTocan(cuando, [...solo, ...rehacer]);
  const previos = { clima: null, agenda: null, feriado: null, aviso: null, finde: null };
  const conDatos = [];
  if (queMirar.some((p) => p.arma === 'aviso')) {
    previos.clima = await deps.leerClima();
    previos.aviso = previos.clima ? avisoDelClima(previos.clima, cuando) : null;
    if (previos.aviso && queMirar.some((p) => p.id === previos.aviso.nombre)) conDatos.push(previos.aviso.nombre);
  }
  if (queMirar.some((p) => p.id === 'agenda' || p.id === 'carrusel-finde') && deps.leerAgenda) {
    const eventos = await deps.leerAgenda();
    if (queMirar.some((p) => p.id === 'agenda')) {
      previos.agenda = eventosParaLaAgenda(eventos, { ahora: cuando });
      if (previos.agenda.length) conDatos.push('agenda');
    }
    if (queMirar.some((p) => p.id === 'carrusel-finde')) {
      previos.finde = eventosParaLaAgenda(eventos, { ahora: cuando, maximo: FINDE.eventosMax });
      if (previos.finde.length) conDatos.push('carrusel-finde');
    }
  }
  if (queMirar.some((p) => p.id === 'feriado') && deps.leerFeriados) {
    const { feriados, elegidas } = await deps.leerFeriados();
    previos.feriado = feriadoDelDia(feriados, diaDeHoy, elegidas);
    if (previos.feriado) conDatos.push('feriado');
  }
  let plan;
  if (!soloPlan && env.PLAN_PIEZAS && fs.existsSync(env.PLAN_PIEZAS)) {
    plan = JSON.parse(fs.readFileSync(env.PLAN_PIEZAS, 'utf8'));
    log('plan tomado del paso anterior (ya reservado)');
  } else {
    plan = await llamar('/piezas/plan', { ...(env.AHORA ? { ahora: env.AHORA } : {}), ...(solo.length ? { solo } : {}), ...(rehacer.length ? { rehacer } : {}), conDatos });
    if (soloPlan && env.PLAN_PIEZAS) { fs.mkdirSync(path.dirname(env.PLAN_PIEZAS), { recursive: true }); fs.writeFileSync(env.PLAN_PIEZAS, JSON.stringify(plan)); }
  }
  const reloj = env.AHORA && !plan.activas ? new Date(env.AHORA) : ahora;
  log(`plan ${plan.dia}: ${plan.piezas.length} piezas, voz ${plan.vozQuedan}/${plan.vozTope}, ${plan.activas ? 'REAL' : 'ENSAYO (no se publica)'}${plan.descartes.length ? `; descartadas: ${plan.descartes.map((d) => `${d.pieza} (${d.motivo})`).join(', ')}` : ''}`);
  const salida = { dia: plan.dia, activas: plan.activas, piezas: [], descartes: plan.descartes };
  if (soloPlan) return { ...salida, queToca: plan.piezas.length };
  if (!plan.piezas.length) return salida;

  fs.mkdirSync(carpeta, { recursive: true });
  // Los datos de afuera se piden una sola vez por corrida, y sólo si alguna pieza los necesita.
  const necesita = (arma) => plan.piezas.some((p) => p.arma === arma);
  const datos = {
    clima: previos.clima ?? (necesita('clima') || necesita('aviso') ? await deps.leerClima() : null),
    agenda: previos.agenda ?? (necesita('agenda') && deps.leerAgenda ? eventosParaLaAgenda(await deps.leerAgenda(), { ahora: reloj }) : null),
    feriado: previos.feriado ?? (necesita('feriado') && deps.leerFeriados ? (({ feriados, elegidas }) => feriadoDelDia(feriados, plan.dia, elegidas))(await deps.leerFeriados()) : null),
    aviso: previos.aviso ?? null,
    finde: previos.finde ?? (necesita('carrusel-finde') && deps.leerAgenda ? eventosParaLaAgenda(await deps.leerAgenda(), { ahora: reloj, maximo: FINDE.eventosMax }) : null),
    climaSemana: necesita('carrusel-clima') && deps.leerClimaSemana ? await deps.leerClimaSemana() : null,
    farmacia: necesita('farmacia') ? await deps.leerFarmacia() : null,
    efemeride: necesita('efemeride') ? efemerideDelDia(await deps.leerEfemerides(), plan.dia) : null,
  };

  for (const item of plan.piezas) {
    const informe = { pieza: item.id, fila: item.fila, estado: 'error', vozUsada: false };
    let escribirRegistro = null; // vuelve a escribir el .json de la pieza (lo llama quien termina los extras)
    try {
      // REGLA «todo lleva foto» (REGLAS § 27): la efeméride se arma sólo con los hechos que tienen foto; un «además» sin foto se saca (pantalla y voz) y se anota; sin foto el principal, no sale.
      let datosDeLaPieza = datos;
      if (item.arma === 'efemeride' && datos.efemeride && deps.fotosDeLaEfemeride) {
        const conFoto = await deps.fotosDeLaEfemeride(datos.efemeride);
        if (conFoto.sinPrincipal) throw new SinDatos('efeméride sin foto para el hecho principal');
        datosDeLaPieza = { ...datos, efemeride: conFoto.efemeride };
        if (conFoto.sacados?.length) informe.aviso = `sin foto, sacados de la pieza: ${conFoto.sacados.map((x) => `${x.anio ?? 'HOY'} ${String(x.texto).slice(0, 50)}`).join(' | ')}`;
      }
      let pieza = armarDelPlan(item, { dia: plan.dia, ahora: reloj, ...datosDeLaPieza });
      const huella = huellaDeLaPieza(pieza);
      Object.assign(informe, { huella, guion: pieza.guion });
      if (pieza.tipo === 'carrusel') {
        // Sin voz, sin video y sin Buffer: sólo imágenes para Facebook (álbum) e Instagram (carrusel).
        await hacerCarrusel({ pieza, item, plan, carpeta, env, deps, informe, reloj });
        log(`${item.id}: ${informe.estado} · ${informe.laminas} láminas`);
        salida.piezas.push(informe);
        try { await llamar('/piezas/resultado', informe); } catch (e) { log(`${item.id}: no pude contarle al Worker cómo salió (${e.message})`); informe.sinAnotar = true; }
        continue;
      }
      if (item.datos?.sinBalcarce) informe.aviso = 'sin notas de Balcarce en la ventana: el repaso salió con las más contadas';
      const sinFoto = (item.datos?.notas ?? []).filter((n) => !n.foto).length;
      if (sinFoto) informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}${sinFoto} nota(s) sin foto van con la placa de su sección`;

      const base = path.join(carpeta, item.id);
      // ENSAYO sin clave de voz propia (GEMINI_API_KEY_REDES_V3): el video sale MUDO, con subtítulos estimados, para no gastar el cupo de la clave del sistema viejo.
      const mudo = !plan.activas && !env.GEMINI_API_KEY_REDES_V3;
      let voz = null;
      if (mudo) informe.sinVoz = 'sin voz: ensayo';
      else {
        voz = await deps.decir(pieza.guion, `${base}.mp3`, { voz: pieza.voz, pieza: item.id, bloque: item.bloque, activas: plan.activas });
        informe.vozUsada = !voz.deLaMemoria;
        pieza = ajustarALaVoz(pieza, voz.duracion, pieza.escenas.some((e) => e.subtitulo) ? voz.palabras : null);
      }
      informe.duracion = pieza.duracion;

      // Una pieza con texto de pantalla propio (`subtitulo`, números en dígitos) se subtitula por escena, con los tiempos ya ajustados a la voz; las demás, palabra por palabra de la voz.
      const conTextoPropio = pieza.escenas.some((e) => e.subtitulo);
      const subtitulos = mudo || conTextoPropio ? deps.subtitulosEstimados(pieza) : deps.subtitulos(voz.palabras);
      const r = await deps.renderizar(pieza, `${base}.mp4`, { voz: voz?.archivo ?? null, subtitulos, palabras: voz?.palabras ?? null });
      // Kit 3.0 (KIT_3_0=si): si dibujó él, manda su duración (lleva la tapa de 0,8 s) y su tapa quieta; si falló, la pieza salió con el dibujo de siempre y se anota.
      if (r.kit3?.usado === false) informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}kit 3.0 falló (${String(r.kit3.error).slice(0, 160)}); salió con el dibujo de siempre`;
      if (r.kit3?.usado) { pieza = { ...pieza, duracion: r.kit3.duracion, creditosDeFotos: r.kit3.creditos ?? [] }; informe.duracion = r.kit3.duracion; if (r.kit3.avisos?.length) informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}kit 3.0: ${r.kit3.avisos.join(' | ')}`.slice(0, 480); }
      // Una nota de AFUERA cuya foto no bajó nunca sale con la placa (REGLAS § 3; caso Espinoza, 12/11): la pieza no se publica y se reintenta. Sólo Balcarce sin foto va con placa.
      const sinFotoAjena = notasDeAfueraConFotoCaida(item, r.urlsQueNoBajaron);
      if (sinFotoAjena.length) throw new Error(`la foto de una nota de afuera no bajó, no sale con placa (${sinFotoAjena.map((n) => n.id).join(', ')})`);
      if (r.fotosQueNoBajaron?.length) informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}fotos que no bajaron (van con la placa): ${r.fotosQueNoBajaron.join(' | ')}`;
      const acciones = accionesConTexto(pieza, item);
      informe.texto = acciones[0]?.pie || textoDePieza(pieza, item, 'facebook');
      informe.archivos = mudo ? [`${item.id}.mp4`, `${item.id}.json`] : [`${item.id}.mp4`, `${item.id}.mp3`, `${item.id}.json`];
      // Medición por pieza (v3/redes/comparar-formatos.mjs): el uso del kit 3.0 queda anotado en la fila de la base como una marca más en `archivos` (sin columna nueva, sin desplegar el Worker).
      informe.kit3 = { usado: r.kit3?.usado === true, prendido: r.kit3 !== undefined };
      informe.archivos.push(`kit3:${informe.kit3.usado ? 'si' : 'no'}`);

      if (plan.activas) {
        const cliente = deps.clienteMeta();
        const mp4 = fs.readFileSync(r.mp4);
        // La tapa de la grilla de reels: un cuadro quieto de la primera escena (en el repaso, la lista pareja), nunca uno a medio animar (Hernán, 3/11).
        const tapaMs = r.kit3?.usado ? 300 : tapaDeLaPieza(pieza);
        const tapa = deps.cuadro ? await deps.cuadro(r.mp4, tapaMs).catch(() => null) : null;
        informe.acciones = await publicarPieza({ cliente, mp4, acciones, tapaMs, tapa, sinToken: (t) => String(t).split(env.META_TOKEN || '\u0000').join('[token]') });
        // El mp4 se sube UNA vez al depósito público (Buffer y Threads leen la misma dirección).
        const huellaDelVideo = `${plan.dia}-${item.id}-${item.fila}`;
        let subida = null;
        const subirUnaVez = (...a) => { subida ??= deps.subirVideo(...a).catch((e) => { subida = null; throw e; }); return subida; };
        let buenas = informe.acciones.filter((a) => a.estado === 'ok').length; // sólo Meta decide si la pieza salió; Buffer se suma aparte (salvo que el panel haya pedido sólo TikTok, YouTube o X: sin acciones de Meta, decide Buffer)
        if (item.buffer?.length) {
          const conBuffer = Boolean(deps.subirVideo && deps.publicarEnBuffer && env.BUFFER_API_KEY);
          const conYoutube = Boolean(deps.publicarEnYoutube && hayCredencialesDeYoutube(env));
          if (conBuffer || (conYoutube && item.buffer.includes('youtube'))) {
            const huella = `${plan.dia}-${item.id}-${item.fila}`;
            const secretos = [env.BUFFER_API_KEY, env.YOUTUBE_CLIENT_ID, env.YOUTUBE_CLIENT_SECRET, env.YOUTUBE_REFRESH_TOKEN].filter(Boolean);
            // YouTube directo (REGLAS § 29): sale por la API de YouTube si están los tres secretos; si falla, cae a Buffer y queda anotado en la acción (`aviso`, `falloDirecto`).
            const hechas = await publicarPorBuffer({
              pieza, item: conBuffer ? item : { ...item, buffer: ['youtube'] }, mp4, huella, duracion: pieza.duracion, subirVideo: subirUnaVez,
              publicarEnBuffer: conBuffer ? deps.publicarEnBuffer : null, publicarEnYoutube: conYoutube ? deps.publicarEnYoutube : null,
              sinSecreto: (t) => secretos.reduce((x, k) => x.split(k).join('[clave]'), String(t)),
            });
            informe.acciones.push(...hechas);
            for (const a of hechas.filter((x) => x.red === 'youtube' && (x.aviso || x.falloDirecto))) { informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}YouTube: ${a.aviso ?? a.falloDirecto}`.slice(0, 480); log(`${item.id}: YouTube: ${a.aviso ?? a.falloDirecto}`); }
          }
          if (!conBuffer) informe.aviso = `${informe.aviso ? `${informe.aviso}; ` : ''}sin BUFFER_API_KEY: no sale en TikTok${conYoutube ? ' ni X' : ', YouTube ni X'}`.slice(0, 480);
        }
        if (!acciones.length) buenas = informe.acciones.filter((a) => a.estado === 'ok').length;
        informe.estado = buenas ? 'publicada' : 'error';
        // Threads y Bluesky (el mismo video): sólo si la pieza salió, y NUNCA cambian su estado ni la frenan; cada red queda anotada con el suyo (REGLAS § 26).
        if (buenas && deps.clienteThreadsVideo) {
          const sociales = [];
          const tope = Number(env.TOPE_DE_VIDEOS_SOCIALES_MS) > 0 ? Number(env.TOPE_DE_VIDEOS_SOCIALES_MS) : TOPE_DE_VIDEOS_SOCIALES_MS;
          const rs = await conTope(() => publicarVideosSociales({ pieza, item, mp4, duracion: pieza.duracion, subirVideo: () => subirUnaVez(mp4, { huella: huellaDelVideo, nombre: `${item.id}.mp4` }), clienteThreads: deps.clienteThreadsVideo, clienteBluesky: deps.clienteBluesky, env, salida: sociales, sinSecreto: (t) => String(t).split(env.THREADS_TOKEN || '\u0000').join('[token]') }), tope, `${item.id}: videos en Threads y Bluesky`, log);
          informe.acciones.push(...sociales);
          if (!rs.ok) for (const red of ['threads', 'bluesky']) if (!sociales.some((s) => s.red === red)) informe.acciones.push({ red, tipo: 'VIDEO', estado: 'error', error: rs.error });
        }
        if (!buenas) informe.error = `${acciones.length ? 'Meta rechazó todo' : 'Buffer no publicó nada (el pedido era sólo TikTok, YouTube o X)'}: ${informe.acciones.map((a) => `${a.red}/${a.tipo}: ${a.error ?? a.estado}`).join(' | ').slice(0, 400)}`;
      } else {
        informe.acciones = [...simularPublicacion(acciones), ...simularBuffer(item), ...simularVideosSociales(item, env)];
        informe.estado = 'lista';
      }
      escribirRegistro = () => fs.writeFileSync(`${base}.json`, JSON.stringify({ ...informe, habriaPublicadoA: reloj.toISOString(), programada: item.hora, pieza: item.id, guionAlineado: voz?.palabras?.length ?? 0 }, null, 2));
      escribirRegistro();
      log(`${item.id}: ${informe.estado} · ${pieza.duracion} s · voz ${informe.vozUsada ? 'nueva' : 'de la memoria'}`);
    } catch (e) {
      informe.estado = e instanceof SinDatos ? 'sin-datos' : (e instanceof SinCupo || e?.sinCupo) ? 'sin-cupo' : 'error';
      informe.error = String(e?.message ?? e).slice(0, 500);
      log(`${item.id}: ${informe.estado} · ${informe.error}`);
    }
    salida.piezas.push(informe);
    try { await llamar('/piezas/resultado', informe); } catch (e) { log(`${item.id}: no pude contarle al Worker cómo salió (${e.message})`); informe.sinAnotar = true; }
    // R42: la pieza ya está marcada en el Worker. Todo lo que sigue es un extra, con tope duro y sin poder romper nada. La tarjeta de servicio sale después del video de su fila
    // (si el video se reintenta, la tarjeta no se repite). Un fallo acá nunca cambia el estado de la pieza (ya se contó).
    if (escribirRegistro && (informe.estado === 'lista' || informe.estado === 'publicada')) {
      const tope = Number(env.TOPE_DE_EXTRAS_MS) > 0 ? Number(env.TOPE_DE_EXTRAS_MS) : TOPE_DE_EXTRAS_MS;
      const r = await conTope(() => hacerTarjetas({ item, datos, plan, carpeta, env, deps, informe }), tope, `${item.id}: tarjeta`, log);
      if (!r.ok) informe.tarjetas = [...(informe.tarjetas ?? []), { estado: 'error', error: r.error }];
      try { escribirRegistro(); } catch (e) { log(`${item.id}: no pude reescribir el registro (${e.message})`); }
    }
  }
  fs.writeFileSync(path.join(carpeta, 'registro.json'), JSON.stringify(salida, null, 2));
  return salida;
}

/** Las dependencias de verdad (dibujo, voz, Meta, Open-Meteo, el sitio de farmacias). Se cargan acá y no arriba para que las pruebas no necesiten resvg, ffmpeg ni claves. */
export async function dependenciasReales(env = process.env) {
  const { decirGemini } = await import('../../../reels/voz-gemini.mjs');
  const { VOCES, INDICACIONES, componerIndicacion } = await import('../../../redes/prompt-redes.mjs');
  const { paraLeer, enCarteles } = await import('../../../reels/voz.mjs');
  const { armarAss } = await import('../../../reels/reel.mjs');
  const { SinCupoDeVoz } = await import('../../../reels/cupo-voz.mjs');
  const { crearCliente, PAGINA_DE_FACEBOOK } = await import('../../../redes/meta.mjs');
  const { resolverFotos, armarEscenaDeVideo, armarVideo, subtitulosEstimados, renderizarPieza } = await import('./render.mjs');
  const { leerFarmacia } = await import('../../sitio/datos-del-dia.mjs');
  const { leerAgenda } = await import('../../sitio/agenda.mjs');
  const { publicarReel } = await import('../../../redes/buffer.mjs');
  const { clienteR2 } = await import('../../../infra/compartido/r2-s3.mjs');
  return {
    fetchFn: fetch,
    leerClima: () => leerClima({}),
    leerClimaSemana: () => leerClimaSemana({ traer: fetch }),
    leerFarmacia: () => leerFarmaciaDeTurno({ leerDelSitio: leerFarmacia }),
    leerAgenda: async () => (await leerAgenda({ traer: fetch })).eventos,
    leerFeriados: async () => ({
      feriados: JSON.parse(fs.readFileSync(path.join(RAIZ, 'web', 'data', 'feriados-piezas.json'), 'utf8')),
      elegidas: (() => { try { return JSON.parse(fs.readFileSync(path.join(RAIZ, 'web', 'data', 'efemerides-elegidas.json'), 'utf8')); } catch { return null; } })(),
    }),
    leerEfemerides: async () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'web', 'data', 'efemerides-piezas.json'), 'utf8')),
    fotosDeLaEfemeride: async (efemeride) => (await import('../kit3/efemeride-foto.mjs')).efemerideConFotos(efemeride),
    async decir(guion, destino, { voz, pieza, bloque, activas }) {
      // En ensayo con clave aparte (_V3) habla con ésa; en real, con GEMINI_API_KEY_REDES, como hoy.
      if (!activas && env.GEMINI_API_KEY_REDES_V3) process.env.GEMINI_API_KEY_REDES = env.GEMINI_API_KEY_REDES_V3;
      try {
        return await decirGemini(paraLeer(guion), destino, { voz: VOCES[voz], indicacion: componerIndicacion(INDICACIONES[bloque]), pieza });
      } catch (e) {
        if (e instanceof SinCupoDeVoz || /cupo del d[ií]a/i.test(String(e?.message))) { const s = new SinCupo(e.message); s.sinCupo = true; throw s; }
        throw e;
      }
    },
    subtitulosEstimados,
    subtitulos: (palabras) => (palabras?.length ? armarAss(enCarteles(palabras, { max: 4, minimo: 2 })) : null),
    async renderizar(pieza, destino, { voz, subtitulos, palabras = null }) {
      const fotosQueNoBajaron = [];
      const urlsQueNoBajaron = [];
      const lista = await resolverFotos(pieza, { alFallar: (f, e) => { urlsQueNoBajaron.push(f.url); fotosQueNoBajaron.push(`${f.url ?? f.ruta}: ${String(e.message).slice(0, 120)}`); } });
      let kit3 = null;
      if (kit3Prendido(env)) {
        try {
          const { aplicaKit3, dibujarConKit3 } = await import('../kit3/kit3.mjs');
          if (aplicaKit3(lista)) {
            const { fotosDeLosHechos } = await import('../kit3/efemeride-foto.mjs');
            const { colorDeSeccion } = await import('../../../reels/placa.mjs');
            const fotosEfemeride = lista.id === 'efemeride' ? await fotosDeLosHechos({ principal: lista.escenas?.[0]?.datos?.principal, ademas: lista.escenas?.[0]?.datos?.ademas ?? [] }) : null;
            const k = await dibujarConKit3(lista, destino, { voz, palabras, fotosEfemeride, colorDeSeccion, env, log: (m) => console.log(`  ${m}`) });
            return { mp4: k.mp4, duracion: k.duracion, fotosQueNoBajaron, urlsQueNoBajaron, kit3: { usado: true, ms: k.ms, avisos: k.avisos, estimado: k.estimado, tapa: k.tapa, creditos: k.creditos } };
          }
        } catch (e) { console.log(`  kit 3.0 falló: ${e.message}`); kit3 = { usado: false, error: e.message }; }
      }
      const r = await armarVideo(armarEscenaDeVideo(lista), destino, { voz, subtitulos });
      return { ...r, fotosQueNoBajaron, urlsQueNoBajaron, ...(kit3 ? { kit3 } : {}) };
    },
    // Buffer pide una dirección pública del video: se sube al depósito R2 del render (listos/<huella>/<archivo>.mp4) y lo sirve el Worker de redes (video-publico.mjs) en /video/<huella>/<archivo>.mp4.
    // Un cuadro del video como JPEG (la tapa del reel).
    cuadro: async (mp4, ms) => {
      const { default: ffmpeg } = await import('ffmpeg-static');
      const { spawnSync } = await import('node:child_process');
      const r = spawnSync(ffmpeg, ['-loglevel', 'error', '-ss', String(ms / 1000), '-i', mp4, '-frames:v', '1', '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], { maxBuffer: 20 * 1024 * 1024 });
      if (r.status !== 0 || !r.stdout?.length) throw new Error('no se pudo sacar la tapa');
      return r.stdout;
    },
    // Las láminas de un carrusel: se pasan a JPEG (lo único que baja Instagram) y se suben al depósito de placas, que el Worker de redes sirve en /placa/<nombre> (público, lo mismo que las placas de los posteos).
    renderizarCarrusel: async (pieza, carpeta, nombre) => {
      const fotosQueNoBajaron = [];
      const lista = await resolverFotos(pieza, { alFallar: (f, e) => fotosQueNoBajaron.push(`${f.url ?? f.ruta}: ${String(e.message).slice(0, 120)}`) });
      const r = await renderizarPieza(lista, carpeta, { nombre });
      return { archivos: r.archivos, fotosQueNoBajaron };
    },
    subirLamina: async (png, { prefijo }) => {
      const { default: ffmpeg } = await import('ffmpeg-static');
      const { spawnSync } = await import('node:child_process');
      const j = spawnSync(ffmpeg, ['-loglevel', 'error', '-i', png, '-frames:v', '1', '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], { maxBuffer: 30 * 1024 * 1024 });
      if (j.status !== 0 || !j.stdout?.length) throw new Error(`no se pudo pasar la lámina a JPEG: ${path.basename(png)}`);
      const nombre = nombreDeLamina(prefijo, j.stdout);
      const r2 = clienteR2({ cuenta: env.CLOUDFLARE_ACCOUNT_ID, bucket: env.R2_RENDER || 'radar-render', accessKey: env.R2_ACCESS_KEY_ID, secretKey: env.R2_SECRET_ACCESS_KEY });
      await r2.guardar(claveR2DePlaca(nombre), j.stdout, 'image/jpeg');
      return `${(env.REDES_URL || DIRECCION_DE_LAS_REDES).replace(/\/$/, '')}/placa/${nombre}`;
    },
    // La tarjeta de servicio: la imagen de enlace de la marca (sin foto), la subida pública para Threads y los clientes de Bluesky y Threads (los mismos de enlaces.mjs).
    imagenDeTarjeta: async (nota) => (await (await import('./enlaces.mjs')).dependenciasReales(env)).imagenDeEnlace(nota),
    async subirImagenPublica(imagen, o) {
      const os = await import('node:os');
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tarjeta-'));
      try { const a = path.join(tmp, 'tarjeta.jpg'); fs.writeFileSync(a, imagen.bytes); return await this.subirLamina(a, o); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    },
    clienteBluesky: () => crearClienteBluesky({ handle: env.BLUESKY_HANDLE || HANDLE_BLUESKY, password: env.BLUESKY_APP_PASSWORD }),
    // El token de Threads vigente lo guarda y lo renueva el Worker de redes (threads-token.mjs); si no contesta, el secreto THREADS_TOKEN de siempre.
    clienteThreadsVideo: async () => {
      if (!env.THREADS_USER_ID || !env.TELEGRAM_TOKEN) return null;
      const { token } = await tokenVigente({ url: (env.REDES_URL || DIRECCION_DE_LAS_REDES), contrasena: await contrasenaDelWebhook(env.TELEGRAM_TOKEN), respaldo: env.THREADS_TOKEN });
      return token ? crearClienteThreads({ token, userId: env.THREADS_USER_ID }) : null;
    },
    clienteThreads: async function clienteThreads() { return (await this.clienteThreadsVideo()) ?? crearClienteThreads({ token: env.THREADS_TOKEN, userId: env.THREADS_USER_ID }); },
    subirVideo: async (archivo, { huella, nombre }) => {
      const r2 = clienteR2({ cuenta: env.CLOUDFLARE_ACCOUNT_ID, bucket: env.R2_RENDER || 'radar-render', accessKey: env.R2_ACCESS_KEY_ID, secretKey: env.R2_SECRET_ACCESS_KEY });
      await r2.guardar(`listos/${huella}/${nombre}`, typeof archivo === 'string' ? fs.readFileSync(archivo) : archivo, 'video/mp4'); // llega el mp4 ya en memoria (o, si no, su ruta)
      return `${(env.REDES_URL || DIRECCION_DE_LAS_REDES).replace(/\/$/, '')}/video/${encodeURIComponent(huella)}/${encodeURIComponent(nombre)}`;
    },
    // Todo reel de 3.0 habla con voz generada: TikTok lo marca como «contenido con IA» (REGLAS § 10).
    publicarEnBuffer: (o) => publicarReel({ ...o, ia: true }, { env, fetchFn: fetch }),
    // YouTube directo (redes/youtube.mjs): sólo si están los tres secretos; si no, YouTube sigue por Buffer.
    publicarEnYoutube: hayCredencialesDeYoutube(env) ? (o) => crearClienteDeYoutube({ env, fetchFn: fetch }).publicarShort(o) : null,
    clienteMeta: () => crearCliente({ token: env.META_TOKEN, paginaId: env.META_PAGE_ID || PAGINA_DE_FACEBOOK }),
  };
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  const carpeta = path.resolve(process.env.SALIDA_PIEZAS || path.join(RAIZ, 'salida-piezas'));
  try {
    // `--que-toca`: sólo pregunta el plan (lo guarda en PLAN_PIEZAS) y deja `hay=si|no` en la salida del paso de GitHub; no arma nada ni gasta voz.
    if (process.argv.includes('--que-toca')) {
      const q = await correr({ env: process.env, carpeta, deps: await dependenciasReales(process.env), soloPlan: true });
      const hay = q.queToca > 0 ? 'si' : 'no';
      console.log(`toca: ${q.queToca} piezas (hay=${hay})`);
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `hay=${hay}
`);
      process.exit(0);
    }
    const r = await correr({ env: process.env, carpeta, deps: await dependenciasReales(process.env) });
    const malas = r.piezas.filter((p) => p.estado === 'error');
    console.log(`listo: ${r.piezas.length} piezas${malas.length ? `, ${malas.length} con error` : ''}`);
    if (malas.length && malas.length === r.piezas.length) process.exitCode = 1;
  } catch (e) {
    console.error(`piezas: ${e.stack || e}`);
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0); // R42: nada colgado de un extra mantiene vivo el programa
}
