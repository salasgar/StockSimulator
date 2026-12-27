import { DER } from '../contratos.js';
import { IND, TOLERANCIA_FIJA, soloFondo, tenido, cerrarSalvo, porCien, numero } from './comunes.js';

const esSuyo = (d) => (c, n) => n > 0 && d.tipo(c) === DER.COMPRA;

/** La opción de compra que compraría hoy: de la empresa con opciones que más ha subido en un mes; sin ninguna, del índice. */
function elegir(ctx, yo) {
  const d = ctx.deriv, [, lejos, plazo] = yo.g;
  let mejor = -1, sube = -Infinity;
  for (let j = 0; j < ctx.M; j++) {
    if (!ctx.viva[j] || !(ctx.dato(j, IND.R21) > sube)) continue;
    const u = d.de(j), c = u > 0 ? d.buscar(u, DER.COMPRA, plazo, 1 + lejos) : -1;
    if (c >= 0) { mejor = c; sube = ctx.dato(j, IND.R21); }
  }
  return mejor >= 0 ? mejor : d.buscar(0, DER.COMPRA, plazo, 1 + lejos);
}

export default {
  id: 'loteria', nombre: 'Lotería', familia: 'otras',
  descripcion: 'Tiene su dinero en el fondo de todo el mercado y gasta un poco en opciones de compra de lo que más ha subido: casi siempre pierde lo pagado y alguna vez cobra mucho.',
  representa: 'El particular que compra opciones baratas como quien compra lotería. Bryzgalova, Pavlova y Sikorskaya estudiaron en 2023 cuánto pierden.',
  genes: [
    { clave: 'parte', nombre: 'Parte en primas', ayuda: 'Parte de su patrimonio que gasta cada vez en opciones', min: 0.002, max: 0.03, escala: 'log', entero: false },
    { clave: 'lejos', nombre: 'Lo lejos que apunta', ayuda: 'Cuánto por encima del precio de hoy está el precio pactado', min: 0.02, max: 0.1, escala: 'lineal', entero: false },
    { clave: 'plazo', nombre: 'Plazo', ayuda: 'Sesiones hasta el vencimiento que busca', min: 10, max: 42, escala: 'lineal', entero: true },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    soloFondo(ctx, salida, 1);
    const d = ctx.deriv;
    if (!d) return;
    const suyo = tenido(yo, esSuyo(d));
    // una apuesta cada vez, y hasta el final: con una viva no compra otra
    if (suyo >= 0) {
      const t = yo.contratos;
      for (let k = 0; k < t.n; k++) if (!esSuyo(d)(t.c[k], t.pos[k])) salida.contrato(t.c[k], 0);
      return;
    }
    cerrarSalvo(yo, salida);
    const c = elegir(ctx, yo);
    if (c < 0) return;
    const n = Math.trunc(yo.g[0] * yo.patrimonio / d.prima(c, 1));
    if (n > 0) salida.contrato(c, n);
  },

  explicar(ctx, yo, a) {
    const base = `Todo en el fondo, salvo un ${porCien(yo.g[0])} que gasta en opciones de compra un ${porCien(yo.g[1], 0)} por encima del precio, a unas ${numero(yo.g[2], 0)} sesiones.`;
    if (a === ctx.FONDO_INDICE || a >= ctx.M) return base;
    return `No compra acciones sueltas; si esta es la que más ha subido en un mes, apuesta a que seguirá. ${base}`;
  },
};
