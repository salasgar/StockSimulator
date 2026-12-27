import { DER } from '../contratos.js';
import { IND, carteraDeMejores, contratosPara, cerrarSalvo, ajustar, porCien, numero } from './comunes.js';

const EN_BOLSA = 0.85;

export default {
  id: 'valor-cubierto', nombre: 'Valor sin bolsa', familia: 'valor',
  descripcion: 'Compra las empresas de PER más bajo y vende futuros sobre toda la bolsa: gana si las suyas lo hacen mejor que las demás, suba o baje el mercado.',
  representa: 'Los fondos «neutrales al mercado» que compran valor y se cubren con el índice.',
  genes: [
    { clave: 'cubre', nombre: 'Parte cubierta', ayuda: 'Parte de sus acciones que compensa vendiendo futuros del índice', min: 0.5, max: 1, escala: 'lineal', entero: false },
    { clave: 'aguanta', nombre: 'Paciencia', ayuda: 'Conserva una empresa mientras siga entre tantas veces las que quiere tener', min: 1, max: 3, escala: 'lineal', entero: false },
  ],
  periodo: [21, 63], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,

  decidir(ctx, yo, salida) {
    for (let j = 0; j < ctx.M; j++) {
      const per = ctx.dato(j, IND.PER);
      ctx.puntos[j] = per > 0 && per < Infinity ? -per : NaN;
    }
    carteraDeMejores(ctx, yo, salida, yo.gc.n, Math.round(yo.g[1] * yo.gc.n));
    for (let j = 0; j < ctx.M; j++) salida.peso[j] *= EN_BOLSA;
    const d = ctx.deriv, c = d ? d.buscar(0, DER.FUTURO, 0) : -1;
    if (c < 0) return;
    let acciones = 0;
    for (let j = 0; j < ctx.M; j++) acciones += yo.acciones[j] * ctx.precio[j];
    cerrarSalvo(yo, salida, c);
    ajustar(yo, salida, c, -contratosPara(d, c, yo.g[0] * acciones));
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return `No usa fondos: elige empresas y vende futuros del índice por un ${porCien(yo.g[0], 0)} de lo que tiene.`;
    const per = ctx.dato(a, IND.PER), texto = per > 0 && per < Infinity ? `su PER es ${numero(per)}` : 'no tiene PER porque pierde dinero';
    return `${yo.acciones[a] > 0 ? 'La tiene' : 'No la tiene'}: ${texto}. Quiere las ${yo.gc.n} de PER más bajo, y cubre un ${porCien(yo.g[0], 0)} de su cartera.`;
  },
};
