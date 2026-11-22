// Pruebas del fondo del video del feriado: imagen libre sólo si ya está en el repo, ilustración propia por tema, respaldo por tipo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fondoDelFeriado, IMAGENES_LIBRES, ILUSTRACIONES, TEMAS, temaDelFeriado } from './feriado-fondo.mjs';
import { armarFeriado } from './armadores.mjs';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
const hayDatos = fs.existsSync(path.join(RAIZ, 'web', 'data', 'feriados-piezas.json'));

test('feriado: cada imagen libre existe en el repo y trae su crédito', () => {
  for (const { imagen } of IMAGENES_LIBRES) {
    assert.ok(fs.existsSync(path.join(RAIZ, imagen.ruta)), `falta ${imagen.ruta}`);
    assert.ok(imagen.credito.length > 5, 'la imagen trae crédito (va en el texto del posteo)');
  }
});

test('feriado: Soberanía = río (sin imagen), Belgrano = imagen libre, respaldo por tipo', () => {
  assert.deepEqual(fondoDelFeriado({ nombre: 'Día de la Soberanía Nacional (20/11)', tipo: 'trasladable' }), { imagen: null, ilustracion: 'rio' });
  const b = fondoDelFeriado({ nombre: 'Paso a la Inmortalidad del General Manuel Belgrano', tipo: 'inamovible' });
  assert.match(b.imagen.ruta, /belgrano\.jpg$/);
  assert.equal(b.ilustracion, 'bandera', 'si la imagen no baja, queda una ilustración');
  assert.equal(fondoDelFeriado({ nombre: 'Navidad' }).ilustracion, 'navidad');
  assert.equal(fondoDelFeriado({ nombre: 'Año nuevo' }).ilustracion, 'fiesta');
  assert.equal(fondoDelFeriado({ nombre: 'Día de la Memoria por la Verdad y la Justicia' }).ilustracion, 'memoria');
  assert.equal(fondoDelFeriado({ nombre: 'Día del Trabajador' }).ilustracion, 'trabajo');
  assert.equal(fondoDelFeriado({ nombre: 'Viernes Santo' }).ilustracion, 'pasion');
  assert.equal(fondoDelFeriado({ nombre: 'Carnaval' }).ilustracion, 'carnaval');
  assert.equal(fondoDelFeriado({ nombre: 'Día de la Inmaculada Concepción de María' }).ilustracion, 'celestial');
  assert.equal(fondoDelFeriado({ nombre: 'Un feriado cualquiera', tipo: 'religioso' }).ilustracion, 'celestial');
  assert.equal(fondoDelFeriado({ nombre: 'Un feriado cualquiera', tipo: 'puente' }).ilustracion, 'memoria');
  assert.equal(fondoDelFeriado({ nombre: 'Un feriado cualquiera' }).ilustracion, 'bandera');
});

test('feriado: el campo imagen / ilustracion de la ficha manda sobre la tabla', () => {
  const f = fondoDelFeriado({ nombre: 'Navidad', imagen: { ruta: 'x/y.jpg', credito: 'Autor' }, ilustracion: 'fiesta' });
  assert.deepEqual(f, { imagen: { ruta: 'x/y.jpg', credito: 'Autor' }, ilustracion: 'fiesta' });
  assert.equal(fondoDelFeriado({ nombre: 'Navidad', ilustracion: 'inventada' }).ilustracion, 'navidad', 'una ilustración que no existe se ignora');
});

test('feriado: todos los feriados de la ficha tienen fondo y las ilustraciones existen', { skip: !hayDatos }, () => {
  const { feriados } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'web', 'data', 'feriados-piezas.json'), 'utf8'));
  for (const f of feriados) {
    const r = fondoDelFeriado(f);
    assert.ok(ILUSTRACIONES.includes(r.ilustracion), `${f.nombre}: ilustración ${r.ilustracion}`);
    if (r.imagen) assert.ok(fs.existsSync(path.join(RAIZ, r.imagen.ruta)));
  }
});

test('feriado: el armador pasa el fondo en la escena (la imagen se baja con resolverFotos)', () => {
  const p = armarFeriado({ nombre: 'Paso a la Inmortalidad del General Manuel Belgrano', fecha: '2027-06-20', tipo: 'inamovible' }, { datos: [{ texto: 'Murió en 1820.' }], saludo: null });
  const e = p.escenas[0].datos.feriado;
  assert.equal(e.ilustracion, 'bandera');
  assert.match(e.imagen.ruta, /belgrano/);
});

test('feriado: cada ilustración tiene su tema de color y el retrato el suyo', () => {
  for (const i of ILUSTRACIONES) {
    const t = TEMAS[i];
    assert.ok(t && /^#[0-9A-Fa-f]{6}$/.test(t.acento) && /^\d+,\d+,\d+$/.test(t.velo) && t.panel.length === 2 && t.raya, `tema de ${i}`);
  }
  assert.equal(temaDelFeriado('bandera', true), TEMAS.retrato);
  assert.equal(temaDelFeriado('navidad'), TEMAS.navidad);
  assert.equal(new Set(ILUSTRACIONES.map((i) => TEMAS[i].acento)).size, ILUSTRACIONES.length, 'cada feriado tiene un acento propio');
});
