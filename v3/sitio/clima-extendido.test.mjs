// /clima ampliado: lo normal del mes, lluvia acumulada, heladas, lluvia de la semana y ventanas para pulverizar. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSitio } from './sitio.mjs';
import { aClima, LUGARES_DE_LA_REGION } from './datos-del-dia.mjs';
import {
  aDiasDelMes, aHorasDeCampo, leerExtendido, MES_URL, CAMPO_URL, comparacionConLoNormal, palabraDeLaDiferencia, lluviaDelMes, lluviaDeLaSemana,
  heladasDeLaSemana, ventanasDePulverizacion, resumenPorDia, diasDelMes, normalDelMes,
} from './clima-extendido.mjs';
import { NORMALES, PERIODO_NORMAL } from './normales-clima.mjs';
import { normalesPorMes } from './scripts/normales-clima.mjs';
import { graficoLluviaSemana, graficoTemperaturaSemana } from './vistas/grafico-semana.mjs';
import { paginaClima } from './vistas/paginas-del-dia.mjs';
import { baseDePrueba, cacheDePrueba, insertarNota } from './ayuda-pruebas.mjs';

const AHORA = new Date('2026-12-10T15:00:00.000Z'); // 12:00 en Balcarce
const HOY = '2026-12-10';

// Una tabla de prueba para no depender de los números reales.
const TABLA = NORMALES.map(() => ({ max: 25, min: 12, lluvia: 62 }));

function fechas(desde, n) {
  const out = []; const t = Date.parse(`${desde}T12:00:00Z`);
  for (let i = 0; i < n; i += 1) out.push(new Date(t + i * 86400000).toISOString().slice(0, 10));
  return out;
}

/** Diciembre: del 1 al 16, con lluvia de 2 mm el 3 y el 5 y una semana (10 al 16) fresca, con helada el 12. */
function jsonMes() {
  const time = fechas('2026-11-09', 38); // 31 días pasados + hoy + 6
  return {
    daily: {
      time,
      temperature_2m_max: time.map((t) => (t >= HOY ? 24 : 26)),
      temperature_2m_min: time.map((t) => (t === '2026-12-12' ? 1.5 : t === '2026-12-13' ? -0.5 : 11)),
      precipitation_sum: time.map((t) => (t === '2026-12-03' || t === '2026-12-05' ? 2 : t === '2026-12-11' ? 8.4 : 0)),
    },
  };
}

function jsonCampo() {
  const time = []; const viento = []; const mm = []; const temp = []; const hum = []; const rafaga = [];
  for (let d = 0; d < 3; d += 1) for (let h = 0; h < 24; h += 1) {
    time.push(`2026-12-${10 + d}T${String(h).padStart(2, '0')}:00`);
    viento.push(h < 6 ? 1 : h < 12 ? 8 : h < 18 ? 22 : 12); // calma, bien, mucho viento, bien
    mm.push(d === 1 && h >= 20 ? 0.6 : 0);
    temp.push(10 + h / 2); hum.push(90 - h); rafaga.push(viento[viento.length - 1] + 8);
  }
  return { hourly: { time, temperature_2m: temp, relative_humidity_2m: hum, precipitation: mm, wind_speed_10m: viento, wind_gusts_10m: rafaga } };
}

const BASE = {
  current: { temperature_2m: 20, weather_code: 3, wind_speed_10m: 9, wind_direction_10m: 180, is_day: 1 },
  daily: { time: fechas(HOY, 7), temperature_2m_max: [24, 24, 24, 24, 24, 24, 24], temperature_2m_min: [11, 8, 1.5, -0.5, 9, 9, 9], weather_code: [3, 3, 3, 3, 3, 3, 3], precipitation_probability_max: [10, 60, 10, 10, 10, 10, 10], precipitation_sum: [0, 8.4, 0, 0, 0, 0, 0] },
  hourly: { time: ['2026-12-10T12:00', '2026-12-10T13:00'], temperature_2m: [20, 21], precipitation_probability: [0, 0] },
};

