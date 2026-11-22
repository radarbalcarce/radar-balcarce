// Pruebas de los adaptadores de las piezas de servicio del kit 3.0 (útiles, feriado, avisos de clima), con datos reales como entrada. Sin red, sin Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { aplicaKit3, desdePieza } from './desde-pieza.mjs';
import { anioDeLaFrase, cifrasDelAviso, sinCaracteristica } from './desde-pieza-servicios.mjs';
import { armarAviso, armarFeriado, armarUtiles } from '../piezas/armadores.mjs';
import { avisoDelClima, datosDelFeriado, feriadoDelDia } from '../piezas/datos.mjs';
import { pantallasDeUtiles } from '../../../ingesta/utiles.mjs';
import { PIEZAS_DEL_KIT, TEXTO_HASTA_Y } from './variables.mjs';
import { PLANTILLAS } from './armar.mjs';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
const feriados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'web', 'data', 'feriados-piezas.json'), 'utf8'));
const portada = JSON.parse(fs.readFileSync(path.join(RAIZ, 'web', 'data', 'portada.json'), 'utf8'));
const HOY = '2026-11-21';
const climaBase = () => ({ ahora: { ...portada.clima.ahora }, dias: portada.clima.dias.map((d, i) => ({ ...d, fecha: new Date(Date.parse(`${HOY}T12:00:00Z`) + i * 86400_000).toISOString().slice(0, 10) })) });
const voz = (guion) => { let t = 0.4; return guion.split(/\s+/).filter(Boolean).map((w) => { const desde = t; t += 0.35; return { texto: w, desde, hasta: t - 0.05 }; }); };

test('las piezas de servicio están en el kit y tienen plantilla', () => {
  for (const id of ['utiles', 'feriado', 'aviso-helada', 'aviso-granizo', 'aviso-viento']) assert.ok(PIEZAS_DEL_KIT.includes(id), id);
  assert.ok(PLANTILLAS.includes('utiles') && PLANTILLAS.includes('feriado'));
  assert.ok(aplicaKit3({ tipo: 'video', id: 'utiles' }));
});

test('útiles: una pantalla por cada pantalla de los datos, con TODOS sus números y ninguno inventado', () => {
  for (const conVoz of [false, true]) {
    const pieza = armarUtiles({ saludo: null });
    const k = desdePieza(pieza, conVoz ? { palabras: voz(pieza.guion) } : {});
    assert.equal(k.plantilla, 'utiles');
    const datos = pantallasDeUtiles();
    assert.equal(k.datos.pantallas.length, datos.length);
    const esperados = datos.flatMap((p) => p.grupos.flatMap((g) => g.items.map((i) => sinCaracteristica(i.numero))));
    const vistos = k.datos.pantallas.flatMap((p) => p.tarjetas.map((c) => c.numero));
    assert.deepEqual(vistos, esperados, 'mismos números, mismo orden');
    assert.ok(vistos.every((n) => !/02266/.test(n)), 'ningún número lleva la característica (02266)');
    assert.ok(vistos.includes('43-1042') && vistos.includes('42-4044'), 'los locales se muestran sin prefijo');
    k.datos.pantallas.forEach((p, i) => {
      assert.equal(p.tarjetas.length, datos[i].grupos.reduce((s, g) => s + g.items.length, 0));
      assert.ok(p.tarjetas.every((c, j) => j === 0 || c.t > p.tarjetas[j - 1].t), 'las tarjetas entran en orden');
      assert.ok(p.tarjetas[0].t >= p.t0);
      if (p.t1 !== null) assert.ok(p.t1 - p.t0 >= 3.3, 'cada pantalla se ve el tiempo de leerla');
    });
    assert.equal(k.datos.tapa.cortos.map((c) => c.numero).join(), '911,107,100');
    assert.ok(k.datos.pantallas.at(-1).tarjetas.at(-1).t < k.dur - 1.5, 'la última tarjeta entra antes del cierre');
  }
});

test('útiles: la lista de pantallas la mandan los datos, no una cantidad fija', () => {
  const una = [{ titulo: 'Solo una', grupos: [{ rotulo: 'Emergencias', dice: 'emergencias', items: [{ nombre: 'Emergencias', numero: '911' }, { nombre: 'Bomberos', numero: '100' }] }] }];
  const tres = [...pantallasDeUtiles(), { titulo: 'Más', grupos: [{ rotulo: 'Servicios', items: [{ nombre: 'Zoonosis', numero: '(02266) 15-661845', dice: 'zoonosis' }] }] }];
  for (const [pantallas, n] of [[una, 1], [tres, 3]]) {
    const k = desdePieza(armarUtiles({ saludo: null, pantallas }));
    assert.equal(k.datos.pantallas.length, n);
    assert.equal(k.datos.pantallas.at(-1).t1, null);
  }
});

