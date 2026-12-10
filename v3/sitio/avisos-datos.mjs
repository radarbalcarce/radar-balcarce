// Lo que comparten el script scripts/cargar-aviso.mjs y la pestaña «Avisos» del panel (panel-avisos.mjs): los lugares, los planes y la revisión de un aviso.
// Ver docs/3-0/PUBLICIDAD.md y docs/propuestas/MANUAL-AVISOS-3-0.md.
export const LUGARES = ['fijo', 'postales', 'columna', 'pie', 'clima'];
export const PLANES = ['5000', '10000', '20000', '30000', '50000', 'libre'];
// Qué lugares incluye cada plan (PUBLICIDAD-PRIMER-COMERCIO.md § 2). Es una guía: un aviso "libre" puede llevar cualquiera.
export const LUGARES_DEL_PLAN = { 5000: ['pie'], 10000: ['pie', 'postales'], 20000: ['pie', 'postales', 'columna'], 30000: ['pie', 'postales', 'columna'], 50000: ['fijo', 'pie', 'postales', 'columna'] };

const FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const https = (u) => /^https:\/\/[^\s'"<>]+$/i.test(u);
const imagenOk = (u) => https(u) || /^\/[A-Za-z0-9][A-Za-z0-9/_.-]*$/.test(u);

export function idDe(comercio) {
  return String(comercio).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'aviso';
}

/** Valida un aviso y devuelve { aviso, errores }. */
export function validar(a) {
  const errores = [];
  if (!a || typeof a !== 'object') return { aviso: null, errores: ['El JSON tiene que ser un objeto.'] };
  const comercio = String(a.comercio ?? '').trim();
  if (!comercio) errores.push('Falta «comercio».');
  const id = String(a.id ?? '').trim() || idDe(comercio);
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(id)) errores.push('«id» sólo con minúsculas, números y guiones.');
  const texto = String(a.texto ?? '').trim();
  if (texto.length > 120) errores.push('«texto» de hasta 120 letras.');
  const imagen = String(a.imagen ?? '').trim();
  if (imagen && !imagenOk(imagen)) errores.push('«imagen» tiene que ser una dirección https o una ruta del sitio (/fotos-notas/…).');
  const enlace = String(a.enlace ?? '').trim();
  if (enlace && !https(enlace)) errores.push('«enlace» tiene que empezar con https://.');
  if (!imagen && !texto) errores.push('Hace falta «texto» o «imagen».');
  const plan = String(a.plan ?? 'libre').trim();
  if (!PLANES.includes(plan)) errores.push(`«plan» tiene que ser uno de: ${PLANES.join(', ')}.`);
  const lugares = Array.isArray(a.lugares) ? [...new Set(a.lugares.map(String))] : (plan in LUGARES_DEL_PLAN ? LUGARES_DEL_PLAN[plan] : []);
  if (!lugares.length) errores.push('Faltan «lugares» (fijo, postales, columna, pie, clima).');
  for (const l of lugares) if (!LUGARES.includes(l)) errores.push(`Lugar desconocido: «${l}».`);
  const desde = String(a.desde ?? '').trim();
  const hasta = String(a.hasta ?? '').trim();
  if (desde && !FECHA.test(desde)) errores.push('«desde» como AAAA-MM-DD.');
  if (hasta && !FECHA.test(hasta)) errores.push('«hasta» como AAAA-MM-DD.');
  if (desde && hasta && desde > hasta) errores.push('«desde» es posterior a «hasta».');
  return { aviso: { id, comercio, texto, imagen, enlace, plan, lugares, desde, hasta, activo: a.activo === 0 || a.activo === false ? 0 : 1 }, errores };
}
