/* Plantilla de «Aniversario» del kit 3.0 (21/11/2026, primera: los 40 años del Museo Fangio). Estilo conmemorativo reutilizable: verde botella profundo con champagne y oro (nada de azul ni de rojo sólido),
   fotos reales de borde a borde con zoom lento (K.foto, 980 px de alto, pegadas arriba) y, debajo, la CIFRA grande en oro que cuenta hasta su valor, qué es y una línea chica (chips de años o aclaración).
   Todo entre las filas 980 y 1255 y dentro de x = 60..940 (los subtítulos siguen en 1264-1480, nada va debajo de la 1670). Ningún crédito dentro del video (va en el texto del posteo).
   Parametrizable con SPEC.datos (lo arma aniversario.mjs):
     numero  texto del número grande de la tapa («40»);  unidad  («AÑOS»);  titulo  («Museo Fangio»);  rotulo  (chip de la tapa);  fondo / oro / oroClaro / tinta (colores);
     fotoTapa  la foto de la tapa y de la primera escena;
     escenas  [{ t, foto, cifra: { n, dec, suf, pre, que }, linea: «texto chico» | chips: ['1951', …] , fecha: «22 · 11 · 1986» }]  (t = segundo en que arranca, creciente; la primera escena empieza en 0). */
const ORO = '#C9A24D', CHAMPAGNE = '#EBD9A8', FONDO = '#0F231B';
const GRADIENTE = (a, b) => 'background:linear-gradient(180deg,' + a + ' 0%,' + b + ' 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent';
const planoDe = (f, o) => Object.assign({ src: f ? f.src : null, w: f ? f.w : 1080, h: f ? f.h : 1920, relleno: f ? f.relleno : null, panel: FONDO }, o);
const FOTO = 980;
function tapa(K, S) {
  const T = K.TAPA, D = S.datos, oro = D.oro || ORO, cham = D.oroClaro || CHAMPAGNE, fondo = D.fondo || FONDO;
  K.div(T, '', 'position:absolute;inset:0;background:' + fondo);
  const PT = K.fotoEstatica(T, planoDe(D.fotoTapa, { off: 240, maxH: 760, minH: 700, fijoEscena: FOTO, panel: fondo })).PTt;
  K.div(T, '', 'position:absolute;left:0;top:' + (PT - 6) + 'px;width:1080px;height:6px;background:' + oro);
  K.div(T, '', 'position:absolute;left:60px;top:91px;height:58px;padding:0 24px;display:flex;align-items:center;background:' + oro + ';color:#14161A;font-weight:700;font-size:28px;letter-spacing:.16em;text-transform:uppercase;border-radius:4px;white-space:nowrap', D.rotulo);
  const tam = K.fit(D.numero, 520, 420, 220, 0.62), y = PT + 4;
  K.div(T, '', 'position:absolute;left:52px;top:' + y + 'px;font-family:SS4;font-weight:900;font-size:' + tam + 'px;line-height:1;letter-spacing:-.04em;white-space:nowrap;font-variant-numeric:lining-nums tabular-nums;font-feature-settings:"lnum" 1,"tnum" 1;' + GRADIENTE(cham, oro), D.numero);
  const xs = 60 + Math.round(String(D.numero).length * tam * 0.6) + 24;
  K.div(T, '', 'position:absolute;left:' + xs + 'px;top:' + (y + Math.round(tam * 0.28)) + 'px;font-weight:700;font-size:64px;line-height:1.05;letter-spacing:.06em;text-transform:uppercase;color:' + cham + ';white-space:nowrap', D.unidad);
  K.div(T, '', 'position:absolute;left:' + xs + 'px;top:' + (y + Math.round(tam * 0.28) + 76) + 'px;font-family:SS4;font-weight:900;font-size:' + K.fit(D.titulo, 1020 - xs, 70, 38, 0.56) + 'px;line-height:1.05;color:#FAF8F3;white-space:nowrap', D.titulo);
}
function escenas(K, S) {
  const D = S.datos, TL = K.TL, FIN = S.dur - 1.5, E = D.escenas, oro = D.oro || ORO, cham = D.oroClaro || CHAMPAGNE, fondo = D.fondo || FONDO;
  const inicios = E.map((e, i) => (i === 0 ? 0 : Math.max(e.t, 0)));
  const fines = E.map((e, i) => (i + 1 < E.length ? inicios[i + 1] : FIN));
  E.forEach((e, i) => {
    const t0 = inicios[i], t1 = fines[i], ultimo = i === E.length - 1, sale = ultimo ? null : t1 - 0.05;
    K.foto(planoDe(e.foto, Object.assign({ t0, t1, panel: fondo, regla: oro, z: 1 + i, fijo: FOTO, filtro: 'brightness(.96) saturate(.92) sepia(.08)' }, i === 0 ? {} : { entrada: 'fundido', de: 0.6, dir: i % 2 ? -1 : 1 })));
    /* la regla de oro baja en cada escena junto con su foto; sobre ella, nada. Debajo: la cifra, lo que es y la línea chica */
    const c = e.cifra, y0 = FOTO + 22;
    const caja = K.div(K.CT, '', 'position:absolute;left:0;top:' + y0 + 'px;width:1080px;height:250px;z-index:' + (30 + i));
    const num = (c.pre || '') + String(c.n) + (c.suf || '');
    const tam = 184;
    const n = K.div(caja, '', 'position:absolute;left:52px;top:0;font-family:SS4;font-weight:900;font-size:' + tam + 'px;line-height:1;letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:lining-nums tabular-nums;font-feature-settings:"lnum" 1,"tnum" 1;' + GRADIENTE(cham, oro), num);
    const ancho = Math.round(num.length * tam * 0.58) + 28;
    const q = K.div(caja, '', 'position:absolute;left:' + (60 + ancho) + 'px;top:34px;width:' + (940 - 60 - ancho) + 'px;font-weight:700;font-size:' + K.fitBox(c.que, 940 - 60 - ancho, 130, 54, 30, 1.08, 0.58) + 'px;line-height:1.08;letter-spacing:.02em;text-transform:uppercase;color:' + cham, '');
    q.textContent = c.que;
    TL.set(caja, { autoAlpha: 0 }, 0); TL.set(caja, { autoAlpha: 1 }, t0 + 0.15);
    TL.fromTo(n, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }, t0 + 0.15);
    if (c.n !== undefined && !c.fijo) {
      const p = { v: 0 }, dec = c.dec || 0;
      TL.fromTo(p, { v: 0 }, { v: c.n, duration: 1.4, ease: 'power3.out', onUpdate() { n.textContent = (c.pre || '') + (dec ? p.v.toFixed(dec).replace('.', ',') : String(Math.round(p.v))) + (c.suf || ''); } }, t0 + 0.25);
    }
    K.aparece(q, t0 + 0.45, { y: 18, d: 0.45 });
    /* línea chica (y = 188 dentro de la caja → fila ~1190): chips de años (aparecen de a uno) o un texto */
    if (e.chips) {
      const fila = K.div(caja, '', 'position:absolute;left:60px;top:196px;width:880px;height:46px;display:flex;gap:12px;white-space:nowrap');
      e.chips.forEach((ch, k) => {
        const chip = K.div(fila, '', 'height:44px;padding:0 16px;display:flex;align-items:center;border:2px solid ' + oro + ';border-radius:22px;font-weight:700;font-size:28px;letter-spacing:.04em;color:' + cham + ';font-variant-numeric:tabular-nums', ch);
        K.aparece(chip, (e.tChips != null ? e.tChips : t0 + 1.0) + k * (e.pasoChips || 0.5), { y: 14, d: 0.35 });
      });
    } else if (e.linea) {
      const l = K.div(caja, '', 'position:absolute;left:60px;top:196px;width:880px;font-weight:600;font-size:' + K.fit(e.linea, 880, 40, 22, 0.52) + 'px;line-height:1.1;color:rgba(250,248,243,.9);white-space:nowrap', '');
      l.textContent = e.linea; K.aparece(l, t0 + 1.0, { y: 14, d: 0.4 });
    }
    if (e.fecha) { /* una fecha sobre la foto, abajo a la izquierda (arriba de la regla): sólo la primera escena */
      const f = K.div(K.CT, '', 'position:absolute;left:60px;top:' + (FOTO - 96) + 'px;height:56px;padding:0 22px;display:flex;align-items:center;background:rgba(15,35,27,.86);border-left:6px solid ' + oro + ';font-weight:700;font-size:30px;letter-spacing:.12em;color:' + cham + ';white-space:nowrap;z-index:' + (30 + i), e.fecha);
      K.aparece(f, e.tFecha != null ? e.tFecha : t0 + 2.5, { y: 20, d: 0.45, salida: sale });
    }
    if (sale !== null) TL.set(caja, { autoAlpha: 0 }, sale + 0.02);
  });
}
