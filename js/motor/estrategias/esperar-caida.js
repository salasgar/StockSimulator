import { IND, mejores, porCien, euros } from './comunes.js';
import { marcada, marcar, olvidarMuertas } from './comprar-mantener.js';

const haCaido = (ctx, yo, j) => ctx.dato(j, IND.CAIDA252) > yo.g[0];
const gano = (ctx, yo, j) => ctx.precio[j] >= yo.coste[j] * (1 + yo.g[1]);

export default {
  id: 'esperar-caida', nombre: 'Esperar la caída', familia: 'contraria',
  descripcion: 'Guarda el dinero hasta que una empresa se desploma desde su máximo del último año. Entonces la compra y no la suelta hasta ganarle lo que se había propuesto.',
  representa: 'El que «compra en las caídas» (buy the dip) y espera con paciencia.',
  genes: [
    { clave: 'caida', nombre: 'Caída que espera', ayuda: 'Compra cuando el precio ha caído más de esto desde el máximo del año', min: 0.1, max: 0.6, escala: 'lineal', entero: false },
    { clave: 'objetivo', nombre: 'Ganancia que busca', ayuda: 'Vende cuando gana esto sobre lo que pagó', min: 0.1, max: 2, escala: 'log', entero: false },
  ],
  periodo: [1, 21], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const { puntos, lista } = ctx, { mem } = yo, n = Math.min(yo.gc.n, ctx.vivas);
    olvidarMuertas(ctx, mem);
    salida.peso.fill(0);
    let tiene = 0;
    for (let paso = 0; paso < 2; paso++) {
      for (let j = 0; j < ctx.M; j++) {
        puntos[j] = NaN;
        if (!ctx.viva[j] || (yo.acciones[j] > 0) !== (paso === 0)) continue;
        if (paso === 0 && gano(ctx, yo, j) && (marcada(mem, j) || haCaido(ctx, yo, j))) continue;   // recoge la ganancia
        if (haCaido(ctx, yo, j) || (paso === 0 && marcada(mem, j))) puntos[j] = ctx.dato(j, IND.CAIDA252);
      }
      const hay = mejores(ctx);
      for (let k = 0; k < hay; k++) {
        const j = lista[k];
        if (paso === 0 && marcada(mem, j)) {          // la que compró: la guarda; solo completa la compra si aún está caída
          salida.peso[j] = haCaido(ctx, yo, j) && tiene < n && yo.peso[j] < 1 / n ? 1 / n : NaN;
        } else if (tiene < n) {
          salida.peso[j] = 1 / n;
          marcar(mem, j);
        } else continue;
        tiene++;
      }
    }
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    if (yo.acciones[a] > 0) return `La compró tras una caída y espera a venderla por ${euros(yo.coste[a] * (1 + yo.g[1]))}.`;
    return `Está un ${porCien(ctx.dato(a, IND.CAIDA252))} por debajo de su máximo del año; la compraría si la caída pasa del ${porCien(yo.g[0], 0)}.`;
  },
};
