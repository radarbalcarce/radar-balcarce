// El texto del parte diario de las redes para el informe de las 8 (parte.mjs arma los datos). Puro y sin dependencias: lo importa la vigilancia.

const MOTIVOS = { 'sin-datos': 'sin datos', 'sin-cupo': 'sin cupo de voz', error: 'error', 'no-se-intento': 'ni se intentó', 'en-curso': 'quedó a medio armar', lista: 'armada pero no publicada' };

/**
 * Las líneas para el informe de las 8. `anterior` (el parte del día antes, opcional) marca lo que falló dos días seguidos.
 */
export function lineasDelParte(parte, anterior = null) {
  if (!parte) return ['📱 Redes de ayer: no pude leer el parte de radar-redes.'];
  const [, m, d] = parte.dia.split('-');
  const salieron = parte.fijas.filter((p) => p.salio);
  const faltaron = parte.fijas.filter((p) => !p.salio);
  const lineas = [`📱 Redes de ayer (${Number(d)}/${Number(m)}): salieron ${salieron.length} de ${parte.fijas.length} piezas fijas.`];
  const fallaAntes = new Set((anterior?.fijas ?? []).filter((p) => !p.salio).map((p) => p.id));
  for (const p of faltaron) {
    const seguido = fallaAntes.has(p.id) ? ' — dos días seguidos, hay que mirarlo' : '';
    lineas.push(`· No salió ${p.nombre} (${p.hora}): ${MOTIVOS[p.estado] ?? p.estado}${p.motivo ? `, «${String(p.motivo).slice(0, 90)}»` : ''}${seguido}.`);
  }
  const extrasOk = parte.extras.filter((e) => e.estado === 'publicada').length;
  if (extrasOk) lineas.push(`Además salieron ${extrasOk} ${extrasOk === 1 ? 'pieza extra' : 'piezas extra'} (reels de notas, avisos o feriado).`);
  for (const p of parte.programadas) {
    const que = [p.nota_id && `nota ${p.nota_id}`, p.pieza && `reel ${p.pieza}`].filter(Boolean).join(' + ');
    lineas.push(`· Programada ${que}: ${p.estado === 'hecha' ? 'salió' : p.estado}.`);
  }
  const redes = Object.entries(parte.posteos);
  if (redes.length) lineas.push(`Posteos: ${redes.map(([r, n]) => `${r} ${n.ok}${n.error ? ` (${n.error} con error)` : ''}`).join(', ')}.`);
  return lineas;
}
