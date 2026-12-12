import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elegir, areaChica, cupoNacional, minimoDelDia, MEDIOS_MUY_CONTADA } from './elegir.mjs';

const AHORA = new Date('2026-11-02T12:00:00Z');
const hace = (h) => new Date(AHORA.getTime() - h * 3600e3).toISOString();

const art = (medio, titulo, o = {}) => ({ id: medio + titulo.length, medio, alcance: 'pais', titulo, bajada: '', texto: '', fecha: hace(2), ...o });
const hist = (titulo, o = {}) => ({ id: 'h1', titulo, fechaHecho: hace(2), medios: [], alcances: [], seccion: null, ...o });
const opc = (o = {}) => ({ ahora: AHORA, nacionalesHoy: 0, ...o });

test('espera nacional (10/11): lo nacional madura esperaNacionalMin minutos desde que la historia existe; Balcarce y lo muy contado no esperan', () => {
  const nac = (n) => ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].slice(0, n).map((m) => art(m, 'Aprobaron una ley importante'));
  const joven = hist('Aprobaron una ley importante', { creada: new Date(AHORA.getTime() - 20 * 60e3).toISOString() });
  const madura = hist('Aprobaron una ley importante', { creada: new Date(AHORA.getTime() - 61 * 60e3).toISOString() });
  assert.deepEqual(elegir(joven, nac(3), opc({ esperaNacionalMin: 60 })), { sale: false, motivo: 'madurando' });
  assert.equal(elegir(madura, nac(3), opc({ esperaNacionalMin: 60 })).sale, true);
  assert.equal(elegir(joven, nac(3), opc({ esperaNacionalMin: 0 })).sale, true, 'sin espera, como antes');
  assert.equal(elegir(joven, nac(3), opc()).sale, true, 'sin la opción, como antes');
  assert.equal(elegir(joven, nac(8), opc({ esperaNacionalMin: 60 })).motivo, 'muy-contada', 'lo muy contado no espera');
  const loc = [art('Diario Balcarce', 'El Concejo aprobó la nueva ordenanza', { alcance: 'balcarce' })];
  assert.equal(elegir(hist(loc[0].titulo, { creada: joven.creada }), loc, opc({ esperaNacionalMin: 60 })).motivo, 'balcarce');
});

test('balcarce: alcance balcarce con una sola fuente', () => {
  const a = [art('Diario Balcarce', 'El Concejo aprobó la nueva ordenanza', { alcance: 'balcarce' })];
  assert.deepEqual(elegir(hist(a[0].titulo), a, opc()), { sale: true, motivo: 'balcarce' });
});

test('balcarce: el título nombra Balcarce o una localidad aunque el medio sea nacional', () => {
  for (const t of ['Balcarce: el Concejo aprobó el presupuesto', 'En San Agustín inauguraron la sala de primeros auxilios', 'Napaleofú: festejo por el aniversario']) {
    const a = [art('Infobae', t)];
    assert.equal(elegir(hist(t), a, opc()).motivo, 'balcarce', t);
  }
});

test('"Bosch" suelto no es de Balcarce', () => {
  const a = [art('Infobae', 'Bosch anunció una inversión en electrodomésticos')];
  assert.equal(elegir(hist(a[0].titulo), a, opc()).sale, false);
});

test('zona', () => {
  const a = [art('Diario Mar del Plata', 'Choque en la ruta 226', { alcance: 'zona' })];
  assert.deepEqual(elegir(hist(a[0].titulo), a, opc()), { sale: true, motivo: 'zona' });
});

test('nacional con 3 medios distintos sale', () => {
  const t = 'El Gobierno anunció un nuevo esquema de subsidios';
  const a = [art('Clarín', t), art('La Nación', t), art('Infobae', t)];
  assert.deepEqual(elegir(hist(t), a, opc()), { sale: true, motivo: 'nacional-3' });
});

test('dos feeds del mismo medio cuentan como uno: pocos-medios', () => {
  const t = 'El Gobierno anunció un nuevo esquema de subsidios';
  const a = [art('Clarín', t), art('clarín', t), art('Infobae', t)];
  assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'pocos-medios' });
});

