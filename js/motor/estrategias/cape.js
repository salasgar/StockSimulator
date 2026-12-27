import { IND, vaciar, porCien, numero } from './comunes.js';

/** Todo en bolsa si el PER de 10 años del mercado no pasa de «barato», nada si llega a «barato × veces», y en medio, en proporción. */
function quiere(ctx, yo) {
  const per = ctx.dato(ctx.FONDO_INDICE, IND.PER10), barato = yo.g[0], caro = barato * yo.g[1];
  return per <= barato ? 1 : per >= caro ? 0 : (caro - per) / (caro - barato);
}

export default {
  id: 'cape', nombre: 'CAPE', familia: 'valor',
  descripcion: 'Mira si la bolsa entera está cara o barata comparando su precio con lo que han ganado las empresas en los últimos 10 años. Cuanto más cara, menos tiene dentro.',
  representa: 'El indicador CAPE del premio Nobel Robert Shiller.',
  genes: [
    { clave: 'barato', nombre: 'PER que considera barato', ayuda: 'Con la bolsa a este PER de 10 años o menos, lo tiene todo dentro', min: 8, max: 18, escala: 'lineal', entero: false },
    { clave: 'veces', nombre: 'Cuándo se sale del todo', ayuda: 'Se queda sin nada cuando el PER llega a estas veces el que considera barato', min: 1.2, max: 2.5, escala: 'lineal', entero: false },
  ],
  periodo: [21, 252], matizable: true, fijaExposicion: true, apalanca: false, porDefecto: false,

  decidir(ctx, yo, salida) {
    const x = quiere(ctx, yo);
    if (x !== x) return;
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = x;
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: entra y sale de la bolsa entera con el fondo índice.';
    return `El PER de 10 años de la bolsa es ${numero(ctx.dato(a, IND.PER10))}: quiere tener dentro un ${porCien(quiere(ctx, yo), 0)}.`;
  },
};
