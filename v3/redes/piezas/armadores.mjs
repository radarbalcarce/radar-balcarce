// Un armador por pieza de redes (Radar 3.0, etapa D). Cada uno recibe datos (la nota o las notas de D1 con la forma de `v3/nucleo/CONTRATO.md`, el clima,
// el auspicio, la efeméride…) y devuelve la pieza como DATOS, sin dibujar nada ni pedir la voz:
//
//   { id, tipo: 'video' | 'imagen' | 'carrusel', ancho, alto, duracion,        // segundos (las imágenes fijas, 0)
//     escenas: [{ tipo, duracion, datos, voz }],                                // lo que dibuja `escenas.mjs`; `voz` es el pedazo del guion de esa escena
//     guion,                                                                    // el texto de la voz entero (las `voz` unidas); '' si la pieza no habla
//     voz: 'locutora' | 'locutor' | null, saludo, aviso, musica, franja? }
//
// Desde el 3/11 (Hernán: «mucho mejor la que está hoy») los videos se dibujan con las escenas de hoy tal cual (`reels/escenas/`): clima, efeméride, farmacia y
// Participá son UNA escena entera; el repaso, la nota y la nota propia son una secuencia de placas del repaso (`placa-nota`, `placa-lista`), como la de Halloween.
// Todo es puro (sin red, sin archivos, sin hora del sistema): la hora y si es la primera del bloque las pasa quien llama (`opciones.hora`,
// `opciones.primeraDelBloque`, o `opciones.saludo` ya resuelto). Las reglas, en palabras de persona, están en `REGLAS.md`.
import {
  AGENDA, SEMANA, FINDE, AVISO_DE_CLIMA, AVISO_DE_IA_TEXTO, CARRUSEL_MAX_INSTAGRAM, FERIADO, UTILES, CARRUSEL_MIN_FOTOS, CLIMA, EFEMERIDE, FARMACIA, FIRMA_DE_HERNAN, FIRMA_DE_REDACCION, HISTORIA_DE_NOTA, IMAGEN_ENLACE,
  IMAGEN_FEED_ALTO, IMAGEN_FEED_ANCHO, MOMENTOS_DEL_REPASO, NOTA_PROPIA, NOTA_REEL, NUMERO_DEL_DIA, PARTICIPA, REPASO, VIDEO_ALTO, VIDEO_ANCHO, WHATSAPP, MUSICA, PALABRAS_POR_SEGUNDO, SEGUNDOS_DE_ADORNO,
} from './variables.mjs';
import {
  acortarPalabras, conPunto, contarPalabras, direccionHablada, frases, ganchoDe, hablarCuenta, hablarNumero, momentoDe, nombrePropio, partesQueEntran, presupuestoDeVoz,
  primeraFrase, saludoDe, tituloEnPantalla, topeDeVoz, fraseEnPantalla,
} from './voz.mjs';
import { graficoDeFicha } from './datos-de-nota.mjs';
import { fondoDelFeriado } from './feriado-fondo.mjs';
import { PIEZAS_PARTICIPA } from '../../../redes/participa.mjs';
import { pantallasDeUtiles, queDiceLaVoz } from '../../../ingesta/utiles.mjs';

// ------------------------------------------------------------------ lo común

const suma = (escenas) => escenas.reduce((s, e) => s + e.duracion, 0);
const unir = (...partes) => partes.map((p) => String(p ?? '').trim()).filter(Boolean).join(' ');
const escena = (tipo, duracion, datos = {}, voz = '') => ({ tipo, duracion, datos, voz });

function saludoPara(opciones = {}) {
  return opciones.saludo !== undefined ? opciones.saludo : saludoDe(opciones);
}

/**
 * La despedida del clima según el día (Hernán, 20/11/2026: «que los textos de los audios queden acordes al horario y al día, que siga siendo ameno»).
 * Mañana: «Que tengan un buen día» entre semana, «buen viernes», «buen sábado», «buen domingo». Noche: «Que descansen», y el viernes y el sábado, «Que disfruten la noche».
 */
export function despedidaDelClima(fecha, noche = false) {
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(String(fecha ?? '')) ? new Date(`${fecha}T12:00:00Z`).getUTCDay() : -1;
  if (noche) return dia === 5 || dia === 6 ? 'Que disfruten la noche.' : 'Que descansen.';
  if (dia === 5) return 'Que tengan un buen viernes.';
  if (dia === 6) return 'Buen sábado.';
  if (dia === 0) return 'Buen domingo.';
  return 'Que tengan un buen día.';
}

/** Cierra una pieza de video: suma la duración, junta el guion y le pone el aviso de IA si habla. */
function video(id, escenas, { voz = null, saludo = null, extra = {} } = {}) {
  const guion = unir(...escenas.map((e) => e.voz));
  return {
    id,
    tipo: 'video',
    ancho: VIDEO_ANCHO,
    alto: VIDEO_ALTO,
    duracion: Number(suma(escenas).toFixed(2)),
    escenas,
    guion,
    voz: guion ? voz : null,
    saludo,
    aviso: guion ? AVISO_DE_IA_TEXTO : null,
    // El lugar de la música: apagada (Hernán 3/11: después). Cuando haya pista con licencia, el renderizador la mezcla a `dbBajoLaVoz`.
    musica: { activa: false, dbBajoLaVoz: MUSICA.dbBajoLaVoz, suboAlCierreDb: MUSICA.suboAlCierreDb, pista: null },
    ...extra,
  };
}

const exigirNota = (nota, que) => {
  if (!nota?.titulo) throw new Error(`${que}: falta la nota (con título)`);
  if (!nota.seccion) throw new Error(`${que}: la nota no tiene sección`);
};

/** Una foto del contrato (`{ url | datos | ruta, credito, alt, ancho, alto }`) lista para las escenas. */
const fotoDe = (foto, epigrafe) => (foto ? { ...foto, epigrafe: epigrafe ?? foto.epigrafe ?? null } : null);

const parrafos = (nota) => (Array.isArray(nota.cuerpo) ? nota.cuerpo : String(nota.cuerpo ?? '').split(/\n{2,}/))
  .map((p) => String(p).replace(/\[foto \d+\]/gi, '').trim()).filter(Boolean);

/** `{ grafico }` si la nota trae un gráfico propio válido (el kit 3.0 lo anima si `KIT3_GRAFICOS` está prendido; el dibujo de siempre lo ignora). */
const conGrafico = (nota) => { const g = graficoDeFicha({ grafico: nota?.grafico }); return g ? { grafico: g } : {}; };

const esFechaIso = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f ?? ''));

// ------------------------------------------------------------------ 1 y 3. el clima (y el clima auspiciado)

