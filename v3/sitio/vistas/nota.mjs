// La página de una nota. Todo sale de la base; los bloques de valor agregado, de la ficha (REGLAS del núcleo § 6), sólo cuando hay con qué.
import { BASE, NOMBRE, esc, urlSegura, parrafosDe, fechaLarga, ranuraDe, rutaDeNota, palabras } from '../util.mjs';
import { pagina, colorDe, IMAGEN_DEL_MEDIO, migasHtml, migasLd } from './base.mjs';
import { lugarFijo, lugarRotativo, bloqueAdsense } from './avisos.mjs';
import { filaDeLista } from './portada.mjs';
import { esClimaDiario, fotoDelClima, actualizadaHtml, enlacesDelVideoHtml } from './clima-diario.mjs';
import { esEfemerides, efemeridesHtml, rotuloDeEfemeride } from './efemerides-nota.mjs';
import { graficoDeNota, graficoHtml } from './grafico-nota.mjs';
import { lineaDeTiempoHtml } from './linea-de-tiempo.mjs';

export const FIRMA_IA = 'Redacción Radar Balcarce';

const lleno = (x) => typeof x === 'string' && x.trim() !== '';

/** Si la escribió la IA del medio (el núcleo, o una nota vieja con la firma de la redacción): ahí la firma corta es «Radar Balcarce». */
const escribioLaIA = (n) => {
  const f = (n.firma || '').trim();
  return n.origen !== 'redaccion' && (!f || f === FIRMA_IA || /\bIA\b/.test(f) || /^revisad[ao] por la redacci[oó]n/i.test(f));
};

/** La firma corta, al lado de la fecha (Hernán, 5/11): «Radar Balcarce» en lo automático; el nombre en lo de una persona (propias, gacetillas, auspiciantes). */
export function firmaCorta(n) {
  if (escribioLaIA(n)) return 'Radar Balcarce';
  const f = (n.firma || '').trim().replace(/^(por|revisad[ao] por)\s+/i, '').replace(/,?\s+de la redacci[oó]n de Radar Balcarce$/i, '');
  return f || 'Radar Balcarce';
}

/** Hernán, 5/11: la línea «Escrita con IA y verificada…» no va en la nota. La firma corta («Radar Balcarce») junto a la fecha alcanza; «Cómo trabajamos» está en el pie del sitio. */
export const firmaHtml = () => '';

export function firmaDe(n) {
  const f = (n.firma || '').trim();
  const fuentes = (n.fuentes || []).length;
  if (n.origen === 'nucleo' && (!f || f === FIRMA_IA)) {
    return `${FIRMA_IA}, escrita con IA a partir de ${fuentes} ${fuentes === 1 ? 'fuente' : 'fuentes'} y verificada contra ellas`;
  }
  if (n.origen === 'nucleo' || n.origen === 'redaccion') {
    return /^por\s|^revisad[ao] por\s/i.test(f) ? f : `Por ${f}, de la redacción de Radar Balcarce`;
  }
  return f || FIRMA_IA;
}

/** Los bloques que salen de la ficha. Devuelve el HTML (vacío si no hay con qué). */
export function bloquesDeFicha(ficha, { conLineaDeTiempo = false, seccion = 'Balcarce' } = {}) {
  if (!ficha || typeof ficha !== 'object') return '';
  const partes = [];

  const datos = [['Qué', ficha.que], ['Quién', ficha.quien], ['Dónde', ficha.donde], ['Cuándo', ficha.cuando]].filter(([, v]) => lleno(v));
  if (datos.length) {
    partes.push(`<section class="bloque" id="los-datos"><h2>Los datos</h2><dl>${datos.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>`);
  }

  const cron = (Array.isArray(ficha.cronologia) ? ficha.cronologia : []).filter((c) => c && lleno(c.fecha) && lleno(c.que));
  // Con el interruptor NOTAS_CON_LINEA_DE_TIEMPO del sitio, la cronología se dibuja como línea de tiempo (con su lista ordenada para lectores); sin él, la lista de siempre.
  const linea = conLineaDeTiempo ? lineaDeTiempoHtml(ficha, { seccion }) : '';
  if (linea) partes.push(linea);
  else if (cron.length >= 3) {
    partes.push(`<section class="bloque" id="cronologia"><h2>Cronología</h2><ol>${cron.map((c) => `<li><strong>${esc(c.fecha)}:</strong> ${esc(c.que)}</li>`).join('')}</ol></section>`);
  }

  const cifras = (Array.isArray(ficha.numeros) ? ficha.numeros : []).filter((c) => c && lleno(String(c.valor ?? '')) && lleno(c.unidad));
  if (cifras.length) {
    partes.push(`<section class="bloque" id="cifras"><h2>Cifras</h2><ul class="cifras">${cifras.map((c) =>
      `<li><b>${esc(c.valor)} ${esc(c.unidad)}</b>${lleno(c.que) ? ` ${esc(String(c.que).trim())}` : ''}</li>`).join('')}</ul></section>`);
  }
  // La fuente al lado de cada cifra no se muestra (Hernán, 3/11: «no aporta»; las fuentes siguen en «Fuentes (N)»). «Qué falta saber»
  // sale sólo en las notas escritas con la regla de «sólo cuando aporta» (`faltaSaberSelectivo`, 3/11) y si la IA dejó algo.
  const falta = ficha.faltaSaberSelectivo ? (Array.isArray(ficha.faltaSaber) ? ficha.faltaSaber : []).filter(lleno).slice(0, 6) : [];
  if (falta.length) {
    partes.push(`<section class="bloque" id="que-falta-saber"><h2>Qué falta saber</h2><ul>${falta.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`);
  }
  return partes.join('\n');
}

