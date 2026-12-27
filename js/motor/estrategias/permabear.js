import { IND, vaciar, porCien } from './comunes.js';

// Memoria: 0 = la bolsa está hundida (hasta que recupera la mitad), 1 = día en que se hundió + 1.
export default {
  id: 'permabear', nombre: 'Permabear o pánico', familia: 'otras',
  descripcion: 'Desconfía de la bolsa. Unos tienen casi todo guardado y solo compran cuando se hunde; otros están dentro y, asustados, venden justo después de la caída.',
  representa: 'El agorero que siempre espera el desplome, y el inversor que vende presa del pánico en el peor momento.',
  genes: [
    { clave: 'suelo', nombre: 'Parte en bolsa cuando desconfía', ayuda: 'Lo que deja en bolsa mientras está asustado o esperando', min: 0, max: 0.4, escala: 'lineal', entero: false },
    { clave: 'hundido', nombre: 'Caída que considera un hundimiento', ayuda: 'Caída del índice desde su máximo histórico', min: 0.15, max: 0.6, escala: 'lineal', entero: false },
    { clave: 'panico', nombre: 'Es de los que entran en pánico', ayuda: '0 = compra en el hundimiento; 1 = vende en el hundimiento', min: 0, max: 1, escala: 'lineal', entero: true },
    { clave: 'castigo', nombre: 'Lo que dura el susto', ayuda: 'Sesiones que pasa fuera de la bolsa quien ha vendido por pánico', min: 21, max: 504, escala: 'log', entero: true },
  ],
  periodo: [5, 21], matizable: true, fijaExposicion: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const [suelo, hundido, panico, castigo] = yo.g, { mem } = yo, caida = ctx.dato(ctx.FONDO_INDICE, IND.CAIDA_MAX);
    if (!mem[0] && caida > hundido) { mem[0] = 1; mem[1] = ctx.dia + 1; }
    else if (mem[0] && caida < hundido / 2) mem[0] = 0;
    const asustado = mem[1] > 0 && ctx.dia - (mem[1] - 1) < castigo;
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = panico ? (asustado ? suelo : 1) : (mem[0] ? 1 : suelo);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: entra y sale de la bolsa entera con el fondo índice.';
    const c = porCien(ctx.dato(a, IND.CAIDA_MAX), 0);
    if (yo.g[2]) return `Suele estar dentro, pero vende por miedo si la bolsa cae un ${porCien(yo.g[1], 0)}. Ahora está un ${c} por debajo de su máximo.`;
    return `Guarda el dinero y solo entra del todo si la bolsa cae un ${porCien(yo.g[1], 0)}. Ahora está un ${c} por debajo de su máximo.`;
  },
};
