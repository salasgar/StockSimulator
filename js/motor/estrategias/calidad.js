import { IND, carteraDeMejores, porCien, numero } from './comunes.js';

export default {
  id: 'calidad', nombre: 'Calidad', familia: 'factores',
  descripcion: 'Busca empresas buenas: que ganen mucho con el dinero de sus dueños, deban poco y tengan beneficios estables. Elige las mejores, siempre que no estén carísimas.',
  representa: 'Los fondos de «calidad». Novy-Marx y la gestora AQR estudiaron que las empresas rentables, poco endeudadas y estables han rendido mejor de lo que cabría esperar.',
  genes: [
    { clave: 'perTope', nombre: 'PER máximo', ayuda: 'No compra empresas cuyo precio sea más que estas veces su beneficio anual', min: 15, max: 100, escala: 'log', entero: false },
  ],
  periodo: [63, 252], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const roe = ctx.z(IND.ROE), deuda = ctx.z(IND.DEUDA), vari = ctx.z(IND.VARBPA);
    for (let j = 0; j < ctx.M; j++) {
      const r = ctx.viva[j] ? ctx.dato(j, IND.ROE) : NaN;
      ctx.puntos[j] = r === r && ctx.dato(j, IND.PER) < yo.g[0] ? roe[j] - deuda[j] - vari[j] : NaN;
    }
    carteraDeMejores(ctx, yo, salida, yo.gc.n);
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const datos = `gana un ${porCien(ctx.dato(a, IND.ROE))} al año sobre el dinero de sus dueños y su PER es ${numero(ctx.dato(a, IND.PER))}`;
    return yo.acciones[a] > 0 ? `La tiene por su calidad: ${datos}.` : `Ahora no está entre las que elige: ${datos}.`;
  },
};
