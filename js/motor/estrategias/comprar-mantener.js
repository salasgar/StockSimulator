import { IND, vaciar, porCien } from './comunes.js';

// Memoria: huecos 0-3, qué empresas son las suyas (16 por hueco, hasta 64 casillas). La comparten otras estrategias.
const HUECOS = 4;
// Lo ajeno por debajo de esta parte del patrimonio son restos que aún no ha podido vender: la cartera ya está montada.
const RESTOS = 0.02;
const bit = (j) => 1 << (j % 16);
export const marcada = (mem, j) => (mem[Math.floor(j / 16)] & bit(j)) !== 0;
export const marcar = (mem, j) => { mem[Math.floor(j / 16)] |= bit(j); };
const borrar = (mem, j) => { mem[Math.floor(j / 16)] &= ~bit(j); };
/** Las que han desaparecido dejan de ser suyas: su casilla puede ocuparla otra empresa. */
export function olvidarMuertas(ctx, mem) { for (let j = 0; j < HUECOS * 16; j++) if (marcada(mem, j) && !(j < ctx.M && ctx.viva[j])) borrar(mem, j); }
export function cuantasMarcadas(ctx, mem) { let n = 0; for (let j = 0; j < ctx.M; j++) if (marcada(mem, j)) n++; return n; }

/** Completa (o recorta) sus empresas hasta n, sorteando sin repetir: la grande tiene más probabilidades de salir. */
export function sortearEmpresas(ctx, mem, n) {
  let tiene = cuantasMarcadas(ctx, mem);
  for (; tiene > n; tiene--) {
    let k = ctx.entero(tiene);
    for (let j = 0; j < ctx.M; j++) if (marcada(mem, j) && k-- === 0) { borrar(mem, j); break; }
  }
  for (; tiene < n; tiene++) {
    let total = 0, elegida = -1;
    for (let j = 0; j < ctx.M; j++) if (ctx.viva[j] && !marcada(mem, j)) total += ctx.dato(j, IND.PESO);
    let u = ctx.uniforme() * total;
    for (let j = 0; j < ctx.M; j++) {
      if (!ctx.viva[j] || marcada(mem, j)) continue;
      elegida = j;
      u -= ctx.dato(j, IND.PESO);
      if (u < 0) break;
    }
    if (elegida < 0) return;
    marcar(mem, elegida);
  }
}

export default {
  id: 'comprar-mantener', nombre: 'Comprar y mantener', familia: 'otras',
  descripcion: 'Elige unas cuantas empresas por sorteo (las grandes salen más), las compra y no las vende nunca, salvo que necesite dinero para sus gastos. Lo que cobra de dividendos lo mete en la que menos pesa en su cartera.',
  representa: 'La «cartera de la lata de café» de Robert Kirby: compra, guárdalo y olvídate.',
  genes: [],
  periodo: [63, 252], matizable: false, apalanca: false,

  nacer(ctx, yo) { sortearEmpresas(ctx, yo.mem, Math.min(yo.gc.n, ctx.vivas)); },

  decidir(ctx, yo, salida) {
    const { mem } = yo;
    olvidarMuertas(ctx, mem);
    if (!cuantasMarcadas(ctx, mem)) sortearEmpresas(ctx, mem, Math.min(yo.gc.n, ctx.vivas));
    const n = cuantasMarcadas(ctx, mem), invertible = yo.patrimonio - yo.reserva;
    let ajeno = 0;
    for (let a = 0; a < ctx.A; a++) {
      if (!(yo.acciones[a] > 0) || (a < ctx.M && marcada(mem, a))) continue;
      salida.peso[a] = 0;                             // lo que traía y no le tocó en el sorteo
      ajeno += yo.acciones[a] * ctx.precio[a];
    }
    if (ajeno > RESTOS * yo.patrimonio) {             // aún está montando la cartera: partes iguales en las suyas
      for (let j = 0; j < ctx.M; j++) if (marcada(mem, j) && yo.acciones[j] * ctx.precio[j] < invertible / n) salida.peso[j] = 1 / n;
      return;
    }
    if (!(yo.caja > yo.reserva)) return;
    let menor = -1;
    for (let j = 0; j < ctx.M; j++) {
      if (marcada(mem, j) && (menor < 0 || yo.acciones[j] * ctx.precio[j] < yo.acciones[menor] * ctx.precio[menor])) menor = j;
    }
    // peso 1 = «todo lo que se pueda»: solo se gasta el efectivo libre, así que nunca vende
    if (menor >= 0) salida.peso[menor] = 1;
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: tiene empresas sueltas.';
    if (marcada(yo.mem, a)) return `Le tocó ${ctx.nombre[a]} en el sorteo del principio y no piensa venderla. Pesa un ${porCien(yo.peso[a])} de su dinero.`;
    return `${ctx.nombre[a]} no le salió en el sorteo: no la compra.`;
  },
};
