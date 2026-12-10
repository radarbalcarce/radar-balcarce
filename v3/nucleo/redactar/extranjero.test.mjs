import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esDelExteriorSinVinculo } from './extranjero.mjs';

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