function traerFalso({ sinMes = false, sinCampo = false } = {}) {
  const pedidos = [];
  const f = async (url) => {
    const u = String(url); pedidos.push(u);
    if (u.startsWith('https://api.open-meteo.com/')) {
      if (u.includes('past_days=31')) { if (sinMes) throw new Error('sin red'); return new Response(JSON.stringify(jsonMes()), { status: 200 }); }
      if (u.includes('wind_gusts_10m') && u.includes('forecast_days=3')) { if (sinCampo) throw new Error('sin red'); return new Response(JSON.stringify(jsonCampo()), { status: 200 }); }
      if (u.includes('latitude=-37.846,')) return new Response(JSON.stringify(LUGARES_DE_LA_REGION.map((_, i) => ({ current: { temperature_2m: 15 + i, weather_code: 3, wind_speed_10m: 20, wind_direction_10m: 90, is_day: 1 } }))), { status: 200 });
      return new Response(JSON.stringify(BASE), { status: 200 });
    }
    if (u.startsWith('https://dolarapi.com/')) return new Response('[]', { status: 200 });
    return new Response('no', { status: 404 });
  };
  f.pedidos = pedidos;
  return f;
}

test('la tabla de lo normal: 12 meses con sentido y el período anotado', () => {
  assert.equal(NORMALES.length, 12);
  assert.match(PERIODO_NORMAL, /^\d{4}-\d{4}$/);
  NORMALES.forEach((m) => { assert.ok(m.max > m.min && m.min > -5 && m.max < 40 && m.lluvia > 5 && m.lluvia < 250); });
  assert.ok(NORMALES[0].max > NORMALES[6].max, 'enero más cálido que julio');
  assert.equal(normalDelMes(12), NORMALES[11]);
  assert.equal(diasDelMes(2026, 12), 31); assert.equal(diasDelMes(2028, 2), 29);
});

test('el script de normales promedia por mes (la lluvia, año por año)', () => {
  const time = ['2000-01-01', '2000-01-02', '2001-01-01', '2000-02-01'];
  const r = normalesPorMes({ time, temperature_2m_max: [30, 20, 28, 10], temperature_2m_min: [10, 10, 12, 0], precipitation_sum: [5, 5, 20, 3] });
  assert.deepEqual(r[0], { max: 26, min: 10.7, lluvia: 15 }); // enero: (10 mm de 2000 + 20 mm de 2001) / 2 años
  assert.deepEqual(r[1], { max: 10, min: 0, lluvia: 3 });
});

test('comparación con lo normal: diferencia de máximas y mínimas y la frase', () => {
  const dias = [{ fecha: '2026-12-10', max: 28, min: 14 }, { fecha: '2026-12-11', max: 30, min: 8 }];
  const c = comparacionConLoNormal(dias, TABLA);
  assert.equal(c.difMax, 4); assert.equal(c.difMin, -1); assert.equal(c.promMax, 29);
  assert.equal(palabraDeLaDiferencia(4), '4 °C más cálida que lo normal');
  assert.equal(palabraDeLaDiferencia(-2.3), '2,3 °C más fresca que lo normal');
  assert.equal(palabraDeLaDiferencia(0.4), 'en línea con lo normal');
  assert.equal(comparacionConLoNormal([], TABLA), null);
  assert.equal(comparacionConLoNormal([{ fecha: '2026-12-10', max: null, min: null }], TABLA), null);
});

