// Lo normal del clima de Balcarce, mes por mes (enero = 0): promedio de la máxima y la mínima diarias (°C) y lluvia total del mes (mm).
// Es una tabla fija: se calculó con v3/sitio/scripts/normales-clima.mjs a partir del archivo de Open-Meteo (reanálisis ERA5), 1991-2020. No se pide en cada visita.
export const PERIODO_NORMAL = '1991-2020';
export const NORMALES = [
  {"max":26.9,"min":15.2,"lluvia":85.7},
  {"max":25.6,"min":15,"lluvia":72},
  {"max":23.3,"min":13.5,"lluvia":75.4},
  {"max":19.4,"min":10.4,"lluvia":75.4},
  {"max":15.7,"min":7.9,"lluvia":44.8},
  {"max":12.7,"min":5.2,"lluvia":47.5},
  {"max":11.9,"min":4,"lluvia":45.6},
  {"max":14.1,"min":5,"lluvia":50.4},
  {"max":15.8,"min":5.9,"lluvia":56.4},
  {"max":18.7,"min":8.3,"lluvia":79.6},
  {"max":22.1,"min":10.7,"lluvia":91.6},
  {"max":25.5,"min":13.4,"lluvia":80.2}
];
