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
/* Un lienzo (canvas) a pantalla completa que se redibuja según el segundo de la línea de tiempo: movimiento continuo y reproducible (al avanzar o retroceder el reloj siempre da lo mismo). `dibujar(ctx, t)`. */
function lienzo(K, cont, dibujar, est, dur, estaticoT) {
  const cv = document.createElement('canvas');
  cv.width = 1080; cv.height = 1920;
  cv.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px';
  cont.appendChild(cv);
  const g = cv.getContext('2d');
  dibujar(g, est ? (estaticoT || 0) : 0);
  if (!est) { const o = { t: 0 }; K.TL.to(o, { t: Math.max(dur, 8), duration: Math.max(dur, 8), ease: 'none', onUpdate: () => dibujar(g, o.t) }, 0); }
  return cv;
}
/* La bandera: una sola tela dibujada una vez (franjas y Sol de Mayo) que se pasa al lienzo en tiras de 2 px desplazadas en vertical por una onda suave: sin cortes, con sombreado sutil según la inclinación de la onda. */
function telaDeBandera() {
  const H = 2060, t = document.createElement('canvas');
  t.width = 1080; t.height = H;
  const g = t.getContext('2d');
  const CEL = '#74ACDF', BLA = '#F8FAFC';
  g.fillStyle = CEL; g.fillRect(0, 0, 1080, H);
  g.fillStyle = BLA; g.fillRect(0, 50 + 680, 1080, 680);
  // Sol de Mayo: 16 rayos rectos y 16 ondulados alternados, disco con anillo y rostro sereno (círculo liso), todo en oro
  const cx = 540, cy = 50 + 1020, R0 = 150, R1 = 330;
  g.save(); g.translate(cx, cy);
  g.fillStyle = '#F2B01E'; g.strokeStyle = '#F2B01E';
  for (let i = 0; i < 32; i++) {
    g.save(); g.rotate(i * Math.PI / 16);
    if (i % 2 === 0) { g.beginPath(); g.moveTo(-17, -R0 + 6); g.lineTo(0, -R1); g.lineTo(17, -R0 + 6); g.closePath(); g.fill(); }
    else {
      g.beginPath(); g.moveTo(-14, -R0 + 6);
      const L = R1 - 55 - R0;
      for (let s = 0; s <= 24; s++) { const u = s / 24; g.lineTo(-14 * (1 - u) + Math.sin(u * 9) * 9 * (1 - u * 0.4), -R0 - u * L); }
      g.lineTo(0, -R1 + 38);
      for (let s = 24; s >= 0; s--) { const u = s / 24; g.lineTo(14 * (1 - u) + Math.sin(u * 9) * 9 * (1 - u * 0.4), -R0 - u * L); }
      g.closePath(); g.fill();
    }
    g.restore();
  }
  g.beginPath(); g.arc(0, 0, R0 + 4, 0, Math.PI * 2); g.fillStyle = '#E39E10'; g.fill();
  g.beginPath(); g.arc(0, 0, R0 - 8, 0, Math.PI * 2); g.fillStyle = '#F6BE2C'; g.fill();
  const gr = g.createRadialGradient(-30, -34, 10, 0, 0, R0); gr.addColorStop(0, 'rgba(255,236,160,.85)'); gr.addColorStop(1, 'rgba(255,236,160,0)');
  g.beginPath(); g.arc(0, 0, R0 - 8, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
  g.restore();
  return t;
}
function bandera(K, c, est, dur) {
  const tela = telaDeBandera();
  K.div(c, '', ABS + 'inset:0;background:' + CELESTE);
  const dibuja = (g, t) => {
    g.clearRect(0, 0, 1080, 1920);
    const ph = t * 1.9, k = 0.0105;
    for (let x = 0; x < 1080; x += 2) {
      const env = 6 + 20 * (x / 1080);                                  // cerca del asta casi no se mueve; al borde libre, más
      const a = x * k - ph, off = Math.sin(a) * env + Math.sin(a * 0.55 + 1.3) * env * 0.35;
      g.drawImage(tela, x, 0, 2, 2060, x, off - 70, 2, 2060);
      const pend = Math.cos(a) * env * k;                               // inclinación de la onda: sombra o luz leve
      if (pend > 0) { g.fillStyle = 'rgba(8,40,90,' + Math.min(0.11, pend * 1.0).toFixed(3) + ')'; g.fillRect(x, 0, 2, 1920); }
      else { g.fillStyle = 'rgba(255,255,255,' + Math.min(0.08, -pend * 0.8).toFixed(3) + ')'; g.fillRect(x, 0, 2, 1920); }
    }
  };
  lienzo(K, c, dibuja, est, dur, 1.0);
}
/* Navidad (verde profundo y oro cálido) y fechas marianas (marfil, celeste empolvado y oro): un cielo de atardecer con una estrella grande y suave que titila, una guirnalda de luces cálidas desenfocadas que respiran y partículas doradas que suben despacio. */
const LUCES = {
  navidad: { cielo: 'linear-gradient(180deg,#06201A 0%,#0E3A2C 30%,#1B4D3A 52%,#5A5A2C 78%,#B78532 100%)', suelo: 'rgba(238,184,86,.55)', luces: ['#FFD27A', '#FFB25B', '#FFE7A8', '#F2A04E'], estrella: '#FFF3CC' },
  celestial: { cielo: 'linear-gradient(180deg,#27475E 0%,#527C97 32%,#A4BCC4 62%,#EAD9B4 100%)', suelo: 'rgba(255,238,196,.55)', luces: ['#FFF1C8', '#FFE29A', '#FFFFFF', '#F6D58A'], estrella: '#FFFFFF' },
};
function luz(K, c, est, dur, tipo) {
  const P = LUCES[tipo] || LUCES.navidad, r = K.rng(13);
  K.div(c, '', ABS + 'inset:0;background:' + P.cielo);
  K.div(c, '', ABS + 'left:-200px;top:1200px;width:1480px;height:900px;border-radius:50%;background:radial-gradient(closest-side,' + P.suelo + ',rgba(255,196,110,0))');
  const e = K.div(c, '', ABS + 'left:290px;top:60px;width:500px;height:500px');
  K.div(e, '', ABS + 'inset:0;border-radius:50%;background:radial-gradient(closest-side,rgba(255,244,205,.9),rgba(255,226,150,.34) 40%,rgba(255,226,150,0))');
  K.div(e, '', ABS + 'left:225px;top:20px;width:50px;height:460px;background:linear-gradient(180deg,rgba(255,250,225,0),' + P.estrella + ' 50%,rgba(255,250,225,0));clip-path:polygon(50% 0,62% 46%,100% 50%,62% 54%,50% 100%,38% 54%,0 50%,38% 46%)');
  K.div(e, '', ABS + 'left:20px;top:225px;width:460px;height:50px;background:linear-gradient(90deg,rgba(255,250,225,0),' + P.estrella + ' 50%,rgba(255,250,225,0));clip-path:polygon(0 50%,46% 38%,50% 0,54% 38%,100% 50%,54% 62%,50% 100%,46% 62%)');
  if (!est) K.TL.fromTo(e, { scale: 0.94, opacity: 0.85 }, { scale: 1.06, opacity: 1, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 2.2) + 1 }, 0);
  for (let i = 0; i < 46; i++) {
    const z = 2 + Math.round(r() * 4), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1070) + 'px;top:' + Math.round(r() * 900) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#FFF1C8;opacity:' + (0.35 + r() * 0.5).toFixed(2));
    if (!est) K.TL.to(p, { opacity: 0.1, duration: 0.9 + r() * 1.6, yoyo: true, repeat: Math.ceil(dur / 1.5) + 1, ease: 'sine.inOut' }, r() * 2);
  }
  for (let i = 0; i < 15; i++) { // guirnalda de luces cálidas
    const x = 20 + i * 72, u = (x - 540) / 540, y = 840 + 70 * (1 - u * u) - 40, z = 34 + Math.round(r() * 22), col = P.luces[i % 4];
    const l = K.div(c, '', ABS + 'left:' + (x - z) + 'px;top:' + Math.round(y - z) + 'px;width:' + z * 2 + 'px;height:' + z * 2 + 'px;border-radius:50%;background:radial-gradient(closest-side,' + col + ',' + col + '88 35%,rgba(255,200,120,0));filter:blur(2px);opacity:.9');
    if (!est) K.TL.to(l, { opacity: 0.45, scale: 0.8, duration: 1.1 + r() * 1.2, yoyo: true, repeat: Math.ceil(dur / 1.6) + 1, ease: 'sine.inOut' }, r() * 1.5);
  }
  for (let i = 0; i < 30; i++) {
    const z = 4 + Math.round(r() * 7), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1060) + 'px;top:' + Math.round(1000 + r() * 920) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#FFE29A;opacity:' + (0.3 + r() * 0.4).toFixed(2));
    if (!est) { const d = 9 + r() * 7; K.TL.fromTo(p, { y: 0 }, { y: -900 - r() * 500, opacity: 0, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d); }
  }
}
const navidad = (K, c, est, dur) => luz(K, c, est, dur, 'navidad');
const celestial = (K, c, est, dur) => luz(K, c, est, dur, 'celestial');
/* Viernes Santo: violetas profundos, un haz de luz tenue que baja desde arriba, una cruz fina de luz dorada a la derecha y polvo que flota. Recogido, sin dramatismo. */
function pasion(K, c, est, dur) {
  const r = K.rng(19);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(180deg,#140B27 0%,#2B1852 32%,#563A7C 62%,#9C7A9E 90%,#C9A58F 100%)');
  const haz = K.div(c, '', ABS + 'left:380px;top:-40px;width:760px;height:1500px;background:linear-gradient(180deg,rgba(255,228,190,.30),rgba(255,228,190,0) 80%);clip-path:polygon(38% 0,62% 0,100% 100%,0 100%)');
  if (!est) K.TL.fromTo(haz, { opacity: 0.55 }, { opacity: 1, duration: 3.6, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 3.6) + 1 }, 0);
  const cr = K.div(c, '', ABS + 'left:700px;top:40px;width:240px;height:320px');
  K.div(cr, '', ABS + 'inset:-80px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,226,170,.5),rgba(255,226,170,0))');
  K.div(cr, '', ABS + 'left:112px;top:0;width:14px;height:320px;border-radius:7px;background:linear-gradient(180deg,#FFF1CC,#E2BC72)');
  K.div(cr, '', ABS + 'left:30px;top:84px;width:178px;height:14px;border-radius:7px;background:linear-gradient(90deg,#E2BC72,#FFF1CC,#E2BC72)');
  if (!est) K.TL.fromTo(cr, { opacity: 0.8 }, { opacity: 1, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / 2.6) + 1 }, 0);
  K.div(c, '', ABS + 'left:-300px;top:1350px;width:1680px;height:700px;border-radius:50%;background:radial-gradient(closest-side,rgba(232,190,140,.45),rgba(232,190,140,0))');
  for (let i = 0; i < 34; i++) {
    const z = 3 + Math.round(r() * 6), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1070) + 'px;top:' + Math.round(r() * 1900) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#F3DFB8;opacity:' + (0.15 + r() * 0.3).toFixed(2));
    if (!est) K.TL.to(p, { y: -90 - r() * 120, opacity: 0.04, duration: 5 + r() * 4, yoyo: true, repeat: Math.ceil(dur / 6) + 1, ease: 'sine.inOut' }, r() * 3);
  }
}
/* Año nuevo: carbón verdoso (verde botella) con un resplandor de champán abajo y fuegos artificiales champán, plateados y dorados, dibujados partícula por partícula (explotan, se abren, caen con estela y se apagan), uno tras otro. */
function fiesta(K, c, est, dur) {
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(180deg,#09120F 0%,#0F241C 42%,#1A3A2B 72%,#3B3624 100%)');
  K.div(c, '', ABS + 'left:-250px;top:1200px;width:1580px;height:800px;border-radius:50%;background:radial-gradient(closest-side,rgba(236,205,140,.34),rgba(236,205,140,0))');
  const r = K.rng(41);
  for (let i = 0; i < 40; i++) K.div(c, '', ABS + 'left:' + Math.round(r() * 1070) + 'px;top:' + Math.round(r() * 1100) + 'px;width:3px;height:3px;border-radius:50%;background:#fff;opacity:' + (0.2 + r() * 0.4).toFixed(2));
  const COLORES = [[255, 226, 160], [236, 240, 242], [244, 190, 100], [255, 244, 214]];
  const NP = 54, CICLO = 3.4, VIDA = 2.6;
  const parts = [];
  for (let k = 0; k < NP; k++) parts.push({ a: (k / NP) * Math.PI * 2 + (k % 2) * 0.05, v: 250 + (k % 3) * 55 });
  const dibuja = (g, t) => {
    g.clearRect(0, 0, 1080, 1920);
    g.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const n0 = Math.floor((t - b * 1.15) / CICLO);
      for (let n = Math.max(0, n0 - 1); n <= n0 + 1; n++) {
        const ts = n * CICLO + b * 1.15, age = t - ts;
        if (age < 0 || age > VIDA) continue;
        const q = K.rng(b * 97 + n * 31 + 7), cx = 220 + q() * 640, cy = 140 + q() * 340, co = COLORES[Math.floor(q() * COLORES.length)];
        for (const p of parts) {
          for (let s = 0; s < 6; s++) {
            const a = Math.max(0, age - s * 0.045), e = 1 - Math.exp(-a * 2.6), d = p.v * e / 2.6 * 1.9;
            const x = cx + Math.cos(p.a) * d, y = cy + Math.sin(p.a) * d + 0.5 * 120 * a * a;
            const vida = 1 - age / VIDA, al = Math.max(0, vida) * (1 - s / 6) * (age < 0.15 ? age / 0.15 : 1);
            g.fillStyle = 'rgba(' + co[0] + ',' + co[1] + ',' + co[2] + ',' + (al * 0.9).toFixed(3) + ')';
            g.beginPath(); g.arc(x, y, 6.5 - s * 0.7, 0, Math.PI * 2); g.fill();
          }
        }
        if (age < 0.35) { g.fillStyle = 'rgba(' + co[0] + ',' + co[1] + ',' + co[2] + ',' + (0.5 * (1 - age / 0.35)).toFixed(3) + ')'; g.beginPath(); g.arc(cx, cy, 130 * (age / 0.35 + 0.3), 0, Math.PI * 2); g.fill(); }
      }
    }
    g.globalCompositeOperation = 'source-over';
  };
  lienzo(K, c, dibuja, est, dur, 1.6);
}
/* Carnaval: colores vivos pero elegantes (ciruela, frambuesa, coral y dorado) con serpentinas finas que caen balanceándose y luces desenfocadas. Sin confeti suelto. */
function carnaval(K, c, est, dur) {
  const r = K.rng(53);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(170deg,#2B0E3A 0%,#651C59 36%,#B3365F 68%,#E2874F 100%)');
  for (let i = 0; i < 9; i++) {
    const z = 120 + Math.round(r() * 260), col = ['255,200,110', '40,190,176', '255,130,100', '255,230,190'][i % 4];
    const b = K.div(c, '', ABS + 'left:' + Math.round(r() * 900) + 'px;top:' + Math.round(r() * 1700) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:radial-gradient(closest-side,rgba(' + col + ',.38),rgba(' + col + ',0))');
    if (!est) K.TL.to(b, { x: 60 - r() * 120, y: 40 - r() * 80, scale: 1.2, duration: 3 + r() * 3, yoyo: true, repeat: Math.ceil(dur / 4) + 1, ease: 'sine.inOut' }, r() * 2);
  }
  const col = ['#1FB5A8', '#F4BE4D', '#FF7B5A', '#FFE9C8', '#C63A78'];
  for (let i = 0; i < 18; i++) {
    const h = 200 + Math.round(r() * 260), d = 9 + r() * 6, s = K.div(c, '', ABS + 'left:' + Math.round(r() * 1060) + 'px;top:-' + (h + 40) + 'px;width:' + (7 + Math.round(r() * 5)) + 'px;height:' + h + 'px;border-radius:6px;background:linear-gradient(180deg,' + col[i % 5] + ',' + col[i % 5] + 'AA);opacity:.82');
    if (est) { s.style.top = Math.round(r() * 1700) + 'px'; s.style.transform = 'rotate(' + Math.round(-30 + r() * 60) + 'deg)'; }
    else K.TL.fromTo(s, { y: 0, rotation: -26 }, { y: 2300 + h, rotation: 26, x: 90 - r() * 180, duration: d, ease: 'sine.inOut', repeat: Math.ceil(dur / d) + 1 }, -r() * d);
  }
}
/* Día de la Memoria, Malvinas y veteranos: grises cálidos (piedra y humo), haces de luz tenue que cruzan en diagonal y polvo que flota. Sobrio. */
function memoria(K, c, est, dur) {
  const r = K.rng(3);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(175deg,#34302B 0%,#544C43 38%,#86796B 72%,#B6A998 100%)');
  [[-200, 0.10, 9], [260, 0.08, 12], [700, 0.07, 15]].forEach(([x, a, d], i) => {
    const h = K.div(c, '', ABS + 'left:' + x + 'px;top:-300px;width:300px;height:2500px;background:linear-gradient(90deg,rgba(255,246,228,0),rgba(255,246,228,' + a + '),rgba(255,246,228,0));transform:rotate(20deg)');
    if (!est) K.TL.fromTo(h, { x: -80 }, { x: 140, duration: d, ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(dur / d) + 1 }, i);
  });
  K.div(c, '', ABS + 'left:-200px;top:1300px;width:1480px;height:800px;border-radius:50%;background:radial-gradient(closest-side,rgba(232,220,198,.34),rgba(232,220,198,0))');
  for (let i = 0; i < 34; i++) {
    const z = 3 + Math.round(r() * 6), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1070) + 'px;top:' + Math.round(r() * 1900) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#F3EBDD;opacity:' + (0.15 + r() * 0.3).toFixed(2));
    if (!est) K.TL.to(p, { y: -120 - r() * 140, opacity: 0.04, duration: 6 + r() * 5, yoyo: true, repeat: Math.ceil(dur / 7) + 1, ease: 'sine.inOut' }, r() * 3);
  }
}
/* Día del Trabajador: ocres y terracota con dos engranajes enormes y tenues que giran despacio en sentidos opuestos y brasas que suben. */
function engranaje(K, c, x, y, S, giro, est, dur, a) {
  const g = K.div(c, '', ABS + 'left:' + (x - S / 2) + 'px;top:' + (y - S / 2) + 'px;width:' + S + 'px;height:' + S + 'px;opacity:' + a);
  const dientes = K.div(g, '', ABS + 'inset:0;border-radius:50%;background:repeating-conic-gradient(from 0deg,#FFE6C0 0deg 11deg,rgba(255,230,192,0) 11deg 22.5deg);-webkit-mask-image:radial-gradient(closest-side,rgba(0,0,0,0) 80%,#000 81%);mask-image:radial-gradient(closest-side,rgba(0,0,0,0) 80%,#000 81%)');
  K.div(g, '', ABS + 'inset:' + Math.round(S * 0.11) + 'px;border-radius:50%;border:' + Math.round(S * 0.09) + 'px solid #FFE6C0;box-sizing:border-box');
  K.div(g, '', ABS + 'inset:' + Math.round(S * 0.41) + 'px;border-radius:50%;background:#FFE6C0');
  if (!est) K.TL.to(g, { rotation: giro * 40, duration: Math.max(dur, 10), ease: 'none' }, 0);
  return dientes;
}
function trabajo(K, c, est, dur) {
  const r = K.rng(61);
  K.div(c, '', ABS + 'inset:0;background:linear-gradient(170deg,#2A170F 0%,#6A3720 36%,#B0663A 68%,#E6B56C 100%)');
  K.div(c, '', ABS + 'left:-250px;top:1250px;width:1580px;height:800px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,206,130,.40),rgba(255,206,130,0))');
  engranaje(K, c, 900, 300, 760, 1, est, dur, 0.14);
  engranaje(K, c, 120, 1180, 920, -1, est, dur, 0.11);
  for (let i = 0; i < 28; i++) {
    const z = 3 + Math.round(r() * 6), p = K.div(c, '', ABS + 'left:' + Math.round(r() * 1070) + 'px;top:' + Math.round(1000 + r() * 920) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%;background:#FFB45C;box-shadow:0 0 12px #FF9A3C;opacity:' + (0.4 + r() * 0.4).toFixed(2));
    if (!est) { const d = 8 + r() * 6; K.TL.fromTo(p, { y: 0, x: 0 }, { y: -900 - r() * 400, x: 50 - r() * 100, opacity: 0, duration: d, ease: 'none', repeat: Math.ceil(dur / d) + 1 }, -r() * d); }
  }
}
const ILUSTRACIONES = { rio, bandera, navidad, celestial, pasion, fiesta, carnaval, memoria, trabajo };
/* --------------------------------------------------------------- el fondo: imagen con Ken Burns o ilustración, más el velo que cuida el texto y un grano fino (nada de colores lisos) */
const GRANO = 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .6 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>') + '")';
/* alfas del velo de arriba a abajo (0, 22 %, 52 % y 100 % del alto); la bandera va más luminosa */
const VELOS = { imagen: [0.4, 0.06, 0.28, 0.84], bandera: [0.3, 0.1, 0.06, 0.76], def: [0.5, 0.06, 0.14, 0.7] };
function fondo(K, cont, D, est, dur) {
  const T = D.tema, v = T.velo;
  const base = K.div(cont, '', ABS + 'inset:0;overflow:hidden;background:rgb(' + v + ')');
  let al;
  if (D.imagen) {
    const f = D.imagen, esc = Math.max(1080 / f.w, 1920 / f.h), w = Math.round(f.w * esc), h = Math.round(f.h * esc);
    const cx = K.div(base, '', ABS + 'left:' + Math.round((1080 - w) / 2) + 'px;top:' + Math.round((1920 - h) / 2) + 'px;width:' + w + 'px;height:' + h + 'px;transform-origin:50% 30%');
    const im = new Image(); im.src = f.src; im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.9) contrast(1.04)';
    cx.appendChild(im);
    if (!est) K.TL.fromTo(cx, { scale: 1.04, x: 0, y: 0 }, { scale: 1.2, x: -26, y: -30, duration: Math.max(dur, 8), ease: 'none' }, 0);
    else cx.style.transform = 'scale(1.04)';
    al = VELOS.imagen;
  } else {
    (ILUSTRACIONES[D.ilustracion] || bandera)(K, base, est, dur);
    al = VELOS[D.ilustracion] || VELOS.def;
  }
  K.div(base, '', ABS + 'inset:0;background:linear-gradient(180deg,rgba(' + v + ',' + al[0] + ') 0%,rgba(' + v + ',' + al[1] + ') 22%,rgba(' + v + ',' + al[2] + ') 52%,rgba(' + v + ',' + al[3] + ') 100%)');
  K.div(base, '', ABS + 'inset:0;background-image:' + GRANO + ';background-size:240px 240px;opacity:.10;mix-blend-mode:overlay');
  return base;
}
/* La hoja del calendario como detalle: banda del color del feriado con el mes, el número de día (Inter), el día de la semana. `pasa`: segundo en que el número pasa del día anterior al de hoy. */
function hoja(K, parent, D, o) {
  const w = o.w, h = o.h, bh = Math.round(h * 0.2);
  const c = K.div(parent, '', ABS + 'left:' + o.x + 'px;top:' + o.y + 'px;width:' + w + 'px;height:' + h + 'px;border-radius:' + Math.round(w * 0.1) + 'px;overflow:hidden;background:' + PAPEL + ';box-shadow:0 22px 50px rgba(0,0,0,.5)');
  K.div(c, '', ABS + 'left:0;top:0;width:100%;height:' + bh + 'px;background:' + D.tema.acento + ';display:flex;align-items:center;justify-content:center;font-weight:700;font-size:' + Math.round(bh * 0.36) + 'px;letter-spacing:.16em;color:#fff', D.mes);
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
  const T = K.TAPA, D = S.datos, v = D.tema.velo;
  const bg = K.div(T, '', ABS + 'inset:0;overflow:hidden');
  fondo(K, bg, D, true, 0);
  K.div(T, '', ABS + 'left:60px;top:315px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + PAPEL + ';color:' + D.tema.acento + ';font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px;z-index:6', D.tapa.chip);
  hoja(K, T, D, { x: D.imagen ? 610 : 60, y: 440, w: 330, h: 360 }).style.zIndex = 6;
  K.div(T, '', ABS + 'left:0;top:880px;width:1080px;height:640px;z-index:5;background:linear-gradient(180deg,rgba(' + v + ',0),rgba(' + v + ',.78) 38%,rgba(' + v + ',.9))');
  const yN = D.imagen ? 960 : 1110, alto = 1500 - yN;
  const t = K.div(T, '', ABS + 'left:60px;top:' + yN + 'px;width:960px;z-index:6;font-family:SS4;font-weight:900;font-size:' + K.fitBox(D.nombre, 960, Math.min(alto, 420), 124, 54, 1.04, 0.56) + 'px;line-height:1.04;color:#fff;text-shadow:0 5px 26px rgba(0,0,0,.5);text-wrap:balance', '');
  t.textContent = D.nombre;
}
function escenas(K, S) {
  const D = S.datos, B = D.beats, tD = B[0].t - 0.05, T = D.tema, v = T.velo;
  const pl = K.div(K.PL, 'plano');
  fondo(K, pl, D, false, S.dur);
  /* siempre: la hoja (detalle) y el nombre al lado */
  const der = !!D.imagen; // con un retrato de fondo la hoja va a la derecha para no tapar la cara
  const h = hoja(K, K.CT, D, { x: der ? 680 : 60, y: 385, w: 250, h: 270, pasa: 0.55 });
  K.aparece(h, 0.05, { y: 0, from: { y: -300 }, d: 0.7, ease: 'back.out(1.3)' });
  if (!der) {
    const anN = 610, tamN = K.fitBox(D.nombre, anN, 270, 76, 40, 1.04, 0.56);
    const nb = K.div(K.CT, '', ABS + 'left:340px;top:385px;width:' + anN + 'px;height:270px;display:flex;align-items:center');
    const ln = K.linea(nb, D.nombre, '', SERIF + 'font-size:' + tamN + 'px;text-wrap:balance', 0.9, {});
    ln.style.width = anN + 'px';
  }
  /* 1. «Hoy es feriado», grande, sobre un resplandor oscuro del color del feriado, hasta que la voz empieza a contar */
  const brillo = K.div(K.CT, '', ABS + 'left:-40px;top:660px;width:1160px;height:560px;background:radial-gradient(ellipse at 36% 50%,rgba(' + v + ',.62),rgba(' + v + ',0) 70%)');
  K.aparece(brillo, 0.9, { y: 0, d: 0.5, salida: tD });
  const g1 = K.div(K.CT, '', ABS + 'left:60px;top:730px;width:960px');
  ['Hoy es', 'feriado'].forEach((l, i) => K.linea(g1, l, '', SERIF + 'font-size:168px;white-space:nowrap', 1.0 + i * 0.18, { salida: tD }));
  if (der) { // con un retrato de fondo el nombre no va arriba (taparía la cara): va abajo de «Hoy es feriado» y se va cuando empieza el relato
    const tn = K.fitBox(D.nombre, 900, 150, 60, 34, 1.04, 0.56), bn = K.div(K.CT, '', ABS + 'left:60px;top:1090px;width:900px');
    K.linea(bn, D.nombre, '', SERIF + 'font-size:' + tn + 'px;text-wrap:balance', 1.5, { salida: tD });
  }
  /* 2. el relato: una escena por frase, con su propio panel del alto justo del contenido, todo centrado */
  const PY = 700, PB = 1245, PAD = 34, X0 = 80, AN = 880;
  B.forEach((b, i) => {
    const sal = i < B.length - 1 ? B[i + 1].t - 0.05 : null, tt = i === 0 ? tD + 0.15 : b.t;
    const ta = b.anio ? K.fit(b.anio, AN, 190, 120, 0.6) : 0;
    const arriba = PY + PAD + (b.anio ? ta + 14 + 8 + 30 : 14);
    const reg = PB - PAD - arriba;
    const tam = K.fitBox(b.texto, AN, reg, b.anio ? 54 : 64, 30, 1.24, 0.55);
    const textoH = Math.ceil(K.lineasDe(b.texto, AN, tam, 0.55) * tam * 1.24) + 8;
    const alto = Math.min(PB - PY, arriba - PY + textoH + PAD);
    const panel = K.div(K.CT, '', ABS + 'left:40px;top:' + PY + 'px;width:1000px;height:' + alto + 'px;border-radius:30px;background:linear-gradient(180deg,' + T.panel[0] + ',' + T.panel[1] + ');box-shadow:0 20px 60px rgba(0,0,0,.35),inset 0 3px 0 ' + T.raya + 'AA,inset 0 0 0 1px rgba(255,255,255,.07)');
    K.aparece(panel, tt - 0.1, { y: 30, d: 0.45, salida: sal });
    let y = PY + PAD;
    if (b.anio) {
      const an = K.div(K.CT, '', ABS + 'left:' + X0 + 'px;top:' + y + 'px;width:' + AN + 'px;text-align:center');
      K.linea(an, b.anio, '', 'font-weight:700;font-size:' + ta + 'px;line-height:1;letter-spacing:-.045em;color:' + PAPEL + ';font-variant-numeric:tabular-nums;text-shadow:0 6px 30px rgba(0,0,0,.4);white-space:nowrap;text-align:center', tt, { salida: sal });
      y += ta + 14;
      const raya = K.div(K.CT, '', ABS + 'left:' + (540 - 130) + 'px;top:' + y + 'px;width:260px;height:6px;background:' + T.raya + ';transform-origin:center');
      K.TL.set(raya, { autoAlpha: 0 }, 0); K.TL.set(raya, { autoAlpha: 1 }, tt + 0.2);
      K.TL.fromTo(raya, { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power3.out' }, tt + 0.2);
      if (sal != null) K.TL.to(raya, { autoAlpha: 0, duration: 0.2 }, sal);
      y += 30;
    } else y += 14;
    const tx = K.div(K.CT, '', ABS + 'left:' + X0 + 'px;top:' + y + 'px;width:' + AN + 'px;text-align:center;font-weight:600;line-height:1.24;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.45);font-size:' + tam + 'px;text-wrap:balance', '');
    tx.textContent = b.texto;
    K.aparece(tx, tt + (b.anio ? 0.25 : 0), { y: 30, d: 0.5, salida: sal });
  });
}