/** Qué dice el día en una frase: lo que más importa (lluvia, frío, calor, viento) o, si no hay nada raro, que es un día tranquilo. */
export function comentarioDelDia(datos, momento = 'manana') {
  const c = comentarioSinDia(datos, momento);
  // De noche el comentario habla de MAÑANA y tiene que decirlo: «Ahora hay 13 grados, despejado. Hay 100 por ciento de probabilidad de lluvia» se entendía como de esta noche (19/11/2026).
  if (momento !== 'noche' || !c.voz || /^mañana/i.test(c.voz)) return c;
  return { ...c, voz: `Mañana, ${c.voz[0].toLowerCase()}${c.voz.slice(1)}` };
}
function comentarioSinDia({ max, min, lluvia = 0, viento = 0, mm = null }, momento = 'manana') {
  const manana = momento !== 'noche';
  // 23/11/2026: el reel dijo «Puede llover» (57 %) en un día despejado: la probabilidad era de 0,2 mm a una sola hora. Con menos de 1 mm en el día no se anuncia lluvia.
  if (Number.isFinite(mm) && mm < 1) lluvia = 0;
  if (lluvia >= 60) return { titulo: manana ? 'Hoy llueve' : 'Mañana, lluvia', voz: manana ? `Hay ${lluvia} por ciento de probabilidad de lluvia.` : `Mañana hay ${lluvia} por ciento de probabilidad de lluvia.`, icono: 'lluvia' };
  if (viento >= 40) return { titulo: 'Ojo con el viento', voz: `Viento fuerte, de hasta ${viento} kilómetros por hora.`, icono: 'viento' };
  if (max <= 12) return { titulo: 'Día frío', voz: 'Un día frío: abrigate bien.', icono: 'frio' };
  if (max >= 30) return { titulo: 'Mucho calor', voz: 'Mucho calor: tomá agua y buscá la sombra.', icono: 'sol' };
  if (min <= 3) return { titulo: 'Arranca helado', voz: 'Arranca helado: abrigate.', icono: 'frio' };
  if (lluvia >= 35) return { titulo: 'Puede llover', voz: 'Puede llover un rato: llevá abrigo.', icono: 'lluvia' };
  return { titulo: manana ? 'Un buen día' : 'Una noche tranquila', voz: manana ? 'Un día tranquilo para salir.' : 'Una noche tranquila.', icono: 'sol' };
}

/**
 * El clima de la mañana o de la noche: **la escena de hoy, entera** (`escenaDeClima`: el panel con el cielo que se mueve, la temperatura que cuenta y los días que
 * siguen), 18 s (15 a 20). Con `auspicio` ({ comercio, cuenta }): 4 s más, la mención AL INICIO del guion y la franja ámbar «Auspicia · comercio · @cuenta»
 * desde el segundo 3. `clima` es el de `portada.json`: `{ ahora: { temp, cielo, sensacion, viento, rumbo, esDeDia }, dias: [{ fecha, dia, max, min, lluvia,
 * viento, cielo }] }`. `fecha` es la de hoy (AAAA-MM-DD; si no viene, la del primer día del clima). De noche cuenta cómo amanece mañana.
 */
export function armarClima(clima, { auspicio = null, fecha = null, ...opciones } = {}) {
  if (!clima?.ahora || !clima?.dias?.length) throw new Error('clima: faltan los datos del tiempo');
  const hoy = fecha ?? clima.dias[0].fecha;
  if (!esFechaIso(hoy)) throw new Error('clima: falta la fecha de hoy (AAAA-MM-DD)');
  const hora = opciones.hora;
  const momento = opciones.momento ?? (Number.isFinite(hora) ? momentoDe(hora) : 'manana');
  const noche = momento === 'noche';
  const saludo = saludoPara(opciones);
  const idxHoy = Math.max(0, clima.dias.findIndex((d) => d.fecha === hoy));
  const d = (noche ? clima.dias[idxHoy + 1] : clima.dias[idxHoy]) ?? clima.dias[idxHoy];
  const comentario = comentarioDelDia(d, momento);
  const cielo = String(clima.ahora.cielo ?? '').toLowerCase();
  const cuenta = auspicio?.cuenta ? ` En Instagram, ${hablarCuenta(auspicio.cuenta)}.` : '';
  const voz = unir(
    saludo,
    auspicio ? `El clima de hoy lo auspicia ${auspicio.comercio}.${cuenta}` : '',
    `Ahora hay ${clima.ahora.temp} grados, ${cielo}.`,
    comentario.voz,
    // Si el comentario ya habló de la lluvia, no se repite el porcentaje (Hernán, 3/11: «el texto repite lo mismo»).
    // De noche el comentario ya empieza con «Mañana» (comentarioDelDia): no se repite la palabra (20/11/2026, «Mañana, … Mañana: máxima…»).
    `${noche ? 'Máxima' : 'Hoy: máxima'} de ${d.max}, mínima de ${d.min}.${comentario.icono === 'lluvia' || (Number.isFinite(d.mm) && d.mm < 1) ? '' : ` Lluvia: ${d.lluvia} por ciento.`}`,
    despedidaDelClima(hoy, noche),
  );
  const segundos = CLIMA.segundos + (auspicio ? CLIMA.auspicioExtra : 0);
  return video(auspicio ? 'clima-auspiciado' : 'clima', [
    escena('clima', segundos, { momento: noche ? 'noche' : 'manana', clima: { ahora: clima.ahora, dias: clima.dias }, fecha: hoy }, voz),
  ], {
    voz: 'locutora',
    saludo,
    extra: {
      momento,
      auspicio: auspicio ? { comercio: auspicio.comercio, cuenta: auspicio.cuenta ?? null } : null,
      franja: auspicio ? { desde: CLIMA.franjaDesde, texto: `Auspicia · ${auspicio.comercio}${auspicio.cuenta ? ` · ${auspicio.cuenta}` : ''}`, comercio: auspicio.comercio, cuenta: auspicio.cuenta ?? null } : null,
    },
  });
}

// ------------------------------------------------------------------ 4 a 6. el repaso (máximo 3 notas)

// De Balcarce: la sección, o la marca `deBalcarce` que pone el plan (una nota de Balcarce puede estar en Cultura, Educación…: la reconoce el núcleo por su motivo, no por la sección).
const esDeBalcarce = (n) => n.seccion === 'Balcarce' || n.deBalcarce === true;

/**
 * El repaso de la mañana, la tarde o la noche, **con las placas de hoy** (`reels/escenas/repaso.mjs`: la lista como tapa, una placa por nota con su foto, su
 * crédito, la sección y el titular que entra palabra por palabra, y la lista otra vez al final). Máximo 3 notas (Hernán 3/11): con 3 dura 30 s (9 s por nota y 3
 * de cierre), con 2, 21. Lo de Balcarce va primero y tiene que haber al menos una; el orden de lo demás se respeta.
 */
export function armarRepaso(notas, { fecha = '', ...opciones } = {}) {
  const lista = (notas ?? []).filter((n) => n?.titulo && n.seccion);
  if (lista.length < REPASO.minNotas) throw new Error(`repaso: hacen falta al menos ${REPASO.minNotas} notas`);
  const elegidas = [...lista.filter(esDeBalcarce), ...lista.filter((n) => !esDeBalcarce(n))].slice(0, REPASO.maxNotas);
  if (!opciones.sinBalcarce && REPASO.minDeBalcarce > elegidas.filter(esDeBalcarce).length) throw new Error('repaso: tiene que haber al menos una nota de Balcarce');
  const momento = opciones.momento ?? (Number.isFinite(opciones.hora) ? momentoDe(opciones.hora) : 'manana');
  const titulo = MOMENTOS_DEL_REPASO[momento] ?? MOMENTOS_DEL_REPASO.manana;
  const saludo = saludoPara(opciones);
  const n = elegidas.length;
  const total = n * REPASO.porNota + REPASO.cierre;
  const numero = ['', '', 'dos', 'tres'][n];
  const apertura = unir(saludo, `Estas son las ${numero} noticias.`);
  const tope = topeDeVoz(REPASO.porNota - 1, total); // la primera placa arranca medio segundo después de la tapa

  const escenas = [
    ...elegidas.map((nota, i) => {
      const cap = i === 0 ? Math.max(8, tope - contarPalabras(apertura)) : tope;
      const voz = partesQueEntran([conPunto(nota.titulo), ...frases(nota.bajada ?? '').slice(0, 1)], cap);
      return escena('placa-nota', REPASO.porNota, {
        rotulo: titulo, i, n, titulo: tituloEnPantalla(nota.titulo), seccion: nota.seccion, foto: fotoDe(nota.foto), marca: i === 0 ? null : nota.titulo, ...conGrafico(nota),
        ...(i === 0 ? { palabrasDeApertura: contarPalabras(apertura) } : {}), // el resaltado de la lista arranca cuando la voz llega a la primera noticia, no con el saludo
      }, i === 0 ? unir(apertura, voz) : voz);
    }),
    escena('placa-lista', REPASO.cierre, {
      titulo, momento, fecha, segundos: total, notas: elegidas.map((x) => ({ seccion: x.seccion, titulo: tituloEnPantalla(x.titulo) })), marca: 'Todo en Radar Balcarce',
    }, 'Todo en Radar Balcarce punto com.'),
  ];
  return video(`repaso-${momento}`, escenas, { voz: momento === 'manana' ? 'locutora' : 'locutor', saludo, extra: { momento, notasIds: elegidas.map((x) => x.id ?? null) } });
}