test('área chica: 2 medios alcanzan (por sección o por palabras del título)', () => {
  const t = 'El INTA presentó una nueva variedad de trigo resistente a la sequía';
  const a = [art('Clarín', t), art('Infobae', t)];
  assert.deepEqual(elegir(hist(t), a, opc()), { sale: true, motivo: 'area-chica-2' });
  const t2 = 'Aprobaron el nuevo régimen de cuotas';
  const b = [art('Clarín', t2), art('Infobae', t2)];
  assert.equal(elegir(hist(t2), b, opc()).motivo, 'pocos-medios');
  assert.equal(elegir(hist(t2, { seccion: 'Salud' }), b, opc()).motivo, 'area-chica-2');
  assert.equal(elegir(hist(t2, { seccion: 'Política' }), b, opc()).motivo, 'pocos-medios');
});

test('se respetan los mínimos pasados por opciones', () => {
  const t = 'El Gobierno anunció un nuevo esquema de subsidios';
  const a = [art('Clarín', t), art('Infobae', t)];
  assert.equal(elegir(hist(t), a, opc({ minimoNacional: 2 })).sale, true);
  assert.equal(elegir(hist(t), a, opc({ minimoNacional: 4 })).sale, false);
});

test('pedido: sale con una sola fuente', () => {
  const a = [art('Clarín', 'Algo de poco interés')];
  assert.deepEqual(elegir(hist(a[0].titulo), a, opc({ pedida: true })), { sale: true, motivo: 'pedido' });
});

test('extranjero sin argentino', () => {
  const t = 'Rusia lanzó un nuevo ataque con drones sobre Ucrania';
  const a = [art('Clarín', t), art('La Nación', t), art('Infobae', t)];
  assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'extranjero-sin-argentino' });
});

test('extranjero con un argentino en el título sí sale', () => {
  const t = 'Milei viajará a Estados Unidos para reunirse con Trump';
  const a = [art('Clarín', t), art('La Nación', t), art('Infobae', t)];
  assert.equal(elegir(hist(t), a, opc()).sale, true);
});

test('horóscopo, lotería, cotización y sorteos', () => {
  for (const t of ['Horóscopo de hoy: qué le depara a cada signo', 'Quiniela de la tarde: resultados', 'Dólar hoy: a cuánto cotiza', 'Sorteo de un auto 0 km entre los clientes']) {
    const a = [art('Clarín', t), art('La Nación', t), art('Infobae', t)];
    assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'horoscopo-loteria-cotizacion' }, t);
  }
});

test('lo contado por 8 medios o más sale aunque el tope esté lleno, y no lo gasta', () => {
  const t = 'El Gobierno anunció un nuevo esquema de subsidios';
  const medios = Array.from({ length: MEDIOS_MUY_CONTADA }, (_, i) => art(`Medio ${i}`, t));
  assert.deepEqual(elegir(hist(t), medios, opc({ nacionalesHoy: 500, topeNacional: 60 })), { sale: true, motivo: 'muy-contada' });
  assert.deepEqual(elegir(hist(t), medios.slice(1), opc({ nacionalesHoy: 500, topeNacional: 60 })), { sale: false, motivo: 'tope-nacional' });
});

test('minimoDelDia: sábados y domingos de Balcarce rige el mínimo del fin de semana (7/11: 34 notas en un sábado)', () => {
  const a = (cuando) => new Date(`${cuando}:00.000Z`);
  assert.equal(minimoDelDia(4, 3, a('2026-11-07T15:00')), 3); // sábado
  assert.equal(minimoDelDia(4, 3, a('2026-11-08T23:00')), 3); // domingo 20:00
  assert.equal(minimoDelDia(4, 3, a('2026-11-09T02:59')), 3); // domingo 23:59 en Balcarce, lunes en UTC
  assert.equal(minimoDelDia(4, 3, a('2026-11-09T03:00')), 4); // lunes 0:00
  assert.equal(minimoDelDia(4, 3, a('2026-11-06T15:00')), 4); // viernes
  assert.equal(minimoDelDia(4, 0, a('2026-11-07T15:00')), 4); // sin variable, el de siempre
});

test('cupoNacional: el tope se reparte parejo de 6 a 22 de Balcarce', () => {
  const a = (cuando) => new Date(`${cuando}:00.000Z`); // UTC: Balcarce son 3 horas menos
  assert.equal(cupoNacional(60, a('2026-11-06T05:00')), 0); // 2:00
  assert.equal(cupoNacional(60, a('2026-11-06T09:00')), 0); // 6:00
  assert.equal(cupoNacional(60, a('2026-11-06T17:00')), 30); // 14:00, la mitad
  assert.equal(cupoNacional(60, a('2026-11-06T19:45')), 41); // 16:45: la hora a la que se cortó el 6/11
  assert.equal(cupoNacional(60, a('2026-11-07T01:00')), 60); // 22:00
  assert.equal(cupoNacional(60, a('2026-11-07T02:59')), 60); // 23:59
});

