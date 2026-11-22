// Adaptador de la plantilla «aniversario» del kit 3.0 (21/11/2026): arma la pieza (datos de la plantilla, fotos, subtítulos) para un aniversario cualquiera, sin red y sin voz.
// Lo usa `ensayo-museo.mjs` (los 40 años del Museo Fangio). La plantilla es `plantillas/aniversario.js` y la dibuja `armar.mjs` + HyperFrames, igual que las demás.
//
//   adaptarAniversario(cfg, { palabras? })  →  pieza lista para `escribirProyecto` (plantilla 'aniversario')
//   cfg: { id, guion, numero, unidad, titulo, rotulo, colores?: { fondo, oro, oroClaro },
//          escenas: [{ abre: 'palabra del guion donde arranca', foto: { archivo, credito? }, cifra: { n, dec?, suf?, pre?, que, fijo? }, linea?, chips?: [..], chipsDesde?: 'palabra', fecha?, fechaDesde?: 'palabra' }] }
// Paleta por defecto: verde botella profundo, champagne y oro (nada de azul ni de rojo sólido). Los créditos de las fotos NO van en el video: se devuelven en `creditos` para el texto del posteo.
import fs from 'node:fs';
import { agruparEnCarteles, buscarMarcas, duracionDelKit, palabrasDeLaVoz, palabrasEstimadas, tiempoDe } from './tiempos.mjs';
import { CIERRE_SEGUNDOS, COLA_SEGUNDOS, SUBS_TOP } from './variables.mjs';

export const PALETA_ANIVERSARIO = Object.freeze({ fondo: '#0F231B', oro: '#C9A24D', oroClaro: '#EBD9A8' });

/** Ancho y alto de un JPG o PNG (lee la cabecera; sin dependencias). */
export function medirImagen(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { ancho: bytes.readUInt32BE(16), alto: bytes.readUInt32BE(20), ext: 'png' };
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) { i += 1; continue; }
    const m = bytes[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { alto: bytes.readUInt16BE(i + 5), ancho: bytes.readUInt16BE(i + 7), ext: 'jpg' };
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  throw new Error('no se pudo medir la imagen');
}

export function adaptarAniversario(cfg, { palabras = null } = {}) {
  const col = { ...PALETA_ANIVERSARIO, ...(cfg.colores ?? {}) };
  const reales = palabrasDeLaVoz(palabras);
  const usarVoz = reales.length >= Math.max(3, Math.floor(cfg.guion.split(/\s+/).filter(Boolean).length * 0.6));
  const P = agruparEnCarteles(usarVoz ? reales : palabrasEstimadas(cfg.guion));
  const fotos = [];
  const fotoDe = (f) => {
    if (!f?.archivo) return null;
    const bytes = fs.readFileSync(f.archivo);
    const m = medirImagen(bytes);
    const datos = `data:image/${m.ext === 'png' ? 'png' : 'jpeg'};base64,${bytes.toString('base64')}`;
    let x = fotos.find((o) => o.archivo === f.archivo);
    if (!x) { x = { clave: `f${fotos.length}`, ext: m.ext, datos, ancho: m.ancho, alto: m.alto, credito: f.credito ?? '', archivo: f.archivo }; fotos.push(x); }
    return { src: `fotos/${x.clave}.${x.ext}`, w: x.ancho, h: x.alto };
  };
  const avisos = [];
  const idx = buscarMarcas(P, cfg.escenas.map((e, i) => (i === 0 ? () => true : e.abre)));
  const inicios = idx.map((k, i) => { if (i > 0 && k < 0) avisos.push(`la voz no dice «${cfg.escenas[i].abre}»: la escena ${i + 1} no tiene dónde arrancar`); return i === 0 ? 0 : tiempoDe(P, k, 0); });
  const marca = (patron, desde) => { if (!patron) return null; const [k] = buscarMarcas(P, [patron], { desde }); return k >= 0 ? tiempoDe(P, k, 0, 0.05) : null; };
  const escenas = cfg.escenas.map((e, i) => {
    const desde = Math.max(0, idx[i]);
    return { t: inicios[i], foto: fotoDe(e.foto), cifra: e.cifra, linea: e.linea, chips: e.chips, pasoChips: e.pasoChips, fecha: e.fecha, tFecha: marca(e.fechaDesde, desde), tChips: marca(e.chipsDesde, desde) };
  });
  for (let i = 1; i < escenas.length; i += 1) if (escenas[i].t <= escenas[i - 1].t + 1.5) avisos.push(`la escena ${i + 1} arranca a menos de 1,5 s de la anterior (${escenas[i].t} s)`);
  for (const f of fotos) if (!f.credito) avisos.push(`la foto ${f.clave} no trae crédito`);
  if (!usarVoz) avisos.push('subtítulos con tiempos estimados (sin voz alineada)');
  const datos = { numero: String(cfg.numero), unidad: cfg.unidad, titulo: cfg.titulo, rotulo: cfg.rotulo, ...col, fotoTapa: escenas[0].foto, escenas };
  return {
    id: cfg.id, plantilla: 'aniversario', kit: 'k1', guion: cfg.guion, datos, fotos: fotos.map(({ archivo, ...f }) => f), fondo: null, subsTop: SUBS_TOP,
    scrim: 'linear-gradient(180deg,rgba(8,10,14,.35) 0%,rgba(8,10,14,0) 16%)',
    hl: { bg: col.oro, fg: '#14161A' }, subs: { fg: '#FAF8F3' }, rotulo: { txt: cfg.rotulo, bg: col.oro, fg: '#14161A', top: 91 },
    marcaTapa: true, marcaClara: false, palabras: P, estimado: !usarVoz, dur: duracionDelKit(P, { cola: COLA_SEGUNDOS, cierre: CIERRE_SEGUNDOS }), avisos,
    creditos: [...new Set(fotos.map((f) => f.credito).filter(Boolean))],
  };
}