// ------------------------------------------------------------------ 7. la efeméride corta

/**
 * «Un día como hoy»: **una escena por cada hecho que dice la voz** (Hernán, 20/11: «cuenta sólo una cosa»; acordado el 17 y el 19/11: una foto y un año por cada hecho). El hecho principal y todos los «además» del
 * día, en el mismo orden, hasta donde entra la voz en `EFEMERIDE.maximo` segundos (~40): si el guion es más largo se recortan «además» desde el final y la voz tampoco los dice (no puede decir algo que no se ve).
 * La duración la manda la voz: acá sale del largo del guion (entre `segundos` y `maximo`). `efemeride` es la de `web/data/efemerides-piezas.json`: `{ fecha, principal: { anio, titulo, cuerpo }, ademas: [{
 * anio, texto }] }` (un «además» puede no tener año: «Día de la Enfermería Argentina»); `tambien` fuerza un único «además».
 */
export function armarEfemeride(efemeride, { fecha = null, anioActual = new Date().getFullYear(), tambien = null, ...opciones } = {}) {
  const p = efemeride?.principal;
  if (!p?.anio || !p?.titulo) throw new Error('efeméride: falta el hecho principal');
  const dia = fecha ?? efemeride.fecha;
  if (!esFechaIso(dia)) throw new Error('efeméride: falta la fecha (AAAA-MM-DD)');
  const candidatos = (tambien ? [tambien] : (efemeride.ademas ?? [])).filter((o) => o?.texto).slice(0, EFEMERIDE.ademasEnVideo);
  const saludo = saludoPara(opciones);
  const resumen = primeraFrase(p.cuerpo ?? '');
  const intro = unir(saludo, `Un día como hoy, en ${p.anio}.`);
  const tope = presupuestoDeVoz(EFEMERIDE.maximo);
  const hecho = partesQueEntran([`${p.titulo}.`, resumen], Math.min(30, Math.max(10, tope - contarPalabras(intro))));
  const ademas = [], voces = [];
  let usadas = contarPalabras(intro) + contarPalabras(hecho);
  for (const [i, o] of candidatos.entries()) {
    const texto = String(o.texto).replace(/^Argentina gana\b/, 'Argentina ganó').replace(/\.$/, '');
    const prefijo = o.anio ? (i === 0 ? `También, en ${o.anio}:` : `En ${o.anio}:`) : 'Además,';
    const lugar = tope - usadas;
    if (lugar < contarPalabras(prefijo) + 4) break; // no entra: éste y los que siguen se van (la voz no puede decir algo que no se ve)
    const voz = acortarPalabras(`${prefijo} ${texto}.`, Math.min(lugar, 32));
    if (contarPalabras(voz) <= contarPalabras(prefijo)) break;
    usadas += contarPalabras(voz); voces.push(voz);
    ademas.push({ anio: o.anio ?? null, texto: fraseEnPantalla(texto, 120), ...(o.foto ? { foto: o.foto } : {}) });
  }
  const guion = unir(intro, hecho, ...voces);
  const total = Math.min(EFEMERIDE.maximo, Math.max(EFEMERIDE.segundos, Math.ceil(contarPalabras(guion) / PALABRAS_POR_SEGUNDO + SEGUNDOS_DE_ADORNO)));
  return video('efemeride', [
    escena('efemeride', total, {
      fecha: dia,
      principal: { anio: p.anio, titulo: p.titulo, cuerpo: fraseEnPantalla(resumen, 170), ...(p.foto ? { foto: p.foto } : {}) },
      ademas,
      anioActual,
    }, guion),
  ], { voz: 'locutor', saludo, extra: { dia: dia, color: 'Cultura y agenda' } });
}

// ------------------------------------------------------------------ las placas de una nota (nota de Balcarce y nota propia)

const CIERRE_NOTA = 'La nota completa, en Radar Balcarce punto com.';
const CIERRE_NOTA_PROPIA = 'La nota completa, en Radar Balcarce punto com.';

/** Las frases de una nota para contarla en placas: la bajada y las dos primeras oraciones de cada párrafo, sin repetir. */
/** Saca las frases que repiten (3 palabras seguidas) algo ya dicho: el titular o una frase anterior. Si quedan pocas, devuelve las originales. */
export function sinRepetirLoDicho(lista, antes = [], minimo = 3) {
  const clave = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim().split(' ').filter(Boolean);
  const trios = (t) => { const w = clave(t); const o = new Set(); for (let i = 0; i + 2 < w.length; i += 1) o.add(w.slice(i, i + 3).join(' ')); return o; };
  const dicho = new Set(antes.flatMap((a) => [...trios(a)]));
  const salida = [];
  for (const f of lista) {
    const t = trios(f);
    if ([...t].some((x) => dicho.has(x))) continue;
    salida.push(f); t.forEach((x) => dicho.add(x));
  }
  return salida.length >= minimo ? salida : lista;
}
const frasesDeLaNota = (nota, porParrafo = 1) => [...frases(nota.bajada ?? ''), ...parrafos(nota).flatMap((p) => frases(p).slice(0, porParrafo))].filter((f, i, a) => a.indexOf(f) === i);

// ------------------------------------------------------------------ 9. nota de Balcarce o nacional (reel)

/**
 * Una nota como reel de unos 25 s, **con las placas del repaso de hoy** (como la nota propia de Halloween, sin la lista): la primera con el titular y la foto, y dos más
 * con el hecho en frases; cada una con su crédito abajo, la sección y las rayitas de avance. Sirve para Balcarce o para una nacional: el color y el rótulo salen de
 * la sección de la nota. Pasa por la compuerta de tono antes de llegar acá.
 */
export function armarNotaReel(nota, opciones = {}) {
  exigirNota(nota, 'nota');
  const saludo = saludoPara(opciones);
  const fr = sinRepetirLoDicho(frasesDeLaNota(nota), [nota.titulo]);
  if (fr.length < 3) throw new Error('nota: no alcanzan las frases para contar el hecho');
  const total = NOTA_REEL.segundos;
  const [d1, d2, d3] = NOTA_REEL.escenas;
  const rotulo = nota.seccion === 'Balcarce' ? 'Noticia de Balcarce' : 'Noticia del día';
  const fotoA = fotoDe(nota.foto);
  const fotoB = fotoDe(nota.fotos?.[1] ?? nota.foto);
  const fotoC = fotoDe(nota.fotos?.[2] ?? nota.fotos?.[1] ?? nota.foto);
  const base = { rotulo, n: 3, seccion: nota.seccion };
  const cierre = contarPalabras(CIERRE_NOTA);
  const escenas = [
    escena('placa-nota', d1, { ...base, i: 0, titulo: tituloEnPantalla(nota.titulo), foto: fotoA, marca: null, ...conGrafico(nota) },
      unir(saludo, partesQueEntran([ganchoDe(nota.titulo), fr[0]], Math.max(8, topeDeVoz(d1 - 0.5, total) - contarPalabras(saludo))))),
    escena('placa-nota', d2, { ...base, i: 1, titulo: tituloEnPantalla(fr[1]), foto: fotoB, marca: fr[1] }, partesQueEntran([fr[1]], topeDeVoz(d2, total))),
    escena('placa-nota', d3, { ...base, i: 2, titulo: tituloEnPantalla(fr[2]), foto: fotoC, marca: fr[2] },
      unir(partesQueEntran([fr[2]], Math.max(6, topeDeVoz(d3, total) - cierre)), CIERRE_NOTA)),
  ];
  return video('nota-reel', escenas, { voz: opciones.voz ?? 'locutora', saludo, extra: { notaId: nota.id ?? null, seccion: nota.seccion } });
}

