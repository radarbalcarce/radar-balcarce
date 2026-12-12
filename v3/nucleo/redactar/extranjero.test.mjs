import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esDelExteriorSinVinculo, tieneVinculoArgentino } from './extranjero.mjs';

const nota = (seccion, donde, texto, extra = {}) => ({ seccion, titulo: texto, bajada: '', cuerpo: [texto], enDosLineas: '', ficha: { donde, quien: '' }, ...extra });

test('frena lo del exterior sin nada argentino: la avioneta de La Habana y el F-16 de Ormuz (10/12/2026)', () => {
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Barrio del Vedado, La Habana, Cuba', 'Una avioneta arrojó panfletos sobre La Habana y el gobierno cubano denunció una violación.')), true);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Estrecho de Ormuz', 'Un F-16 de Estados Unidos cayó en el estrecho y el piloto fue rescatado.')), true);
  assert.equal(esDelExteriorSinVinculo(nota('Cultura', 'Londres, Reino Unido', 'Murió a los 93 años el actor británico Michael Caine.')), true);
});

test('no frena: si hay algo argentino, si el lugar es de acá, Tecnología y Ciencia, o una fuente de Balcarce, la zona o la provincia', () => {
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Madrid, España', 'Detuvieron en Madrid a un argentino buscado por la Justicia.')), false);
  assert.equal(esDelExteriorSinVinculo(nota('Fútbol', 'Miami, Estados Unidos', 'Messi fue figura en el triunfo del Inter Miami.')), false);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Remedios de Escalada, Lanús', 'Rescataron a un gato tras la explosión.')), false);
  assert.equal(esDelExteriorSinVinculo(nota('Policiales', 'Avenida Del Valle y Maipú', 'Choque entre una moto y una camioneta.')), false);
  assert.equal(esDelExteriorSinVinculo(nota('Tecnología', 'California, Estados Unidos', 'Nvidia presentó un chip nuevo.')), false);
  assert.equal(esDelExteriorSinVinculo(nota('Ciencia', 'Estados Unidos', 'La NASA mostró las primeras imágenes del telescopio.')), false);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Estados Unidos', 'Un hecho de afuera.'), [{ alcance: 'balcarce' }]), false);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', '', 'Sin lugar en la ficha.')), false);
  assert.equal(esDelExteriorSinVinculo(null), false);
});

// El caso del 12/12/2026: «Una serie de explosiones en una fábrica de explosivos en Serbia dejó al menos 700 heridos» salió como «Argentina» y llegó a Instagram.
// Serbia no estaba en la lista de lugares de afuera: ahora alcanza con que TODAS las fuentes sean de secciones internacionales.
const LN = { medio: 'La Nación', url: 'https://www.lanacion.com.ar/el-mundo/una-serie-de-explosiones-en-serbia-nid12122026/' };
const BBC = { medio: 'BBC Mundo', url: 'https://www.bbc.com/mundo/articles/c123' };

test('frena la nota de Serbia: lugar de afuera, y también si el lugar no está en la lista pero las fuentes son del mundo', () => {
  const t = 'Una serie de explosiones en una fábrica de explosivos dejó al menos 700 heridos.';
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Serbia', t)), true);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Una localidad cercana a la capital', t), [LN, BBC]), true);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', '', t), [LN, BBC]), true);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', 'Zona industrial', t), [BBC]), true);
});

test('las fuentes del mundo no frenan si hay algo argentino, si falta una fuente que no es del mundo, ni a Tecnología, Ciencia o Balcarce', () => {
  const t = 'Una serie de explosiones en una fábrica dejó al menos 700 heridos.';
  const propia = { medio: 'Clarín', url: 'https://www.clarin.com/sociedad/algo.html' };
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', '', `${t} Entre las víctimas hay un argentino.`), [LN, BBC]), false);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', '', t), [LN, propia]), false);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', '', t), []), false);
  assert.equal(esDelExteriorSinVinculo(nota('Ciencia', '', t), [LN, BBC]), false);
  assert.equal(esDelExteriorSinVinculo(nota('Argentina', '', t), [{ ...LN, alcance: 'provincia' }, BBC]), false);
});

test('tieneVinculoArgentino es lo contrario, para el núcleo y las redes', () => {
  assert.equal(tieneVinculoArgentino(nota('Argentina', 'Serbia', 'Explosiones en una fábrica.')), false);
  assert.equal(tieneVinculoArgentino(nota('Argentina', 'Rosario, Santa Fe', 'Explosión en una fábrica.')), true);
});
