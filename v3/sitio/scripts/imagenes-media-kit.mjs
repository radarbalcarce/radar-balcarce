// Las imágenes de la nota del media kit (scripts/nota-media-kit.mjs): láminas de 1200 px de ancho con la marca y lo que ofrecemos,
// Desde el 10/12/2026 (decisión de Hernán) la nota MUESTRA los precios de los tres planes (antes la página pública no los mostraba) y los números de crecimiento
// (scripts/crecimiento-media-kit.json, que arma scripts/crecimiento-media-kit.mjs leyendo la base). Sin números internos de costos. Se dibujan con Chrome sin ventana, con las mismas tipografías y colores del kit.
//   node v3/sitio/scripts/imagenes-media-kit.mjs [parte-del-nombre]   escribe v3/sitio/media-kit/mediakit-*.png (están en el repositorio; el workflow «sitio» las sube a R2); con un nombre, sólo las que lo tienen
// Necesita Chrome o Edge instalado. Sin dependencias.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';

const aca = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aca, '../../..');
const salida = path.resolve(aca, '../media-kit');
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((r) => existsSync(r));

const b64 = (ruta, tipo) => `data:${tipo};base64,${readFileSync(ruta).toString('base64')}`;
const SERIF = b64(path.join(raiz, 'web/public/fuentes/source-serif-4-latin.woff2'), 'font/woff2');
const SANS = b64(path.join(raiz, 'web/public/fuentes/inter-latin.woff2'), 'font/woff2');
const ICONO = b64(path.join(raiz, 'web/public/icon-512.png'), 'image/png');
const CRECIMIENTO = JSON.parse(readFileSync(path.join(aca, 'crecimiento-media-kit.json'), 'utf8'));
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const fechaCorta = (d) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`;

const CSS = `
@font-face{font-family:"Source Serif 4";font-weight:600 900;src:url("${SERIF}") format("woff2")}
@font-face{font-family:"Inter";font-weight:400 700;src:url("${SANS}") format("woff2")}
:root{--tinta:#14161A;--crema:#F4F1EA;--linea:#E4DFD2;--texto:#3B403C;--rojo:#C7381C;--ambar:#E8A33C}
*{box-sizing:border-box}
html,body{margin:0;width:1200px;background:var(--crema);color:var(--tinta);font:22px/1.45 "Inter",system-ui,sans-serif}
.serif{font-family:"Source Serif 4",Georgia,serif;letter-spacing:-.012em}
.lamina{width:1200px;padding:56px 64px;background:#fff;border:3px solid #D6CFBF;display:flex;flex-direction:column;gap:28px}
.marca{display:flex;align-items:center;gap:28px}
.marca img{width:110px;height:110px;border-radius:26px;box-shadow:0 8px 22px rgba(156,43,21,.28)}
.marca b{display:block;font:800 72px/1 "Source Serif 4",serif}.marca b span{color:var(--rojo)}.oscura .marca b span{color:#E3684D}
.marca p{margin:8px 0 0;font-size:23px;color:var(--texto);max-width:820px}
.banda{background:var(--rojo);color:#fff;padding:18px 64px;margin:0 -64px;display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.banda b{font:800 36px "Source Serif 4",serif}.banda span{font-size:20px;letter-spacing:.1em;text-transform:uppercase;color:#ffd9d0;font-weight:700}
h2{margin:0;font:800 46px/1.12 "Source Serif 4",serif}
.caja{background:#fff;border:1px solid var(--linea);border-radius:20px;padding:26px 30px}
.caja.ambar{border-left:8px solid var(--ambar)}.caja.rojo{border:2px dashed var(--rojo)}
.caja b.t{display:block;font:800 30px/1.2 "Source Serif 4",serif;margin-bottom:8px}
.caja p{margin:0;color:var(--texto)}
.fila{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.num{font:800 54px/1 "Source Serif 4",serif;color:var(--rojo)}
.cita{font:800 44px/1.2 "Source Serif 4",serif;color:var(--rojo)}
.pie{background:var(--tinta);color:#fff;margin:0 -64px -56px;padding:24px 64px;display:flex;justify-content:space-between;align-items:center;gap:30px}
.pie b{display:block;font:800 36px/1 "Source Serif 4",serif;margin-bottom:6px}.pie span{font-size:20px;color:#cfc9bc}.pie .der{text-align:right}
.oscura{background:linear-gradient(135deg,#1B3A4B 0%,#14161A 70%);color:#F4F1EA;border-color:#14161A}.oscura .marca p{color:#CFC9BC}
`;

const MARCA = `<div class="marca"><img src="${ICONO}" alt=""><div><b>Radar <span>Balcarce</span></b><p>El medio digital de Balcarce: noticias, clima, farmacia de turno y agenda, todo el día en el sitio y en las redes, con voz propia.</p></div></div>`;
const PIE = '<div class="pie"><div><b>WhatsApp 2266 51-1612</b><span>Hernán Accomo · Radar Balcarce</span></div><div class="der"><b>radarbalcarce.com</b><span>@radarbalcarce en todas las redes</span></div></div>';


// --- Láminas nuevas del 10/12/2026: tapa con los planes, números de crecimiento y los tres planes lado a lado ---
const CSS_NUEVAS = `
.cifra{font-family:"Inter",sans-serif;font-variant-numeric:tabular-nums;font-weight:700;letter-spacing:-.02em}
.chip{background:#fff;color:var(--tinta);border-radius:18px;padding:18px 26px;text-align:center;flex:1}
.chip .cifra{display:block;font-size:52px;line-height:1.05}.chip small{display:block;font-size:19px;color:var(--texto);margin-top:2px}
.chip.rec{background:var(--rojo);color:#fff}.chip.rec small{color:#ffd9d0}
.cierre{font-size:19px;letter-spacing:.02em;color:#CFC9BC}.cierre b{color:#fff}
.tarjetas{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;align-items:stretch}
.plan{background:#fff;border:2px solid var(--linea);border-radius:22px;padding:26px 26px 22px;display:flex;flex-direction:column;gap:6px;position:relative}
.plan.rec{border:4px solid var(--rojo);background:#FFF8F5}
.plan .tag{position:absolute;top:-17px;left:26px;background:var(--rojo);color:#fff;font:700 17px "Inter",sans-serif;letter-spacing:.1em;text-transform:uppercase;padding:6px 16px;border-radius:999px}
.plan .nombre{font:700 19px "Inter",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--texto)}
.plan .precio{font-size:62px;line-height:1.05}.plan.rec .precio{color:var(--rojo)}
.plan .mes{font-size:20px;color:var(--texto);margin-bottom:12px}
.plan ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:11px}
.plan li{display:flex;gap:12px;align-items:baseline;font-size:22px;line-height:1.3;border-top:1px solid var(--linea);padding-top:11px}
.plan li b{font-family:"Inter",sans-serif;font-variant-numeric:tabular-nums;font-size:30px;min-width:46px;color:var(--rojo)}
.plan li.no{color:#9a9d96}.plan li.no b{color:#b9bbb4}
.franja{background:var(--crema);border:2px dashed var(--rojo);border-radius:18px;padding:16px 24px;font-size:22px;color:var(--tinta)}
.tile{background:#fff;border:1px solid var(--linea);border-radius:18px;padding:20px 22px;border-top:6px solid var(--rojo)}
.tile .cifra{display:block;font-size:56px;line-height:1.05;color:var(--tinta)}.tile b{display:block;font-size:21px;margin-top:4px}.tile span{display:block;font-size:17px;color:var(--texto);margin-top:3px;line-height:1.3}
.grafs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px}.graf svg{width:100%;height:auto;display:block}.graf{background:#fff;border:1px solid var(--linea);border-radius:18px;padding:16px 18px}.graf b{display:block;font-size:20px;margin-bottom:6px}
.nota-pie{font-size:16.5px;color:var(--texto);line-height:1.45}
`;

function graficoSeguidores() {
  const serie = CRECIMIENTO.seguidores.serie; const W = 520, H = 250, mx = 14, mt = 34, mb = 30;
  const max = Math.max(...serie.map((s) => s.total)); const x = (i) => mx + (i * (W - 2 * mx - 30)) / (serie.length - 1); const y = (v) => mt + (H - mt - mb) * (1 - v / max);
  const pts = serie.map((s, i) => `${x(i).toFixed(1)},${y(s.total).toFixed(1)}`).join(' ');
  const ult = serie[serie.length - 1]; const pri = serie[0];
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif"><polygon points="${x(0)},${H - mb} ${pts} ${x(serie.length - 1)},${H - mb}" fill="#C7381C" fill-opacity=".14"/><polyline points="${pts}" fill="none" stroke="#C7381C" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${x(serie.length - 1)}" cy="${y(ult.total)}" r="7" fill="#C7381C"/><text x="${x(serie.length - 1) - 10}" y="${y(ult.total) - 14}" text-anchor="end" font-size="26" font-weight="700" fill="#14161A">${miles(ult.total)}</text>
<circle cx="${x(0)}" cy="${y(pri.total)}" r="5" fill="#14161A"/><text x="${x(0) + 4}" y="${y(pri.total) - 12}" font-size="19" font-weight="600" fill="#3B403C">${miles(pri.total)}</text>
<text x="${mx}" y="${H - 8}" font-size="17" fill="#3B403C">${fechaCorta(pri.dia)}</text><text x="${W - 30}" y="${H - 8}" font-size="17" text-anchor="end" fill="#3B403C">${fechaCorta(ult.dia)}</text></svg>`;
}
function graficoVistas() {
  const serie = CRECIMIENTO.vistasPorDia; const W = 520, H = 250, mx = 10, mt = 34, mb = 30;
  const tope = Math.max(...serie.map((s) => s.redes + s.sitio)); const ancho = (W - 2 * mx) / serie.length;
  const barras = serie.map((s, i) => { const hr = (H - mt - mb) * s.redes / tope, hs = (H - mt - mb) * s.sitio / tope; const xx = mx + i * ancho + 1.5; const base = H - mb;
    return `<rect x="${xx.toFixed(1)}" y="${(base - hr).toFixed(1)}" width="${(ancho - 3).toFixed(1)}" height="${hr.toFixed(1)}" fill="#C7381C"/><rect x="${xx.toFixed(1)}" y="${(base - hr - hs).toFixed(1)}" width="${(ancho - 3).toFixed(1)}" height="${hs.toFixed(1)}" fill="#14161A"/>`; }).join('');
  const maxDia = serie.reduce((a, b) => (b.redes + b.sitio > a.redes + a.sitio ? b : a));
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,sans-serif">${barras}
<text x="${mx}" y="${H - 8}" font-size="17" fill="#3B403C">${fechaCorta(serie[0].dia)}</text><text x="${W - mx}" y="${H - 8}" font-size="17" text-anchor="end" fill="#3B403C">${fechaCorta(serie[serie.length - 1].dia)}</text>
<text x="${W - mx}" y="22" font-size="17" text-anchor="end" fill="#3B403C">${miles(maxDia.redes + maxDia.sitio)} en un solo día (${fechaCorta(maxDia.dia)})</text>
<rect x="${mx}" y="8" width="14" height="14" fill="#C7381C"/><text x="${mx + 20}" y="20" font-size="16" fill="#3B403C">Redes</text><rect x="${mx + 80}" y="8" width="14" height="14" fill="#14161A"/><text x="${mx + 100}" y="20" font-size="16" fill="#3B403C">Sitio</text></svg>`;
}

const PORTADA_NUEVA = { archivo: 'mediakit-12-portada.png', alto: 630, css: CSS_NUEVAS, html: `<div class="lamina oscura" style="height:630px;justify-content:space-between;padding:44px 64px 0;gap:18px"><div class="marca" style="gap:22px"><img src="${ICONO}" alt="" style="width:84px;height:84px;border-radius:20px"><div><b style="font-size:54px">Radar <span>Balcarce</span></b></div></div>
<div><h2 style="font-size:66px;line-height:1.05">Publicitá en Radar Balcarce</h2><p style="margin:12px 0 0;font-size:27px;color:#E6E1D6">Tu aviso en el sitio, en las historias y en los reels. Tres planes por mes:</p></div>
<div style="display:flex;gap:20px"><div class="chip"><span class="cifra">$ 10.000</span><small>por mes</small></div><div class="chip rec"><span class="cifra">$ 20.000</span><small>por mes · el recomendado</small></div><div class="chip"><span class="cifra">$ 45.000</span><small>por mes</small></div></div>
<div class="banda" style="margin:0 -64px;padding:20px 64px"><b class="cifra" style="font-size:38px">WhatsApp 2266 51-1612</b><span>Diciembre 2026 a marzo 2027</span></div></div>` };

const PIE_CORTO = '<div class="pie" style="margin:auto -52px 0;padding:22px 52px"><div><b class="cifra" style="font-size:34px">WhatsApp 2266 51-1612</b><span>contacto@radarbalcarce.com</span></div><div class="der"><b>Radar Balcarce</b><span>radarbalcarce.com</span></div></div>';

const C = CRECIMIENTO;
// Láminas anchas (11/12/2026, pedido de Hernán: las de 720 px en una columna dejaban la nota «demasiado estirada»): 1080 px de ancho, en dos o tres columnas,
// casi cuadradas (nunca más altas que anchas por mucho) y con letra grande para que se lean en el celular. El sitio las muestra enteras (`esPlaca`), sin recortar.
const CSS_A = `html,body,.lamina{width:1080px}html,body{font-size:30px;background:#14161A}
.lamina{padding:44px 48px 0;gap:24px;border:0}h2{font-size:56px}
.caja{padding:24px 26px}.caja b.t{font-size:38px}.caja p{font-size:29px;line-height:1.38}.num{font-size:64px}
.pie-a{background:var(--tinta);color:#fff;margin:4px -48px 0;padding:20px 48px;display:flex;justify-content:space-between;align-items:center;gap:20px}
.pie-a b{font:700 40px/1.1 "Inter",sans-serif;letter-spacing:-.02em}.pie-a span{font-size:25px;color:#cfc9bc;text-align:right}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.tile{padding:18px 20px}.tile .cifra{font-size:62px}.tile b{font-size:28px}.tile span{font-size:22px}
.grafs{gap:20px}.graf{padding:16px 18px}.graf b{font-size:26px;margin-bottom:6px}
.nota-pie{font-size:21px}
.tarjetas{gap:20px}.plan{padding:30px 24px 22px}.plan .tag{font-size:19px;top:-18px;left:22px}.plan .precio{font-size:58px;white-space:nowrap}.plan .mes{font-size:25px;margin-bottom:8px}
.plan li{font-size:26px;gap:10px;padding-top:10px}.plan li b{font-size:34px;min-width:44px}
.franja{font-size:30px;line-height:1.4}
.col2{display:grid;grid-template-columns:1fr 1fr;gap:20px}.col3{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}`;
const PIE_A = '<div class="pie-a"><b>WhatsApp 2266 51-1612</b><span>contacto@radarbalcarce.com<br>radarbalcarce.com</span></div>';
const CRECIMIENTO_LAMINA = { archivo: 'mediakit-12-crecimiento.png', ancho: 1080, alto: 1170, css: CSS_NUEVAS + CSS_A, html: `<div class="lamina"><h2>Radar Balcarce crece todos los días</h2>
<div class="tiles">
<div class="tile"><span class="cifra">${miles(C.seguidores.total)}</span><b>seguidores</b><span>en Facebook e Instagram. Eran ${miles(C.seguidores.totalAntes)} el ${fechaCorta(C.primeraMedicion)}.</span></div>
<div class="tile"><span class="cifra">${miles(C.vistas30.total)}</span><b>vistas en 30 días</b><span>en las redes y el sitio, sumadas.</span></div>
<div class="tile"><span class="cifra">${miles(C.vistas30.sitio)}</span><b>lecturas del sitio</b><span>en los últimos 30 días.</span></div>
<div class="tile"><span class="cifra">${miles(C.notas.ultimos30)}</span><b>notas publicadas</b><span>en 30 días. ${miles(C.notas.total)} en total.</span></div>
<div class="tile"><span class="cifra">${miles(C.piezas30)}</span><b>reels y piezas</b><span>publicados en 30 días.</span></div>
<div class="tile"><span class="cifra">7</span><b>redes</b><span>Facebook, Instagram, TikTok, YouTube, X, Threads y Bluesky.</span></div></div>
<div class="grafs"><div class="graf"><b>Seguidores (Facebook + Instagram)</b>${graficoSeguidores()}</div><div class="graf"><b>Vistas por día (redes + sitio)</b>${graficoVistas()}</div></div>
<p class="nota-pie" style="margin:0"><b>Datos al ${+C.corte.slice(8, 10)}/${+C.corte.slice(5, 7)}/${C.corte.slice(0, 4)}.</b> Vistas del ${fechaCorta(C.desde30)} al ${fechaCorta(C.corte)}: Facebook ${miles(C.vistas30.facebook)}, Instagram ${miles(C.vistas30.instagram)}, YouTube ${miles(C.vistas30.youtube)}, TikTok ${miles(C.vistas30.tiktok)} y sitio ${miles(C.vistas30.sitio)}. X, Threads y Bluesky todavía no se suman.</p>
${PIE_A}</div>` };

const LI = (n, t, no) => `<li${no ? ' class="no"' : ''}><b>${n}</b><span>${t}</span></li>`;
const PLANES_LAMINA = { archivo: 'mediakit-12-planes.png', ancho: 1080, alto: 1080, css: CSS_NUEVAS + CSS_A, html: `<div class="lamina" style="gap:30px"><h2>Tres planes, con el precio a la vista</h2>
<div class="tarjetas">
<div class="plan"><div class="precio cifra">$ 10.000</div><div class="mes">por mes</div><ul>${LI('1', 'banner rotativo en el sitio')}${LI('2', 'historias tuyas en nuestras redes')}${LI('2', 'días de clima auspiciado')}</ul></div>
<div class="plan rec"><span class="tag">Recomendado</span><div class="precio cifra">$ 20.000</div><div class="mes">por mes</div><ul>${LI('1', 'banner rotativo en el sitio')}${LI('4', 'historias tuyas en nuestras redes')}${LI('6', 'días de clima auspiciado')}${LI('1', 'posteo de tu promoción')}</ul></div>
<div class="plan"><div class="precio cifra">$ 45.000</div><div class="mes">por mes</div><ul>${LI('+', 'banner en más lugares del sitio')}${LI('8', 'historias tuyas en nuestras redes')}${LI('12', 'días de clima auspiciado')}${LI('2', 'posteos de tu promoción')}${LI('1', 'reel de tu promoción')}</ul></div></div>
<div class="franja"><b>Cuando te sumás, contamos tu historia</b> con una nota, un reel y una historia en nuestras redes.</div>
<p class="nota-pie" style="margin:0">Precios por mes, en pesos, de diciembre de 2026 a marzo de 2027. Todo se puede charlar y armar a medida.</p>
${PIE_A}</div>` };

export const LAMINAS = [
  PORTADA_NUEVA,
  { archivo: 'mediakit-bienvenida.png', ancho: 1080, alto: 760, css: CSS_A, html: `<div class="lamina"><h2>Contamos tu historia</h2>
<p style="margin:0;color:var(--texto)">Cuando tu comercio se suma, contamos tu historia así, una sola vez:</p>
<div class="col3"><div class="caja ambar"><div class="num">1</div><b class="t">Una nota</b><p>Quiénes son, qué hacen, tus fotos y tu contacto. Queda en Radar para siempre.</p></div>
<div class="caja ambar"><div class="num">2</div><b class="t">Un reel</b><p>Cuenta esa nota en video, en Instagram y Facebook.</p></div>
<div class="caja ambar"><div class="num">3</div><b class="t">Una historia</b><p>Lleva a la nota y dura 24 horas en nuestras redes.</p></div></div>
<div class="caja"><p>Todo lo que decimos lo confirmamos con vos antes de publicar: nada que no hayas dicho.</p></div>
${PIE_A}</div>` },
  { archivo: 'mediakit-clima.png', ancho: 1080, alto: 760, css: CSS_A, html: `<div class="lamina"><h2>El clima de hoy llega con tu comercio</h2>
<div class="caja rojo"><div class="cita" style="font-size:46px">«El clima de hoy llega con tu comercio»</div><p style="margin-top:12px">Eso dice la voz al empezar el reel del clima, y en el video una franja muestra tu comercio y tu Instagram. En el sitio, un recuadro con tu nombre va arriba de la nota del clima y de la página /clima.</p></div>
<div class="col2"><div class="caja"><b class="t">Lo más visto</b><p>La nota del clima sale a las 7:30; el reel, todos los días.</p></div>
<div class="caja"><b class="t">Un solo auspiciante</b><p>Cada día lleva un solo comercio, por orden de llegada.</p></div></div>
${PIE_A}</div>` },
  { archivo: 'mediakit-donde.png', ancho: 1080, alto: 760, css: CSS_A, html: `<div class="lamina"><h2>Dónde se ve tu aviso y cómo arrancar</h2>
<div class="col2"><div class="caja"><b class="t">En el sitio</b><p><b>Fijo:</b> arriba de las noticias, en la tapa.<br><b>Rotativos:</b> en la tapa, en las notas y en las secciones. Siempre marcado como «Publicidad».</p></div>
<div class="caja"><b class="t">En las redes</b><p>Historias y posteos con tu promoción en nuestro Instagram y Facebook, con foto, texto o video.</p></div></div>
<div class="caja ambar"><b class="t">Cómo arrancar</b><p>Un mensaje por WhatsApp alcanza. Te pedimos el logo, unas fotos, tus datos y unas preguntas cortas que podés responder por audio; nosotros armamos todo.</p></div>
${PIE_A}</div>` },
];

// --- Dónde se ve tu aviso: capturas REALES del sitio con cada espacio marcado (las saca scripts/capturas-media-kit.mjs) ---
const CAP = path.join(aca, 'capturas-media-kit');
const urlCap = (n) => 'file:///' + path.join(CAP, n + '.png').split(path.sep).join('/');
/** Un recorte de una captura: x, y, w, h en píxeles de la captura original; `e` es la escala. */
const recorte = (nombre, ancho, x, y, w, h, e, extra = '') => `<div class="rec" style="width:${Math.round(w * e)}px;height:${Math.round(h * e)}px;${extra}"><img src="${urlCap(nombre)}" style="width:${Math.round(ancho * e)}px;margin-left:-${Math.round(x * e)}px;margin-top:-${Math.round(y * e)}px"></div>`;
const CSS_LUGARES = `.rec{overflow:hidden;border:2px solid #D6CFBF;border-radius:10px;background:#fff;position:relative}.rec img{display:block;max-width:none}
.pie-c{margin:8px 2px 0;font-size:18px;color:var(--texto);line-height:1.35}.pie-c b{color:var(--tinta)}
.sub{margin:0;color:var(--texto);font-size:23px}
.ley{display:flex;flex-direction:column;gap:12px}.ley .caja{padding:16px 20px;font-size:19px;line-height:1.35}.ley .caja p{font-size:19px}
.et{display:inline-block;min-width:44px;text-align:center;color:#fff;font:800 17px/1 Arial,sans-serif;padding:5px 7px;border-radius:4px;background:#C7381C;margin-right:6px}.et.g{background:#1A6FD6}.et.c{background:#E8A33C;color:#14161A}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:26px 28px}
table.lug{width:100%;border-collapse:collapse;font-size:19px;border:1px solid var(--linea);border-radius:12px;overflow:hidden}.lug th{background:var(--crema);font:800 19px "Source Serif 4",serif;text-align:left;padding:8px 12px}.lug td{padding:7px 12px;border-top:1px solid var(--linea)}`;

/** La tabla corta de los espacios (la misma va en el PDF). */
export const ESPACIOS = [
  ['T1', 'Tapa: fijo, arriba de las noticias', 'Fijo', 'Tapa'],
  ['T2', 'Tapa: después de las notas de la grilla', 'Rotativo', 'Tapa'],
  ['T3', 'Tapa: columna del costado', 'Rotativo', 'Tapa'],
  ['T4', 'Tapa: pie de página', 'Rotativo', 'Tapa'],
  ['N1', 'Nota: arriba (sólo si hay un comercio fijo)', 'Fijo', 'Todas las notas'],
  ['N2', 'Nota: al pie (si no hay fijo)', 'Rotativo', 'Todas las notas'],
  ['S1', 'Sección: arriba de la lista', 'Fijo', 'Todas las secciones'],
  ['S2', 'Sección: al pie', 'Rotativo', 'Todas las secciones'],
  ['C1', 'Auspicio del clima: arriba de la nota diaria y de /clima', 'Uno por día', 'Nota del clima y /clima'],
];
export const filasDeEspacios = () => ESPACIOS.map(([n, d, t, p]) => `<tr><td><span class="et${n === 'C1' ? ' c' : ''}">${n}</span></td><td>${d}</td><td>${t}</td><td>${p}</td></tr>`).join('');

const CSS_LUGARES_A = CSS_A + `.rec{overflow:hidden;border:2px solid #D6CFBF;border-radius:10px;background:#fff}.rec img{display:block;max-width:none}
.pie-c{margin:6px 2px 0;font-size:22px;color:var(--texto);line-height:1.3}.pie-c b{color:var(--tinta)}.sub{margin:0;color:var(--texto);font-size:26px}
.ley{display:flex;flex-direction:column;gap:14px}.ley .caja{padding:18px 20px}.ley .caja p,.ley .caja{font-size:25px;line-height:1.35}
.et{display:inline-block;min-width:50px;text-align:center;color:#fff;font:800 22px/1 Arial,sans-serif;padding:6px 8px;border-radius:4px;background:#C7381C;margin-right:6px}.et.g{background:#1A6FD6}.et.c{background:#E8A33C;color:#14161A}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:16px 20px}
table.lug{width:100%;border-collapse:collapse;font-size:22px;border:1px solid var(--linea)}.lug th{background:var(--crema);font:800 22px "Source Serif 4",serif;text-align:left;padding:7px 10px}.lug td{padding:6px 10px;border-top:1px solid var(--linea);line-height:1.25}`;
const recA = (nombre, ancho, x, y, w, h, e) => recorte(nombre, ancho, x, y, w, h, e);
LAMINAS.push(
  { archivo: 'mediakit-lugares-tapa.png', ancho: 1080, alto: 1000, css: CSS_LUGARES_A, html: `<div class="lamina"><h2>Dónde se ve tu aviso: la tapa</h2>
<div style="display:grid;grid-template-columns:540px 1fr;gap:24px;align-items:start">
<div>${recA('tapa-1280', 1280, 0, 110, 1280, 1500, 0.42)}<div class="pie-c"><b>Más abajo, el pie de la tapa (T4):</b></div>${recA('tapa-1280', 1280, 0, 5390, 1280, 190, 0.42)}</div>
<div class="ley"><p class="sub">Capturas reales de radarbalcarce.com. Cada recuadro de color es un espacio.</p>
<div class="caja"><span class="et">T1</span><b>Fijo</b>, arriba de las noticias: lo primero que se ve. Un solo comercio por mes.</div>
<div class="caja"><span class="et">T2</span><span class="et">T3</span><span class="et">T4</span><b>Rotativos</b>: después de la grilla, en la columna del costado y al pie. Se reparten por igual entre todos los que pautan.</div>
<div class="caja"><span class="et g">A3</span> Los azules son de Google: no se venden.</div></div></div>
${PIE_A}</div>` },
  { archivo: 'mediakit-lugares-paginas.png', ancho: 1080, alto: 1200, css: CSS_LUGARES_A, html: `<div class="lamina" style="gap:18px"><h2>Notas, secciones y clima</h2>
<div class="g2">
<div>${recA('nota-1280', 1280, 0, 1600, 1280, 460, 0.38)}<div class="pie-c"><b>Nota</b>: N2 al pie; N1 arriba si hay un fijo.</div></div>
<div>${recA('clima-1280', 1280, 0, 150, 1280, 460, 0.38)}<div class="pie-c"><b>Clima</b>: C1, arriba de la nota diaria y de /clima.</div></div>
<div>${recA('seccion-1280', 1280, 0, 130, 1280, 460, 0.38)}<div class="pie-c"><b>Sección</b>: S1, fijo, arriba de la lista.</div></div>
<div>${recA('seccion-1280', 1280, 0, 1990, 1280, 460, 0.38)}<div class="pie-c"><b>Sección</b>: S2, al pie. Los azules son de Google.</div></div></div>
<table class="lug"><tr><th>Espacio</th><th>Dónde</th><th>Tipo</th></tr>${ESPACIOS.map(([n, d, t]) => `<tr><td><span class="et${n === 'C1' ? ' c' : ''}">${n}</span></td><td>${d}</td><td>${t}</td></tr>`).join('')}
<tr><td><span class="et g">A1-3</span></td><td>Dentro de la nota, al final de la sección, al pie de la tapa</td><td>De Google: no se venden</td></tr></table>
${PIE_A}</div>` },
);

LAMINAS.push(CRECIMIENTO_LAMINA, PLANES_LAMINA);

export function armarHtml(lamina) {
  return `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><style>${CSS}${lamina.css || ''}</style></head><body>${lamina.html}</body></html>`;
}

function main() {
  if (!CHROME) { console.error('No encontré Chrome ni Edge.'); process.exit(1); }
  mkdirSync(salida, { recursive: true });
  const tmp = mkdtempSync(path.join(tmpdir(), 'mediakit-'));
  const filtro = process.argv[2];
  for (const l of LAMINAS.filter((x) => !filtro || x.archivo.includes(filtro))) {
    const html = path.join(tmp, `${l.archivo}.html`);
    // La altura se mide sola (11/12/2026): primero Chrome arma la lámina y dice cuánto mide; después se saca la foto a esa altura, sin blanco abajo ni nada cortado.
    let alto = l.alto;
    if (l.ancho === 1080) {
      writeFileSync(html, armarHtml(l).replace('</body>', '<script>document.title="ALTO"+Math.ceil(document.querySelector(".lamina").getBoundingClientRect().height)</script></body>'));
      const m = spawnSync(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${path.join(tmp, 'perfil')}`, `--window-size=${l.ancho},${l.alto}`, '--dump-dom', `file:///${html.replace(/\\/g, '/')}`], { encoding: 'utf8', maxBuffer: 1 << 28 });
      const h = /<title>ALTO(\d+)/.exec(m.stdout || '');
      if (h) alto = +h[1] + 40; // se mide antes de que carguen las letras: 40 px de margen; el fondo oscuro de abajo (CSS_A) hace que sobre sólo pie
    }
    l.alto = alto;
    writeFileSync(html, armarHtml(l));
    const destino = path.join(salida, l.archivo);
    const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${path.join(tmp, 'perfil')}`,
      `--window-size=${l.ancho || 1200},${alto}`, `--screenshot=${destino}`, `file:///${html.replace(/\\/g, '/')}`], { encoding: 'utf8' });
    if (r.status !== 0) { console.error(`Falló ${l.archivo}: ${r.stderr}`); process.exit(1); }
    console.log(`Listo: ${destino} (${l.ancho || 1200}x${alto})`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
