import { IND, porCien } from './comunes.js';
import { carteraConSalida } from './per.js';

// El dato público de años sin recorte se queda en 9 como mucho.
const TOPE_ANOS = 9;
/** Parte del beneficio que reparte (Infinity si no gana dinero). */
const reparte = (ctx, j) => (ctx.dato(j, IND.BPA) > 0 ? ctx.dato(j, IND.DPA) / ctx.dato(j, IND.BPA) : Infinity);
const REGLA = {
  puntua: (ctx, yo, j) => ctx.dato(j, IND.DIV),
  compra: (ctx, yo, j) => ctx.dato(j, IND.DIV) > 0 && ctx.dato(j, IND.ANOS_SIN_RECORTE) >= Math.min(yo.g[0], TOPE_ANOS) && reparte(ctx, j) < yo.g[1],
  vende: (ctx, yo, j) => ctx.dato(j, IND.ANOS_SIN_RECORTE) < 1,
};

export default {
  id: 'dividendos', nombre: 'Dividendos', familia: 'valor',
  descripcion: 'Compra las empresas que más dividendo pagan por lo que cuestan, siempre que no lo hayan bajado en años y no repartan casi todo lo que ganan. Si lo recortan, las vende.',
  representa: 'Los que viven de las rentas: los «aristócratas del dividendo» y Geraldine Weiss.',
  genes: [
    { clave: 'anos', nombre: 'Años sin recorte', ayuda: 'Años seguidos sin bajar el dividendo que exige (se comprueban como mucho 9)', min: 1, max: 10, escala: 'lineal', entero: true },
    { clave: 'payMax', nombre: 'Reparto máximo', ayuda: 'Parte del beneficio que como mucho puede repartir la empresa', min: 0.4, max: 1, escala: 'lineal', entero: false },
  ],
  periodo: [63, 252], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) { carteraConSalida(ctx, yo, salida, REGLA); },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    return `${yo.acciones[a] > 0 ? 'La tiene' : 'No la tiene'}: da un ${porCien(ctx.dato(a, IND.DIV))} al año en dividendos y lleva ${ctx.dato(a, IND.ANOS_SIN_RECORTE)} años sin bajarlo.`;
  },
};