// ------------------------------------------------------------------ 10. nota propia (la de Hernán)

/**
 * La nota propia que Hernán manda por Telegram, como la de Halloween: **las placas del repaso de hoy**, una por foto (de 1 a 3: la de portada y las de adentro), con el
 * titular de la nota en la primera y una frase de la nota en cada una, el crédito de la foto y la firma de Hernán en la fila del crédito. **Lleva la sección que le
 * corresponde** (Hernán 3/11): nunca «Nota propia». Con una foto dura 14 s, con dos 22 y con tres 30. El bot muestra el guion y nada sale sin su «ok»
 * (`requiereOkDeHernan`). `nota`: `{ titulo, bajada, cuerpo, seccion, firma, portada?, foto, fotos: [{ url | datos | ruta, credito, epigrafe }] }`.
 */
export function armarNotaPropia(nota, opciones = {}) {
  exigirNota(nota, 'nota propia');
  if (/^nota propia$/i.test(nota.seccion)) throw new Error('nota propia: la sección tiene que ser la que corresponde, no «Nota propia»');
  const firma = nota.firma && !/^redacci[oó]n/i.test(nota.firma) ? nota.firma : FIRMA_DE_HERNAN;
  const saludo = saludoPara(opciones);
  const clave = (f) => f?.ruta ?? f?.url ?? f?.datos;
  const todas = [nota.portada, ...(nota.fotos?.length ? nota.fotos : [nota.foto])].filter(Boolean).filter((f, i, a) => a.findIndex((g) => clave(g) === clave(f)) === i);
  const fotos = todas.slice(0, NOTA_PROPIA.fotosMax);
  if (fotos.length < NOTA_PROPIA.fotosMin) throw new Error('nota propia: hace falta al menos una foto');
  const n = fotos.length;
  const total = NOTA_PROPIA.segundosSegunFotos[n];
  const porPlaca = Number((total / n).toFixed(2));
  // 10/11: el titular ya dijo el nombre («Fulano de Tal: el modelo que…»): una frase que lo repite entero no se lee de nuevo (se oía tres veces el mismo nombre).
  const nombreDelTitular = String(nota.titulo ?? '').split(':')[0].trim().toLowerCase();
  const repiteElNombre = (x) => nombreDelTitular.split(' ').length >= 2 && x.toLowerCase().includes(nombreDelTitular);
  const sinRepetir = frasesDeLaNota(nota, Math.max(3, n)).filter((x) => !repiteElNombre(x));
  const fr = sinRepetir.length >= 2 ? sinRepetir : frasesDeLaNota(nota, Math.max(3, n));
  const cierre = contarPalabras(CIERRE_NOTA_PROPIA);
  const tope = topeDeVoz(porPlaca, total);
  // 10/11: la primera placa dice el titular entero (antes sólo el nombre y duraba 1 s) y cada una de las otras, UNA frase corta y completa de la nota (antes, frases cortadas a media oración
  // que además se leían cortadas en pantalla). Se prefieren las que entran enteras en la placa (90 caracteres) y en la voz; no se repite ninguna.
  const usadas = new Set();
  const enteras = (cap) => fr.filter((x) => !usadas.has(x) && contarPalabras(x) <= cap);
  const elegirFrase = (cap) => {
    const cortas = enteras(cap).filter((x) => x.length <= 200);
    const e = cortas[0] ?? enteras(cap)[0] ?? fr.find((x) => !usadas.has(x)) ?? fr.at(-1) ?? '';
    usadas.add(e);
    return e;
  };
  const escenas = fotos.map((f, i) => {
    const ultima = i === n - 1;
    // La voz manda: el video dura lo que dura la voz (ajustarALaVoz), así que cada placa puede decir una frase entera (hasta 28 palabras) y el cierre va aparte.
    const cap = Math.max(tope, 34) - (i === 0 ? contarPalabras(saludo) : 0);
    let voz;
    let frase = '';
    if (i === 0) {
      const titular = conPunto(nota.titulo);
      voz = unir(saludo, contarPalabras(titular) <= cap ? titular : ganchoDe(nota.titulo));
      if (n === 1) { const extra = elegirFrase(cap - contarPalabras(voz)); if (extra && contarPalabras(unir(voz, extra)) <= cap) voz = unir(voz, extra); }
    } else {
      frase = elegirFrase(cap);
      voz = partesQueEntran([frase], cap);
    }
    return escena('placa-nota', porPlaca, {
      rotulo: 'Nota de Radar Balcarce', i, n, titulo: i === 0 ? tituloEnPantalla(nota.titulo) : tituloEnPantalla(frase), seccion: nota.seccion, foto: fotoDe(f), firma, ...(i === 0 ? conGrafico(nota) : {}),
      marca: i === 0 ? null : frase,
    }, ultima ? unir(voz, CIERRE_NOTA_PROPIA) : voz);
  });
  return video('nota-propia', escenas, { voz: opciones.voz ?? 'locutora', saludo, extra: { notaId: nota.id ?? null, seccion: nota.seccion, firma, requiereOkDeHernan: true } });
}

// ------------------------------------------------------------------ 10 ter. «El número del día» (20/11/2026)

/** Cómo se dice una unidad en voz alta: «$» → pesos, «u$s» → dólares, «%» → por ciento; lo demás tal cual. */
export function unidadHablada(unidad = '') {
  const u = String(unidad ?? '').replace(/\s+/g, ' ').trim();
  if (/^(\$|ar\$)$/i.test(u)) return 'pesos';
  if (/^(us\$|u\$s)$/i.test(u)) return 'dólares';
  if (u === '%') return 'por ciento';
  return u;
}

/** El gráfico de una nota para la escena de datos del video: sólo si es válido (la misma revisión que el sitio). Un gráfico mal formado no se dibuja y la pieza sale igual. */
export function graficoParaElVideo(nota) {
  return graficoDeFicha({ grafico: nota?.grafico });
}

/**
 * «El número del día»: un reel de ~15 s con la cifra más fuerte de una nota de las últimas 24 h (la elige el Worker: `numeroDelDia` de datos-de-nota.mjs). `nota`: { id, titulo, bajada, seccion,
 * foto, slug }; `numero`: { principal: { valor, n, unidad, que, fuente }, comparacion: { valor, n, unidad, que } | null, variacion: { valor, n, unidad, que, baja } | null }.
 * La voz es corta: «El número del día.», la cifra con su unidad y qué es, y la comparación (o la variación) si la hay, y el cierre. Nada se inventa: todo sale de `ficha.numeros` de la nota.
 * Es UNA escena de placa de nota (si el kit 3.0 no puede dibujarlo, sale la placa de la nota con esa voz); el kit lo dibuja con su plantilla propia.
 */