test('tope nacional: frena nacionales pero nunca Balcarce ni pedidos', () => {
  const t = 'El Gobierno anunció un nuevo esquema de subsidios';
  const a = [art('Clarín', t), art('La Nación', t), art('Infobae', t)];
  assert.deepEqual(elegir(hist(t), a, opc({ nacionalesHoy: 100 })), { sale: false, motivo: 'tope-nacional' });
  assert.equal(elegir(hist(t), a, opc({ nacionalesHoy: 99 })).sale, true);
  const b = [art('Diario Balcarce', 'Balcarce: abrió la inscripción', { alcance: 'balcarce' })];
  assert.equal(elegir(hist(b[0].titulo), b, opc({ nacionalesHoy: 500 })).sale, true);
  assert.equal(elegir(hist(t), a, opc({ nacionalesHoy: 500, pedida: true })).sale, true);
});

test('vieja: más de 24 h afuera, 36 h si es de Balcarce', () => {
  const t = 'El Gobierno anunció un nuevo esquema de subsidios';
  const a = [art('Clarín', t), art('La Nación', t), art('Infobae', t)];
  assert.deepEqual(elegir(hist(t, { fechaHecho: hace(25) }), a, opc()), { sale: false, motivo: 'vieja' });
  assert.equal(elegir(hist(t, { fechaHecho: hace(23) }), a, opc()).sale, true);
  const b = [art('Diario Balcarce', 'Balcarce: cortes de luz programados', { alcance: 'balcarce' })];
  assert.equal(elegir(hist(b[0].titulo, { fechaHecho: hace(30) }), b, opc()).sale, true);
  assert.deepEqual(elegir(hist(b[0].titulo, { fechaHecho: hace(40) }), b, opc()), { sale: false, motivo: 'vieja' });
});

test('el pronóstico de otros medios no sale, ni de Balcarce; las alertas y los temporales sí (caso real 23/11: Punto Noticias)', () => {
  for (const t of ['El pronóstico anticipa un fin de semana caluroso en Balcarce', 'Cómo estará el tiempo este fin de semana en Balcarce', 'Pronóstico extendido: llega el calor']) {
    const a = [art('Punto Noticias', t, { alcance: 'balcarce' })];
    assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'pronostico-ajeno' }, t);
  }
  for (const t of ['Alerta amarilla por tormentas en Balcarce: el pronóstico del SMN', 'Temporal en Balcarce: árboles caídos y calles anegadas']) {
    assert.equal(elegir(hist(t), [art('Punto Noticias', t, { alcance: 'balcarce' })], opc()).sale, true, t);
  }
});

test('las farmacias de turno de otros medios no salen: el sitio tiene la suya (caso real 27/11: Radio Gabal, con su placa, salió hasta en redes)', () => {
  for (const t of ['Farmacias de turno: cuáles atenderán durante el fin de semana', 'El cronograma de farmacias de turno en Balcarce para este fin de semana', 'Turnos de farmacias del lunes 23 al domingo 29', 'Qué farmacias atienden este domingo en Balcarce']) {
    const a = [art('Radio Gabal (FM 104.1)', t, { alcance: 'balcarce' })];
    assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'farmacia-de-turno-ajena' }, t);
  }
  const ok = 'Abrió una nueva farmacia en el barrio Norte';
  assert.equal(elegir(hist(ok), [art('Radio Gabal (FM 104.1)', ok, { alcance: 'balcarce' })], opc()).sale, true);
});

test('las efemérides de otros medios no salen nunca, ni de Balcarce (caso real 3/11: «Efemérides del 3 de noviembre», Radio Gabal)', () => {
  for (const t of ['Efemérides del 3 de noviembre: un repaso por hitos históricos', 'Un día como hoy nacía Juan Manuel Fangio', 'Santoral: qué santo se celebra hoy']) {
    const a = [art('Radio Gabal (FM 104.1)', t, { alcance: 'balcarce' })];
    assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'efemerides-ajenas' }, t);
  }
  const ok = 'Balcarce celebra el aniversario del Club Ferroviarios';
  assert.equal(elegir(hist(ok), [art('Radio Gabal (FM 104.1)', ok, { alcance: 'balcarce' })], opc()).sale, true);
});

