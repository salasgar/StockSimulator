import { vaciar, porCien } from './comunes.js';

const PARTE = 0.25;

export default {
  id: 'permanente', nombre: 'Cartera permanente', familia: 'otras',
  descripcion: 'Reparte su dinero en cuatro partes iguales: bolsa, oro, bonos y efectivo. Como aquí no hay bonos, su parte queda en efectivo: un 25 % en el fondo, un 25 % en oro y el resto a interés.',
  representa: 'La «cartera permanente» de Harry Browne, sin bonos largos.',
  genes: [
    { clave: 'desvio', nombre: 'Banda de reajuste', ayuda: 'Cuánto puede apartarse el fondo o el oro de su 25 % antes de corregirlo', min: 0.05, max: 0.15, escala: 'lineal', entero: false },
  ],
  periodo: [21, 63], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, metales: true,
  tolerancia: (yo) => yo.g[0],

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = PARTE;
    if (ctx.ORO >= 0) salida.peso[ctx.ORO] = PARTE;
  },

  explicar(ctx, yo, a) {
    if (a === ctx.ORO) return `Tiene un ${porCien(yo.peso[a], 0)} en oro porque la cartera permanente reparte en cuatro partes; corrige si se aparta más de ${porCien(yo.g[0], 0)} del 25 %.`;
    if (a === ctx.FONDO_INDICE) return `Tiene un ${porCien(yo.peso[a], 0)} en el fondo: la cartera permanente reparte en cuatro partes, y esta es la de bolsa.`;
    return 'Como aquí no hay bonos, su parte de bonos va al efectivo, junto con la de efectivo: la mitad de su dinero.';
  },
};
