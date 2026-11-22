/* Plantilla del clima (mañana y noche) del kit 3.0. Corre en el navegador de HyperFrames: lee SPEC.datos (lo arma desde-pieza.mjs) y dibuja con el kit (kit/kit.js).
   Video de fondo (fondo.mp4) si hay clips del cielo; si no, un cielo gráfico propio (degradado, nubes, estrellas o lluvia según el estado). Los números cuentan hasta su valor. */
const SERIF = 'font-family:SS4;font-weight:900;line-height:1.02;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.5);';
const NUM = 'white-space:nowrap;font-family:Inter;font-weight:500;line-height:.92;letter-spacing:-.04em;font-variant-numeric:tabular-nums;color:#fff;text-shadow:0 8px 40px rgba(0,0,0,.45);';
const LAB = 'font-weight:700;font-size:34px;letter-spacing:.16em;text-transform:uppercase;text-shadow:0 2px 12px rgba(0,0,0,.6);color:#fff;';
const AZUL = '#3F5A8C';
const CHIPK = 'position:absolute;left:60px;background:rgba(20,22,26,.6);padding:12px 22px;border-radius:4px;font-weight:700;font-size:30px;letter-spacing:.14em;text-transform:uppercase';
/* fondo grafico propio por estado del cielo: [degradado, nubes, estrellas, lluvia, sol] */
const PALETAS = {
  'despejado': { f: 'linear-gradient(180deg,#2A74C2 0%,#5FA6E6 52%,#BFE0F5 100%)', sol: 1, nubes: 0.12 },
  'parcialmente-nublado': { f: 'linear-gradient(180deg,#3A78BC 0%,#86B4DC 55%,#C9DEEE 100%)', nubes: 0.34, sol: 0.5 },
  'nublado': { f: 'linear-gradient(180deg,#58687B 0%,#7F8D9B 55%,#A9B4BE 100%)', nubes: 0.38 },
  'lluvia': { f: 'linear-gradient(180deg,#313C4B 0%,#4C5B6C 55%,#6D7B8A 100%)', nubes: 0.3, lluvia: 46 },
  'llovizna': { f: 'linear-gradient(180deg,#3F4D5E 0%,#5F6E7E 55%,#8794A1 100%)', nubes: 0.3, lluvia: 24 },
  'tormenta': { f: 'linear-gradient(180deg,#171C27 0%,#2B3243 55%,#474E60 100%)', nubes: 0.22, lluvia: 60 },
  'niebla': { f: 'linear-gradient(180deg,#7E8991 0%,#A9B2B9 55%,#CDD3D8 100%)', nubes: 0.5 },
  'viento': { f: 'linear-gradient(180deg,#4F86B3 0%,#8FB8D8 55%,#CFE2EF 100%)', nubes: 0.3, rapido: 1 },
  'helada-frio': { f: 'linear-gradient(180deg,#5F86AA 0%,#9CBAD3 55%,#DCE8F2 100%)', nubes: 0.2 },
  'calor': { f: 'linear-gradient(180deg,#D9792F 0%,#EFA24F 55%,#F9D08A 100%)', sol: 1, nubes: 0.08 },
  'noche-despejada': { f: 'linear-gradient(180deg,#050A1C 0%,#0F1D40 58%,#1C3260 100%)', estrellas: 90 },
  'noche-nublada': { f: 'linear-gradient(180deg,#0A0F1E 0%,#1B2438 58%,#323C52 100%)', estrellas: 26, nubes: 0.22 }
};
function cielo(K, parent, D, estatico, dur) {
  const P = PALETAS[D.estado] || PALETAS['parcialmente-nublado'];
  K.div(parent, '', 'position:absolute;inset:0;z-index:0;background:' + P.f);
  if (D.noche && !P.estrellas) K.div(parent, '', 'position:absolute;inset:0;z-index:0;background:rgba(6,10,26,.5)');
  if (P.sol) { const s = K.div(parent, '', 'position:absolute;left:560px;top:-160px;width:900px;height:900px;border-radius:50%;z-index:0;background:radial-gradient(closest-side,rgba(255,244,205,' + P.sol * 0.85 + '),rgba(255,230,150,0))'); if (!estatico) K.TL.fromTo(s, { scale: 1 }, { scale: 1.08, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 3) }, 0); }
  if (P.estrellas) {
    const r = K.rng(5);
    for (let i = 0; i < P.estrellas; i++) {
      const z = 2 + r() * 4, st = K.div(parent, 'estrella', 'z-index:0;left:' + r() * 1080 + 'px;top:' + r() * 1000 + 'px;width:' + z + 'px;height:' + z + 'px;opacity:' + (0.4 + r() * 0.6).toFixed(2));
      if (!estatico) K.TL.to(st, { opacity: 0.1 + r() * 0.25, duration: 0.8 + r() * 1.6, yoyo: true, repeat: Math.ceil(dur / 1.2), ease: 'sine.inOut' }, r());
    }
  }
  if (P.nubes) {
    [[330, 18, 0], [560, 24, 1], [780, 21, 2], [1000, 27, 3]].forEach((n, i) => {
      const x0 = estatico ? -200 + i * 330 : -1000;
      const d = K.div(parent, '', 'position:absolute;left:' + x0 + 'px;top:' + n[0] + 'px;width:1000px;height:240px;border-radius:50%;z-index:0;background:radial-gradient(closest-side,rgba(255,255,255,' + P.nubes + '),rgba(255,255,255,0));filter:blur(18px)');
      if (!estatico) K.TL.fromTo(d, { x: 0 }, { x: 2300, duration: n[1] / (P.rapido ? 2 : 1), ease: 'none', repeat: Math.ceil(dur / n[1]) + 1 }, -i * 5);
    });
  }
  if (P.lluvia && !estatico) K.fx.lluvia(parent, { t0: 0.1, t1: 1e4, n: P.lluvia, alpha: 0.4, seed: 11 });
  if (D.aviso && !estatico) extrasAviso(K, parent, D.aviso.tipo, dur);
}
/* Movimiento propio de cada aviso sobre el cielo gráfico (helada: escarcha que titila y copos; granizo: relámpagos y granizo; viento: ráfagas). Todo en el fondo (z-index 0), nada que tape el texto. */
function extrasAviso(K, parent, tipo, dur) {
  const r = K.rng(31), base = 'position:absolute;z-index:0;';
  if (tipo === 'helada') {
    K.div(parent, '', base + 'inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(220,240,255,0) 38%,rgba(238,248,255,.62) 100%)');
    for (let i = 0; i < 36; i++) {
      const z = 26 + Math.round(r() * 60), c = K.div(parent, '', base + 'left:' + Math.round(r() * 1040) + 'px;top:' + Math.round(r() * 1880) + 'px;width:' + z + 'px;height:' + z + 'px;background:linear-gradient(135deg,rgba(255,255,255,.95),rgba(180,220,250,.25));opacity:0;transform:rotate(45deg)');
      K.TL.to(c, { opacity: 0.2 + r() * 0.4, scale: 1.25, duration: 0.8 + r() * 1.2, yoyo: true, repeat: Math.ceil(dur / 1.4) + 1, ease: 'sine.inOut' }, r() * 3);
    }
    for (let i = 0; i < 26; i++) {
      const z = 6 + Math.round(r() * 10), d = 8 + r() * 6, c = K.div(parent, '', base + 'left:' + Math.round(r() * 1060) + 'px;top:-30px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:rgba(255,255,255,.85);opacity:' + (0.35 + r() * 0.45).toFixed(2));
      K.TL.fromTo(c, { y: 0, x: 0 }, { y: 1990, x: 70 - r() * 140, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d);
    }
  } else if (tipo === 'granizo') {
    const f = K.div(parent, '', base + 'inset:0;background:#EAF0FF;opacity:0');
    for (let t = 0.9; t < dur; t += 2.2 + r() * 2.4) {
      K.TL.to(f, { opacity: 0.55, duration: 0.05 }, t); K.TL.to(f, { opacity: 0.08, duration: 0.08 }, t + 0.05);
      K.TL.to(f, { opacity: 0.4, duration: 0.05 }, t + 0.16); K.TL.to(f, { opacity: 0, duration: 0.5 }, t + 0.21);
    }
    for (let i = 0; i < 34; i++) {
      const z = 9 + Math.round(r() * 12), d = 1.1 + r() * 0.9, c = K.div(parent, '', base + 'left:' + Math.round(r() * 1060) + 'px;top:-40px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:rgba(245,250,255,.9)');
      K.TL.fromTo(c, { y: 0, x: 0 }, { y: 1990, x: -160, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d);
    }
  } else if (tipo === 'viento') {
    for (let i = 0; i < 18; i++) {
      const w = 260 + Math.round(r() * 520), d = 0.9 + r() * 1.4, c = K.div(parent, '', base + 'left:-900px;top:' + Math.round(80 + r() * 1760) + 'px;width:' + w + 'px;height:' + (3 + Math.round(r() * 4)) + 'px;border-radius:4px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.8));opacity:' + (0.3 + r() * 0.5).toFixed(2));
      K.TL.fromTo(c, { x: 0 }, { x: 2200, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d);
    }
  }
}
function barra(K, top, t, d, de, a, color) {
  const pista = K.div(K.CT, '', 'position:absolute;left:60px;top:' + top + 'px;width:900px;height:16px;border-radius:8px;background:rgba(255,255,255,.28)');
  const rel = K.div(pista, '', 'position:absolute;left:0;top:0;bottom:0;width:100%;border-radius:8px;background:' + (color || '#fff') + ';transform-origin:left;transform:scaleX(' + de + ')');
  K.TL.fromTo(rel, { scaleX: de }, { scaleX: a, duration: d, ease: 'power3.out' }, t + 0.1);
  return pista;
}
function respira(K, el, t, d) { K.TL.fromTo(el, { scale: 1 }, { scale: 1.035, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: Math.max(1, Math.ceil(d / 1.2)), transformOrigin: '0% 60%' }, t + 1.2); }
const grados = (v) => v + '°';
function tapa(K, S) {
  if (S.datos.aviso) return tapaAviso(K, S);
  const T = K.TAPA, D = S.datos, noche = D.momento === 'noche', X = D.tapa;
  if (S.tapaFondo) { const im = new Image(); im.src = 'fotos/tapa-fondo.jpg'; im.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px'; T.appendChild(im); }
  else { const c = K.div(T, '', 'position:absolute;inset:0;overflow:hidden'); cielo(K, c, D, true, 0); }
  K.div(T, '', 'position:absolute;inset:0;background:' + S.scrim);
  K.div(T, '', 'position:absolute;left:60px;top:315px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + AZUL + ';color:#fff;font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px', X.chip);
  K.div(T, '', 'position:absolute;left:50px;top:440px;' + LAB, X.etiqueta);
  K.div(T, '', 'position:absolute;left:40px;top:482px;font-size:620px;' + NUM, grados(X.numero));
  const tam = K.fit(X.titulo, 960, 150, 70, 0.56);
  K.div(T, '', 'position:absolute;left:60px;top:1100px;white-space:nowrap;font-size:' + tam + 'px;' + SERIF, X.titulo);
  /* las pastillas van en una fila que se acomoda sola (si no entran en el ancho, la segunda baja): con lugares fijos se pisaban cuando el texto era largo */
  const filaChips = K.div(T, '', 'position:absolute;left:60px;top:1300px;width:960px;display:flex;flex-wrap:wrap;gap:16px', '');
  X.chips.forEach((c) => K.div(filaChips, '', 'height:72px;padding:0 30px;display:flex;align-items:center;background:' + (c.claro ? '#fff' : AZUL) + ';color:' + (c.claro ? '#14161A' : '#fff') + ';border-radius:8px;font-weight:700;font-size:40px;white-space:nowrap', c.t));
}
function escenas(K, S) {
  const D = S.datos, TL = K.TL, sec = D.secuencia;
  if (!S.video) cielo(K, K.PL, D, false, S.dur);
  if (D.aviso) { escenasAviso(K, S); return; }
  sec.forEach((s, i) => {
    const t0 = s.t, t1 = i < sec.length - 1 ? sec[i + 1].t - 0.1 : null;
    if (s.tipo === 'cielo') {
      const k1 = K.div(K.CT, '', CHIPK + ';top:400px', D.fechaTexto);
      K.aparece(k1, t0 + 0.4, { salida: t1 });
      const tam = Math.min.apply(null, D.cieloLineas.map((l) => K.fit(l, 900, 200, 100, 0.56)));
      const b = K.div(K.CT, '', 'position:absolute;left:60px;top:490px;width:900px');
      D.cieloLineas.forEach((l, j) => K.linea(b, l, '', SERIF + 'font-size:' + tam + 'px', t0 + 0.6 + j * 0.15, { salida: t1 }));
      const chip = K.div(K.CT, '', 'position:absolute;left:60px;top:' + Math.round(490 + D.cieloLineas.length * tam * 1.04 + 40) + 'px;background:' + AZUL + ';color:#fff;padding:8px 26px;border-radius:6px;font-weight:700;font-size:44px;font-variant-numeric:tabular-nums', 'Ahora <span>0°</span>');
      K.aparece(chip, t0 + 1.0, { y: 30, from: { x: -50 }, salida: t1 });
      K.contar(chip.querySelector('span'), 0, D.ahora.temp, t0 + 1.1, 1.0, { suf: '°', ease: 'power2.out' });
    } else if (s.tipo === 'comentario') {
      const tam = K.fitBox(D.comentario.titulo, 900, 300, 150, 80, 1.04, 0.56);
      const b = K.div(K.CT, '', 'position:absolute;left:60px;top:410px;width:900px');
      K.linea(b, D.comentario.titulo, '', SERIF + 'font-size:' + tam + 'px;text-wrap:balance', t0 + 0.1, { salida: t1 });
      if (D.comentario.icono === 'lluvia') {
        const arriba = Math.max(720, Math.round(410 + K.lineasDe(D.comentario.titulo, 900, tam, 0.56) * tam * 1.06 + 40));
        const n = K.div(K.CT, '', 'position:absolute;left:50px;top:' + arriba + 'px');
        K.div(n, '', LAB + 'margin-left:10px;margin-bottom:-6px', 'Probabilidad de lluvia');
        const num = K.div(n, '', NUM + 'font-size:280px', '0%');
        K.aparece(n, t0 + 0.3, { y: 60, salida: t1 });
        K.contar(num, 0, D.lluvia, t0 + 0.4, 1.3, { suf: '%', ease: 'power3.out' });
      }
    } else if (s.tipo === 'maxima') {
      const n2 = K.div(K.CT, '', 'position:absolute;left:50px;top:380px');
      K.div(n2, '', LAB + 'margin-left:10px;margin-bottom:-6px', 'Máxima');
      const num = K.div(n2, '', NUM + 'font-size:470px', '0°');
      K.aparece(n2, t0, { y: 60, salida: t1 });
      K.contar(num, 0, D.max, t0 + 0.1, 1.5, { suf: '°', ease: 'power3.out' });
      if (t1 !== null) respira(K, num, t0, t1 - t0);
      const b2 = barra(K, 850, t0, 1.5, 0, Math.max(0.04, Math.min(1, D.max / 40))); K.aparece(b2, t0, { y: 0, salida: t1 });
      const tMin = Math.max(D.tMin, t0 + 0.6);
      const chip = K.div(K.CT, '', 'position:absolute;left:60px;top:910px;background:' + AZUL + ';color:#fff;padding:8px 26px;border-radius:6px;font-weight:700;font-size:44px;font-variant-numeric:tabular-nums', 'Mínima <span>0°</span>');
      K.aparece(chip, tMin, { y: 30, from: { x: -50 }, salida: t1 });
      K.contar(chip.querySelector('span'), 0, D.min, tMin + 0.1, 0.9, { suf: '°', ease: 'power2.out' });
    } else if (s.tipo === 'manana') {
      const b = K.div(K.CT, '', 'position:absolute;left:60px;top:410px;width:900px');
      K.linea(b, 'Mañana', '', SERIF + 'font-size:190px', t0 + 0.1, { salida: t1 });
      const tam = Math.min.apply(null, D.manana.cieloLineas.map((l) => K.fit(l, 900, 110, 64, 0.56)));
      D.manana.cieloLineas.forEach((l, j) => K.linea(b, l, '', SERIF + 'font-size:' + tam + 'px', t0 + 0.3 + j * 0.15, { salida: t1 }));
      const y = Math.round(410 + 190 * 1.02 + D.manana.cieloLineas.length * tam * 1.02 + 50);
      const tMax = Math.max(D.tMax, t0 + 0.5), tMin = Math.max(D.tMin, tMax + 0.6);
      const c1 = K.div(K.CT, '', 'position:absolute;left:60px;top:' + y + 'px;background:' + AZUL + ';color:#fff;padding:8px 26px;border-radius:6px;font-weight:700;font-size:44px;font-variant-numeric:tabular-nums', 'Mín <span>0°</span>');
      const c2 = K.div(K.CT, '', 'position:absolute;left:290px;top:' + y + 'px;background:#fff;color:#14161A;padding:8px 26px;border-radius:6px;font-weight:700;font-size:44px;font-variant-numeric:tabular-nums', 'Máx <span>0°</span>');
      K.aparece(c2, tMax, { from: { x: -50 }, salida: t1 }); K.aparece(c1, tMin, { from: { x: -50 }, salida: t1 });
      K.contar(c2.querySelector('span'), 0, D.max, tMax + 0.1, 0.8, { suf: '°' }); K.contar(c1.querySelector('span'), 0, D.min, tMin + 0.1, 0.8, { suf: '°' });
    } else if (s.tipo === 'lluvia') {
      const n3 = K.div(K.CT, '', 'position:absolute;left:50px;top:420px');
      K.div(n3, '', LAB + 'margin-left:10px;margin-bottom:-6px', 'Probabilidad de lluvia');
      const num3 = K.div(n3, '', NUM + 'font-size:400px', '0%');
      K.aparece(n3, t0, { y: 60, salida: t1 });
      K.contar(num3, 0, D.lluvia, t0 + 0.1, 1.4, { suf: '%', ease: 'power3.out' });
      if (t1 !== null) respira(K, num3, t0, t1 - t0);
      const b3 = barra(K, 800, t0, 1.4, 0, Math.max(0.02, D.lluvia / 100), '#9EC1F0'); K.aparece(b3, t0, { y: 0, salida: t1 });
    }
  });
  if (D.franja) {
    const f = K.div(K.CT, '', 'position:absolute;left:60px;top:1336px;width:960px;height:54px;padding:0 22px;display:flex;align-items:center;background:#FAF8F3;border:3px solid #E8A33C;border-radius:6px;color:#14161A;font-weight:700;font-size:28px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', '');
    f.textContent = D.franja.texto;
    K.aparece(f, D.franja.desde, { y: 20, d: 0.5 });
  }
}

/* ---------- Avisos de clima (21/11/2026): el mismo dibujo, en modo aviso (`datos.aviso`, desde-pieza-servicios.mjs `adaptarAviso`).
   Primero el título y la cifra grande (la voz dice el título); cuando la voz sigue con el texto entran sus frases una por una, las dos cifras del día y los días que siguen. Todo entre las filas 380 y 1245. */
function cifraTexto(c) { const km = c.suf.trim() === 'km/h'; return { valor: String(c.n) + (km ? '' : c.suf), unidad: km ? 'km/h' : '' }; }
function tapaAviso(K, S) {
  const T = K.TAPA, D = S.datos, X = D.tapa, c = cifraTexto(X.cifra);
  if (S.tapaFondo) { const im = new Image(); im.src = 'fotos/tapa-fondo.jpg'; im.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px'; T.appendChild(im); }
  else { const cc = K.div(T, '', 'position:absolute;inset:0;overflow:hidden'); cielo(K, cc, D, true, 0); }
  K.div(T, '', 'position:absolute;inset:0;background:' + S.scrim);
  K.div(T, '', 'position:absolute;left:60px;top:315px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + ((D.aviso && D.aviso.color) || AZUL) + ';color:#fff;font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px', X.chip);
  K.div(T, '', 'position:absolute;left:50px;top:440px;' + LAB, X.etiqueta);
  const tam = K.fit(c.valor, 940, 560, 200, 0.8);
  K.div(T, '', 'position:absolute;left:40px;top:482px;font-size:' + tam + 'px;font-variant-numeric:normal;' + NUM + 'font-variant-numeric:normal', c.valor);
  const y = 482 + Math.round(tam * 0.95);
  if (c.unidad) K.div(T, '', 'position:absolute;left:56px;top:' + (y - 40) + 'px;font-weight:700;font-size:96px;line-height:1;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.5)', c.unidad);
  const tt = K.fitBox(X.titulo, 960, 300, 150, 70, 1.04, 0.56);
  const b = K.div(T, '', 'position:absolute;left:60px;top:1130px;width:960px;font-size:' + tt + 'px;text-wrap:balance;' + SERIF, '');
  b.textContent = X.titulo;
}
function escenasAviso(K, S) {
  const D = S.datos, A = D.aviso, TL = K.TL, tB = A.tTexto, FIN = S.dur - 1.5;
  /* A. el título grande y la cifra */
  const tamA = K.fitBox(A.titulo, 900, 330, 150, 80, 1.04, 0.56), linA = K.lineasDe(A.titulo, 900, tamA, 0.56);
  const bA = K.div(K.CT, '', 'position:absolute;left:60px;top:400px;width:900px');
  K.linea(bA, A.titulo, '', SERIF + 'font-size:' + tamA + 'px;text-wrap:balance', 0.35, { salida: tB - 0.05 });
  const yC = 400 + Math.round(linA * tamA * 1.06) + 30, c = cifraTexto(A.cifras[0]);
  const tamC = Math.max(150, Math.min(K.fit(c.valor, 900, 420, 150, 0.8), 1245 - yC - 80 - (c.unidad ? 90 : 0)));
  const nC = K.div(K.CT, '', 'position:absolute;left:50px;top:' + yC + 'px');
  K.div(nC, '', LAB + 'margin-left:10px;margin-bottom:-6px', A.cifras[0].titulo);
  const num = K.div(nC, '', NUM + 'font-variant-numeric:normal;font-size:' + tamC + 'px', c.valor);
  if (c.unidad) K.div(nC, '', 'margin-left:14px;margin-top:6px;font-weight:700;font-size:80px;line-height:1;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.5)', c.unidad);
  K.aparece(nC, A.tCifra + 0.3, { y: 60, salida: tB - 0.05 });
  K.contar(num, 0, A.cifras[0].n, A.tCifra + 0.4, 1.2, { suf: A.cifras[0].suf.trim() === 'km/h' ? '' : A.cifras[0].suf, ease: 'power3.out' });
  /* B. el título chico, las frases del texto, las dos cifras y los días */
  const tamB = K.fitBox(A.titulo, 900, 190, 96, 60, 1.04, 0.56), linB = K.lineasDe(A.titulo, 900, tamB, 0.56);
  const bB = K.div(K.CT, '', 'position:absolute;left:60px;top:400px;width:900px');
  K.linea(bB, A.titulo, '', SERIF + 'font-size:' + tamB + 'px;text-wrap:balance', tB + 0.05, {});
  const y0 = 400 + Math.round(linB * tamB * 1.06) + 34, tope = 940;
  let tf = 62, hs;
  for (; tf >= 32; tf -= 2) { hs = A.textos.map((x) => K.lineasDe(x.texto, 900, tf, 0.55) * Math.round(tf * 1.26) + 18); if (hs.reduce((a, b) => a + b, 0) <= tope - y0) break; }
  let y = y0;
  A.textos.forEach((x, i) => {
    const d = K.div(K.CT, '', 'position:absolute;left:60px;top:' + y + 'px;width:900px;font-weight:600;font-size:' + tf + 'px;line-height:1.26;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.6)', '');
    d.textContent = x.texto; K.aparece(d, x.t, { y: 30, d: 0.5 }); y += hs[i];
  });
  const yK = 960, tK = tB + 0.6;
  A.cifras.slice(0, 2).forEach((cf, i) => {
    const cc = cifraTexto(cf), g = K.div(K.CT, '', 'position:absolute;left:' + (60 + i * 456) + 'px;top:' + yK + 'px;width:444px;height:140px;border-radius:18px;background:rgba(14,18,28,.58);border:2px solid rgba(255,255,255,.18)');
    K.div(g, '', 'position:absolute;left:24px;top:14px;font-weight:700;font-size:22px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.82);white-space:nowrap', cf.titulo);
    const v = K.div(g, '', 'position:absolute;left:24px;top:52px;font-weight:700;font-size:70px;line-height:1;letter-spacing:-.03em;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap', cc.valor + (cc.unidad ? ' ' + cc.unidad : ''));
    K.aparece(g, tK + i * 0.2, { y: 24 });
    K.contar(v, 0, cf.n, tK + i * 0.2 + 0.1, 0.9, { suf: cf.suf, ease: 'power2.out' });
  });
  const tD = Math.max(tK + 0.9, (A.textos.length ? A.textos[A.textos.length - 1].t : tB) + 0.5), wd = Math.floor((900 - 12 * (A.dias.length - 1)) / A.dias.length);
  A.dias.forEach((d, i) => {
    const g = K.div(K.CT, '', 'position:absolute;left:' + (60 + i * (wd + 12)) + 'px;top:1120px;width:' + wd + 'px;height:116px;border-radius:16px;background:rgba(250,248,243,.92);overflow:hidden');
    K.div(g, '', 'position:absolute;left:18px;top:14px;font-weight:700;font-size:24px;letter-spacing:.1em;text-transform:uppercase;color:' + (A.color || AZUL) + ';white-space:nowrap', d.etiqueta);
    K.div(g, '', 'position:absolute;left:18px;top:52px;font-weight:700;font-size:42px;line-height:1.1;color:#14161A;font-variant-numeric:tabular-nums;white-space:nowrap', d.max + '° / ' + d.min + '°');
    K.aparece(g, tD + i * 0.15, { y: 20 });
  });
}
