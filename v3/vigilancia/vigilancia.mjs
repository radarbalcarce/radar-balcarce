// Radar 3.0, etapa F: la vigilancia. Lógica pura e inyectable (sin red, sin Cloudflare): worker.mjs la conecta con los Workers y el KV
// de verdad, y vigilancia.test.mjs la prueba con falsos. Las reglas, en palabras de persona, están en REGLAS.md.
import { evaluarWeb, evaluarRedes, evaluarTokenDeThreads, arregloDeSitioYRedes } from './sitio-y-redes.mjs';
import { decidirVencimientos } from './vencimientos.mjs';
import { lineasDelParte } from '../redes/parte-texto.mjs';

export const MINUTOS_SIN_VUELTA = 40;        // el núcleo tiene que haber hecho una vuelta en los últimos 40 minutos
export const UMBRAL_DE_PEDIDOS_DEL_DIA = 0.8;  // se avisa cuando los pedidos de IA del día llegan al 80 % del tope diario (caso 11/11: el tope se llenó a las 13:15 y nadie se enteró)
export const HORAS_SIN_SEHACE = 24;               // se avisa si sehace está prendido y la última nota suya tiene más de 24 horas
export const NOTAS_ELEGIDAS_SIN_REDACTAR = 12;  // se avisa si hay tantas notas elegidas esperando redacción durante dos chequeos seguidos (una hora)
export const UMBRAL_DE_GASTO = 0.8;          // se avisa al 80 % del freno mensual de IA
export const FALLAS_DE_TRES_DIAS = 288;      // 3 días × 96 vueltas (una cada 15 minutos)
export const FALLAS_SI_NUNCA_ANDUVO = 96;    // una fuente que nunca anduvo bien: un día entero de fallas
export const MINUTOS_WEBHOOK_VIEJO = 45;     // el bot revisa su webhook cada 15 minutos; tres revisiones sin novedad es mucho
export const LARGO_DE_MENSAJE = 3500;
export const CONFIRMAR_SI_NO_RESPONDE = 2;   // «no responde» tiene que verse en dos chequeos seguidos (una hora) antes de avisar

// ---------------------------------------------------------------------------------------------- tiempo y formato

