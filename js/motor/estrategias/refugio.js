import { vaciar, porCien, numero, IND, TOLERANCIA_FIJA } from './comunes.js';

export default {
  id: 'refugio', nombre: 'Al oro cuando hay miedo', familia: 'otras',
  descripcion: 'Vive en el fondo de todo el mercado. Si el fondo cae mucho desde su máximo del año o se pone muy nervioso, pasa parte al oro; cuando se calma, vuelve.',
  representa: 'Quien compra oro «cuando la bolsa da miedo» y lo vende cuando pasa.',
  genes: [
    { clave: 'caida', nombre: 'Caída que asusta', ayuda: 'Caída del fondo desde su máximo del año a partir de la cual se refugia', min: 0.05, max: 0.25, escala: 'lineal', entero: false },
    { clave: 'nervios', nombre: 'Nervios que asustan', ayuda: 'Veces que la volatilidad de un mes supera a la del año para refugiarse', min: 1.5, max: 3, escala: 'log', entero: false },
    { clave: 'parte', nombre: 'Parte que pasa al oro', ayuda: 'Parte del fondo que pasa al oro al refugiarse', min: 0.3, max: 1, escala: 'lineal', entero: false },
  ],
  periodo: [1, 10], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, metales: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    const f = ctx.FONDO_INDICE, caida = ctx.dato(f, IND.CAIDA252), vol = ctx.dato(f, IND.VOL21) / ctx.dato(f, IND.VOL252);
    if (yo.mem[0] === 0) { if (caida > yo.g[0] || vol > yo.g[1]) yo.mem[0] = 1; }
    else if (caida < yo.g[0] / 2 && vol < 1) yo.mem[0] = 0;
    vaciar(ctx, salida);
    const oro = yo.mem[0] === 1 ? yo.g[2] : 0;        // con el oro apagado, esa parte queda en efectivo (el control del experimento 15)
    salida.peso[f] = 1 - oro;
    if (ctx.ORO >= 0) salida.peso[ctx.ORO] = oro;
  },

  explicar(ctx, yo, a) {
    const f = ctx.FONDO_INDICE, caida = ctx.dato(f, IND.CAIDA252), vol = ctx.dato(f, IND.VOL21) / ctx.dato(f, IND.VOL252);
    const estado = `El fondo está un ${porCien(caida, 0)} por debajo de su máximo del año y su volatilidad es ${numero(vol)} veces la del año.`;
    if (a === ctx.ORO) return yo.mem[0] === 1 ? `${estado} Tiene miedo (se asusta con más de ${porCien(yo.g[0], 0)} o ${numero(yo.g[1])} veces) y ha pasado un ${porCien(yo.g[2], 0)} del fondo al oro.` : `${estado} No tiene miedo, así que no tiene oro.`;
    return `${estado} ${yo.mem[0] === 1 ? (ctx.ORO < 0 ? 'Ha pasado parte a efectivo (aquí no hay oro)' : 'Está refugiado en oro') + '; vuelve al fondo cuando la caída baje de ' + porCien(yo.g[0] / 2, 0) + ' y se calme.' : 'Está en el fondo.'}`;
  },
};