test('lluvia del mes: suma hasta hoy, la compara con lo normal y con lo que tocaría a esta altura', () => {
  const dias = aDiasDelMes(jsonMes());
  const l = lluviaDelMes(dias, HOY, TABLA);
  assert.equal(l.cayo, 4); // 2 + 2; los 8,4 mm de mañana todavía no cuentan
  assert.equal(l.normalMes, 62); assert.equal(l.diasDelMes, 31);
  assert.equal(l.aEstaAltura, 20); assert.equal(l.porcentaje, 20);
  // Faltan días o un mm sin dato: no se muestra un acumulado falso.
  assert.equal(lluviaDelMes(dias.filter((d) => d.fecha !== '2026-12-04'), HOY, TABLA), null);
  assert.equal(lluviaDelMes(dias.map((d) => (d.fecha === '2026-12-04' ? { ...d, mm: null } : d)), HOY, TABLA), null);
  assert.equal(lluviaDelMes(null, HOY, TABLA), null);
});

test('lluvia de la semana: suma y días con 1 mm o más', () => {
  assert.deepEqual(lluviaDeLaSemana([{ mm: 8.4 }, { mm: 0.4 }, { mm: 0 }, { mm: 1 }]), { mm: 9.8, diasConLluvia: 2, dias: 4 });
  assert.equal(lluviaDeLaSemana([{ mm: 1 }, { mm: null }]), null);
  assert.equal(lluviaDeLaSemana([]), null);
});

test('heladas: mínima de 3 grados o menos; fuerte si llega a 0', () => {
  const dias = [{ fecha: '2026-12-10', min: 11 }, { fecha: '2026-12-11', min: 3 }, { fecha: '2026-12-12', min: 1.5 }, { fecha: '2026-12-13', min: -0.5 }, { fecha: '2026-12-14', min: 3.1 }];
  assert.deepEqual(heladasDeLaSemana(dias), [
    { fecha: '2026-12-11', min: 3, fuerte: false }, { fecha: '2026-12-12', min: 1.5, fuerte: false }, { fecha: '2026-12-13', min: -0.5, fuerte: true },
  ]);
  assert.deepEqual(heladasDeLaSemana([{ fecha: 'x', min: 8 }]), []);
  assert.deepEqual(heladasDeLaSemana(null), []);
});

test('ventanas de pulverización: viento de 3 a 15, sin lluvia, 2 horas seguidas o más, y no antes de ahora', () => {
  const horas = aHorasDeCampo(jsonCampo());
  assert.equal(horas.length, 72);
  const v = ventanasDePulverizacion(horas, { desdeHora: '2026-12-10T12:00' });
  // Hoy desde las 12: 12-17 con 22 km/h no sirve; 18 a 23 con 12 km/h sí, pero sólo cuenta hasta las 21 (de noche no se pulveriza).
  assert.deepEqual(v.filter((x) => x.fecha === '2026-12-10'), [{ fecha: '2026-12-10', desde: 18, hasta: 21, horas: 3, vientoMax: 12 }]);
  // Mañana: 6 a 12 (8 km/h) sirve; 18 a 20 sirve y a las 20 empieza una lluvia de 0,6 mm que la corta.
  const manana = v.filter((x) => x.fecha === '2026-12-11');
  assert.deepEqual(manana.map((x) => [x.desde, x.hasta]), [[6, 12], [18, 20]]);
  // El viento calmo (1 km/h) y el fuerte (22) quedan afuera; una sola hora suelta no es ventana.
  const suelta = [{ t: '2026-12-10T10:00', viento: 8, mm: 0 }, { t: '2026-12-10T11:00', viento: 30, mm: 0 }, { t: '2026-12-10T12:00', viento: 8, mm: 0 }];
  assert.deepEqual(ventanasDePulverizacion(suelta), []);
  // Los bordes: 3 y 15 entran, 2 y 16 no.
  const bordes = [3, 15, 3].map((viento, i) => ({ t: `2026-12-10T0${i + 7}:00`, viento, mm: 0 }));
  assert.equal(ventanasDePulverizacion(bordes).length, 1);
  assert.equal(ventanasDePulverizacion([2, 16, 2].map((viento, i) => ({ t: `2026-12-10T0${i + 7}:00`, viento, mm: 0 }))).length, 0);
  // De noche (de 21 a 6) no hay ventanas.
  const noche = [22, 23].map((h) => ({ t: `2026-12-10T${h}:00`, viento: 8, mm: 0 })).concat([0, 1].map((h) => ({ t: `2026-12-11T0${h}:00`, viento: 8, mm: 0 })));
  assert.deepEqual(ventanasDePulverizacion(noche), []);
  assert.deepEqual(ventanasDePulverizacion(null), []);
  const r = resumenPorDia(horas);
  assert.equal(r.length, 3); assert.equal(r[0].tempMin, 10); assert.equal(r[0].humMax, 90);
});

