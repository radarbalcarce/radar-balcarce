// La infografía de «Un día como hoy»: 1080 × 1350, con la fecha, el año, el título, las claves y radarbalcarce.com; sin foto o con una foto rota, con el año grande.
import test from 'node:test';
import assert from 'node:assert/strict';
import { svgDePlaca, placaPng, renglones, creditoCorto, fechaCorta, haceTexto, ANCHO, ALTO } from './placas.mjs';

const hayResvg = await import('@resvg/resvg-js').then(() => true, () => false); // el despliegue prueba sin instalar dependencias: ahí sólo corre la prueba del SVG

const PNG_1X1 = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));

test('svgDePlaca: con foto lleva fecha, año, título, claves y la dirección del sitio; sin foto, el año grande', () => {
  const con = svgDePlaca({ anio: 1984, titulo: 'Se lanza el disco Like a Virgin', claves: ['De la cantante estadounidense Madonna, que venderá 25 millones de copias.'], fecha: '12 de noviembre', foto: { bytes: PNG_1X1, mime: 'image/png', ancho: 1, alto: 1 }, credito: 'Dezo Hoffmann, dominio público, vía Wikimedia Commons', anioActual: 2026 });
  assert.match(con, />1984</); assert.match(con, /radarbalcarce\.com/); assert.match(con, /<image /);
  assert.match(con, /LIKE A VIRGIN/); assert.match(con, /Madonna/); assert.match(con, /12 NOV/); assert.match(con, /HACE|Hace \d+ años/); assert.match(con, /LIKE A VIRGIN/);
  const sin = svgDePlaca({ anio: 1990 });
  assert.match(sin, />1990</); assert.ok(!sin.includes('<image ')); assert.match(sin, /radarbalcarce\.com/);
});

test('svgDePlaca: el texto se escapa', () => {
  assert.ok(!svgDePlaca({ anio: 1990, titulo: '<b>x</b> & "y"' }).includes('<b>x</b>'));
});

test('placaPng: PNG de 1080 × 1350; una foto que no se puede dibujar cae a la del año', { skip: !hayResvg }, async () => {
  const ok = await placaPng({ anio: 1980, titulo: 'Titulo', foto: { bytes: PNG_1X1, mime: 'image/png', ancho: 1, alto: 1 } });
  assert.equal(ok.conFoto, true); assert.equal(Buffer.from(ok.bytes).readUInt32BE(16), ANCHO); assert.equal(Buffer.from(ok.bytes).readUInt32BE(20), ALTO);
  const rota = await placaPng({ anio: 1980, foto: { bytes: Uint8Array.from([1, 2, 3]), mime: 'image/jpeg', ancho: 10, alto: 10 } });
  assert.equal(Buffer.from(rota.bytes).readUInt32BE(16), ANCHO);
});

test('renglones: parte por ancho y corta con puntos suspensivos', () => {
  const l = renglones('uno dos tres cuatro cinco seis siete ocho nueve diez once doce', 200, 20, 0.5, 2);
  assert.equal(l.length, 2); assert.ok(l[1].endsWith('…'));
  assert.deepEqual(renglones('hola', 500, 20, 0.5), ['hola']);
});

test('la imagen sigue la estética del reel: la frase de contexto se ve, el crédito es corto, la firma es bicolor y el año va en tinta sobre la línea de la sección', () => {
  const svg = svgDePlaca({ anio: 1968, titulo: 'Los Beatles publican su disco doble', claves: ['Conocido como el Álbum Blanco.', 'Una segunda frase de contexto del disco.'], fecha: '22 de noviembre', foto: { bytes: PNG_1X1, mime: 'image/png', ancho: 1, alto: 1 }, credito: 'Dezo Hoffmann, Distributed by Capitol Records, dominio público, vía Wikimedia Commons', anioActual: 2026 });
  assert.match(svg, /Conocido como el Álbum Blanco\./); assert.match(svg, /Hace 58 años/);
  assert.match(svg, />Foto: Dezo Hoffmann</); assert.ok(!svg.includes('Capitol')); assert.ok(!svg.includes('Wikimedia'));
  assert.match(svg, /Radar <tspan fill="#C7381C">Balcarce<\/tspan>/); assert.match(svg, /radarbalcarce\.com/);
  assert.match(svg, /fill="#9D2C8F"/); assert.match(svg, /fill="#14161A"[^>]*>1968</);
  assert.match(svg, /preserveAspectRatio="xMidYMid meet"/); // la foto entera, nunca recortada
  assert.ok(!/preserveAspectRatio="xMidYMid slice"(?![^>]*filter)/.test(svg)); // el único «slice» es el del fondo desenfocado
});

test('la foto usa el alto que sobra: con poco texto es más alta que con mucho, y las claves de más se sacan antes que achicarla de más', () => {
  const alto = (claves) => Number(svgDePlaca({ anio: 1900, titulo: 'Un hecho', claves, fecha: '1 de enero', foto: { bytes: PNG_1X1, mime: 'image/png', ancho: 1, alto: 1 } }).match(/<clipPath id="ventana"><rect[^>]*height="(\d+)"/)[1]);
  const pocas = alto(['Una sola frase.']); const muchas = alto(Array(3).fill('Una frase larga de contexto que ocupa varios renglones en la imagen, '.repeat(4)));
  assert.ok(pocas > muchas); assert.ok(muchas >= 560 && pocas <= 880);
});

test('creditoCorto, fechaCorta y haceTexto', () => {
  assert.equal(creditoCorto('Dezo Hoffmann, Distributed by Capitol Records, dominio público, vía Wikimedia Commons'), 'Foto: Dezo Hoffmann, Distributed by Capitol Records'.split(',')[0]);
  assert.equal(creditoCorto('Unknown author Unknown author, dominio público, vía Wikimedia Commons'), 'Foto: autor desconocido');
  assert.equal(creditoCorto('CC BY-SA 3.0, vía Wikimedia Commons'), 'Foto: Wikimedia Commons');
  assert.equal(creditoCorto('Museo Nacional'), 'Foto: Museo Nacional'); assert.equal(creditoCorto(''), '');
  assert.equal(fechaCorta('22 de noviembre'), '22 NOV'); assert.equal(fechaCorta('1 de setiembre'), '1 SEP');
  assert.equal(haceTexto(1968, 2026), 'Hace 58 años'); assert.equal(haceTexto(2025, 2026), 'Hace 1 año'); assert.equal(haceTexto('s. XV', 2026), ''); assert.equal(haceTexto(2030, 2026), '');
});
