import { DER } from '../contratos.js';
import { vaciar, contratosPara, tenido, cerrarSalvo, porCien, numero } from './comunes.js';

const PLAZO = 21;

export default {
  id: 'aseguradora', nombre: 'Vende seguros', familia: 'otras',
  descripcion: 'Guarda su dinero en efectivo y cobra por asegurar a otros contra las caídas. Gana poco casi todos los meses y pierde mucho cuando la bolsa se hunde.',
  representa: 'Los fondos que venden opciones de venta para cobrar la prima.',
  genes: [
    { clave: 'veces', nombre: 'Cuánto asegura', ayuda: 'Veces su patrimonio que asegura', min: 0.3, max: 1.5, escala: 'lineal', entero: false },
    { clave: 'lejos', nombre: 'Caída que no paga', ayuda: 'Cuánto por debajo del precio de hoy está el precio pactado', min: 0, max: 0.1, escala: 'lineal', entero: false },
    { clave: 'exige', nombre: 'Prima que exige', ayuda: 'Volatilidad mínima a la que vende, en veces la de este último mes', min: 0.9, max: 1.4, escala: 'lineal', entero: false },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    const d = ctx.deriv;
    if (!d) return;
    let c = tenido(yo, (k, n) => n < 0 && d.tipo(k) === DER.VENTA && d.subyacente(k) === 0);
    cerrarSalvo(yo, salida, c);
    if (c < 0) c = d.buscar(0, DER.VENTA, PLAZO, 1 - yo.g[1]);
    if (c < 0) return;
    // lo vendido se deja vencer; solo completa lo que le falte, y la orden no vende por debajo de su precio
    const hay = -yo.tiene(c), quiere = contratosPara(d, c, yo.g[0] * yo.patrimonio), minimo = yo.g[2] * d.real(0);
    if (quiere - hay > yo.gc.banda * hay && minimo > 0) salida.contrato(c, -quiere, minimo);
    else if (hay > 0) salida.contrato(c, -hay);
  },

  explicar(ctx, yo, a) {
    const base = `vende seguros a un mes por ${numero(yo.g[0], 2)} veces su patrimonio, contra caídas de más de un ${porCien(yo.g[1], 0)}, y solo si le pagan una volatilidad de al menos ${numero(yo.g[2], 2)} veces la del último mes`;
    return a === ctx.FONDO_INDICE ? `No tiene el fondo: ${base}.` : `No compra acciones: ${base}.`;
  },
};