test('los parseadores validan: lo que no sirve no entra y no rompen', () => {
  assert.deepEqual(aDiasDelMes(null), []);
  assert.deepEqual(aDiasDelMes({ daily: { time: ['2026-12-01'], temperature_2m_max: [null], temperature_2m_min: [1] } }), []);
  assert.deepEqual(aDiasDelMes({ daily: { time: ['2026-12-01'], temperature_2m_max: [20.04], temperature_2m_min: [1] } }), [{ fecha: '2026-12-01', max: 20, min: 1, mm: null }]);
  assert.deepEqual(aHorasDeCampo({ hourly: { time: ['x'], wind_speed_10m: [null], precipitation: [0] } }), []);
  assert.deepEqual(aHorasDeCampo({}), []);
});

test('leerExtendido: dos pedidos con caché; si uno falla, el otro sigue; si fallan los dos, null', async () => {
  assert.match(MES_URL, /past_days=31/); assert.match(CAMPO_URL, /wind_speed_10m/);
  const cache = cacheDePrueba(); const traer = traerFalso();
  const a = await leerExtendido({ traer, cache }); await leerExtendido({ traer, cache });
  assert.equal(traer.pedidos.length, 2, 'cada pedido se guarda en la caché');
  assert.equal(a.dias.length, 38); assert.equal(a.horas.length, 72);
  const sinMes = await leerExtendido({ traer: traerFalso({ sinMes: true }), cache: null });
  assert.equal(sinMes.dias, null); assert.equal(sinMes.horas.length, 72);
  assert.equal(await leerExtendido({ traer: traerFalso({ sinMes: true, sinCampo: true }), cache: null }), null);
});