test('feriado: la hoja, el nombre y una escena por frase del relato; el año sale de la frase', () => {
  const f = feriadoDelDia(feriados, '2026-11-23');
  assert.ok(f, 'hay un feriado el 23/11 en los datos');
  for (const saludo of [true, false]) {
    const pieza = armarFeriado({ ...f, fecha: '2026-11-23' }, { datos: datosDelFeriado(f, 220), hora: 8, primeraDelBloque: saludo });
    const k = desdePieza(pieza, { palabras: voz(pieza.guion) });
    assert.equal(k.plantilla, 'feriado');
    assert.equal(k.datos.dia, 23);
    assert.equal(k.datos.diaAnterior, 22);
    assert.equal(k.datos.mes, 'NOVIEMBRE');
    assert.equal(k.datos.semana, 'Lunes');
    assert.equal(k.datos.nombre, f.nombre);
    assert.ok(k.datos.beats.length >= 1);
    const relato = k.datos.beats.map((b) => b.texto).join(' ');
    assert.ok(pieza.guion.includes(relato), 'las frases son las del guion, tal cual');
    assert.equal(k.datos.beats[0].anio, '1845');
    k.datos.beats.forEach((b, i) => assert.ok(i === 0 || b.t > k.datos.beats[i - 1].t));
    assert.ok(k.datos.beats[0].t >= 2.4);
  }
});

test('feriado: un número de decreto no es un año', () => {
  assert.equal(anioDeLaFrase('Es feriado nacional desde el decreto 1584/2010.'), null);
  assert.equal(anioDeLaFrase('La ley 20.770, de 1974, creó el Día.'), '1974');
  assert.equal(anioDeLaFrase('Sin fecha.'), null);
});

test('avisos de clima: helada, granizo y viento usan la plantilla del clima en modo aviso, con sus cifras y sus frases', () => {
  const casos = {
    helada: (c) => { c.dias[1] = { ...c.dias[1], min: -3, max: 12, codigo: 0 }; return new Date(`${HOY}T21:00:00Z`); },
    granizo: (c) => { c.dias[0] = { ...c.dias[0], codigo: 96, lluvia: 90, viento: 38 }; return new Date(`${HOY}T13:00:00Z`); },
    viento: (c) => { c.dias[0] = { ...c.dias[0], viento: 72 }; return new Date(`${HOY}T13:00:00Z`); },
  };
  for (const [tipo, retocar] of Object.entries(casos)) {
    const clima = climaBase();
    const ahora = retocar(clima);
    const aviso = avisoDelClima(clima, ahora);
    assert.equal(aviso?.tipo, tipo);
    const pieza = armarAviso(aviso, clima, { fecha: HOY });
    assert.equal(pieza.id, `aviso-${tipo}`);
    const k = desdePieza(pieza, { palabras: voz(pieza.guion) });
    assert.equal(k.plantilla, 'clima');
    const A = k.datos.aviso;
    assert.equal(A.tipo, tipo);
    assert.equal(A.titulo, aviso.titulo);
    assert.equal(A.cifras.length, 2);
    assert.deepEqual(A.cifras, cifrasDelAviso(aviso, clima, clima.dias.find((d) => d.fecha === aviso.dia)));
    assert.equal(A.textos.map((x) => x.texto).join(' '), aviso.texto, 'las frases son las del texto');
    assert.ok(A.tTexto >= 1.7 && A.textos[0].t >= A.tTexto);
    assert.equal(A.dias.length, 3);
    assert.equal(k.fondo.estado, { helada: 'helada-frio', granizo: 'tormenta', viento: 'viento' }[tipo]);
    assert.deepEqual(k.fondo.cortes, [A.tTexto]);
  }
});

test('las plantillas nuevas no ponen nada importante por debajo de la fila 1670', () => {
  for (const f of ['utiles.js', 'feriado.js', 'clima.js']) {
    const fuente = fs.readFileSync(path.join(import.meta.dirname, 'plantillas', f), 'utf8');
    for (const m of fuente.matchAll(/top:\s*(\d{4})px/g)) assert.ok(Number(m[1]) <= TEXTO_HASTA_Y - 24, `${f}: ${m[1]}`);
  }
});