export function armarNumeroDelDia(nota, numero, opciones = {}) {
  exigirNota(nota, 'número del día');
  const p = numero?.principal;
  if (!p || !Number.isFinite(Number(p.n)) || !String(p.que ?? '').trim() || !String(p.unidad ?? '').trim()) throw new Error('número del día: falta la cifra con su unidad y qué es');
  const saludo = saludoPara(opciones);
  const dicho = (c) => `${String(c.valor).replace(/^\s*(?:US\$|u\$s|\$|ar\$)\s*/i, '').replace(/\s*(?:%|por ciento)\s*$/i, '')} ${unidadHablada(c.unidad)}`.replace(/\s+/g, ' ').trim();
  const principal = partesQueEntran([`${dicho(p)}: ${String(p.que).replace(/[.\s]+$/, '')}.`], 22);
  let segunda = '';
  if (numero.comparacion) segunda = partesQueEntran([`Frente a ${String(numero.comparacion.que).replace(/[.\s]+$/, '')}: ${dicho(numero.comparacion)}.`], 20);
  else if (numero.variacion) segunda = partesQueEntran([`${dicho(numero.variacion)}: ${String(numero.variacion.que).replace(/[.\s]+$/, '')}.`], 18);
  const voz = unir(saludo, 'El número del día.', principal, segunda, CIERRE_NOTA);
  const total = NUMERO_DEL_DIA.segundos;
  const hablado = { principal: { valor: String(p.valor), n: Number(p.n), unidad: p.unidad, que: p.que, fuente: p.fuente ?? '' }, comparacion: numero.comparacion ? { valor: String(numero.comparacion.valor), n: Number(numero.comparacion.n), unidad: numero.comparacion.unidad, que: numero.comparacion.que } : null, variacion: numero.variacion ? { valor: String(numero.variacion.valor), n: Number(numero.variacion.n), unidad: numero.variacion.unidad, que: numero.variacion.que, baja: !!numero.variacion.baja } : null };
  return video('numero-del-dia', [
    escena('placa-nota', total, { rotulo: 'El número del día', i: 0, n: 1, titulo: tituloEnPantalla(nota.titulo), seccion: nota.seccion, foto: fotoDe(nota.foto), marca: null, numeroDelDia: hablado }, voz),
  ], { voz: opciones.voz ?? 'locutora', saludo, extra: { notaId: nota.id ?? null, seccion: nota.seccion, numeroDelDia: hablado } });
}

// ------------------------------------------------------------------ 10 bis. pieza escrita a mano (sin foto, texto literal)

/**
 * Un reel con el guion escrito a mano (`subtitulo` opcional por escena: el texto que se lee en pantalla, con dígitos; la voz sigue en palabras) (13/11, «Balcarce, el nuevo origen del vino»): cada escena es una placa del repaso SIN foto (la placa de color de su sección, nunca una tarjeta
 * vacía) con su titular en pantalla y su frase de voz LITERAL, entera, sin cortar direcciones ni nombres. Nada se acorta ni se elige de una nota: lo que se escribe es lo que se dice.
 * `def`: { id, rotulo, seccion, firma?, notaId?, escenas: [{ titulo, voz }] }. Cada escena dura lo que pide su voz (2,5 palabras por segundo, mínimo 3 s); la última suma el adorno final.
 * Con la voz de verdad, `ajustarALaVoz` (correr.mjs) reparte el tiempo según las palabras de cada escena.
 */
export function armarPiezaEscrita(def, opciones = {}) {
  if (!def?.escenas?.length) throw new Error('pieza escrita: faltan las escenas');
  exigirNota({ titulo: def.rotulo, seccion: def.seccion }, 'pieza escrita');
  const n = def.escenas.length;
  const escenas = def.escenas.map((e, i) => {
    if (!e.titulo || !e.voz) throw new Error(`pieza escrita: la escena ${i + 1} necesita titulo y voz`);
    const base = Math.max(3, Math.ceil((contarPalabras(e.voz) / PALABRAS_POR_SEGUNDO + 0.8) * 2) / 2); // lo que dura su frase (sin escenas de relleno)
    const escrita = e.subtitulo ?? e.voz; // lo que se LEE (números en dígitos) puede diferir de lo que se DICE (todo en palabras)
    const hecha = escena('placa-nota', i === n - 1 ? base + SEGUNDOS_DE_ADORNO : base, {
      rotulo: def.rotulo, i, n, titulo: e.titulo, seccion: def.seccion, foto: fotoDe(e.foto), firma: def.firma ?? null, marca: i === 0 ? null : escrita, sinNumero: true,
    }, e.voz);
    return e.subtitulo ? { ...hecha, subtitulo: e.subtitulo } : hecha;
  });
  return video(def.id, escenas, { voz: opciones.voz ?? 'locutora', saludo: null, extra: { notaId: def.notaId ?? null, seccion: def.seccion, firma: def.firma ?? null, requiereOkDeHernan: true } });
}

// ------------------------------------------------------------------ 12. historia de una nota (animada, sin voz)

/**
 * La historia de una nota de Balcarce: la placa de nota del repaso (foto, crédito, sección y titular) con la entrada animada de siempre, sin voz, 6 s. El enlace va en la
 * bio (la API no deja el sticker).
 */
export function armarHistoriaDeNota(nota) {
  exigirNota(nota, 'historia');
  return video('historia-nota', [escena('placa-historia', HISTORIA_DE_NOTA.segundos, { seccion: nota.seccion, titulo: tituloEnPantalla(nota.titulo), foto: fotoDe(nota.foto) })], {
    extra: { notaId: nota.id ?? null, seccion: nota.seccion },
  });
}

// ------------------------------------------------------------------ 11. posteo 4:5, 13. carrusel, enlace 1,91:1 (imágenes fijas)

function imagenFija(id, ancho, alto, tipoDeEscena, datos, extra = {}) {
  return {
    id, tipo: 'imagen', ancho, alto, duracion: 0, escenas: [escena(tipoDeEscena, 0, datos)], guion: '', voz: null, saludo: null, aviso: null, musica: null, ...extra,
  };
}

/** El posteo de feed 4:5 (1080 × 1350): la foto ENTERA sobre el fondo de la marca, sección, titular y firma. Una sola imagen para Facebook e Instagram. Una nota de Balcarce sin foto va con la placa de su sección. */
export function armarPosteo(nota) {
  exigirNota(nota, 'posteo');
  if (!nota.foto && !esDeBalcarce(nota)) throw new Error('posteo: sin foto no va');
  return imagenFija('posteo-4x5', IMAGEN_FEED_ANCHO, IMAGEN_FEED_ALTO, 'posteo', { seccion: nota.seccion, titulo: String(nota.titulo ?? '').replace(/\s+/g, ' ').trim(), bajada: nota.enDosLineas || nota.bajada || '', fecha: nota.fechaCorta ?? '', foto: fotoDe(nota.foto) }, { notaId: nota.id ?? null });
}

/** La imagen de enlace de X, Threads y Bluesky (1080 × 565). Una nota de Balcarce sin foto va con la placa de su sección. */
export function armarEnlace(nota) {
  exigirNota(nota, 'enlace');
  if (!nota.foto && !esDeBalcarce(nota)) throw new Error('enlace: sin foto no va');
  return imagenFija('enlace-1x91', IMAGEN_ENLACE.ancho, IMAGEN_ENLACE.alto, 'enlace', { seccion: nota.seccion, titulo: tituloEnPantalla(nota.titulo), foto: fotoDe(nota.foto) }, { notaId: nota.id ?? null });
}

/**
 * El carrusel: la portada primero (la foto más fuerte con el título), una lámina por foto y la última con «La nota completa». Entre 3 y 10 láminas (el
 * tope de la API de Instagram); no se rellena para llegar. Todas del mismo tamaño 1080 × 1350.
 */
