import { IND, mejores, numero } from './comunes.js';
import { marcada, marcar, olvidarMuertas } from './comprar-mantener.js';

/**
 * Cartera de hasta n empresas a partes iguales con regla de compra y regla de venta (la usan otras estrategias).
 * regla = { puntua, compra, vende }, funciones (ctx, yo, j). Sigue con las que ya tiene (compradas por su regla, o que hoy
 * compraría) mientras no toque venderlas; los huecos, con las mejores que cumplen la de compra. Lo demás, fuera.
 * Si no llegan a n, el dinero se reparte entre las que haya, como en carteraDeMejores: no se queda parado.
 */
export function carteraConSalida(ctx, yo, salida, regla) {
  const { puntos, lista } = ctx, { mem } = yo, n = Math.min(yo.gc.n, ctx.vivas);
  olvidarMuertas(ctx, mem);
  salida.peso.fill(0);
  let puestas = 0;
  for (let paso = 0; paso < 2; paso++) {              // primero las que ya tiene; después, compras
    for (let j = 0; j < ctx.M; j++) {
      puntos[j] = NaN;
      if (!ctx.viva[j] || (yo.acciones[j] > 0) !== (paso === 0) || regla.vende(ctx, yo, j)) continue;
      if (!regla.compra(ctx, yo, j) && !(paso === 0 && marcada(mem, j))) continue;
      const x = regla.puntua(ctx, yo, j);
      puntos[j] = x === x ? x : -1e300;               // sin dato para ordenar: al final, pero no por eso se vende
    }
    const hay = mejores(ctx);
    for (let k = 0; k < hay && puestas < n; k++, puestas++) { salida.peso[lista[k]] = 1; marcar(mem, lista[k]); }
  }
  for (let j = 0; j < ctx.M; j++) if (salida.peso[j] > 0) salida.peso[j] = 1 / puestas;
}

const per = (ctx, j) => ctx.dato(j, IND.PER);
const REGLA = {
  puntua: (ctx, yo, j) => -per(ctx, j),
  compra: (ctx, yo, j) => per(ctx, j) < yo.g[0],
  vende: (ctx, yo, j) => per(ctx, j) > yo.g[0] * yo.g[1],
};
const veces = (x) => (x === Infinity ? 'no tiene PER porque pierde dinero' : `su PER es ${numero(x)}`);

export default {
  id: 'per', nombre: 'PER', familia: 'valor',
  descripcion: 'Solo mira el PER: cuántos años de beneficios cuesta la empresa. Compra las más baratas por ese número y las vende cuando se encarecen.',
  representa: 'El inversor que compra «PER bajos». Sanjoy Basu vio en 1977 que esas empresas habían rendido más que las caras.',
  genes: [
    { clave: 'perCompra', nombre: 'PER de compra', ayuda: 'Solo compra si el PER está por debajo', min: 5, max: 25, escala: 'lineal', entero: false },
    { clave: 'razonVenta', nombre: 'Margen de venta', ayuda: 'Vende cuando el PER pasa de tantas veces el de compra', min: 1.1, max: 3, escala: 'lineal', entero: false },
  ],
  periodo: [21, 252], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) { carteraConSalida(ctx, yo, salida, REGLA); },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const x = per(ctx, a), reglas = `compra por debajo de ${numero(yo.g[0])} y vende por encima de ${numero(yo.g[0] * yo.g[1])}`;
    return `${yo.acciones[a] > 0 ? 'La tiene' : 'No la tiene'}: ${veces(x)}, y este inversor ${reglas}.`;
  },
};
