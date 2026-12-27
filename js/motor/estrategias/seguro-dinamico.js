import { DER } from '../contratos.js';
import { acotar } from '../mates.js';
import { IND, TOLERANCIA_FIJA, soloFondo, valorFondo, contratosPara, cerrarSalvo, ajustar, porCien } from './comunes.js';

const EN_FONDO = 0.85;
/** Parte de su fondo que quiere tener vendida a futuro según lo que haya caído el mercado desde su máximo del año. */
function vendida(ctx, yo) {
  const caida = ctx.dato(ctx.FONDO_INDICE, IND.CAIDA252), [empieza, todo] = yo.g;
  return caida === caida ? acotar((caida - empieza) / (todo - empieza), 0, 1) : 0;
}

export default {
  id: 'seguro-dinamico', nombre: 'Seguro de cartera de 1987', familia: 'otras',
  descripcion: 'No compra seguros: los fabrica. Cuanto más baja la bolsa, más futuros vende; cuando se recupera, los recompra.',
  representa: 'El «seguro de cartera» de los años ochenta, al que se señaló por el desplome del 19 de octubre de 1987.',
  genes: [
    { clave: 'empieza', nombre: 'Caída con la que empieza', ayuda: 'Caída desde el máximo del año a partir de la cual vende futuros', min: 0, max: 0.05, escala: 'lineal', entero: false },
    { clave: 'todo', nombre: 'Caída con la que cubre todo', ayuda: 'Caída con la que ya tiene vendido todo su fondo', min: 0.08, max: 0.25, escala: 'lineal', entero: false },
  ],
  periodo: [1, 5], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    soloFondo(ctx, salida, EN_FONDO);
    const d = ctx.deriv, c = d ? d.buscar(0, DER.FUTURO, 0) : -1;
    if (c < 0) return;                               // sin futuro hoy (o el que tiene vence): no hay nada que hacer
    cerrarSalvo(yo, salida, c);
    ajustar(yo, salida, c, -contratosPara(d, c, vendida(ctx, yo) * valorFondo(ctx, yo)));
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: tiene el fondo y lo cubre con futuros.';
    return `Un ${porCien(EN_FONDO, 0)} en el fondo. Empieza a vender futuros cuando la bolsa cae un ${porCien(yo.g[0])} desde su máximo del año y con un ${porCien(yo.g[1])} lo tiene todo cubierto. Ahora quiere cubrir un ${porCien(vendida(ctx, yo), 0)}.`;
  },
};
