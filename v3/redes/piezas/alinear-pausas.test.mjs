// Caso real del 3/12/2026 (voz de la nota 2 de Lobo de Ruta, 34,2 s): los subtítulos salieron hasta 3 s atrasados.
// Las pausas son las que midió ffmpeg (silencedetect) en el mp3 y los tiempos «reales» son los que midió Whisper (retimar.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import { repartir, asignarPausas, clausulas, silabas, unirPausas } from '../../../reels/tiempos.mjs';

const GUION = 'Lobo de Ruta recorre los pueblos y ciudades de la provincia de Buenos Aires, y en sus últimos viajes pasó por Balcarce. Recorrió el centro, la sierra La Barrosa, el cerro El Triunfo, el autódromo, Los Pinos y el Geoparque Pun Antü. Se sorprendió con la belleza de la ciudad, de día y de noche, y la pone a la altura de Tandil y Sierra de la Ventana. Y lo que más le gustó fue la gente: cuando supieron que no había conseguido hospedaje, muchos vecinos se ofrecieron a ayudarlo para la próxima visita. La entrevista completa, en Radar Balcarce punto com.';
const PAUSAS = '3.84675-4.387 6.475917-7.06 8.296583-8.737542 11.351958-11.761542 13.563417-13.984333 15.305083-16.029917 19.53275-19.825125 22.312792-22.997542 24.436583-24.845583 27.143167-27.391167 30.149167-30.78225 31.73975-32.172'
  .split(' ').map((s) => { const [desde, hasta] = s.split('-').map(Number); return { desde, hasta }; });
const REAL = { Triunfo: 10.7, autódromo: 11.8, Geoparque: 14.2, Antü: 15.0, Se: 16.0, Ventana: 21.9, Y: 22.9, cuando: 24.9, hospedaje: 26.4, muchos: 26.9 };

test('una pausa que la estimación no alcanza no se la lleva la cláusula siguiente (nota 2 de Lobo de Ruta)', () => {
  const palabras = repartir(GUION.split(/\s+/), PAUSAS, 0.248, 33.779);
  const por = (t, desde = 0) => palabras.slice(desde).find((w) => w.texto === t);
  assert.ok(Math.abs(por('autódromo').desde - REAL.autódromo) < 0.6, `autódromo ${por('autódromo').desde}`);
  for (const [t, real] of Object.entries(REAL)) {
    const w = t === 'Y' ? por('Y', 60) : t === 'Se' ? por('Se', 30) : por(t);
    assert.ok(Math.abs(w.desde - real) < 0.7, `«${t}» a ${w.desde.toFixed(2)} s, real ${real} s`);
  }
});

test('asignarPausas: «El Triunfo,» toma la pausa de 11,35 s y «el autódromo,» ninguna', () => {
  const segmentos = clausulas(GUION.split(/\s+/));
  const pesos = segmentos.map((s) => s.palabras.reduce((a, p) => a + silabas(p), 0));
  const mapa = asignarPausas(segmentos, pesos, unirPausas(PAUSAS), 0.248, 33.779);
  const pausaDe = (cola) => { const i = segmentos.findIndex((s) => s.palabras.slice(-2).join(' ') === cola); return mapa.has(i) ? PAUSAS[mapa.get(i)].desde : null; };
  assert.equal(pausaDe('El Triunfo,'), 11.351958);
  assert.equal(pausaDe('el autódromo,'), null);
  assert.equal(pausaDe('Pun Antü.'), 15.305083);
  assert.equal(pausaDe('la Ventana.'), 22.312792);
});

test('sin pausas o con una sola cláusula no se rompe', () => {
  assert.equal(asignarPausas(clausulas(['hola', 'mundo.']), [3, 3], [], 0, 2).size, 0);
  assert.equal(repartir('uno dos tres cuatro cinco seis.'.split(' '), [], 0, 3).length, 6);
});