/** ¿Es una foto vertical? Sólo si se guardaron las medidas (ancho y alto) y es retrato de verdad (alto de 1,3 veces el ancho o más: 3:4, 9:16; una lámina casi cuadrada no cuenta). Sin medidas no se sabe: lo resuelve el guion de abajo en el navegador (3/12/2026). */
// Una lámina (`lamina: true`, las del media kit: texto en columna, hechas para el celular) ocupa todo el ancho de la nota aunque sea alta: nunca se achica al 60 % ni se junta de a dos.
export const esVertical = (f) => !f?.grafico && !f?.principal && !f?.lamina && Number(f?.ancho) > 0 && Number(f?.alto) >= Number(f.ancho) * 1.3;

/** ¿Se recorta 16:9 como en la portada? (Hernán, 3/12/2026: «que esas fotos también tengan el mismo formato».) No: un gráfico, un flyer o placa (`esPlaca`) ni una foto marcada «entera» en el panel. */
export const recorta169 = (f) => !f?.grafico && f?.esPlaca !== true && f?.entera !== true;

function figura(f) {
  const url = urlSegura(f.url);
  if (!url) return '';
  const medidas = f.ancho && f.alto ? ` width="${Number(f.ancho)}" height="${Number(f.alto)}"` : '';
  const leyenda = f.leyenda || f.credito || '';
  // La foto principal se pide ya (es lo más grande que se ve primero: auditoría del 5/11); las de adentro, cuando se acercan.
  const carga = f.principal ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  // Un gráfico (grafico: true) trae sus botones: bajarlo y compartirlo (el de compartir sólo se muestra si el aparato sabe compartir archivos: lo prende el guion de base.mjs).
  const acciones = f.grafico ? `<div class="graf-acciones"><a class="graf-bajar" href="${esc(url)}" download="radar-balcarce-${esc(String(url).split('/').pop().split('?')[0] || 'grafico.png')}">Descargar gráfico</a><button type="button" class="graf-compartir" data-url="${esc(url)}" data-titulo="${esc(f.alt || 'Gráfico de Radar Balcarce')}" hidden>Compartir gráfico</button></div>` : '';
  const foco = recorta169(f) && (f.foco === 'arriba' || f.foco === 'abajo') ? ` style="object-position:center ${f.foco === 'arriba' ? 'top' : 'bottom'}"` : '';
  const clase = recorta169(f) ? ' class="f169"' : esVertical(f) ? ' class="vert"' : '';
  return `<figure${clase}><img${foco} src="${esc(url)}" alt="${esc(f.alt || '')}"${medidas} ${carga}>${leyenda ? `<figcaption>${esc(leyenda)}</figcaption>` : ''}${acciones}</figure>`;
}

/**
 * Las fotos que caen en el mismo lugar del cuerpo (sin un párrafo en medio): dos o más verticales seguidas van de a dos lado a lado en una grilla (`.fotos-par`, cada una con su epígrafe);
 * una vertical sola queda más grande y centrada (CSS de `figure.vert`); las horizontales, como siempre. Devuelve una lista de textos HTML.
 */
