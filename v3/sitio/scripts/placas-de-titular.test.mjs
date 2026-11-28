import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partir, medida, svgDePlaca, fotoDePlaca, correr, claveR2, seccionDe } from './placas-de-titular.mjs';

const TITULO = 'Escuelas de Balcarce recibieron una distinción nacional por su labor ambiental';

test('el titular se parte por palabras y entra en 4 renglones con la letra más grande posible', () => {
  assert.deepEqual(partir('uno dos tres', 7), ['uno dos', 'tres']);
  const { tam, lineas } = medida(TITULO);
  assert.equal(tam, 78);
  assert.equal(lineas.length, 4);
  assert.equal(lineas.join(' '), TITULO);
});

test('un titular larguísimo achica la letra y corta con «…» en 5 renglones', () => {
  const largo = Array.from({ length: 60 }, (_, i) => `palabra${i}`).join(' ');
  const { tam, lineas } = medida(largo);
  assert.equal(tam, 46);
  assert.equal(lineas.length, 5);
  assert.match(lineas[4], /…$/);
});

test('la placa usa el color y el nombre de la sección, y escapa el titular', () => {
  const svg = svgDePlaca({ titulo: 'Tom & Jerry <en>', seccion: 'Educación' });
  assert.match(svg, /fill="#1D4BE0"/);
  assert.match(svg, /EDUCACIÓN/);
  assert.match(svg, /Tom &amp; Jerry &lt;en&gt;/);
  assert.equal(seccionDe('Sección que no existe').nombre, 'Argentina');
});

test('la foto anotada es una placa (entera, nunca recortada) servida desde fotos-notas', () => {
  const f = fotoDePlaca({ id: 'abc1234', titulo: TITULO, seccion: 'Educación' });
  assert.equal(f.esPlaca, true);
  assert.equal(f.placaTitular, true);
  assert.equal(f.url, 'https://radarbalcarce.com/fotos-notas/placa-titular-abc1234.png');
  assert.equal(claveR2('abc1234'), 'fotos-notas/placa-titular-abc1234.png');
});

function d1Falsa(filas, { cambios = 1 } = {}) {
  const consultas = [];
  return { consultas, async consultar(sql, params) { consultas.push({ sql, params }); return /^SELECT/.test(sql.trim()) ? { filas } : { cambios }; } };
}

test('la corrida dibuja, guarda y anota sólo si la nota sigue sin foto', async () => {
  const d1 = d1Falsa([{ id: 'kgprj8c', titulo: TITULO, seccion: 'Educación' }]);
  const guardadas = [];
  const inf = await correr({ d1, dibujar: () => Buffer.from('png'), guardar: async (c) => guardadas.push(c), ahora: () => new Date('2026-11-28T12:00:00Z') });
  assert.deepEqual(guardadas, ['fotos-notas/placa-titular-kgprj8c.png']);
  assert.equal(inf.puestas.length, 1);
  const [sel, upd] = d1.consultas;
  assert.equal(sel.params[0], '2026-11-28T09:00:00.000Z', 'sólo las publicadas hace más de 3 horas');
  assert.match(upd.sql, /foto IS NULL/);
  assert.equal(JSON.parse(upd.params[0]).esPlaca, true);
});

test('si el núcleo le puso una foto real mientras tanto, no se pisa', async () => {
  const d1 = d1Falsa([{ id: 'x', titulo: TITULO, seccion: 'Balcarce' }], { cambios: 0 });
  const inf = await correr({ d1, dibujar: () => Buffer.from('png'), guardar: async () => {} });
  assert.equal(inf.puestas.length, 0);
  assert.equal(inf.falladas[0].motivo, 'ya-tiene-foto');
});

test('simular no dibuja ni guarda', async () => {
  const d1 = d1Falsa([{ id: 'x', titulo: TITULO, seccion: 'Balcarce' }]);
  const inf = await correr({ d1, dibujar: () => { throw new Error('no'); }, guardar: null, simular: true });
  assert.equal(inf.puestas[0].simulada, true);
  assert.equal(d1.consultas.length, 1);
});
