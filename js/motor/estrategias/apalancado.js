import { vaciar, porCien, numero } from './comunes.js';

export default {
  id: 'apalancado', nombre: 'Apalancado', familia: 'otras',
  descripcion: 'Pide dinero prestado al banco para tener en bolsa más de lo que es suyo. Cuando la bolsa sube gana más; cuando baja pierde más y tiene que vender.',
  representa: 'Los fondos que invierten a crédito. Thurner, Farmer y Geanakoplos estudiaron cómo pueden convertir una caída pequeña en un desplome.',
  genes: [
    { clave: 'L', nombre: 'Apalancamiento', ayuda: 'Cuántas veces su patrimonio quiere tener en bolsa', min: 1.1, max: 3, escala: 'lineal', entero: false },
    { clave: 'tolerancia', nombre: 'Margen antes de reajustar', ayuda: 'Cuánto puede desviarse de su apalancamiento sin comprar ni vender', min: 0.05, max: 0.3, escala: 'lineal', entero: false },
  ],
  periodo: [1, 21], matizable: true, fijaExposicion: true, apalanca: true,

  decidir(ctx, yo, salida) {
    let sueltas = yo.acciones[ctx.FONDO_EQUI] > 0;
    for (let j = 0; j < ctx.M; j++) if (yo.acciones[j] > 0) sueltas = true;
    if (!sueltas && Math.abs(yo.peso[ctx.FONDO_INDICE] - yo.g[0]) <= yo.g[1]) return;
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = yo.g[0];
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: se endeuda para tener el fondo índice.';
    return `Quiere tener en este fondo ${numero(yo.g[0], 2)} veces su patrimonio, con dinero prestado. Ahora tiene el ${porCien(yo.peso[a], 0)}.`;
  },
};
