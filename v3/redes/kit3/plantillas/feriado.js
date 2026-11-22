/* Plantilla del feriado del kit 3.0 (21/11/2026, segunda versión): el feriado se ve «de qué se trata». De fondo va una imagen real alusiva (SPEC.datos.imagen, con movimiento lento tipo Ken Burns) o, si el feriado no tiene
   imagen libre, una ILUSTRACIÓN PROPIA animada elegida por tema (SPEC.datos.ilustracion): 'rio' (Vuelta de Obligado: el Paraná, la cadena y los lanchones), 'bandera' (fechas patrias: bandera flameando con el Sol de Mayo),
   'luz' (fechas religiosas: rayos y brillos), 'fiesta' (confeti y fuegos) y 'sobrio' (fechas de memoria y de trabajo). La hoja del calendario queda como detalle (arriba a la izquierda, pasa del día anterior al de hoy) con el
   nombre al lado; la voz abre con «Hoy es feriado» y después, sobre un panel oscuro, una escena por frase del relato con el año grande si la frase lo trae (cifras siempre Inter). Sin marcas de agua ni créditos pegados:
   el crédito de la imagen va en el texto del posteo. Contenido entre las filas 380 y 1245, x = 60..940. Lee SPEC.datos (desde-pieza-servicios.mjs, `adaptarFeriado`). */
