/* Plantilla «Opinión» del kit 3.0 (nota propia de Hernán Accomo con capturas y fotos de archivo propio; la arma `ensayo-opinion.mjs`; no la usa ninguna pieza de producción).
   Cada imagen va COMPLETA y con el mismo cuadro (1080 x 980, filas 0 a 980): las capturas y los gráficos van enteros sobre su propio fondo desenfocado y oscurecido (nada de costados negros); las fotos cubren.
   Debajo (filas 1005 a 1255) el cartel de la escena; los subtítulos van en 1264 a 1480 (los pone el kit). Zona segura: texto entre x = 60 y 940, nada importante debajo de la fila 1480.
   Lee SPEC.datos: { color, tapa: { titulo, foto }, escenas: [ { tipo: 'media' | 'grafico' | 'frase' | 'cierre', t0, t1, foto, modo, dir, h, cy, caps, cifras, marco, sello, ... } ], aviso, tCierre }. */
const TINTA = '#14161A', PAPEL = '#FAF8F3', ROJO = '#C7381C';
const SERIF = 'font-family:SS4;font-weight:900;';
const CLIPS = [['inset(0 100% 0 0)', 'inset(0 0% 0 0)'], ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'], ['inset(0 0 0 100%)', 'inset(0 0 0 0%)'], ['inset(0 0 100% 0)', 'inset(0 0 0% 0)']];

function tapa(K, S) {
  const T = K.TAPA, D = S.datos, f = D.tapa.foto;
  K.div(T, '', 'position:absolute;inset:0;background:#14161A');
  const s = Math.max(1080 / f.w, 940 / f.h), iw = f.w * s, ih = f.h * s;
  const caja = K.div(T, '', 'position:absolute;left:0;top:240px;width:1080px;height:940px;overflow:hidden');
  const im = new Image(); im.src = f.src;
  im.style.cssText = 'position:absolute;max-width:none;left:' + ((1080 - iw) / 2) + 'px;top:0px;width:' + iw + 'px;height:' + ih + 'px';
  caja.appendChild(im);
  K.div(T, '', 'position:absolute;left:60px;top:315px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + D.color + ';color:#fff;font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px', 'Balcarce');
  K.div(T, '', 'position:absolute;left:60px;top:1208px;width:120px;height:8px;background:' + ROJO);
  const tam = K.fitBox(D.tapa.titulo, 960, 290, 116, 60, 1.04, 0.56);
  const t = K.div(T, '', 'position:absolute;left:60px;top:1236px;width:960px;' + SERIF + 'font-size:' + tam + 'px;line-height:1.04;color:#FAF8F3;text-wrap:balance', '');
  t.textContent = D.tapa.titulo;
}

/* un plano de escena: opaco, entra con una cortina y se queda hasta que el siguiente (más alto) lo tapa */
function planoDeEscena(K, t0, z) {
  const pl = K.div(K.PL, 'plano', 'background:#14161A;z-index:' + z);
  if (t0 > 0) {
    K.TL.set(pl, { autoAlpha: 0 }, 0); K.TL.set(pl, { autoAlpha: 1 }, t0);
    K.TL.fromTo(pl, { clipPath: CLIPS[z % 4][0] }, { clipPath: CLIPS[z % 4][1], duration: 0.45, ease: 'power3.inOut' }, t0);
  }
  return pl;
}

/* la imagen en el cuadro de 1080 x 980: 'cover' llena el cuadro (fotos); 'contain' la muestra entera (capturas y perfiles) dentro de las filas cy - h/2 .. cy + h/2, sobre su propia copia desenfocada y oscura. Zoom lento 1,00 a 1,06 (nunca se corta). */
function imagen(K, pl, o) {
  const f = o.foto, dir = o.dir || 1, hmax = o.h || 790, cy = o.cy || 565;
  const reg = K.div(pl, '', 'position:absolute;left:0;top:0;width:1080px;height:980px;overflow:hidden;background:#14161A');
  let iw, ih, left, top;
  if (o.modo === 'cover') {
    const s = Math.max(1080 / f.w, 980 / f.h); iw = f.w * s; ih = f.h * s; left = (1080 - iw) / 2; top = -(ih - 980) * 0.08;
  } else {
    const bd = new Image(); bd.src = f.src;
    bd.style.cssText = 'position:absolute;max-width:none;left:-140px;top:-140px;width:1360px;height:1260px;object-fit:cover;filter:blur(36px) brightness(.55) saturate(1.1)';
    reg.appendChild(bd);
    const s = Math.min(1080 / f.w, hmax / f.h) / 1.06; iw = f.w * s; ih = f.h * s; left = (1080 - iw) / 2; top = cy - ih / 2;
  }
  const wrap = K.div(reg, '', 'position:absolute;left:0;top:0;width:1080px;height:980px;transform-origin:' + (o.modo === 'cover' ? (540 + dir * 70) + 'px 0px' : '540px ' + cy + 'px'));
  const caja = K.div(wrap, '', 'position:absolute;left:' + left + 'px;top:' + top + 'px;width:' + iw + 'px;height:' + ih + 'px' + (o.modo === 'cover' ? '' : ';box-shadow:0 14px 50px rgba(0,0,0,.55)'));
  const im = new Image(); im.src = f.src;
  im.style.cssText = 'position:absolute;max-width:none;left:0;top:0;width:100%;height:100%;filter:' + (o.filtro || 'none');
  caja.appendChild(im);
  K.TL.fromTo(wrap, { scale: 1 }, { scale: 1.06, duration: (o.t1 - o.t0) + 0.5, ease: 'sine.inOut' }, o.t0);
  return { reg, caja };
}

/* carteles de la escena en las filas 1005 a 1255; cada uno reemplaza al anterior */
function carteles(K, pl, caps, fin) {
  caps.forEach((c, i) => {
    const tam = K.fitBox(c.txt, 960, 240, 68, 38, 1.08, 0.6);
    const b = K.div(pl, '', 'position:absolute;left:60px;top:1005px;width:960px');
    K.linea(b, c.txt, '', 'font-family:SS4;font-weight:900;font-size:' + tam + 'px;line-height:1.08;color:#fff;text-wrap:balance', c.t, { d: 0.6, salida: i < caps.length - 1 ? caps[i + 1].t - 0.05 : fin });
  });
}

function escenas(K, S) {
  const D = S.datos, TL = K.TL, FIN = S.dur - 1.5;
  D.escenas.forEach((e, i) => {
    const z = i + 2, t1 = e.t1 == null ? FIN : e.t1;
    if (e.tipo === 'grafico') {
      const pl = planoDeEscena(K, e.t0, z);
      imagen(K, pl, { foto: e.foto, modo: 'cover', t0: e.t0, t1, dir: -1, filtro: 'blur(10px) brightness(.4)' });
      RadarDatos.grafico(K, Object.assign({}, e.G, { color: D.color, t0: e.t0, t1: t1 }));
      return;
    }
    const pl = planoDeEscena(K, e.t0, z);
    if (e.tipo === 'frase') {
      imagen(K, pl, { foto: e.foto, modo: 'cover', t0: e.t0, t1, dir: e.dir, filtro: 'blur(7px) brightness(.42)' });
      const a = K.div(pl, '', 'position:absolute;left:60px;top:340px;width:900px');
      K.linea(a, e.lineas[0].txt, '', 'font-family:SS4;font-weight:900;font-size:100px;line-height:1.06;color:#FAF8F3;text-wrap:balance;text-shadow:0 4px 24px rgba(0,0,0,.6)', e.lineas[0].t, { d: 0.6 });
      const b = K.div(pl, '', 'position:absolute;left:60px;top:640px;width:900px');
      const bb = K.div(b, '', 'display:inline-block;padding:6px 30px 18px;border-radius:18px;background:' + PAPEL + ';color:' + ROJO + ';' + SERIF + 'font-size:104px;line-height:1.05;transform:rotate(-1.5deg)', e.lineas[1].txt);
      K.aparece(bb, e.lineas[1].t, { y: 30, s: 0.7, d: 0.5, ease: 'back.out(2)' });
      return;
    }
    const I = imagen(K, pl, { foto: e.foto, modo: e.modo, t0: e.t0, t1, dir: e.dir, h: e.h, cy: e.cy, filtro: e.filtro });
    if (e.caps) carteles(K, pl, e.caps, null);
    if (e.cifras) {
      const c = e.cifras;
      const c1 = K.div(pl, '', 'position:absolute;left:60px;top:1000px;width:960px;white-space:nowrap');
      c1.innerHTML = '<span style="' + SERIF + 'font-size:128px;line-height:1.15;color:#fff">' + c.a.num + '</span><span style="font-weight:700;font-size:52px;margin-left:20px;color:#FAF8F3">' + c.a.unidad + '</span>';
      K.aparece(c1, c.a.t, { y: 30, d: 0.5, salida: c.b.t - 0.05 });
      const c2 = K.div(pl, '', 'position:absolute;left:60px;top:1000px;width:960px;white-space:nowrap');
      const n = K.div(c2, '', 'display:inline-block;' + SERIF + 'font-size:140px;line-height:1.1;color:#fff;font-variant-numeric:tabular-nums', '0');
      K.div(c2, '', 'display:inline-block;font-weight:700;font-size:50px;margin-left:20px;color:#FAF8F3', c.b.unidad);
      K.div(c2, '', 'position:absolute;left:0;top:156px;font-weight:600;font-size:40px;line-height:1.2;color:rgba(255,255,255,.88)', c.b.sub);
      K.aparece(c2, c.b.t, { y: 30, d: 0.5 });
      K.contar(n, 0, c.b.n, c.b.t, 1.6, { dec: 1 });
      if (e.marco) { /* un recuadro sobre el dato, dentro de la propia imagen (en % de la imagen) para que siga su zoom */
        const m = e.marco, mk = K.div(I.caja, '', 'position:absolute;left:' + m.x + '%;top:' + m.y + '%;width:' + m.w + '%;height:' + m.h + '%;border:6px solid ' + ROJO + ';border-radius:12px;box-shadow:0 0 0 3px rgba(255,255,255,.7)');
        K.aparece(mk, m.t, { y: 0, s: 1.6, d: 0.4, ease: 'power3.out' });
      }
    }
    if (e.sello) {
      const sl = e.sello, box = K.div(pl, '', 'position:absolute;left:150px;top:640px;width:780px;padding:22px 20px 26px;background:' + PAPEL + ';border:10px solid ' + ROJO + ';border-radius:14px;text-align:center;transform:rotate(-4deg);box-shadow:0 18px 50px rgba(0,0,0,.5)');
      TL.set(box, { autoAlpha: 0 }, 0); TL.set(box, { autoAlpha: 1 }, sl.lineas[0].t);
      sl.lineas.forEach((l) => {
        const d = K.div(box, '', 'font-family:SS4;font-weight:900;font-size:62px;line-height:1.12;color:' + ROJO + ';text-transform:uppercase;white-space:nowrap', l.txt);
        K.aparece(d, l.t, { y: 0, s: 1.5, d: 0.28, ease: 'power4.out' });
      });
    }
    if (e.tipo === 'cierre') {
      const c = e.cartel;
      const vel = K.div(pl, '', 'position:absolute;left:0;top:0;width:1080px;height:980px;background:rgba(14,16,20,.62)');
      TL.set(vel, { autoAlpha: 0 }, 0); TL.fromTo(vel, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, c.t);
      const card = K.div(pl, '', 'position:absolute;left:60px;top:300px;width:880px;padding:46px 52px 52px;background:' + PAPEL + ';border-radius:22px;box-shadow:0 22px 70px rgba(0,0,0,.5);border-top:14px solid ' + D.color);
      K.div(card, '', 'font-weight:700;font-size:30px;letter-spacing:.16em;text-transform:uppercase;color:' + ROJO + ';white-space:nowrap', 'Seguilo en Instagram');
      K.div(card, '', 'font-family:SS4;font-weight:900;font-size:122px;line-height:1.1;letter-spacing:-.02em;color:' + TINTA + ';margin:14px 0 6px;white-space:nowrap', '@levain.bce');
      K.div(card, '', 'width:140px;height:6px;background:' + ROJO + ';margin:6px 0 24px');
      K.div(card, '', 'font-weight:700;font-size:48px;line-height:1.2;color:' + TINTA, 'Comprale. Es la mejor respuesta al clickbait.');
      K.aparece(card, c.t + 0.1, { y: 60, d: 0.6, ease: 'power4.out' });
    }
  });
  /* aviso obligatorio de la voz: discreto, entre los subtítulos (hasta 1480) y la franja de las redes (desde 1540); se pasa a tinta cuando entra el cierre de papel */
  const av = !D.aviso ? null : K.div(K.ROOT, '', 'position:absolute;left:60px;top:1496px;width:880px;text-align:center;font-weight:600;font-size:26px;line-height:32px;color:rgba(255,255,255,.85);z-index:55;text-shadow:0 2px 8px rgba(0,0,0,.7)', D.aviso);
  if (av) TL.set(av, { color: TINTA, textShadow: 'none' }, FIN + 0.45);
}
