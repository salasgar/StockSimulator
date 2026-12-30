import { vaciar, porCien } from './comunes.js';

export default {
  id: 'oro-fijo', nombre: 'Siempre algo de oro', familia: 'otras',
  descripcion: 'Tiene siempre una parte fija en oro y el resto en el fondo de todo el mercado. Solo compra o vende cuando alguno de los dos pesos se aparta demasiado del suyo.',
  representa: 'Quien guarda «un poco de oro» por si acaso y de vez en cuando vuelve a ajustar el reparto.',
  genes: [
    { clave: 'parte', nombre: 'Parte en oro', ayuda: 'Parte del dinero que quiere tener en oro', min: 0.05, max: 0.3, escala: 'lineal', entero: false },
    { clave: 'tolera', nombre: 'Desviación permitida', ayuda: 'Cuánto puede apartarse un peso del suyo antes de corregirlo', min: 0.02, max: 0.1, escala: 'lineal', entero: false },
  ],
  periodo: [21, 126], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, metales: true,
  tolerancia: (yo) => yo.g[1],

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = 1 - yo.g[0];
    if (ctx.ORO >= 0) salida.peso[ctx.ORO] = yo.g[0];
  },

  explicar(ctx, yo, a) {
    if (a === ctx.ORO) return `Quiere un ${porCien(yo.g[0], 0)} de su dinero en oro y ahora tiene un ${porCien(yo.peso[a], 0)}. Corrige cuando se aleja más de ${porCien(yo.g[1], 0)}.`;
    if (a === ctx.FONDO_INDICE) return `Lo que no tiene en oro, un ${porCien(1 - yo.g[0], 0)}, lo tiene en el fondo de todo el mercado${ctx.ORO < 0 ? ' (aquí no hay oro: su parte queda en efectivo)' : ''}.`;
    return 'No compra nada más: solo oro y el fondo de todo el mercado.';
  },
};
