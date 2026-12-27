import { DER } from '../contratos.js';
import { vaciar, contratosPara, cerrarSalvo, ajustar, porCien } from './comunes.js';

const TOPE = 2;
/** Veces su patrimonio que quiere en futuros, con signo: a favor de lo que ha hecho el mercado, y menos cuanto más se mueve. */
function tamano(ctx, yo) {
  const [h, riesgo] = yo.g, r = ctx.rentabilidad(ctx.FONDO_INDICE, h), vol = ctx.deriv.real(0);
  if (!(vol > 0) || !(r > 0 || r < 0)) return 0;
  return Math.sign(r) * Math.min(TOPE, riesgo / vol);
}

export default {
  id: 'tendencia-futuros', nombre: 'Sigue la tendencia', familia: 'tendencia',
  descripcion: 'No tiene acciones. Compra futuros de la bolsa si viene subiendo y los vende si viene bajando, y arriesga menos cuando el mercado está agitado.',
  representa: 'Los fondos de «futuros gestionados». Moskowitz, Ooi y Pedersen estudiaron en 2012 la inercia de las series.',
  genes: [
    { clave: 'h', nombre: 'Sesiones que mira', ayuda: 'Plazo de la subida o bajada que sigue', min: 21, max: 252, escala: 'log', entero: true },
    { clave: 'riesgo', nombre: 'Riesgo que quiere', ayuda: 'Cuánto quiere que se mueva su patrimonio en un año', min: 0.05, max: 0.2, escala: 'lineal', entero: false },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    const d = ctx.deriv, c = d ? d.buscar(0, DER.FUTURO, 0) : -1;
    if (c < 0) return;
    cerrarSalvo(yo, salida, c);
    const x = tamano(ctx, yo), n = contratosPara(d, c, Math.abs(x) * yo.patrimonio);
    ajustar(yo, salida, c, x < 0 ? -n : n);
  },

  explicar(ctx, yo, a) {
    const base = `Sigue con futuros lo que haya hecho la bolsa en ${yo.g[0]} sesiones, buscando moverse un ${porCien(yo.g[1], 0)} al año.`;
    if (a !== ctx.FONDO_INDICE) return `No compra acciones. ${base}`;
    if (!ctx.deriv) return base;
    const x = tamano(ctx, yo);
    return `${base} Hoy quiere ${x < 0 ? 'vender' : 'comprar'} futuros por un ${porCien(Math.abs(x), 0)} de su patrimonio.`;
  },
};
