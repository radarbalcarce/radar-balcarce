/* Plantilla de «Teléfonos útiles» del kit 3.0 (21/11/2026, segunda versión): fondo variado, sin rojo plano. Cada pantalla de los datos tiene su propio color (colores de sección del manual de marca: Salud para
   «Emergencias y salud», Política para «Municipio y servicios», Cultura si hubiera una tercera) con textura de puntos, luces que se mueven despacio y anillos de «llamada»; el fondo cambia con la pantalla.
   Cada grupo de tarjetas tiene su acento (emergencias Balcarce, salud, municipio, servicios) y un ícono. Tarjeta (nombre, detalle y número grande, siempre Inter con números tabulares) entra cuando la voz dice su nombre
   y la pantalla cambia cuando la voz nombra la primera tarjeta de la que sigue. Contenido entre las filas 380 y 1245 y dentro de x = 60..940 (los subtítulos siguen en 1264 a 1480). Lee SPEC.datos (desde-pieza-servicios.mjs, `adaptarUtiles`). */
const PAPEL = '#FAF8F3', TINTA = '#14161A', GRIS = '#6B6F6C';
const SERIF = 'font-family:SS4;font-weight:900;line-height:1.02;color:#fff;text-shadow:0 5px 26px rgba(0,0,0,.45);';
const AREA_ARRIBA = 380, AREA_ABAJO = 1245;
const PALETAS = [
  { a: '#0E8591', b: '#004E5C', c: '#01252D', glow: 'rgba(110,240,228,.36)' },
  { a: '#5A52E0', b: '#3730A3', c: '#161548', glow: 'rgba(175,165,255,.38)' },
  { a: '#B53AA3', b: '#7A1F70', c: '#32102E', glow: 'rgba(255,175,240,.34)' },
];
const ICONOS = {
  emergencias: '<path d="M12 3v2M5 6.5l1.5 1.5M19 6.5L17.5 8M7 17v-4a5 5 0 0110 0v4M4.5 20h15M5 17h14"/>',
  salud: '<path d="M12 4.5v15M4.5 12h15"/>',
  municipio: '<path d="M4 20h16M6 20V9.5l6-4.5 6 4.5V20M10 20v-5h4v5M9.5 11.5h5"/>',
  servicios: '<path d="M13.5 3L5.5 14h5.5l-1 7 8-11.5H12.5z" fill="#fff"/>',
};
const icono = (nombre) => '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + (ICONOS[nombre] || ICONOS.servicios) + '</svg>';
/* Una capa de fondo con el color de una pantalla: degradado, puntos, dos luces que van y vienen y anillos de llamada. */
function capa(K, cont, p, estatico, dur, ang) {
  const c = K.div(cont, '', 'position:absolute;inset:0;overflow:hidden;background:linear-gradient(' + (ang || 165) + 'deg,' + p.a + ' 0%,' + p.b + ' 48%,' + p.c + ' 100%)');
  K.div(c, '', 'position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.13) 3px,rgba(255,255,255,0) 3.6px);background-size:56px 56px;background-position:14px 14px');
  const o1 = K.div(c, '', 'position:absolute;left:-300px;top:-260px;width:1150px;height:1150px;border-radius:50%;background:radial-gradient(closest-side,' + p.glow + ',rgba(255,255,255,0))');
  const o2 = K.div(c, '', 'position:absolute;left:380px;top:1000px;width:1000px;height:1000px;border-radius:50%;background:radial-gradient(closest-side,' + p.glow + ',rgba(255,255,255,0));opacity:.7');
  const ban = K.div(c, '', 'position:absolute;left:-400px;top:-200px;width:260px;height:2300px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.09),rgba(255,255,255,0));transform:rotate(18deg)');
  if (estatico) {
    [320, 620, 920].forEach((d) => K.div(c, 'anillo', 'width:' + d + 'px;height:' + d + 'px;left:' + (820 - d / 2) + 'px;top:' + (1000 - d / 2) + 'px;border-color:rgba(255,255,255,.14);border-width:4px'));
  } else {
    K.fx.anillos(c, { n: 4, cx: 820, cy: 1000, color: 'rgba(255,255,255,.15)', t0: 0, t1: dur, max: 6 });
    K.TL.fromTo(o1, { x: 0, y: 0 }, { x: 260, y: 160, duration: 6, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 6) + 1 }, 0);
    K.TL.fromTo(o2, { x: 0, y: 0 }, { x: -300, y: -220, duration: 7, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 7) + 1 }, 0);
    K.TL.fromTo(ban, { x: 0 }, { x: 1900, duration: 9, ease: 'none', repeat: Math.ceil(dur / 9) + 1 }, 0);
  }
  return c;
}
function tapa(K, S) {
  const T = K.TAPA, D = S.datos, X = D.tapa;
  const bg = K.div(T, '', 'position:absolute;inset:0;overflow:hidden');
  capa(K, bg, { a: PALETAS[0].a, b: PALETAS[0].b, c: PALETAS[1].c, glow: PALETAS[0].glow }, true, 0, 150);
  K.div(T, '', 'position:absolute;left:60px;top:315px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + PAPEL + ';color:#004E5C;font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px;z-index:6', X.chip);
  const tam = K.fit('Teléfonos', 960, 200, 100, 0.56);
  X.titulo.forEach((l, i) => K.div(T, '', 'position:absolute;left:60px;top:' + (470 + i * Math.round(tam * 1.04)) + 'px;z-index:6;white-space:nowrap;font-size:' + tam + 'px;' + SERIF, l));
  const ySub = 470 + 2 * Math.round(tam * 1.04) + 30;
  K.div(T, '', 'position:absolute;left:60px;top:' + ySub + 'px;z-index:6;white-space:nowrap;font-weight:700;font-size:60px;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.5)', X.sub);
  const n = X.cortos.length, g = 18, w = n ? Math.floor((960 - g * (n - 1)) / n) : 0;
  X.cortos.forEach((c, i) => {
    const p = K.div(T, '', 'position:absolute;left:' + (60 + i * (w + g)) + 'px;top:' + (ySub + 140) + 'px;width:' + w + 'px;height:210px;border-radius:24px;background:' + PAPEL + ';z-index:6;overflow:hidden');
    K.div(p, '', 'position:absolute;left:0;top:0;bottom:0;width:12px;background:' + ['#B91C1C', '#0B7285', '#B45309'][i % 3]);
    K.div(p, '', 'position:absolute;left:34px;top:22px;font-weight:700;font-size:96px;line-height:1;letter-spacing:-.03em;color:' + TINTA + ';font-variant-numeric:tabular-nums;white-space:nowrap', c.numero);
    K.div(p, '', 'position:absolute;left:34px;top:140px;font-weight:600;font-size:34px;color:' + GRIS + ';white-space:nowrap', c.nombre);
  });
}
function portada(K, S) {
  const D = S.datos, I = D.intro, X = D.tapa;
  const tam = K.fit('Teléfonos', 960, 200, 100, 0.56);
  const b = K.div(K.CT, '', 'position:absolute;left:60px;top:470px;width:960px');
  X.titulo.forEach((l, i) => K.linea(b, l, '', SERIF + 'font-size:' + tam + 'px;white-space:nowrap', I.t + 0.2 + i * 0.15, { salida: I.hasta - 0.05 }));
  const ySub = 470 + 2 * Math.round(tam * 1.04) + 30;
  const s = K.div(K.CT, '', 'position:absolute;left:60px;top:' + ySub + 'px;white-space:nowrap;font-weight:700;font-size:60px;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.5)', X.sub);
  K.aparece(s, I.t + 0.7, { y: 30, salida: I.hasta - 0.05 });
}
function pantalla(K, p, D) {
  const n = p.tarjetas.length, salida = p.t1 != null ? p.t1 : null;
  const tam = K.fitBox(p.titulo, 900, 190, 92, 54, 1.04, 0.56);
  const lineas = K.lineasDe(p.titulo, 900, tam, 0.5);
  const caja = K.div(K.CT, '', 'position:absolute;left:60px;top:' + AREA_ARRIBA + 'px;width:900px');
  K.linea(caja, p.titulo, '', SERIF + 'font-size:' + tam + 'px;text-wrap:balance', p.t0 + 0.05, { salida });
  const arriba = Math.max(500, AREA_ARRIBA + Math.round(lineas * tam * 1.06) + 34);
  const gap = 14, h = Math.max(110, Math.min(205, Math.floor((AREA_ABAJO - arriba - gap * (n - 1)) / n)));
  const s = Math.max(0.6, Math.min(1, h / 190));
  const ins = Math.round(Math.min(92, h * 0.56));
  const ancho = 880 - 38 - ins - 52;
  const numTam = Math.min.apply(null, p.tarjetas.map((c) => K.fit(c.numero, ancho, Math.round(78 * s), 38, 0.6)));
  p.tarjetas.forEach((c, i) => {
    const ac = c.acento || '#004E5C';
    const card = K.div(K.CT, '', 'position:absolute;left:60px;top:' + (arriba + i * (h + gap)) + 'px;width:880px;height:' + h + 'px;border-radius:22px;background:' + PAPEL + ';overflow:hidden;box-shadow:0 10px 34px rgba(0,0,0,.28)');
    K.div(card, '', 'position:absolute;left:0;top:0;bottom:0;width:12px;background:' + ac);
    const ic = K.div(card, '', 'position:absolute;right:28px;top:' + Math.round((h - ins) / 2) + 'px;width:' + ins + 'px;height:' + ins + 'px;border-radius:50%;background:' + ac + ';padding:' + Math.round(ins * 0.2) + 'px;box-sizing:border-box');
    ic.innerHTML = icono(c.icono);
    K.div(card, '', 'position:absolute;left:38px;top:' + Math.round(14 * s) + 'px;font-weight:700;font-size:' + Math.round(20 * s) + 'px;letter-spacing:.14em;text-transform:uppercase;color:' + ac + ';white-space:nowrap', c.rotulo);
    const q = c.nombre + (c.detalle ? '  ' + c.detalle : '');
    const tn = K.fit(q, ancho, Math.round(38 * s), 24, 0.55);
    const fila = K.div(card, '', 'position:absolute;left:38px;top:' + Math.round(14 * s + 28 * s) + 'px;display:flex;align-items:baseline;gap:' + Math.round(14 * s) + 'px;white-space:nowrap');
    K.div(fila, '', 'font-weight:700;font-size:' + tn + 'px;line-height:1.1;color:' + TINTA, c.nombre);
    if (c.detalle) K.div(fila, '', 'font-weight:600;font-size:' + Math.round(tn * 0.74) + 'px;line-height:1.1;color:' + GRIS, c.detalle);
    K.div(card, '', 'position:absolute;left:38px;bottom:' + Math.round(10 * s) + 'px;font-weight:700;font-size:' + numTam + 'px;line-height:1;letter-spacing:-.03em;color:' + TINTA + ';font-variant-numeric:tabular-nums;white-space:nowrap', c.numero);
    K.aparece(card, c.t, { y: 0, from: { x: 90 }, d: 0.45, salida });
  });
}
function escenas(K, S) {
  const D = S.datos;
  const pl = K.div(K.PL, 'plano');
  /* un fondo por pantalla: el de la primera siempre está, los otros entran con fundido cuando cambia la pantalla */
  D.pantallas.forEach((p, i) => {
    const c = capa(K, pl, PALETAS[i % PALETAS.length], false, S.dur);
    if (i > 0) K.TL.fromTo(c, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'power1.inOut' }, Math.max(0, p.t0 - 0.2));
  });
  if (D.intro) portada(K, S);
  D.pantallas.forEach((p) => pantalla(K, p, D));
}