export function armarCarrusel(nota, { max = CARRUSEL_MAX_INSTAGRAM } = {}) {
  exigirNota(nota, 'carrusel');
  const fotos = (nota.fotos ?? []).filter(Boolean);
  if (fotos.length < CARRUSEL_MIN_FOTOS) throw new Error(`carrusel: hacen falta ${CARRUSEL_MIN_FOTOS} fotos o más`);
  const hasta = Math.min(max, CARRUSEL_MAX_INSTAGRAM);
  const portada = nota.portada ?? fotos[0];
  const laminas = [{ tipo: 'carrusel-portada', datos: { seccion: nota.seccion, titulo: tituloEnPantalla(nota.titulo), foto: fotoDe(portada), firma: nota.firma ?? FIRMA_DE_REDACCION } }];
  const restantes = fotos.slice(0, hasta - 1);
  restantes.forEach((f, i) => laminas.push({
    tipo: i === restantes.length - 1 ? 'carrusel-cierre' : 'carrusel-foto',
    datos: { seccion: nota.seccion, tituloCorto: ganchoDe(nota.titulo).replace(/\.$/, ''), foto: fotoDe(f), epigrafe: f.epigrafe ?? '' },
  }));
  laminas.forEach((l, i) => { l.datos.n = i + 1; l.datos.de = laminas.length; });
  return {
    id: 'carrusel', tipo: 'carrusel', ancho: IMAGEN_FEED_ANCHO, alto: IMAGEN_FEED_ALTO, duracion: 0, laminas, escenas: laminas.map((l) => escena(l.tipo, 0, l.datos)),
    guion: '', voz: null, saludo: null, aviso: null, musica: null, notaId: nota.id ?? null,
  };
}


// ------------------------------------------------------------------ carruseles de resumen: la semana y el finde (imágenes fijas, sin voz)

const fechaSinAnio = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** «Del 2 al 8 de noviembre» (si cruza de mes, «Del 30 de octubre al 5 de noviembre»). */
const rangoDeFechas = (desde, hasta) => (desde.slice(0, 7) === hasta.slice(0, 7) ? `Del ${Number(desde.slice(8))} al ${fechaSinAnio(hasta)}` : `Del ${fechaSinAnio(desde)} al ${fechaSinAnio(hasta)}`);

/** Cierra un carrusel de láminas: numera «n / de» y lo deja como pieza de imágenes fijas 4:5. */
function carruselDeLaminas(id, laminas, extra = {}) {
  laminas.forEach((l, i) => { l.datos.n = i + 1; l.datos.de = laminas.length; });
  return {
    id, tipo: 'carrusel', ancho: IMAGEN_FEED_ANCHO, alto: IMAGEN_FEED_ALTO, duracion: 0, laminas, escenas: laminas.map((l) => escena(l.tipo, 0, l.datos)),
    guion: '', voz: null, saludo: null, aviso: null, musica: null, ...extra,
  };
}

/**
 * «La semana en Balcarce»: portada, una lámina por cada nota de Balcarce más importante de la semana (5 a 8; con su foto o, si no la tiene, la placa de color de su sección) y el cierre
 * «Todo en radarbalcarce.com». `notas`: [{ id, titulo, seccion, foto? }] en el orden en que van; `desde` y `hasta`: AAAA-MM-DD. No lleva voz.
 */
export function armarCarruselSemana(notas, { desde = null, hasta = null } = {}) {
  const lista = (notas ?? []).filter((n) => n?.titulo && n?.seccion).slice(0, SEMANA.notasMax);
  if (lista.length < 2) throw new Error('semana: hacen falta al menos 2 notas');
  if (!esFechaIso(desde) || !esFechaIso(hasta)) throw new Error('semana: faltan las fechas (AAAA-MM-DD)');
  const laminas = [
    { tipo: 'lamina-portada', datos: { seccion: 'Balcarce', kicker: 'Resumen semanal', titulo: 'La semana en Balcarce', subtitulo: rangoDeFechas(desde, hasta), detalle: `Las ${lista.length} notas que más se leyeron y comentaron.` } },
    ...lista.map((n) => ({ tipo: 'lamina-nota', datos: { seccion: n.seccion, titulo: tituloEnPantalla(n.titulo), foto: fotoDe(n.foto) } })),
    { tipo: 'lamina-cierre', datos: { seccion: 'Balcarce', titulo: 'Todo en radarbalcarce.com', subtitulo: 'Las notas completas, con sus fotos, y lo que pasa en Balcarce todos los días.' } },
  ];
  return carruselDeLaminas('carrusel-semana', laminas, { notasIds: lista.map((n) => n.id ?? null) });
}

/**
 * «El finde en Balcarce»: portada, láminas con la agenda (hasta 3 actividades por lámina) y el cierre. `eventos`: [{ nombre, cuando, lugar }] como los deja `eventosParaLaAgenda`.
 * Sin eventos no hay carrusel. Entre portada y cierre entran hasta 8 láminas de agenda.
 */
export function armarCarruselFinde(eventos, { fechaTexto = null } = {}) {
  const lista = (eventos ?? []).filter((e) => e?.nombre).slice(0, FINDE.eventosMax);
  if (!lista.length) throw new Error('finde: no hay eventos');
  const laminas = [{ tipo: 'lamina-portada', datos: { seccion: 'Cultura y agenda', kicker: 'Agenda', titulo: 'El finde en Balcarce', subtitulo: fechaTexto || 'Qué hacer estos días', detalle: `${lista.length === 1 ? 'Una actividad' : `${lista.length} actividades`} para no quedarte en casa.` } }];
  for (let i = 0; i < lista.length; i += FINDE.eventosPorLamina) {
    laminas.push({ tipo: 'lamina-eventos', datos: { seccion: 'Cultura y agenda', kicker: 'Agenda', titulo: 'Este fin de semana', eventos: lista.slice(i, i + FINDE.eventosPorLamina) } });
  }
  laminas.push({ tipo: 'lamina-cierre', datos: { seccion: 'Cultura y agenda', titulo: 'Toda la agenda en radarbalcarce.com', subtitulo: 'Los eventos de Balcarce, siempre al día.' } });
  return carruselDeLaminas('carrusel-finde', laminas);
}
/**
 * «La semana del clima en Balcarce» (lunes a la mañana, sin voz; Hernán, 10/12/2026): cuatro placas con los datos de /clima. 1) cómo viene la semana contra lo normal del mes, con el gráfico de mínimas y
 * máximas; 2) la lluvia acumulada del mes contra lo normal a esta altura; 3) para el campo: riesgo de helada y ventanas para pulverizar; 4) el pronóstico de 7 días y el cierre con el enlace a /clima.
 * `c` es lo que arma `datosDelClimaSemanal` (clima-semanal.mjs). Una placa sin su dato no sale; hace falta la comparación con lo normal y al menos dos placas.
 */
export function armarCarruselClima(c) {
  if (!c?.comparacion || !c.dias?.length || !c.normal) throw new Error('clima semanal: faltan los días o lo normal del mes');
  const seccion = 'Clima';
  const laminas = [{ tipo: 'lamina-clima-semana', datos: { seccion, kicker: `Clima · ${c.rango}`, titulo: 'La semana del clima en Balcarce', titular: c.comparacion.titular, dias: c.dias, normal: c.normal, nombreMes: c.nombreMes, limiteHelada: c.limiteHelada, periodoNormal: c.periodoNormal } }];
  if (c.lluviaMes || c.lluviaSemana) laminas.push({ tipo: 'lamina-clima-lluvia', datos: { seccion, kicker: 'Clima · Balcarce', titulo: `La lluvia de ${c.nombreMes}`, nombreMes: c.nombreMes, lluviaMes: c.lluviaMes, lluviaSemana: c.lluviaSemana, dias: c.dias } });
  if (c.pulverizar || c.dias.length) laminas.push({ tipo: 'lamina-clima-campo', datos: { seccion, kicker: 'Clima · Balcarce', titulo: 'Para el campo', heladas: c.heladas, limiteHelada: c.limiteHelada, diasMirados: c.dias.length, pulverizar: c.pulverizar, criterio: c.criterioPulverizar } });
  if (c.pronostico?.length >= 2) laminas.push({ tipo: 'lamina-clima-pronostico', datos: { seccion, kicker: 'Clima · Balcarce', titulo: 'Los próximos 7 días', pronostico: c.pronostico } });
  if (laminas.length < 2) throw new Error('clima semanal: hacen falta al menos 2 placas');
  const resumen = [c.comparacion.titular];
  if (c.lluviaMes) resumen.push(`Lluvia de ${c.nombreMes}: ${String(c.lluviaMes.cayo).replace('.', ',')} mm hasta hoy; lo normal a esta altura, ${String(c.lluviaMes.aEstaAltura).replace('.', ',')} mm.`);
  resumen.push(c.heladas.length ? `Riesgo de helada: ${c.heladas.map((h) => h.dia).join(', ')}.` : `Sin riesgo de helada en los próximos ${c.dias.length} días.`);
  return carruselDeLaminas('carrusel-clima', laminas, { resumen });
}