export function figurasAgrupadas(lista) {
  const items = lista.map((f) => ({ html: figura(f), vertical: esVertical(f) && !recorta169(f) })).filter((x) => x.html);
  const salida = [];
  for (let i = 0; i < items.length;) {
    if (!items[i].vertical) { salida.push(items[i++].html); continue; }
    let j = i;
    while (j < items.length && items[j].vertical) j += 1;
    const tira = items.slice(i, j);
    salida.push(tira.length >= 2 ? `<div class="fotos-par">${tira.map((x) => x.html).join('')}</div>` : tira[0].html);
    i = j;
  }
  return salida;
}

// Fotos sin medidas guardadas (las que sube el panel): cuando cargan, las que resultan verticales se marcan y las seguidas se juntan de a dos. Sin JavaScript queda la foto entera, centrada y con alto contenido.
const GUION_FOTOS = "(function(){var c=document.querySelector('article .cuerpo');if(!c)return;function mar(i){if(i.naturalHeight>=i.naturalWidth*1.3&&i.parentNode.tagName==='FIGURE'&&!i.parentNode.classList.contains('vert')){i.parentNode.classList.add('vert');juntar()}}function juntar(){var h=c.children,k=0;while(k<h.length){if(h[k].tagName==='FIGURE'&&h[k].classList.contains('vert')){var j=k,t=[];while(j<h.length&&h[j].tagName==='FIGURE'&&h[j].classList.contains('vert')){t.push(h[j]);j++}if(t.length>1){var d=document.createElement('div');d.className='fotos-par';c.insertBefore(d,t[0]);t.forEach(function(x){d.appendChild(x)});k=Array.prototype.indexOf.call(h,d)+1;continue}}k++}}c.querySelectorAll('figure:not(.f169)>img[loading]').forEach(function(i){if(i.hasAttribute('width'))return;if(i.complete)mar(i);else i.addEventListener('load',function(){mar(i)})})})()";

/** Las fotos de una nota además de la de portada (nota.fotos, si es una lista), sin repetir la de portada y sólo con dirección válida. */
export function fotosExtra(n) {
  const portada = n.foto && urlSegura(n.foto.url) ? n.foto.url : null;
  const lista = Array.isArray(n.fotos) ? n.fotos : [];
  const vistas = new Set(portada ? [portada] : []);
  return lista.filter((f) => f && urlSegura(f.url) && !vistas.has(f.url) && vistas.add(f.url));
}

/**
 * El cuerpo en párrafos con las fotos de adentro y, si la nota tiene al menos cuatro párrafos, un bloque de AdSense entre el tercero y el cuarto.
 * Las fotos de adentro de las notas de la redacción traen su lugar (despuesDe); las demás (nota.fotos) se reparten parejo entre los párrafos.
 */
/**
 * En las notas que escribe una persona (origen «redaccion»), una cuenta con arroba (@vinedos.balcarce) es un enlace a su Instagram: el lector toca y entra (Hernán, 13/11/2026).
 * Recibe el párrafo YA escapado. Sólo las notas de la redacción: en una noticia de otro medio, un @ puede ser de otra red. El punto final de la oración no es parte de la cuenta.
 */