const AZUL = '#1E3A6E', CELESTE = '#74ACDF', SOL = '#F6B40E', PAPEL = '#FAF8F3', TINTA = '#14161A', ROJO = '#C7381C';
const SERIF = 'font-family:SS4;font-weight:900;line-height:1.04;color:#fff;text-shadow:0 5px 26px rgba(0,0,0,.5);';
const ABS = 'position:absolute;';
const dura = (K, est, n, d) => (est ? 0 : Math.ceil(n / d) + 1);
/* --------------------------------------------------------------- ilustraciones propias (todas de 1080 × 1920, todo en divs: sin imágenes de afuera) */
function rio(K, c, est, dur) {
  const r = K.rng(7);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(180deg,#1B2F63 0%,#59498E 20%,#D9788A 34%,#F2A860 42%,#F8D690 46%,#F8D690 46.1%,#F8D690 100%)');
  const sol = K.div(c, '', ABS + 'left:140px;top:340px;width:800px;height:800px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,236,170,.95),rgba(255,210,130,.35) 55%,rgba(255,200,120,0))');
  if (!est) K.TL.fromTo(sol, { scale: 1 }, { scale: 1.1, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 3.2) + 1 }, 0);
  K.div(c, '', ABS + 'left:440px;top:700px;width:200px;height:200px;border-radius:50%;background:#FFF1C2');
  // la otra orilla, lejos
  K.div(c, '', ABS + 'left:0;top:848px;width:1080px;height:54px;background:#2A2547;clip-path:polygon(0 60%,6% 30%,12% 55%,19% 20%,27% 50%,35% 35%,44% 60%,52% 40%,61% 60%,70% 25%,79% 55%,88% 30%,95% 50%,100% 35%,100% 100%,0 100%)');
  // la escuadra enemiga, chica, a la distancia
  [[760, 812, 0.9], [880, 826, 0.7], [640, 828, 0.6]].forEach(([x, y, z]) => {
    const g = K.div(c, '', ABS + 'left:' + x + 'px;top:' + y + 'px;width:120px;height:80px;transform:scale(' + z + ');transform-origin:0 100%');
    K.div(g, '', ABS + 'left:10px;bottom:0;width:100px;height:16px;background:#1B1738;clip-path:polygon(0 0,100% 0,88% 100%,12% 100%)');
    [[22, 0, 34], [58, 10, 30]].forEach(([l, t, w]) => K.div(g, '', ABS + 'left:' + l + 'px;top:' + t + 'px;width:' + w + 'px;height:56px;background:rgba(250,235,215,.8);clip-path:polygon(50% 0,100% 100%,0 100%)'));
    if (!est) K.TL.fromTo(g, { y: 0 }, { y: 3, duration: 2 + r(), ease: 'sine.inOut', yoyo: true, repeat: dura(K, est, dur, 2) }, r());
  });
  // el agua
  K.div(c, '', ABS + 'left:0;top:902px;width:1080px;height:1018px;background:linear-gradient(180deg,#E7A06A 0%,#7E6A92 7%,#2E5E8E 22%,#16406E 55%,#081B3C 100%)');
  for (let i = 0; i < 16; i++) { // el reflejo del sol
    const w = 260 - i * 13, b = K.div(c, '', ABS + 'left:' + (540 - w / 2) + 'px;top:' + (908 + i * 26) + 'px;width:' + w + 'px;height:5px;border-radius:3px;background:rgba(255,232,170,' + (0.75 - i * 0.04).toFixed(2) + ')');
    if (!est) K.TL.to(b, { x: (i % 2 ? 24 : -24), opacity: 0.25, duration: 0.9 + r() * 0.8, yoyo: true, repeat: dura(K, est, dur, 1.2), ease: 'sine.inOut' }, r());
  }
  for (let i = 0; i < 34; i++) { // ondas
    const w = 160 + Math.round(r() * 360), b = K.div(c, '', ABS + 'left:' + Math.round(r() * 980) + 'px;top:' + Math.round(930 + r() * 960) + 'px;width:' + w + 'px;height:3px;border-radius:2px;background:rgba(255,255,255,' + (0.1 + r() * 0.14).toFixed(2) + ')');
    if (!est) K.TL.to(b, { x: 60 - r() * 120, duration: 2 + r() * 2.5, yoyo: true, repeat: dura(K, est, dur, 2.5), ease: 'sine.inOut' }, r() * 2);
  }
  // la cadena de costa a costa, sobre los lanchones
  const cad = K.div(c, '', ABS + 'inset:0');
  const yc = (x) => 990 + 64 * (1 - Math.pow((x - 540) / 560, 2));
  for (let x = -10; x < 1100; x += 24) {
    const a = Math.atan2(yc(x + 12) - yc(x - 12), 24) * 180 / Math.PI;
    K.div(cad, '', ABS + 'left:' + x + 'px;top:' + Math.round(yc(x)) + 'px;width:34px;height:16px;border-radius:9px;border:5px solid #0A1024;box-shadow:0 0 0 1px rgba(255,255,255,.3);box-sizing:border-box;transform:rotate(' + a.toFixed(1) + 'deg)');
  }
  if (!est) K.TL.fromTo(cad, { y: 0 }, { y: 7, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 2.4) + 1 }, 0);
  for (let i = 0; i < 5; i++) { // los lanchones
    const x = 20 + i * 215, g = K.div(c, '', ABS + 'left:' + x + 'px;top:' + Math.round(yc(x + 95) - 6) + 'px;width:190px;height:96px');
    K.div(g, '', ABS + 'left:0;top:48px;width:190px;height:40px;background:linear-gradient(180deg,#1B2342,#080D1E);clip-path:polygon(0 0,100% 0,90% 100%,10% 100%)');
    K.div(g, '', ABS + 'left:70px;top:22px;width:60px;height:28px;background:#0A1024');
    K.div(g, '', ABS + 'left:96px;top:-10px;width:5px;height:62px;background:#0A1024');
    K.div(g, '', ABS + 'left:101px;top:-6px;width:34px;height:22px;background:' + (i % 2 ? SOL : CELESTE) + ';clip-path:polygon(0 0,100% 50%,0 100%)');
    if (!est) K.TL.fromTo(g, { y: 0, rotation: -1.4 }, { y: 9, rotation: 1.4, duration: 1.8 + r() * 0.8, ease: 'sine.inOut', yoyo: true, repeat: dura(K, est, dur, 1.8) }, r() * 1.5);
  }
  // humo de los cañones, que sube y se va
  if (!est) for (let i = 0; i < 7; i++) {
    const h = K.div(c, '', ABS + 'left:' + (60 + Math.round(r() * 960)) + 'px;top:960px;width:260px;height:200px;border-radius:50%;background:radial-gradient(closest-side,rgba(235,230,225,.34),rgba(235,230,225,0));filter:blur(14px)');
    const d = 6 + r() * 4;
    K.TL.fromTo(h, { y: 0, scale: 0.7, opacity: 0 }, { y: -520, scale: 1.7, opacity: 1, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d);
  }
}
function bandera(K, c, est, dur) {
  K.div(c, '', ABS + 'inset:0;background:' + CELESTE);
  const N = 18, W = Math.ceil(1080 / N) + 1;
  const tira = K.div(c, '', ABS + 'inset:0;overflow:hidden');
  for (let i = 0; i < N; i++) {
    const s = K.div(tira, '', ABS + 'left:' + (i * (W - 1)) + 'px;top:-60px;width:' + W + 'px;height:2040px;overflow:hidden');
    const f = K.div(s, '', ABS + 'left:' + (-i * (W - 1)) + 'px;top:0;width:1080px;height:2040px');
    K.div(f, '', ABS + 'left:0;top:0;width:1080px;height:680px;background:' + CELESTE);
    K.div(f, '', ABS + 'left:0;top:680px;width:1080px;height:680px;background:#F7FAFD');
    K.div(f, '', ABS + 'left:0;top:1360px;width:1080px;height:680px;background:' + CELESTE);
    const sol = K.div(f, '', ABS + 'left:240px;top:720px;width:600px;height:600px;border-radius:50%;background:radial-gradient(closest-side,#FFD45A 0%,#F6B40E 30%,#F6B40E 36%,rgba(246,180,14,0) 38%),repeating-conic-gradient(from 0deg,rgba(246,180,14,.95) 0deg 6deg,rgba(246,180,14,0) 6deg 15deg);-webkit-mask-image:radial-gradient(closest-side,#000 60%,rgba(0,0,0,0) 100%);mask-image:radial-gradient(closest-side,#000 60%,rgba(0,0,0,0) 100%)');
    K.div(s, '', ABS + 'inset:0;background:linear-gradient(90deg,rgba(0,40,90,' + (i % 2 ? 0.07 : 0.02) + '),rgba(255,255,255,' + (i % 2 ? 0.02 : 0.08) + '))');
    if (!est) K.TL.fromTo(s, { y: -10 }, { y: 10, duration: 1.7, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 1.7) + 1 }, -i * 0.13);
  }
  const brillo = K.div(c, '', ABS + 'left:-500px;top:0;width:420px;height:1920px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.22),rgba(255,255,255,0));transform:skewX(-14deg)');
  if (!est) K.TL.fromTo(brillo, { x: 0 }, { x: 2000, duration: 4.5, ease: 'power1.inOut', repeat: Math.ceil(dur / 6) + 1, repeatDelay: 1.5 }, 0.4);
}
function luz(K, c, est, dur) {
  const r = K.rng(13);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(180deg,#0C1B45 0%,#27407F 40%,#7B6AA6 72%,#E9B66C 100%)');
  const rayos = K.div(c, '', ABS + 'left:-420px;top:-1000px;width:1920px;height:1920px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,236,180,.22) 0deg 7deg,rgba(255,236,180,0) 7deg 20deg);-webkit-mask-image:radial-gradient(closest-side,#000 25%,rgba(0,0,0,0) 100%);mask-image:radial-gradient(closest-side,#000 25%,rgba(0,0,0,0) 100%)');
  if (!est) K.TL.to(rayos, { rotation: 24, duration: Math.max(dur, 10), ease: 'none', transformOrigin: '50% 50%' }, 0);
  const halo = K.div(c, '', ABS + 'left:90px;top:80px;width:900px;height:900px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,240,200,.75),rgba(255,230,170,.25) 55%,rgba(255,230,170,0))');
  if (!est) K.TL.fromTo(halo, { scale: 1 }, { scale: 1.12, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 3.4) + 1 }, 0);
  for (let i = 0; i < 40; i++) {
    const z = 4 + Math.round(r() * 8), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1060) + 'px;top:' + Math.round(300 + r() * 1620) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#FFE9A8;opacity:' + (0.35 + r() * 0.5).toFixed(2));
    if (!est) { const d = 7 + r() * 6; K.TL.fromTo(p, { y: 0 }, { y: -700 - r() * 400, opacity: 0, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d); }
  }
}
function fiesta(K, c, est, dur) {
  const r = K.rng(29), col = ['#FAF8F3', '#F6B40E', '#74ACDF', '#E4572E', '#7C3AED', '#2BB673'];
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(180deg,#0A1233 0%,#1E2F6E 50%,#5B3C94 100%)');
  for (let b = 0; b < 4; b++) { // fuegos artificiales
    const cx = 160 + Math.round(r() * 760), cy = 440 + Math.round(r() * 700), cc = col[(b + 1) % col.length], t = 0.4 + b * 1.1;
    for (let k = 0; k < 16; k++) {
      const ang = k / 16 * Math.PI * 2, d = K.div(c, '', ABS + 'left:' + cx + 'px;top:' + cy + 'px;width:14px;height:14px;border-radius:50%;background:' + cc + ';box-shadow:0 0 18px ' + cc + ';opacity:0');
      if (!est) { K.TL.set(d, { opacity: 0 }, 0); for (let n = 0; n * 5 + t < dur; n++) { const x = Math.cos(ang) * 230, y = Math.sin(ang) * 230 + 40; K.TL.fromTo(d, { x: 0, y: 0, opacity: 1, scale: 1 }, { x, y, opacity: 0, scale: 0.4, duration: 1.8, ease: 'power2.out', immediateRender: false }, t + n * 5); } }
    }
  }
  for (let i = 0; i < 46; i++) {
    const z = 16 + Math.round(r() * 16), d = 6 + r() * 5, p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1060) + 'px;top:-60px;width:' + z + 'px;height:' + Math.round(z * 0.5) + 'px;border-radius:3px;background:' + col[i % col.length] + ';opacity:.8');
    if (est) { p.style.top = Math.round(r() * 1800) + 'px'; p.style.transform = 'rotate(' + Math.round(r() * 180) + 'deg)'; }
    else K.TL.fromTo(p, { y: 0, rotation: 0 }, { y: 2050, rotation: 360 * (r() > 0.5 ? 1 : -1), x: 80 - r() * 160, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d);
  }
}
function sobrio(K, c, est, dur) {
  const r = K.rng(3);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(170deg,#243F73 0%,#1E3A6E 40%,#0B1A3C 100%)');
  [[0, CELESTE], [1, '#F7FAFD'], [2, CELESTE]].forEach(([i, col]) => {
    const b = K.div(c, '', ABS + 'left:-200px;top:' + (80 + i * 560) + 'px;width:1480px;height:420px;background:' + col + ';opacity:.13;filter:blur(30px);transform:rotate(-8deg)');
    if (!est) K.TL.fromTo(b, { x: -60 }, { x: 60, duration: 6 + i, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 6) + 1 }, 0);
  });
  const haz = K.div(c, '', ABS + 'left:-300px;top:-200px;width:380px;height:2400px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.10),rgba(255,255,255,0));transform:rotate(16deg)');
  if (!est) K.TL.fromTo(haz, { x: 0 }, { x: 1900, duration: 10, ease: 'none', repeat: Math.ceil(dur / 10) + 1 }, 0);
  for (let i = 0; i < 26; i++) {
    const z = 4 + Math.round(r() * 6), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1060) + 'px;top:' + Math.round(r() * 1900) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#fff;opacity:' + (0.15 + r() * 0.3).toFixed(2));
    if (!est) K.TL.to(p, { y: -120 - r() * 120, opacity: 0.05, duration: 5 + r() * 4, yoyo: true, repeat: Math.ceil(dur / 6) + 1, ease: 'sine.inOut' }, r() * 3);
  }
}
const ILUSTRACIONES = { rio, bandera, luz, fiesta, sobrio };
/* --------------------------------------------------------------- el fondo: imagen con Ken Burns o ilustración, más el velo que cuida el texto */
function fondo(K, cont, D, est, dur) {
  const base = K.div(cont, '', ABS + 'inset:0;overflow:hidden;background:#0C1D40');
  if (D.imagen) {
    const f = D.imagen, esc = Math.max(1080 / f.w, 1920 / f.h), w = Math.round(f.w * esc), h = Math.round(f.h * esc);
    const cx = K.div(base, '', ABS + 'left:' + Math.round((1080 - w) / 2) + 'px;top:' + Math.round((1920 - h) / 2) + 'px;width:' + w + 'px;height:' + h + 'px;transform-origin:50% 30%');
    const im = new Image(); im.src = f.src; im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.9) contrast(1.04)';
    cx.appendChild(im);
    if (!est) K.TL.fromTo(cx, { scale: 1.04, x: 0, y: 0 }, { scale: 1.2, x: -26, y: -30, duration: Math.max(dur, 8), ease: 'none' }, 0);
    else cx.style.transform = 'scale(1.04)';
    K.div(base, '', ABS + 'inset:0;background:linear-gradient(180deg,rgba(12,29,64,.40) 0%,rgba(12,29,64,.06) 22%,rgba(12,29,64,.28) 50%,rgba(12,29,64,.84) 100%)');
  } else {
    (ILUSTRACIONES[D.ilustracion] || sobrio)(K, base, est, dur);
    K.div(base, '', ABS + 'inset:0;background:linear-gradient(180deg,rgba(12,29,64,.55) 0%,rgba(12,29,64,.06) 22%,rgba(12,29,64,.12) 55%,rgba(12,29,64,.62) 100%)');
  }
  return base;
}
/* La hoja del calendario como detalle: banda azul con el mes, el número de día (Inter), el día de la semana. `pasa`: segundo en que el número pasa del día anterior al de hoy. */
function hoja(K, parent, D, o) {
  const w = o.w, h = o.h, bh = Math.round(h * 0.2);
  const c = K.div(parent, '', ABS + 'left:' + o.x + 'px;top:' + o.y + 'px;width:' + w + 'px;height:' + h + 'px;border-radius:' + Math.round(w * 0.1) + 'px;overflow:hidden;background:' + PAPEL + ';box-shadow:0 22px 50px rgba(0,0,0,.5)');
  K.div(c, '', ABS + 'left:0;top:0;width:100%;height:' + bh + 'px;background:' + AZUL + ';display:flex;align-items:center;justify-content:center;font-weight:700;font-size:' + Math.round(bh * 0.36) + 'px;letter-spacing:.16em;color:#fff', D.mes);
  const ns = ABS + 'left:0;width:100%;text-align:center;font-weight:700;line-height:1;letter-spacing:-.04em;color:' + TINTA + ';font-variant-numeric:tabular-nums;top:' + Math.round(bh + (h - bh) * 0.06) + 'px;font-size:' + Math.round(h * 0.5) + 'px';
  const nuevo = K.div(c, '', ns, String(D.dia));
  if (o.pasa) {
    const viejo = K.div(c, '', ns, String(D.diaAnterior));
    K.TL.set(nuevo, { scaleY: 0 }, 0);
    K.TL.to(viejo, { scaleY: 0, duration: 0.22, ease: 'power2.in' }, o.pasa);
    K.TL.to(nuevo, { scaleY: 1, duration: 0.3, ease: 'back.out(1.8)' }, o.pasa + 0.22);
  }
  K.div(c, '', ABS + 'left:0;width:100%;bottom:' + Math.round(h * 0.04) + 'px;text-align:center;font-weight:700;font-size:' + Math.round(h * 0.085) + 'px;color:#5A5F5C', D.semana);
  return c;
}
function tapa(K, S) {
  const T = K.TAPA, D = S.datos;
  const bg = K.div(T, '', ABS + 'inset:0;overflow:hidden');
  fondo(K, bg, D, true, 0);
  K.div(T, '', ABS + 'left:60px;top:315px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + PAPEL + ';color:' + AZUL + ';font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px;z-index:6', D.tapa.chip);
  hoja(K, T, D, { x: D.imagen ? 610 : 60, y: 440, w: 330, h: 360 }).style.zIndex = 6;
  K.div(T, '', ABS + 'left:0;top:880px;width:1080px;height:640px;z-index:5;background:linear-gradient(180deg,rgba(8,16,38,0),rgba(8,16,38,.78) 38%,rgba(8,16,38,.9))');
  const yN = D.imagen ? 960 : 1110, alto = 1500 - yN;
  const t = K.div(T, '', ABS + 'left:60px;top:' + yN + 'px;width:960px;z-index:6;font-family:SS4;font-weight:900;font-size:' + K.fitBox(D.nombre, 960, Math.min(alto, 420), 124, 54, 1.04, 0.56) + 'px;line-height:1.04;color:#fff;text-shadow:0 5px 26px rgba(0,0,0,.5);text-wrap:balance', '');
  t.textContent = D.nombre;
}
function escenas(K, S) {
  const D = S.datos, B = D.beats, tD = B[0].t - 0.05;
  const pl = K.div(K.PL, 'plano');
  fondo(K, pl, D, false, S.dur);
  /* siempre: la hoja (detalle) y el nombre al lado */
  const der = !!D.imagen; // con un retrato de fondo la hoja va a la derecha para no tapar la cara
  const h = hoja(K, K.CT, D, { x: der ? 680 : 60, y: 385, w: 250, h: 270, pasa: 0.55 });
  K.aparece(h, 0.05, { y: 0, from: { y: -300 }, d: 0.7, ease: 'back.out(1.3)' });
  if (!der) {
  const anN = 610, tamN = K.fitBox(D.nombre, anN, 270, 76, 40, 1.04, 0.56);
  const nb = K.div(K.CT, '', ABS + 'left:' + (der ? 60 : 340) + 'px;top:385px;width:' + anN + 'px;height:270px;display:flex;align-items:center');
  const ln = K.linea(nb, D.nombre, '', SERIF + 'font-size:' + tamN + 'px;text-wrap:balance', 0.9, {});
  ln.style.width = anN + 'px';
  }
  /* 1. «Hoy es feriado», grande, hasta que la voz empieza a contar */
  const g1 = K.div(K.CT, '', ABS + 'left:60px;top:730px;width:960px');
  ['Hoy es', 'feriado'].forEach((l, i) => K.linea(g1, l, '', SERIF + 'font-size:168px;white-space:nowrap', 1.0 + i * 0.18, { salida: tD }));
  if (der) { // con un retrato de fondo el nombre no va arriba (taparía la cara): va abajo de «Hoy es feriado» y se va cuando empieza el relato
    const tn = K.fitBox(D.nombre, 900, 150, 60, 34, 1.04, 0.56), bn = K.div(K.CT, '', ABS + 'left:60px;top:1090px;width:900px');
    K.linea(bn, D.nombre, '', SERIF + 'font-size:' + tn + 'px;text-wrap:balance', 1.5, { salida: tD });
  }
  /* 2. el relato, sobre un panel oscuro: una escena por frase, con el año grande si lo trae */
  const PY = 700, PB = 1245;
  const panel = K.div(K.CT, '', ABS + 'left:40px;top:' + PY + 'px;width:1000px;height:' + (PB - PY) + 'px;border-radius:30px;background:linear-gradient(180deg,rgba(8,16,38,.74),rgba(8,16,38,.86));box-shadow:0 20px 60px rgba(0,0,0,.35)');
  K.aparece(panel, tD, { y: 40, d: 0.5 });
  B.forEach((b, i) => {
    const sal = i < B.length - 1 ? B[i + 1].t - 0.05 : null, tt = i === 0 ? tD + 0.15 : b.t;
    let y = PY + 34;
    if (b.anio) {
      const ta = K.fit(b.anio, 880, 190, 120, 0.6);
      const an = K.div(K.CT, '', ABS + 'left:72px;top:' + y + 'px;width:880px');
      K.linea(an, b.anio, '', 'font-weight:700;font-size:' + ta + 'px;line-height:1;letter-spacing:-.045em;color:' + PAPEL + ';font-variant-numeric:tabular-nums;text-shadow:0 6px 30px rgba(0,0,0,.4);white-space:nowrap', tt, { salida: sal });
      y += ta + 14;
      const raya = K.div(K.CT, '', ABS + 'left:80px;top:' + y + 'px;width:520px;height:8px;background:' + ROJO + ';transform-origin:left');
      K.TL.set(raya, { autoAlpha: 0 }, 0); K.TL.set(raya, { autoAlpha: 1 }, tt + 0.2);
      K.TL.fromTo(raya, { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power3.out' }, tt + 0.2);
      if (sal != null) K.TL.to(raya, { autoAlpha: 0, duration: 0.2 }, sal);
      y += 30;
    } else y += 6;
    const reg = PB - 26 - y;
    const tx = K.div(K.CT, '', ABS + 'left:80px;top:' + y + 'px;width:880px;font-weight:600;line-height:1.24;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.45);font-size:' + K.fitBox(b.texto, 880, reg, b.anio ? 54 : 62, 30, 1.24, 0.55) + 'px', '');
    tx.textContent = b.texto;
    K.aparece(tx, tt + (b.anio ? 0.25 : 0), { y: 30, d: 0.5, salida: sal });
  });
}