// ------------------------------------------------------------------ 8. farmacia de turno

/** Cómo se dice una dirección en voz alta. */
export function direccionParaDecir(d = '') {
  // «Calle 18, 715 entre 19 y 21» → «calle 18 al 715, entre 19 y 21»; «Avenida 39, 793» → «avenida 39 al 793».
  let t = String(d ?? '').replace(/\s+/g, ' ').trim().replace(/\be\/\s*/gi, 'entre ');
  t = t.replace(/^(Calle|Avenida|Diagonal|Av\.)\b/, (m) => m.toLowerCase());
  t = t.replace(/,\s*(\d+)/, ' al $1');
  t = t.replace(/,?\s+(entre|esquina)\s/i, ', $1 ');
  return t;
}

/**
 * La farmacia de turno (14 s): **la escena de hoy** (la cruz verde que late y una ficha por farmacia con su dirección, sin «N°», y su teléfono; la franja de abajo con
 * el hasta cuándo). `farmacias`: `[{ nombre, direccion, telefono }]` (como en `portada.json`, `farmacias.proximos[].detalle`); hasta 3. `fecha`: AAAA-MM-DD.
 */
export function armarFarmacia(farmacias, { fecha = null, hasta = 'De turno hasta mañana a las 9:00.', ...opciones } = {}) {
  const conNombre = (farmacias ?? []).filter((f) => f?.nombre);
  // De 1 a 3 por día (Hernán, 17/11). Más de 3 no se corta en silencio (saldrían unas farmacias de turno y otras no): la pieza falla con este motivo y el resumen del día lo cuenta.
  if (conNombre.length > FARMACIA.fichasMaximo) throw new Error(`farmacia: el cronograma trae ${conNombre.length} farmacias de turno y son de 1 a ${FARMACIA.fichasMaximo} por día: revisar el cronograma del Colegio de Farmacéuticos antes de publicar`);
  const lista = conNombre.map((f) => ({ ...f, nombre: nombrePropio(f.nombre), direccion: direccionHablada(f.direccion ?? '') }));
  if (!lista.length) throw new Error('farmacia: falta la farmacia de turno');
  if (!esFechaIso(fecha)) throw new Error('farmacia: falta la fecha (AAAA-MM-DD)');
  const saludo = saludoPara(opciones);
  // 20/11/2026 (Hernán: el audio decía dos veces «Galindo»): cada nombre se dice UNA sola vez, seguido de su dirección.
  const dichas = lista.map((f) => `${f.nombre}, en ${direccionParaDecir(f.direccion)}`);
  const cuerpo = dichas.length === 1 ? `${dichas[0]}.` : `${dichas.slice(0, -1).join('; ')}; y ${dichas.at(-1)}.`;
  const encabezado = lista.length === 1 ? 'Farmacia de turno hoy:' : 'Farmacias de turno hoy:';
  const voz = unir(saludo, `${encabezado} ${cuerpo}`, 'Guardá el dato.');
  // 14 s; con tres fichas la voz es más larga y la pieza sube lo que haga falta (hasta el máximo): la ficha de 3 tiene que entrar completa, dicha sin apuro.
  const segundos = Math.min(FARMACIA.maximo, Math.max(FARMACIA.segundos, Math.ceil(contarPalabras(voz) / PALABRAS_POR_SEGUNDO + SEGUNDOS_DE_ADORNO)));
  return video('farmacia', [
    escena('farmacia', segundos, { fecha, farmacias: lista.map((f) => ({ nombre: f.nombre, direccion: f.direccion, telefono: f.telefono ?? '' })), hasta },
      voz),
  ], { voz: 'locutor', saludo });
}

// ------------------------------------------------------------------ 14. Participá

/**
 * Las variantes: las tres convocatorias aprobadas por Hernán el 20/11/2026 (noticia = «¿Viste algo?», nota = «Tu nota», evento = «Tu evento, tu feria, tu comercio»), la 4.ª «Sumá tu marca» (marca,
 * en pausa hasta que se apruebe y se elija entre sus dos diseños) y dos del sistema viejo (reclamo, encuesta) que siguen con el dibujo de siempre. Las cuatro nuevas llevan `cierre: true`: su voz termina con el cierre común.
 */
export const VARIANTES_DE_PARTICIPA = Object.freeze({
  // 25/11/2026 (Hernán): las cuatro con su propia pregunta y personalidad; «Tu nota» deja de ser «¿Tenés algo?» (se repetía con «¿Viste algo?») y abre las puertas del diario.
  noticia: { id: 'participa-noticias', ...PIEZAS_PARTICIPA['participa-noticias'], cierre: true, pregunta: '¿Pasó algo en tu barrio?', voz: ['¿Pasó algo en tu barrio? Mandanos la foto o el dato. Antes de publicar, lo chequeamos.'] },
  evento: { id: 'participa-evento', ...PIEZAS_PARTICIPA['participa-evento'], cierre: true, pregunta: '¿Organizás un evento en Balcarce?', voz: ['¿Organizás un evento en Balcarce? Una feria, una fiesta, un show. Contanos qué, cuándo y dónde, y lo sumamos a la agenda.'] },
  reclamo: { id: 'participa-reclamos', ...PIEZAS_PARTICIPA['participa-reclamos'] },
  nota: { id: 'participa-nota', ...PIEZAS_PARTICIPA['participa-nota'], cierre: true, pregunta: '¿Y si escribís en Radar Balcarce?', voz: ['¿Y si escribís en Radar Balcarce? Contanos de alguien que merece una nota, o mandanos tu opinión o tu historia. Las puertas del diario están abiertas.'] },
  marca: { id: 'participa-marca', ...PIEZAS_PARTICIPA['participa-marca'], cierre: true, pregunta: '¿Querés que Balcarce conozca tu comercio?', voz: ['¿Querés que Balcarce conozca tu comercio? Mostralo en Radar: te contamos cómo anunciar.'] },
  encuesta: {
    id: 'participa-encuesta', rotulo: 'Contanos', seccion: 'Balcarce', pregunta: '¿Qué querés que contemos?', pie1: 'Decinos qué te interesa y lo buscamos.', pie2: 'Lo chequeamos antes de publicar.',
    voz: ['¿Qué querés que contemos? Decinos qué te interesa y lo buscamos.'],
  },
});

/** El cierre común de las convocatorias (la voz no lee el número: va en pantalla). */
export const CIERRE_DE_PARTICIPA = 'Escribinos por WhatsApp o por mail. Radar Balcarce es tu espacio.';

/**
 * Participá (de 13 a 17 s): con el kit 3.0, la plantilla de su variante (`kit3/plantillas/participa.js`); sin él, **la escena de siempre** (la pregunta grande, la franja verde de WhatsApp con el número que se tipea,
 * el sobre del mail y los dos pies). La voz es la aprobada por Hernán, entera (sin recortes) y con el cierre común; las viejas (reclamo, encuesta) dicen el número dígito por dígito.
 */
