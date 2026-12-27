import { DER } from '../contratos.js';
import { TOLERANCIA_FIJA, soloFondo, valorFondo, contratosPara, tenido, cerrarSalvo, ajustar, porCien } from './comunes.js';

/** Sesiones del seguro que compra (y, si no hay de ese plazo, el segundo intento), y con cuántas de vida lo cambia. */
const PLAZO = 62, OTRO_PLAZO = 50, RENOVAR = 10;

export default {
  id: 'asegurado', nombre: 'Asegurado', familia: 'otras',
  descripcion: 'Lo tiene todo en el fondo del mercado y paga un seguro contra las caídas: opciones de venta que cobran si la bolsa baja demasiado.',
  representa: 'Quien quiere estar en bolsa sin poder perderlo todo, y paga por ello todos los trimestres.',
  genes: [
    { clave: 'parte', nombre: 'Parte asegurada', ayuda: 'Parte de su fondo que asegura', min: 0.5, max: 1, escala: 'lineal', entero: false },
    { clave: 'lejos', nombre: 'Caída sin cubrir', ayuda: 'Cuánto por debajo del precio de hoy está el precio pactado', min: 0.05, max: 0.2, escala: 'lineal', entero: false },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    soloFondo(ctx, salida, 1);
    const d = ctx.deriv;
    if (!d) return;
    const seguro = (k, n) => n > 0 && d.tipo(k) === DER.VENTA && d.subyacente(k) === 0;
    let c = tenido(yo, (k, n) => seguro(k, n) && d.quedan(k) >= RENOVAR);
    const vigente = c >= 0;
    if (!vigente) {
      c = d.buscar(0, DER.VENTA, PLAZO, 1 - yo.g[1]);
      if (c < 0) c = d.buscar(0, DER.VENTA, OTRO_PLAZO, 1 - yo.g[1]);
      if (c < 0) return;                             // no hay con qué renovar: se queda con el viejo
    }
    cerrarSalvo(yo, salida, c);
    const n = contratosPara(d, c, yo.g[0] * valorFondo(ctx, yo));
    if (vigente) ajustar(yo, salida, c, n); else if (n) salida.contrato(c, n);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: tiene el fondo y lo asegura.';
    return `Todo en el fondo. Asegura un ${porCien(yo.g[0], 0)} contra caídas de más de un ${porCien(yo.g[1], 0)}, y renueva el seguro cuando le quedan menos de ${RENOVAR} sesiones.`;
  },
};