export function conCuentasEnlazadas(htmlEscapado, n) {
  if (n?.origen !== 'redaccion') return htmlEscapado;
  // [texto](https://radarbalcarce.com/…): un enlace a otra nota nuestra (sólo del propio sitio; el texto ya viene escapado).
  const conLinks = String(htmlEscapado).replace(/\[([^\]]+)\]\((https:\/\/radarbalcarce\.com\/[^)\s"'<>]+)\)/g, (m, texto, url) => `<a href="${url}">${texto}</a>`);
  return conLinks.replace(/(^|[\s(«"'¡¿>])@([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)/g, (m, antes, cuenta) => `${antes}<a href="https://www.instagram.com/${cuenta}/" target="_blank" rel="noopener nofollow ugc">@${cuenta}</a>`);
}

/**
 * El video de YouTube propio de una nota (sitio_notas.extra.video = { youtube: '<id de 11 caracteres>', titulo: '...', despuesDe?: n }).
 * Sólo se acepta el ID (letras, números, guion y guion bajo): nunca una dirección ni HTML. Devuelve { id, titulo, despuesDe } o null.
 */
export const ID_DE_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
export function videoDeNota(n) {
  const v = n?.extra?.video;
  if (!v || typeof v !== 'object' || typeof v.youtube !== 'string' || !ID_DE_YOUTUBE.test(v.youtube)) return null;
  const titulo = typeof v.titulo === 'string' ? v.titulo.replace(/s+/g, ' ').trim().slice(0, 120) : '';
  const despuesDe = Number.isInteger(v.despuesDe) && v.despuesDe >= 0 && v.despuesDe <= 200 ? v.despuesDe : 1;
  return { id: v.youtube, titulo: titulo || 'Video de Radar Balcarce', despuesDe };
}

// Fachada liviana: miniatura + botón. El reproductor (iframe de youtube-nocookie) no se carga hasta que el lector toca. Sin JavaScript, el enlace abre YouTube.
const ESTILO_VIDEO = '.video-yt{margin:20px 0}.video-yt-a,.video-yt iframe{display:block;position:relative;width:100%;aspect-ratio:16/9;border:0;border-radius:10px;overflow:hidden;background:#000}.video-yt-a img{width:100%;height:100%;object-fit:cover}.video-yt-a .play{position:absolute;inset:0;margin:auto;width:68px;height:48px;border-radius:14px;background:rgba(0,0,0,.75);color:#fff;font-size:24px;line-height:48px;text-align:center}.video-yt-a:hover .play,.video-yt-a:focus-visible .play{background:#c00}';
const GUION_VIDEO = "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.video-yt-a');if(!a)return;var id=a.getAttribute('data-yt');if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;e.preventDefault();var f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0';f.title=a.getAttribute('data-titulo')||'Video';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';a.parentNode.replaceChild(f,a);f.focus()})";

export function videoHtml(v) {
  if (!v) return '';
  const t = esc(v.titulo);
  return `<figure class="video-yt"><a class="video-yt-a" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener" data-yt="${v.id}" data-titulo="${t}" aria-label="Reproducir el video: ${t}"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async"><span class="play" aria-hidden="true">&#9654;</span></a><figcaption>${t}</figcaption></figure><style>${ESTILO_VIDEO}</style><script>${GUION_VIDEO}</script>`;
}

/** Datos estructurados del video (VideoObject), sólo si la nota lleva uno. */
export function videoLd(n, v) {
  return { '@context': 'https://schema.org', '@type': 'VideoObject', name: v.titulo, description: n.bajada || v.titulo, thumbnailUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, uploadDate: n.publicada, embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`, url: `https://www.youtube.com/watch?v=${v.id}` };
}

/**
 * Reparte las fotos de adentro entre los párrafos, intercaladas (Hernán, 3/12/2026: «intercalá las fotos entre los párrafos»): cada foto en un hueco distinto,
 * parejo a lo largo de la nota y respetando el orden; sólo si hay más fotos que párrafos caen dos o más en el mismo lugar (y ahí las verticales van de a dos).
 */
export const esPreguntaDeEntrevista = (p) => typeof p === 'string' && p.length <= 300 && p.includes('¿') && p.endsWith('?');
// En una entrevista la foto nunca separa la pregunta de su respuesta (Hernán, 3/12/2026): si cae después de una pregunta, baja al hueco siguiente.
export function repartirFotos(fotos, nParrafos, parrafos = []) {
  const p = Math.max(1, nParrafos);
  let anterior = 0;
  return fotos.map((f, i) => {
    const base = Math.max(1, Math.round(((i + 1) * p) / (fotos.length + 1)));
    let despuesDe = Math.min(p, Math.max(base, anterior + 1));
    while (despuesDe < p && esPreguntaDeEntrevista(parrafos[despuesDe - 1])) despuesDe += 1;
    anterior = despuesDe;
    return { ...f, despuesDe };
  });
}

function cuerpoHtml(n, parrafos, contexto, { conGrafico = false } = {}) {
  const fijas = Array.isArray(n.extra?.fotosEnCuerpo) ? n.extra.fotosEnCuerpo : [];
  const fotos = fijas.length ? fijas : repartirFotos(fotosExtra(n), parrafos.length, parrafos);
  const sinAnuncio = n.seccion === 'Policiales';
  const salida = [];
  const video = videoDeNota(n);
  const colocar = (despuesDe) => { if (video && Math.min(video.despuesDe, parrafos.length) === despuesDe) salida.push(videoHtml(video)); salida.push(...figurasAgrupadas(fotos.filter((f) => (f.despuesDe ?? parrafos.length) === despuesDe))); };
  // El gráfico propio (ficha.grafico; interruptor NOTAS_CON_GRAFICO del sitio): después del segundo párrafo, o al final si la nota tiene menos.
  const grafico = conGrafico ? graficoDeNota(n) : null;
  const graficoAca = grafico ? Math.min(2, parrafos.length) : -1;
  colocar(0);
  parrafos.forEach((p, i) => {
    // Modo entrevista (Hernán, 3/12/2026): un párrafo que es entero una pregunta («¿…?», hasta 300 letras) va destacado, como la pregunta del periodista.
    const esPregunta = esPreguntaDeEntrevista(p);
    salida.push(esPregunta ? `<p class="pregunta"><strong>${conCuentasEnlazadas(esc(p), n)}</strong></p>` : `<p>${conCuentasEnlazadas(esc(p), n)}</p>`);
    colocar(i + 1);
    if (i + 1 === graficoAca) salida.push(graficoHtml(grafico, { seccion: n.seccion }));
    if (i === 2 && parrafos.length >= 4 && !sinAnuncio) salida.push(bloqueAdsense(contexto, 'nota'));
  });
  salida.push(...figurasAgrupadas(fotos.filter((f) => (f.despuesDe ?? 0) > parrafos.length)));
  // El guion sólo va si hay fotos de adentro sin medidas guardadas.
  if (fotos.some((f) => !f.grafico && !(Number(f.ancho) > 0 && Number(f.alto) > 0))) salida.push(`<script>${GUION_FOTOS}</script>`);
  return salida.filter(Boolean).join('\n');
}

function fuentesHtml(fuentes) {
  if (!fuentes.length) return '';
  const items = fuentes.map((f) => {
    const url = urlSegura(f.url || f.enlace);
    const nombre = esc(f.medio || url || 'Fuente');
    return `<li>${url ? `<a href="${esc(url)}" rel="noopener nofollow">${nombre}</a>` : nombre}</li>`;
  }).join('');
  return `<details class="fuentes"><summary>Fuentes (${fuentes.length})</summary><ul>${items}</ul></details>`;
}

const ICONOS = {
  whatsapp: '<path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.8L2.2 21.8l4.9-1.3A9.8 9.8 0 1 0 12 2.2zm0 1.8a8 8 0 1 1-4.2 14.8l-.3-.2-2.4.6.6-2.3-.2-.3A8 8 0 0 1 12 4zm-3.2 3.6c-.2 0-.5.1-.7.4-.3.4-.9 1-.9 2.2s.9 2.5 1 2.6c.1.2 1.8 2.8 4.4 3.9 2.2.9 2.6.7 3.1.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.6-.8c-.2-.1-.4-.1-.6.1l-.7.9c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2-1.3-.7-.7-1.2-1.5-1.4-1.8-.1-.2 0-.4.1-.5l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.7-1.7c-.2-.4-.4-.4-.6-.4z"/>',
  facebook: '<path d="M13.5 21.5v-8h2.7l.4-3.2h-3.1V8.4c0-.9.3-1.5 1.6-1.5h1.7V4a22 22 0 0 0-2.5-.1c-2.4 0-4.1 1.5-4.1 4.200v2.400H7.500v3.200h2.700v8z"/>',
  x: '<path d="M17.700 3h3.100l-6.800 7.700L22 21h-6.200l-4.900-6.400L5.300 21H2.200l7.300-8.300L2 3h6.400l4.400 5.800zm-1.100 16.200h1.700L7.400 4.700H5.600z"/>',
  telegram: '<path d="M21.200 3.300 2.700 10.400c-.9.4-.9.9-.2 1.100l4.700 1.500 1.800 5.600c.2.600.4.700.8.400l2.600-2.200 4.700 3.500c.9.500 1.500.2 1.700-.8l3.100-14.600c.3-1.200-.5-1.700-1.400-1.200zM9 13.400l8.500-5.300c.4-.3.800-.1.500.2l-6.800 6.200-.3 3.200z"/>'
};

/** Los botones de compartir: sólo el ícono de cada red (sin colores de marca: los nuestros), con su nombre para lectores de pantalla. Enlaces comunes, sin rastreadores de terceros. WhatsApp primero. */
export function compartirHtml(n, canonico) {
  const url = encodeURIComponent(BASE + canonico);
  const texto = encodeURIComponent(n.titulo);
  const redes = [
    ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + texto + '%20' + url],
    ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + url],
    ['x', 'X', 'https://twitter.com/intent/tweet?text=' + texto + '&url=' + url],
    ['telegram', 'Telegram', 'https://t.me/share/url?url=' + url + '&text=' + texto],
  ];
  return '<nav class="compartir" aria-label="Compartir esta nota"><span>Compartir</span>'
    + redes.map(([id, nombre, href]) => '<a class="comp-' + id + '" href="' + href + '" target="_blank" rel="noopener nofollow" aria-label="Compartir en ' + nombre + '" title="' + nombre + '"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">' + ICONOS[id] + '</svg></a>').join('')
    // Copiar el enlace (Hernán, 10/11): un botón que lo copia y avisa «¡Copiado!» unos segundos; sin JavaScript no hace nada (los demás botones siguen andando).
    + '<button type="button" class="comp-copiar" data-url="' + esc(BASE + canonico) + '" aria-label="Copiar el enlace" title="Copiar el enlace"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg><span class="comp-ok">¡Copiado!</span></button>'
    + '</nav>';
}

/** «Seguí leyendo»: al final de la nota, más notas para no volver a la portada (la misma sección primero, después lo último del sitio) y la salida a la sección y a la portada. */
export function seguirLeyendoHtml(n, seguir = []) {
  if (!seguir?.length) return '';
  const ahora = new Date();
  return '<section class="seguir" aria-labelledby="seguir-t"><h2 id="seguir-t">Seguí leyendo</h2><ul class="lista">'
    + seguir.slice(0, 6).map((x) => filaDeLista(x, ahora)).join('')
    + '</ul><p class="seguir-mas"><a href="/seccion/' + ranuraDe(n.seccion) + '">Más de ' + esc(n.seccion) + '</a> · <a href="/">Ir a la portada</a></p></section>';
}

/** «Lo más contado»: las notas de las últimas 48 horas que más medios contaron (db/mas-contadas.mjs); sin ninguna, no sale el bloque. */
export function masContadasHtml(contadas = []) {
  if (!contadas?.length) return '';
  const ahora = new Date();
  return '<section class="seguir contadas" aria-labelledby="contadas-t"><h2 id="contadas-t">Lo más contado</h2><ul class="lista">'
    + contadas.map((x) => filaDeLista(x, ahora)).join('') + '</ul></section>';
}

export function datosEstructurados(n, { parrafos, canonico, indexar }) {
  const foto = n.foto && urlSegura(n.foto.url) ? n.foto : null;
  const persona = n.origen !== 'viejo' && n.firma && n.firma !== FIRMA_IA ? n.firma.replace(/^(por|revisad[ao] por)\s+/i, '') : null;
  const fuentes = (n.fuentes || []).filter((f) => f && (f.medio || f.url));
  const enlaces = fuentes.map((f) => urlSegura(f.url || f.enlace)).filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': BASE + canonico },
    headline: n.titulo.slice(0, 110),
    ...(n.bajada ? { description: n.bajada } : {}),
    datePublished: n.publicada,
    dateModified: n.publicada,
    inLanguage: 'es-AR',
    isAccessibleForFree: true,
    articleSection: n.seccion,
    image: [foto ? foto.url : placaOgDeNota(n)],
    wordCount: palabras(parrafos.join(' ')),
    author: persona ? { '@type': 'Person', name: persona } : { '@type': 'Organization', name: NOMBRE, url: `${BASE}/quienes-somos` },
    publisher: { '@type': 'NewsMediaOrganization', name: NOMBRE, url: BASE, logo: { '@type': 'ImageObject', url: `${BASE}/icon-512.png`, width: 512, height: 512 } },
    ...(fuentes.length ? { citation: fuentes.map((f) => ({ '@type': 'CreativeWork', ...(f.medio ? { name: f.medio } : {}), ...(urlSegura(f.url || f.enlace) ? { url: urlSegura(f.url || f.enlace) } : {}) })) } : {}),
    ...(enlaces.length ? { isBasedOn: enlaces.length > 1 ? enlaces : enlaces[0] } : {}),
    ...(n.seccion === 'Balcarce' ? { contentLocation: { '@type': 'Place', name: 'Balcarce', address: { '@type': 'PostalAddress', addressLocality: 'Balcarce', addressRegion: 'Buenos Aires', addressCountry: 'AR' } } } : {}),
  };
}

/**
 * La nota sin foto (Hernán, 6/11): en vez de nada, una placa de su sección (el color y el nombre; el titular ya está arriba). No va en el clima diario, que arma su propia imagen.
 * Es de adorno (aria-hidden) y liviana: un bloque de CSS, sin imagen que bajar.
 */
/** La imagen para compartir de una nota SIN foto: la placa de su sección (1200 × 630, /og-seccion/<sección>.png), hasta que llega la foto o la ilustración. */
export const placaOgDeNota = (n) => `${BASE}/og-seccion/${ranuraDe(n.seccion)}.png`;

export function placaDeNota(n, ranura) {
  if (esClimaDiario(n)) return '';
  return `<div class="placa-nota" style="--pc:${colorDe(ranura)}" aria-hidden="true"><em>${esc(n.seccion)}</em><b>Radar<i>Balcarce</i></b></div>`;
}

export function paginaDeNota(n, { indexar, contexto, seguir = [], contadas = [], conGrafico = false, conLineaDeTiempo = false, seguirEnlaces = false }) {
  const parrafos = parrafosDe(n.cuerpo);
  const canonico = rutaDeNota(n);
  const ranura = ranuraDe(n.seccion);
  const foto = n.foto && urlSegura(n.foto.url) ? n.foto : fotoDelClima(n);
  // En una nota hay un solo aviso local: arriba (N1) si hay un comercio fijo cargado; si no, al pie (N2). El de AdSense (A1) va en el medio.
  const conFijo = !!contexto?.publicidad?.hayFijo;
  const arriba = conFijo ? lugarFijo(contexto, 'N1') : '';
  const cuerpo = `<article class="nota">
${arriba}
${migasHtml([['Inicio', '/'], [n.seccion, '/seccion/' + ranura]])}
${esEfemerides(n) ? `<span class="ef-rotulo">${esc(rotuloDeEfemeride(n))}</span>` : `<a class="etiqueta" href="/seccion/${ranura}" style="background:${colorDe(ranura)}">${esc(n.seccion)}</a>`}
<h1>${esc(n.titulo)}</h1>
${n.bajada ? `<p class="bajada">${esc(n.bajada)}</p>` : ''}
<p class="meta"><time datetime="${esc(n.publicada)}">${esc(fechaLarga(n.publicada))}</time> · <span class="por">${esc(firmaCorta(n))}</span>${actualizadaHtml(n)}</p>
${n.enDosLineas && !esEfemerides(n) ? `<div class="dos-lineas"><strong>En dos líneas</strong>${esc(n.enDosLineas)}</div>` : ''}
${esEfemerides(n) ? '' : foto ? figura({ url: foto.url, alt: foto.alt || n.titulo, ancho: foto.ancho, alto: foto.alto, credito: foto.credito, principal: true, grafico: foto.grafico }) : placaDeNota(n, ranura)}
<div class="cuerpo">
${esClimaDiario(n) ? lugarRotativo(contexto, 'clima', 'C1') : ''}${esEfemerides(n) ? efemeridesHtml(n) : cuerpoHtml(n, parrafos, contexto, { conGrafico })}
</div>
${enlacesDelVideoHtml(n)}
${esEfemerides(n) ? '' : bloquesDeFicha(n.ficha, { conLineaDeTiempo, seccion: n.seccion })}
${firmaHtml(n) ? `<p class="firma">${firmaHtml(n)}</p>` : ''}
${fuentesHtml(n.fuentes || [])}
${compartirHtml(n, canonico)}
${seguirLeyendoHtml(n, seguir)}
${masContadasHtml(contadas)}
</article>`;
  return pagina({
    titulo: n.titulo,
    descripcion: n.bajada || n.enDosLineas || undefined,
    canonico,
    indexar,
    seguirEnlaces,
    cuerpo,
    imagen: foto?.url ?? placaOgDeNota(n),
    contexto,
    tipo: 'article',
    lugarPie: conFijo ? null : 'N2',
    datos: [datosEstructurados(n, { parrafos, canonico, indexar }), ...(videoDeNota(n) && !esEfemerides(n) && !esClimaDiario(n) ? [videoLd(n, videoDeNota(n))] : []), migasLd([['Inicio', '/'], [n.seccion, '/seccion/' + ranura]], { nombre: n.titulo, ruta: canonico })],
  });
}