export function armarParticipa(variante = 'noticia', opciones = {}) {
  const v = VARIANTES_DE_PARTICIPA[variante];
  if (!v) throw new Error(`participá: no conozco la variante «${variante}»`);
  const saludo = saludoPara(opciones);
  let voz;
  if (v.cierre) voz = unir(saludo, ...v.voz, CIERRE_DE_PARTICIPA);
  else {
    const como = `Escribinos por WhatsApp al ${hablarNumero(WHATSAPP)}, o por mail.`;
    const cap = presupuestoDeVoz(PARTICIPA.segundos) - contarPalabras(saludo) - contarPalabras(como);
    voz = unir(saludo, partesQueEntran(frases(v.voz.join(' ')), cap), como);
  }
  return video(`participa-${variante}`, [
    escena('participa', PARTICIPA.segundos, { p: { rotulo: v.rotulo, pregunta: v.pregunta, pie1: v.pie1, pie2: v.pie2 }, seccion: v.seccion, numero: WHATSAPP }, voz),
  ], { voz: opciones.voz ?? 'locutora', saludo, extra: { variante } });
}

// ------------------------------------------------------------------ 15 a 18. las piezas de servicio que 3.0 suma el 3/11 (agenda, útiles, feriado, aviso de clima)

/** «a, b y c». */
const enLista = (xs) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

/** «sábado 20:30» → «el sábado a las 20 y 30» (como se dice); sin hora, «el sábado». */
export function cuandoHablado(cuando = '') {
  const m = String(cuando).match(/^(\S+)\s+(\d{1,2}):(\d{2})$/);
  if (!m) return `el ${String(cuando).trim()}`;
  const hora = Number(m[2]);
  return `el ${m[1]} a las ${hora}${m[3] === '00' ? '' : ` y ${Number(m[3])}`}`;
}

/**
 * La agenda del fin de semana (jueves al mediodía, sólo si hay eventos): **la escena de hoy** (una tarjeta por evento con el día, la hora y el lugar). `eventos`:
 * [{ nombre, cuando: 'sábado 20:30', lugar }] (`eventosParaLaAgenda`, datos.mjs); hasta 4. La voz cuenta cuántas actividades hay y la primera.
 */
export function armarAgenda(eventos, opciones = {}) {
  const lista = (eventos ?? []).filter((e) => e?.nombre).slice(0, AGENDA.eventosMax);
  if (!lista.length) throw new Error('agenda: no hay eventos');
  const saludo = saludoPara(opciones);
  const cuantas = lista.length === 1 ? 'una actividad' : `${lista.length} actividades`;
  const primero = lista[0];
  const voz = unir(
    saludo, `Estos días hay ${cuantas} en Balcarce.`,
    `${primero.nombre}, ${cuandoHablado(primero.cuando)}${primero.lugar ? `, en ${primero.lugar}` : ''}.`,
    'La agenda completa está en Radar Balcarce punto com.',
  );
  return video('agenda', [escena('agenda', AGENDA.segundos, { eventos: lista, titulo: 'Este fin de semana' }, voz)], { voz: opciones.voz ?? 'locutora', saludo, extra: { seccion: 'Cultura y agenda' } });
}

/** Los teléfonos útiles (los sábados a la tarde): **la escena de hoy**, dos pantallas con un número por contacto (`pantallasDeUtiles`, ingesta/utiles.mjs). La voz dice qué hay, no los números. */
export function armarUtiles(opciones = {}) {
  const pantallas = opciones.pantallas ?? pantallasDeUtiles();
  const saludo = saludoPara(opciones);
  const voz = unir(
    saludo, 'Te dejamos los teléfonos que sirve tener a mano.', `Están los de ${enLista(queDiceLaVoz(pantallas))}.`,
    'Guardalos ahora, que después te olvidás.', 'Los encontrás todos en Radar Balcarce punto com.',
  );
  return video('utiles', [escena('utiles', UTILES.segundos, { pantallas }, voz)], { voz: opciones.voz ?? 'locutora', saludo, extra: { seccion: 'Balcarce' } });
}

/**
 * El feriado (los días de feriado a la mañana): **la escena de hoy** (la hoja del calendario que pasa de un día al otro, el nombre y el dato histórico). `feriado`: { fecha, nombre, tipo,
 * alcance }; `datos`: los textos verificados que se cuentan (`datosDelFeriado`, datos.mjs: hasta dos). Nada se inventa: sin datos no sale.
 */
export function armarFeriado(feriado, { datos = [], ...opciones } = {}) {
  if (!feriado?.nombre || !esFechaIso(feriado.fecha)) throw new Error('feriado: faltan el nombre o la fecha (AAAA-MM-DD)');
  if (!datos.length) throw new Error('feriado: sin datos verificados no sale');
  const saludo = saludoPara(opciones);
  const apertura = feriado.alcance && feriado.alcance !== 'nacional' ? `Hoy es feriado en ${feriado.alcance}.` : `Hoy es feriado: ${feriado.nombre}.`;
  const cuento = partesQueEntran(datos.flatMap((d) => frases(d)), presupuestoDeVoz(FERIADO.segundos) - contarPalabras(saludo ?? '') - contarPalabras(apertura) - 6);
  const voz = unir(saludo, apertura, cuento, 'Que tengan un buen feriado.');
  return video('feriado', [escena('feriado', FERIADO.segundos, { fecha: feriado.fecha, feriado: { nombre: feriado.nombre, tipo: feriado.tipo, alcance: feriado.alcance ?? 'nacional', ...fondoDelFeriado(feriado) }, texto: datos[0] }, voz)], {
    voz: opciones.voz ?? 'locutora', saludo, extra: { color: 'Feriados' },
  });
}

/**
 * El aviso de clima (helada fuerte, granizo o viento fuerte): una historia con voz de unos 15 s con **la escena de hoy del clima en modo aviso** (el recuadro del aviso arriba, los días
 * que siguen abajo). `aviso`: { tipo, titulo, texto, dia } (`avisoDelClima`, datos.mjs); `clima` el de `portada.json`. Sin saludo: un aviso va directo al punto.
 */
export function armarAviso(aviso, clima, { fecha = null, ...opciones } = {}) {
  if (!aviso?.tipo || !aviso?.titulo) throw new Error('aviso: falta el aviso');
  if (!clima?.ahora || !clima?.dias?.length) throw new Error('aviso: faltan los datos del tiempo');
  const hoy = fecha ?? clima.dias[0].fecha;
  if (!esFechaIso(hoy)) throw new Error('aviso: falta la fecha de hoy (AAAA-MM-DD)');
  const voz = unir(`${aviso.titulo}.`, aviso.texto, 'Radar Balcarce.');
  return video(`aviso-${aviso.tipo}`, [
    escena('aviso', AVISO_DE_CLIMA.segundos, { aviso: { tipo: aviso.tipo, titulo: aviso.titulo, texto: aviso.texto, dia: aviso.dia }, clima: { ahora: clima.ahora, dias: clima.dias }, fecha: hoy }, voz),
  ], { voz: opciones.voz ?? 'locutora', saludo: null, extra: { seccion: 'Clima', tipoDeAviso: aviso.tipo } });
}

/** Todos los armadores por nombre (lo que usa el ejemplo y quien conecte la publicación). */
export const ARMADORES = Object.freeze({
  'numero-del-dia': armarNumeroDelDia, clima: armarClima, repaso: armarRepaso, efemeride: armarEfemeride, 'nota-reel': armarNotaReel, 'nota-propia': armarNotaPropia, 'pieza-escrita': armarPiezaEscrita, 'historia-nota': armarHistoriaDeNota,
  posteo: armarPosteo, carrusel: armarCarrusel, farmacia: armarFarmacia, participa: armarParticipa, enlace: armarEnlace,
  agenda: armarAgenda, utiles: armarUtiles, feriado: armarFeriado, aviso: armarAviso,
  'carrusel-nota': armarCarrusel, 'carrusel-semana': armarCarruselSemana, 'carrusel-finde': armarCarruselFinde, 'carrusel-clima': armarCarruselClima,
});