const MS_HORA_BALCARCE = 3 * 3600 * 1000; // Balcarce es UTC-3 todo el año
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const aBalcarce = (iso) => new Date(new Date(iso).getTime() - MS_HORA_BALCARCE);
export const diaDeBalcarce = (iso) => aBalcarce(iso).toISOString().slice(0, 10);
export const horaDeBalcarce = (iso) => aBalcarce(iso).getUTCHours();
const dosCifras = (n) => String(n).padStart(2, '0');
export const horaCorta = (iso) => { const d = aBalcarce(iso); return `${dosCifras(d.getUTCHours())}:${dosCifras(d.getUTCMinutes())}`; };
export const fechaCorta = (iso) => { const d = aBalcarce(iso); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
const fechaLarga = (iso) => { const d = aBalcarce(iso); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };

export const usd = (n) => `US$ ${(Number(n) || 0).toFixed(2).replace('.', ',')}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Parte líneas en mensajes de hasta `max` caracteres, sin cortar una línea (una más larga se corta a la fuerza). */
export function partirEnMensajes(lineas, max = LARGO_DE_MENSAJE) {
  const mensajes = [];
  let actual = '';
  for (let linea of lineas) {
    while (linea.length > max) {
      if (actual) { mensajes.push(actual); actual = ''; }
      mensajes.push(linea.slice(0, max));
      linea = linea.slice(max);
    }
    if (actual && actual.length + 1 + linea.length > max) { mensajes.push(actual); actual = ''; }
    actual = actual ? `${actual}\n${linea}` : linea;
  }
  if (actual) mensajes.push(actual);
  return mensajes;
}

// ---------------------------------------------------------------------------------------------- qué está mal

/**
 * Mira lo que contestaron los Workers y devuelve la lista de problemas de este momento. Función pura.
 *   nucleo: { ok, salud }   la respuesta de GET /salud del núcleo
 *   bot:    { ok, salud }   la del bot de Telegram
 * Cada problema: { clave, texto, confirmar (en cuántos chequeos seguidos tiene que verse), silencioso (no se avisa que volvió), mes }.
 */
export function evaluar({ ahora, nucleo, bot, direccionDelBot, web = null, redes = null }) {
  const problemas = [];
  const t = new Date(ahora).getTime();
  const minutos = (iso) => (t - new Date(iso).getTime()) / 60000;

  // El núcleo
  if (!nucleo?.ok || !nucleo.salud) {
    problemas.push({ clave: 'nucleo-no-responde', texto: 'El núcleo (radar-nucleo) no contesta.', confirmar: CONFIRMAR_SI_NO_RESPONDE });
  } else {
    const s = nucleo.salud;
    const v = s.ultimaVuelta;
    const pasaron = v && !Number.isNaN(new Date(v).getTime()) ? minutos(v) : null;
    if (pasaron === null) {
      problemas.push({ clave: 'nucleo-vuelta', texto: 'El núcleo todavía no registra ninguna vuelta.', confirmar: 1 });
    } else if (pasaron > MINUTOS_SIN_VUELTA) {
      problemas.push({ clave: 'nucleo-vuelta', texto: `El núcleo no hace una vuelta desde las ${horaCorta(v)} (hace ${Math.round(pasaron)} minutos; tendría que hacer una cada 15).`, confirmar: 1 });
    }

    // El núcleo en «prueba» (no publica): después del corte tiene que publicar. Sólo avisa si dice false de verdad (un /salud viejo sin el campo no cuenta).
    if (s.publicando === false) {
      problemas.push({ clave: 'nucleo-no-publica', texto: 'El núcleo está en modo prueba: elige y redacta pero no publica en el sitio (publicando = no). Si no es a propósito, hay que revisar el interruptor de publicación.', confirmar: 2 });
    }

    const mes = s.uso?.mes;
    if (mes && mes.frenoUsd > 0 && typeof mes.gastoEstimadoUsd === 'number') {
      const parte = mes.gastoEstimadoUsd / mes.frenoUsd;
      if (parte >= UMBRAL_DE_GASTO) {
        problemas.push({
          clave: 'gasto',
          texto: `El gasto estimado de IA del mes llegó a ${usd(mes.gastoEstimadoUsd)} de ${usd(mes.frenoUsd)} (${Math.round(parte * 100)} %). Al llegar al freno el núcleo deja de redactar.`,
          confirmar: 1, silencioso: true, mes: String(s.dia || ahora).slice(0, 7),
        });
      }
    }

    const pedidosHoy = (s.uso?.hoy ?? []).reduce((t, f) => t + (Number(f.pedidos) || 0), 0);
    const topeDelDia = Number(s.uso?.topeDiario) || 0;
    if (topeDelDia > 0 && pedidosHoy >= topeDelDia * UMBRAL_DE_PEDIDOS_DEL_DIA) {
      problemas.push({
        clave: 'ia-tope-del-dia',
        texto: `Los pedidos a la IA de hoy llegaron a ${pedidosHoy} de ${topeDelDia} (${Math.round((pedidosHoy / topeDelDia) * 100)} %). Al llegar al tope el núcleo deja de redactar notas hasta mañana.`,
        confirmar: 1, silencioso: true, mes: String(s.dia || ahora).slice(0, 10),
      });
    }
    const sinRedactar = Number(s.seleccion?.elegidasSinRedactar) || 0;
    if (sinRedactar >= NOTAS_ELEGIDAS_SIN_REDACTAR) {
      problemas.push({ clave: 'redaccion-atrasada', texto: `Hay ${sinRedactar} notas elegidas esperando que se redacten (la redacción no avanza: mirar el tope de pedidos de IA y las claves).`, confirmar: 2 });
    }

    // Notas publicadas hace más de 3 horas que siguen sin foto ni ilustración (12/11, caso Espinoza: una nota de Política se quedó con la placa). Se confirma en dos chequeos y avisa una vez.
    const viejas = s.sinFotoViejas;
    if (viejas && Number(viejas.cantidad) > 0) {
      const titulos = (viejas.notas ?? []).slice(0, 5).map((n) => `«${String(n.titulo ?? n.id).slice(0, 90)}»`);
      const mas = viejas.cantidad - titulos.length;
      problemas.push({
        clave: 'notas-sin-foto',
        texto: `Hay ${plural(viejas.cantidad, 'nota publicada', 'notas publicadas')} hace más de ${viejas.horas || 3} horas sin foto ni ilustración: ${titulos.join(', ')}${mas > 0 ? ` y ${mas} más` : ''}.`,
        confirmar: 2, silencioso: true,
      });
    }

    // Sehace prendido y más de 24 horas sin una nota suya publicada (4 al 9/12/2026: no cargó nada y no quedó rastro). Avisa de entrada y una sola vez mientras siga abierto; dice la última acción y su motivo.
    const sh = s.sehace;
    if (sh?.activo && sh.ultimaPublicada && !Number.isNaN(new Date(sh.ultimaPublicada).getTime()) && minutos(sh.ultimaPublicada) > HORAS_SIN_SEHACE * 60) {
      const ua = sh.ultimaAccion;
      problemas.push({
        clave: 'sehace-sin-notas',
        texto: `Sehace está prendido pero no sale una nota suya hace más de ${HORAS_SIN_SEHACE} horas (la última fue el ${fechaCorta(sh.ultimaPublicada)} a las ${horaCorta(sh.ultimaPublicada)}). ${ua ? `Lo último que hizo el núcleo con sehace, a las ${horaCorta(ua.cuando)} del ${fechaCorta(ua.cuando)}: ${ua.accion}.` : 'El núcleo no tiene anotado qué hizo con sehace.'}`,
        confirmar: 1, silencioso: true,
      });
    }

    for (const f of s.fuentes?.conFalla ?? []) {
      const tope = f.ultimoOk ? FALLAS_DE_TRES_DIAS : FALLAS_SI_NUNCA_ANDUVO;
      if (f.fallasSeguidas >= tope) {
        const dias = Math.max(1, Math.floor(f.fallasSeguidas / 96));
        problemas.push({ clave: `fuente:${f.id}`, texto: `La fuente ${f.id} falla hace ${plural(dias, 'día', 'días')}.`, confirmar: 1 });
      }
    }
  }

  // El bot
  if (!bot?.ok || !bot.salud || !bot.salud.token) {
    problemas.push({
      clave: 'bot',
      texto: bot?.ok && bot.salud && !bot.salud.token ? 'El bot de Telegram no tiene su token cargado.' : 'El bot de Telegram (radar-telegram) no responde.',
      confirmar: CONFIRMAR_SI_NO_RESPONDE,
    });
  } else {
    const w = bot.salud.webhook;
    const esperado = direccionDelBot ? `${direccionDelBot}/telegram` : null;
    if (!w || !w.url) {
      problemas.push({ clave: 'webhook', texto: 'Telegram no tiene registrado el webhook del bot (no le llegarían los mensajes).', confirmar: 1 });
    } else if (esperado && w.url !== esperado) {
      problemas.push({ clave: 'webhook', texto: 'Telegram tiene registrada otra dirección para el bot, distinta de la nuestra.', confirmar: 1 });
    } else if (w.cuando && minutos(w.cuando) > MINUTOS_WEBHOOK_VIEJO) {
      problemas.push({ clave: 'webhook', texto: `El bot no revisa su webhook desde las ${horaCorta(w.cuando)} (tendría que hacerlo cada 15 minutos).`, confirmar: 1 });
    }
  }

  // El sitio publicado y las redes (sitio-y-redes.mjs). Si no se pudieron mirar (null), no se inventan problemas.
  problemas.push(...evaluarWeb({ ahora, web }), ...evaluarRedes({ ahora, actividad: redes }), ...evaluarTokenDeThreads({ actividad: redes }));

  return problemas;
}

/**
 * Compara los problemas de ahora con los que ya se conocían. Función pura.
 *   previo: { [clave]: { desde, vistas, avisado, texto, silencioso, mes, mailEnviado, confirmar, resuelto } }
 * Devuelve el estado nuevo (todavía sin marcar nada como avisado), los problemas para avisar ahora y los que se arreglaron.
 * Un problema se avisa una sola vez: mientras siga abierto y avisado, no vuelve a molestar.
 */
export function decidirAvisos(previo, problemas, ahoraISO) {
  const estado = {};
  const nuevos = [];
  const base = previo && typeof previo === 'object' ? previo : {};
  for (const p of problemas) {
    let antes = base[p.clave];
    // El gasto es del mes: si cambió el mes, es otro problema.
    if (antes && p.mes && antes.mes && antes.mes !== p.mes) antes = undefined;
    const e = {
      desde: antes?.desde ?? ahoraISO, vistas: (antes?.vistas ?? 0) + 1, avisado: Boolean(antes?.avisado),
      texto: p.texto, silencioso: Boolean(p.silencioso), mes: p.mes, mailEnviado: Boolean(antes?.mailEnviado), confirmar: p.confirmar ?? 1,
    };
    estado[p.clave] = e;
    if (!e.avisado && e.vistas >= e.confirmar) nuevos.push({ clave: p.clave, ...e });
  }
  const arreglados = [];
  for (const [clave, e] of Object.entries(base)) {
    if (estado[clave]) continue;
    if (e.avisado && !e.silencioso) arreglados.push({ clave, ...e });
  }
  return { estado, nuevos, arreglados };
}

const ARREGLOS = {
  'nucleo-no-responde': 'el núcleo contesta de nuevo.',
  'nucleo-vuelta': 'el núcleo volvió a hacer vueltas.',
  'redaccion-atrasada': 'la redacción volvió a avanzar.',
  'nucleo-no-publica': 'el núcleo volvió a publicar.',
  bot: 'el bot de Telegram responde de nuevo.',
  webhook: 'el webhook del bot está registrado de nuevo.',
};

/** El «volvió a andar» de un problema arreglado. */
export function textoDeArreglo(clave) {
  if (clave.startsWith('fuente:')) return `la fuente ${clave.slice(7)} volvió a andar.`;
  const nuevo = arregloDeSitioYRedes(clave);
  if (nuevo) return nuevo;
  return ARREGLOS[clave] ?? `${clave} volvió a andar.`;
}

const abierto = (e) => e.vistas >= e.confirmar && !e.resuelto;

// ---------------------------------------------------------------------------------------------- el chequeo de cada 30 minutos

/**
 * Un chequeo completo. Todo lo de afuera llega por `deps`:
 *   ahora()             ISO de este momento
 *   traer()             → { nucleo, bot, web, redes }  (lo que contestaron los Workers)
 *   direccionDelBot     la dirección pública del bot
 *   leer(clave)/guardar(clave, valor)   el KV (JSON)
 *   decir(textos)       → true si Telegram los mandó
 *   mail(asunto, texto) → true si el mail salió
 */
export async function chequear(deps) {
  const ahora = deps.ahora();
  const { nucleo, bot, web = null, redes = null } = await deps.traer();
  const problemas = evaluar({ ahora, nucleo, bot, direccionDelBot: deps.direccionDelBot, web, redes });
  const previo = (await deps.leer('problemas')) ?? {};
  const { estado, nuevos, arreglados } = decidirAvisos(previo, problemas, ahora);

  const botCaido = Boolean(estado.bot && estado.bot.vistas >= estado.bot.confirmar);
  const resultado = { ahora, problemas: problemas.length, avisados: [], arreglados: [], mail: null };

  // Por Telegram, salvo que el bot esté caído (intentarlo no sirve: ahí va el mail).
  let enviado = false;
  if (!botCaido && (nuevos.length || arreglados.length)) {
    const lineas = [];
    if (nuevos.length) {
      lineas.push(`Radar 3.0 (prueba): ${nuevos.length === 1 ? 'hay un problema' : `hay ${nuevos.length} problemas`}`);
      for (const n of nuevos) lineas.push(`· ${n.texto}`);
    }
    if (arreglados.length) {
      if (lineas.length) lineas.push('');
      for (const a of arreglados) lineas.push(`Volvió a andar: ${textoDeArreglo(a.clave)}`);
    }
    try { enviado = await deps.decir(partirEnMensajes(lineas)); } catch (e) { console.error(`decir: ${e.message}`); }
    if (enviado) {
      for (const n of nuevos) estado[n.clave].avisado = true;
      resultado.avisados = nuevos.map((n) => n.clave);
      resultado.arreglados = arreglados.map((a) => a.clave);
    }
  }
  if (!enviado) {
    // Lo que se arregló no se pierde: se vuelve a decir en el próximo chequeo que Telegram funcione.
    for (const a of arreglados) { const { clave, ...resto } = a; estado[clave] = { ...resto, resuelto: true }; }
  }

  // El bot no responde: mail al dueño, una sola vez por caída.
  if (botCaido && !estado.bot.mailEnviado) {
    const e = estado.bot;
    const abiertos = Object.values(estado).filter(abierto).map((x) => `· ${x.texto}`);
    const cuerpo = [
      'El bot de Telegram de Radar 3.0 no responde, así que no puedo avisarte por ahí.',
      '', 'Lo que está mal ahora:', ...abiertos, '',
      `Se detectó a las ${horaCorta(e.desde)} del ${fechaCorta(e.desde)}. Cuando el bot vuelva, te aviso por Telegram.`,
    ].join('\n');
    let salio = false;
    try { salio = await deps.mail('Radar 3.0: el bot de Telegram no responde', cuerpo); } catch (x) { console.error(`mail: ${x.message}`); }
    resultado.mail = salio;
    if (salio) { e.mailEnviado = true; e.avisado = true; resultado.avisados.push('bot'); }
  }

  await deps.guardar('problemas', estado);
  if (!botCaido) resultado.vencimientos = await chequearVencimientos(deps, ahora);
  const abiertos = Object.entries(estado).filter(([, e]) => abierto(e)).map(([clave, e]) => ({ clave, texto: e.texto, desde: e.desde, avisado: e.avisado }));
  const mes = nucleo?.salud?.uso?.mes ?? null;
  await deps.guardar('chequeo', {
    cuando: ahora, ok: abiertos.length === 0, problemas: abiertos,
    nucleo: { responde: Boolean(nucleo?.ok), ultimaVuelta: nucleo?.salud?.ultimaVuelta ?? null },
    bot: { responde: Boolean(bot?.ok && bot.salud?.token) },
    gasto: mes ? { mesUsd: mes.gastoEstimadoUsd ?? null, frenoUsd: mes.frenoUsd ?? null } : null,
  });
  return resultado;
}

// ---------------------------------------------------------------------------------------------- los vencimientos

export const HORAS_DE_AVISO_DE_VENCIMIENTOS = Object.freeze([9, 21]); // de 9:00 a 20:59 de Balcarce: un aviso de renovación no despierta a nadie

/**
 * Los avisos de vencimientos (vencimientos.mjs) en el chequeo de cada 30 minutos. Sólo corre si `deps.vencimientos` trae la tabla
 * (el Worker se la pasa; las pruebas viejas no). Lo que tocaba avisar sale en UN mensaje por Telegram junto con el resumen de los lunes;
 * el estado (qué umbral ya se avisó) se guarda en el KV sólo si Telegram lo entregó, así que si falla se reintenta en el próximo chequeo.
 * Nunca tira: un error acá no puede tapar el resto del chequeo.
 */
export async function chequearVencimientos(deps, ahora) {
  if (!deps.vencimientos) return null;
  try {
    const hora = horaDeBalcarce(ahora);
    if (hora < HORAS_DE_AVISO_DE_VENCIMIENTOS[0] || hora >= HORAS_DE_AVISO_DE_VENCIMIENTOS[1]) return { avisados: 0, resumen: false, enviado: false };
    const previo = (await deps.leer('vencimientos')) ?? {};
    const { avisos, resumen, estado } = decidirVencimientos({ tabla: deps.vencimientos, hoy: diaDeBalcarce(ahora), estado: previo });
    if (!avisos.length && !resumen) { if (JSON.stringify(estado) !== JSON.stringify(previo)) await deps.guardar('vencimientos', estado); return { avisados: 0, resumen: false, enviado: false }; }
    const lineas = [];
    if (avisos.length) lineas.push(`Radar 3.0: ${avisos.length === 1 ? 'hay algo para renovar' : `hay ${avisos.length} cosas para renovar`}`, ...avisos.map((a) => a.texto));
    if (resumen) { if (lineas.length) lineas.push(''); lineas.push(...resumen); }
    let enviado = false;
    try { enviado = await deps.decir(partirEnMensajes(lineas)); } catch (e) { console.error(`vencimientos: ${e.message}`); }
    if (enviado) await deps.guardar('vencimientos', estado);
    return { avisados: avisos.length, resumen: Boolean(resumen), enviado };
  } catch (e) {
    console.error(`vencimientos: ${(e && e.stack) || e}`);
    return null;
  }
}

// ---------------------------------------------------------------------------------------------- el informe de las 8 y las 20

/** Gasto del día en US$, de las filas de uso del día (o del campo ya calculado, si el núcleo lo trae). */
export function gastoDelDia(uso) {
  const hoy = uso?.hoy;
  if (hoy && typeof hoy.gastoEstimadoUsd === 'number') return { usd: hoy.gastoEstimadoUsd, pedidos: hoy.pedidos ?? 0 };
  const filas = Array.isArray(hoy) ? hoy : [];
  const ent = filas.reduce((s, f) => s + (f.tokens_entrada || 0), 0);
  const sal = filas.reduce((s, f) => s + (f.tokens_salida || 0), 0);
  // Mismos precios que el núcleo (PRECIO_ENTRADA_POR_MILLON y PRECIO_SALIDA_POR_MILLON en nucleo.mjs).
  return { usd: (ent / 1e6) * 0.10 + (sal / 1e6) * 0.40, pedidos: filas.reduce((s, f) => s + (f.pedidos || 0), 0) };
}

/** Las notas del núcleo desde `desdeISO`, separadas en las que salen y las frenadas (con su motivo). */
export function resumirNotas(notas, desdeISO) {
  const d = new Date(desdeISO).getTime();
  const salen = [];
  const frenadas = [];
  for (const n of notas) {
    if (new Date(n.creada).getTime() < d) continue;
    (n.noPublicar ? frenadas : salen).push(n);
  }
  const porSeccion = {};
  for (const n of salen) { const s = n.seccion || 'sin sección'; porSeccion[s] = (porSeccion[s] || 0) + 1; }
  const motivos = {};
  for (const n of frenadas) { const m = String(n.noPublicar.motivo || 'sin motivo').trim().slice(0, 120); motivos[m] = (motivos[m] || 0) + 1; }
  return {
    salen: salen.length, frenadas: frenadas.length,
    porSeccion: Object.entries(porSeccion).sort((a, b) => b[1] - a[1]),
    motivos: Object.entries(motivos).sort((a, b) => b[1] - a[1]),
    // Mientras no haya corte, todo lo que sale es borrador: se dice «habría publicado».
    enPrueba: salen.every((n) => n.estado === 'borrador'),
  };
}

/**
 * El texto del informe, en líneas. Función pura.
 *   nucleo: { ok, salud }, notas: null | array (null = no se pudieron leer), problemas: [{texto}] abiertos ahora.
 */
// Los motivos de freno en palabras de una persona (los de la IA y los del núcleo).
const MOTIVOS_DE_FRENO = {
  extranjero: 'del exterior, sin vínculo con la Argentina', verificacion: 'no pasó la verificación', menor: 'nombra a un menor', victima: 'nombra a una víctima',
  sepelios: 'lista de sepelios', 'sin-material': 'sin material suficiente',
};
const SECCIONES_EN_EL_INFORME = 5;

/**
 * El texto del informe, en líneas. Función pura.
 *   nucleo: { ok, salud }, notas: null | array (null = no se pudieron leer), problemas: [{texto}] abiertos ahora.
 * Pulido el 10/12/2026 (Hernán: «me llega mucha información toda junta… tendría que estar más desglosado»): un bloque por tema, con su emoji,
 * sólo las 5 secciones con más notas, y lo que hay que mirar al final, bien separado. La última línea es siempre el estado (el parte de redes va antes).
 */
export function armarInforme({ ahora, desde, nucleo, notas, problemas = [] }) {
  const hora = horaDeBalcarce(ahora);
  const lineas = [`📋 Radar · informe de las ${hora}:00 · ${fechaLarga(ahora)}`];
  lineas.push(`Desde el informe anterior (${fechaCorta(desde)} ${horaCorta(desde)}).`);
  lineas.push('');

  const salud = nucleo?.ok ? nucleo.salud : null;
  if (notas) {
    const r = resumirNotas(notas, desde);
    const verbo = r.enPrueba ? 'habría publicado' : 'publicó';
    if (r.salen) {
      lineas.push(`📰 Notas: se ${verbo === 'publicó' ? (r.salen === 1 ? 'publicó' : 'publicaron') : 'habrían publicado'} ${plural(r.salen, 'nota', 'notas')}.`);
      const top = r.porSeccion.slice(0, SECCIONES_EN_EL_INFORME).map(([s, n]) => `${s} ${n}`).join(' · ');
      const resto = r.porSeccion.length - SECCIONES_EN_EL_INFORME;
      lineas.push(`   ${top}${resto > 0 ? ` · y ${plural(resto, 'sección', 'secciones')} más` : ''}`);
    } else {
      lineas.push(`📰 Notas: no se ${verbo === 'publicó' ? 'publicó' : 'habría publicado'} ninguna.`);
    }
    lineas.push(r.frenadas
      ? `🛑 Frenadas: ${r.frenadas} (${r.motivos.map(([m, n]) => `${MOTIVOS_DE_FRENO[m] ?? m}${n > 1 ? ` ${n}` : ''}`).join(' · ')}).`
      : '🛑 Frenadas: ninguna.');
  } else {
    lineas.push('📰 Notas: no pude leerlas del núcleo.');
  }

  if (salud?.uso) {
    const dia = gastoDelDia(salud.uso);
    const mes = salud.uso.mes;
    const deMes = mes ? ` · en el mes ${usd(mes.gastoEstimadoUsd)}${mes.frenoUsd > 0 ? ` de ${usd(mes.frenoUsd)} (${Math.round((mes.gastoEstimadoUsd / mes.frenoUsd) * 100)} %)` : ''}` : '';
    lineas.push(`💸 Gasto de IA: hoy ${usd(dia.usd)}${deMes}.`);
  }

  if (salud) {
    const caidas = (salud.fuentes?.conFalla ?? []).filter((f) => f.fallasSeguidas >= (f.ultimoOk ? FALLAS_DE_TRES_DIAS : FALLAS_SI_NUNCA_ANDUVO));
    lineas.push(caidas.length ? `📡 Fuentes caídas hace 3 días o más (${caidas.length}): ${caidas.map((f) => f.id).join(', ')}.` : '📡 Fuentes: todas andan.');
  }

  lineas.push('');
  if (problemas.length) {
    lineas.push(`⚠️ Para mirar:\n${problemas.map((p) => `· ${p.texto}`).join('\n')}`);
  } else if (!salud || !notas) {
    lineas.push('⚠️ No pude revisar todo: el núcleo no contestó.');
  } else {
    lineas.push('✅ Todo en orden.');
  }
  return lineas;
}

/** Los días de Balcarce (AAAA-MM-DD) que cubre la ventana, de a lo sumo tres (los más recientes). */
export function diasDeLaVentana(desdeISO, hastaISO) {
  const hasta = diaDeBalcarce(hastaISO);
  const dias = [];
  let t = new Date(hastaISO).getTime();
  while (dias.length < 3) {
    const dia = diaDeBalcarce(new Date(t).toISOString());
    if (dia < diaDeBalcarce(desdeISO)) break;
    dias.unshift(dia);
    t -= 24 * 3600 * 1000;
  }
  return dias.length ? dias : [hasta];
}

/**
 * El informe de las 8 o las 20. `deps` es lo mismo que en `chequear` más:
 *   traerNotas(dia) → array | null
 * El momento del último informe queda en el KV (`informe`) sólo si Telegram lo mandó.
 */
export async function informar(deps) {
  const ahora = deps.ahora();
  const previo = await deps.leer('informe');
  const desde = previo?.cuando && !Number.isNaN(new Date(previo.cuando).getTime()) ? previo.cuando : new Date(new Date(ahora).getTime() - 12 * 3600 * 1000).toISOString();
  const { nucleo } = await deps.traer();
  let notas = null;
  if (nucleo?.ok) {
    notas = [];
    for (const dia of diasDeLaVentana(desde, ahora)) {
      const del = await deps.traerNotas(dia);
      if (del === null) { notas = null; break; }
      notas.push(...del);
    }
  }
  const problemas = Object.values((await deps.leer('problemas')) ?? {}).filter(abierto).map((e) => ({ texto: e.texto }));
  const lineas = armarInforme({ ahora, desde, nucleo, notas, problemas });
  // El parte de las redes de ayer, sólo en el informe de la mañana (4.0, 5/12/2026): qué piezas tocaban y cuáles no salieron.
  if (horaDeBalcarce(ahora) < 12 && deps.traerParte) {
    const ayer = diaDeBalcarce(new Date(new Date(ahora).getTime() - 24 * 3600e3).toISOString());
    const anteayer = diaDeBalcarce(new Date(new Date(ahora).getTime() - 48 * 3600e3).toISOString());
    let parte = null; let previo = null;
    try { [parte, previo] = await Promise.all([deps.traerParte(ayer), deps.traerParte(anteayer)]); } catch { /* queda null */ }
    lineas.splice(lineas.length - 2, 0, '', ...lineasDelParte(parte, previo));
  }
  const mensajes = partirEnMensajes(lineas);
  let enviado = false;
  try { enviado = await deps.decir(mensajes); } catch (e) { console.error(`informe: ${e.message}`); }
  if (enviado) await deps.guardar('informe', { cuando: ahora });
  return { ahora, desde, mensajes: mensajes.length, enviado };
}

// ---------------------------------------------------------------------------------------------- el mail

const aBase64 = (texto) => {
  const bytes = new TextEncoder().encode(texto);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const partirBase64 = (b64) => b64.match(/.{1,76}/g)?.join('\r\n') ?? '';

/** El mensaje de mail crudo (MIME), con asunto y cuerpo en UTF-8. */
export function armarMime({ de, para, asunto, texto, fecha = new Date(), id = crypto.randomUUID() }) {
  return [
    `From: Radar Balcarce <${de}>`,
    `To: ${para}`,
    `Subject: =?UTF-8?B?${aBase64(asunto)}?=`,
    `Date: ${new Date(fecha).toUTCString()}`,
    `Message-ID: <${id}@${de.split('@')[1] || 'radarbalcarce.com'}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    partirBase64(aBase64(texto)),
    '',
  ].join('\r\n');
}

/**
 * Manda un mail al dueño por el binding `EMAIL` (Cloudflare Email Routing). Sin binding no rompe: lo anota en el log y devuelve false.
 * `claseDeMensaje` es EmailMessage de «cloudflare:email»; se pasa en las pruebas, donde ese módulo no existe.
 */
export async function mandarMail(env, asunto, texto, { claseDeMensaje, ahora = new Date() } = {}) {
  if (!env?.EMAIL?.send) { console.error('mail: no hay binding EMAIL (falta activar Email Routing); no se mandó el aviso por mail.'); return false; }
  const para = env.MAIL_PARA || 'radarbalcarce@gmail.com';
  const de = env.MAIL_DE || 'vigilancia@radarbalcarce.com';
  try {
    const Clase = claseDeMensaje ?? (await import('cloudflare:email')).EmailMessage;
    await env.EMAIL.send(new Clase(de, para, armarMime({ de, para, asunto, texto, fecha: ahora })));
    return true;
  } catch (e) {
    console.error(`mail: ${e.message}`);
    return false;
  }
}
