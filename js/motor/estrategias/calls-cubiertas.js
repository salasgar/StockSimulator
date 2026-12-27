import { DER } from '../contratos.js';
import { TOLERANCIA_FIJA, soloFondo, valorFondo, contratosPara, tenido, cerrarSalvo, ajustar, porCien } from './comunes.js';

const EN_FONDO = 0.85, PLAZO = 21;

export default {
  id: 'calls-cubiertas', nombre: 'Alquila sus acciones', familia: 'otras',
  descripcion: 'Tiene el fondo de todo el mercado y cobra cada mes por dar a otros el derecho a comprárselo más caro. Gana la prima y, a cambio, renuncia a las grandes subidas.',
  representa: 'La «venta cubierta de opciones de compra», que venden muchos fondos de rentas.',
  genes: [
    { clave: 'parte', nombre: 'Parte que alquila', ayuda: 'Parte de su fondo sobre la que vende opciones', min: 0.3, max: 1, escala: 'lineal', entero: false },
    { clave: 'lejos', nombre: 'Subida que se reserva', ayuda: 'Cuánto por encima del precio de hoy está el precio pactado', min: 0.02, max: 0.1, escala: 'lineal', entero: false },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    soloFondo(ctx, salida, EN_FONDO);
    const d = ctx.deriv;
    if (!d) return;
    let c = tenido(yo, (k, n) => n < 0 && d.tipo(k) === DER.COMPRA && d.subyacente(k) === 0);
    cerrarSalvo(yo, salida, c);
    const tiene = c >= 0;
    if (!tiene) c = d.buscar(0, DER.COMPRA, PLAZO, 1 + yo.g[1]);
    if (c < 0) return;
    const n = -contratosPara(d, c, yo.g[0] * valorFondo(ctx, yo));
    if (tiene) ajustar(yo, salida, c, n); else if (n) salida.contrato(c, n);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: tiene el fondo y alquila las subidas.';
    return `Un ${porCien(EN_FONDO, 0)} en el fondo y el resto en efectivo. Sobre un ${porCien(yo.g[0], 0)} de ese fondo vende el derecho a comprarlo un ${porCien(yo.g[1], 0)} más caro dentro de un mes.`;
  },
};