// Caso real del 14/11/2026: SpaceX atrapó la Starship y Radar no la publicó (pocas fuentes de tecnología y palabras que no la reconocían).
test('IA, tecnología y espacio: las palabras nuevas la reconocen como área chica (también en inglés)', () => {
  for (const t of ['SpaceX hizo historia: capturó por primera vez una nave Starship', 'Anthropic presentó Claude Opus 5.5',
    'Nvidia supera los 5 billones de dólares', 'SpaceX successfully catches Starship after launch', 'OpenAI lanzó un nuevo modelo de IA']) {
    assert.ok(['Tecnología', 'Ciencia'].includes(areaChica({}, t)), t);
  }
  assert.equal(areaChica({}, 'Se llama Juan y ganó la maratón'), null);
});

test('un feed de Tecnología o Ciencia da el área aunque el título no la diga; mira todos los títulos, no sólo el primero', () => {
  const F = new Map([['tn-tecno', { seccion: 'Tecnología' }], ['clarin-politica', { seccion: 'Política' }]]);
  assert.equal(areaChica({}, 'Cambia todo desde el lunes', [{ fuenteId: 'tn-tecno' }], F), 'Tecnología');
  assert.equal(areaChica({}, 'Cambia todo desde el lunes', [{ fuenteId: 'clarin-politica' }], F), null);
  assert.equal(areaChica({}, ['Cambia todo desde el lunes', 'SpaceX catches Starship']), 'Ciencia');
});

test('Starship: un medio de acá y uno en inglés alcanzan; sólo medios en inglés piden 3; la tecnología de afuera no pide un argentino', () => {
  const F = new Map([['engadget', { seccion: 'Tecnología', idioma: 'en' }], ['cnbc-tech', { seccion: 'Tecnología', idioma: 'en' }],
    ['bbc-tech', { seccion: 'Tecnología', idioma: 'en' }], ['tn-tecno', { seccion: 'Tecnología' }]]);
  const t = 'SpaceX hizo historia: capturó por primera vez una nave Starship';
  const en = (m, f) => art(m, 'SpaceX catches Starship upper stage', { fuenteId: f });
  assert.equal(elegir(hist(t), [art('TN', t, { fuenteId: 'tn-tecno' }), en('Engadget', 'engadget')], opc({ fuentes: F })).motivo, 'area-chica-2');
  assert.equal(elegir(hist(t), [en('Engadget', 'engadget'), en('CNBC', 'cnbc-tech')], opc({ fuentes: F })).motivo, 'pocos-medios');
  assert.equal(elegir(hist(t), [en('Engadget', 'engadget'), en('CNBC', 'cnbc-tech'), en('BBC', 'bbc-tech')], opc({ fuentes: F })).motivo, 'nacional-3');
  const china = 'China presentó un nuevo modelo de inteligencia artificial';
  assert.equal(elegir(hist(china), [art('Clarín', china), art('La Nación', china)], opc()).motivo, 'area-chica-2');
});

test('extranjero sin argentino pero muy contado (8 medios o más): sale como internacional (Hernán, 10/12/2026)', () => {
  const t = 'Rusia lanzó un nuevo ataque con drones sobre Ucrania';
  const a = ['Clarín', 'La Nación', 'Infobae', 'Página 12', 'Perfil', 'TN', 'Ámbito', 'El Cronista'].map((m) => art(m, t));
  assert.deepEqual(elegir(hist(t), a, opc()), { sale: true, motivo: 'internacional' });
});

test('extranjero sin argentino aunque el país no esté en la lista: lo frenan las fuentes del mundo (Serbia, 12/12/2026)', () => {
  const t = 'Una serie de explosiones en una fábrica de explosivos dejó al menos 700 heridos';
  const a = [art('La Nación', t, { url: 'https://www.lanacion.com.ar/el-mundo/explosiones-nid1/' }), art('BBC Mundo', t, { url: 'https://www.bbc.com/mundo/articles/c1' }), art('Infobae', t, { url: 'https://www.infobae.com/america/mundo/2026/12/12/x/' })];
  assert.deepEqual(elegir(hist(t), a, opc()), { sale: false, motivo: 'extranjero-sin-argentino' });
  // con algo argentino en el título o con una fuente de la sección Sociedad, sigue su camino
  const ar = [art('La Nación', t + ' con víctimas argentinas', { url: 'https://www.lanacion.com.ar/el-mundo/x/' }), art('BBC Mundo', t + ' con víctimas argentinas', { url: 'https://www.bbc.com/mundo/articles/c1' }), art('Infobae', t + ' con víctimas argentinas')];
  assert.notEqual(elegir(hist(t + ' con víctimas argentinas'), ar, opc()).motivo, 'extranjero-sin-argentino');
});