test('los gráficos: SVG con texto alternativo, sin colores fijos ni NaN; vacío si faltan datos', () => {
  const dias = fechas(HOY, 7).map((fecha, i) => ({ fecha, max: 20 + i, min: 5 - i, mm: i === 1 ? 8.4 : 0 }));
  const ll = graficoLluviaSemana(dias, 2);
  assert.match(ll, /^<svg class="grafico-horas grafico-lluvia" viewBox="0 0 480 250" role="img" aria-label="En los próximos 7 días se esperan 8,4 mm/);
  assert.ok((ll.match(/class="g-barra g-fuerte"/g) || []).length === 1);
  assert.match(ll, /g-normal-linea/);
  const t = graficoTemperaturaSemana(dias, { min: 12, max: 25 });
  assert.match(t, /aria-label="En los próximos 7 días la mínima más baja es de -1°/);
  assert.match(t, /g-franja/); assert.match(t, /g-helada/); assert.match(t, /g-rango-frio/);
  for (const svg of [ll, t]) { assert.ok(!/#[0-9a-f]{3,6}/i.test(svg) && !/NaN|undefined/.test(svg)); }
  assert.equal(graficoLluviaSemana([{ fecha: HOY, mm: 1 }]), '');
  assert.equal(graficoLluviaSemana(dias.map((d) => ({ ...d, mm: null }))), '');
  assert.equal(graficoTemperaturaSemana([]), '');
  assert.ok(!/NaN/.test(graficoLluviaSemana(dias.map((d) => ({ ...d, mm: 0 })), null)), 'sin lluvia no divide por cero');
});

test('/clima con todo: los bloques nuevos, con sus criterios, y sigue indexable', async () => {
  const { sqlite, env } = baseDePrueba();
  insertarNota(sqlite, { id: 'x1', titulo: 'T', bajada: 'B', creada: AHORA.toISOString(), foto: null });
  const sitio = crearSitio({ traer: traerFalso(), ahora: () => AHORA });
  const r = await sitio.manejar(new Request('https://radar-sitio.example/clima'), env, null, { cache: null });
  const h = await r.text();
  assert.match(h, /<title>Clima en Balcarce: pronóstico, heladas y lluvia \| Radar Balcarce<\/title>/);
  assert.ok(!/noindex/.test(h) && !/noindex/.test(r.headers.get('x-robots-tag') ?? ''), '/clima sigue indexable');
  assert.match(h, /<h2>Pronóstico extendido: los próximos días<\/h2>/);
  assert.match(h, /<h2>Comparado con lo normal de diciembre<\/h2>/);
  assert.match(h, /La semana viene /);
  assert.match(h, /<h3>Lluvia acumulada en diciembre<\/h3>/);
  assert.match(h, /<h2>Clima para el campo: heladas, lluvia y pulverización<\/h2>/);
  assert.match(h, /Riesgo de helada/); assert.match(h, /El sábado 12: mínima de 1,5°/);
  assert.match(h, /El domingo 13: mínima de -0,5° \(a 0° o menos\)/);
  assert.match(h, /Lluvia prevista de la semana/); assert.match(h, /8,4 mm<\/strong> en total/);
  assert.match(h, /Ventanas para pulverizar/); assert.match(h, /de 18 a 21 h/);
  assert.match(h, /Criterio: /);
  assert.match(h, /<svg class="grafico-horas grafico-lluvia"/); assert.match(h, /<svg class="grafico-horas grafico-temp"/);
  assert.match(h, /De dónde salen estos datos/); assert.match(h, /1991 y 2020/);
  assert.match(h, /Cómo está la región/); // lo de antes sigue
  assert.match(h, /Alertas y radar del Servicio Meteorológico Nacional/);
  assert.equal((h.match(/<h1>/g) || []).length, 1);
});

test('/clima si fallan los pedidos nuevos: ni el bloque de campo ni el de lluvia del mes, pero sí el resto', async () => {
  const { sqlite, env } = baseDePrueba();
  insertarNota(sqlite, { id: 'x1', titulo: 'T', bajada: 'B', creada: AHORA.toISOString(), foto: null });
  const sitio = crearSitio({ traer: traerFalso({ sinMes: true, sinCampo: true }), ahora: () => AHORA });
  const h = await (await sitio.manejar(new Request('https://radar-sitio.example/clima'), env, null, { cache: null })).text();
  assert.ok(!/Ventanas para pulverizar|Lluvia acumulada en/.test(h));
  assert.match(h, /Cómo está la región/); assert.match(h, /Pronóstico extendido: los próximos días/);
  // Con el pronóstico de siempre sí se puede comparar con lo normal y marcar heladas.
  assert.match(h, /Comparado con lo normal de diciembre/); assert.match(h, /Riesgo de helada/);
  assert.match(h, /De dónde salen estos datos/);
});

test('paginaClima sin ningún dato nuevo y sin clima: arma bien', () => {
  const clima = aClima(BASE);
  const h = paginaClima({ indexar: true, contexto: { ahora: AHORA, clima } });
  assert.match(h, /Comparado con lo normal/); assert.ok(!/Ventanas para pulverizar|Lluvia acumulada en/.test(h));
  const sin = paginaClima({ indexar: true, contexto: { ahora: AHORA, clima: null } });
  assert.match(sin, /No pudimos leer el pronóstico/);
  assert.ok(!/Comparado con lo normal|Clima para el campo/.test(sin));
});
