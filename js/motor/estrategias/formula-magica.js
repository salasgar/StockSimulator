import { IND, carteraDeMejores, porCien, numero } from './comunes.js';

export default {
  id: 'formula-magica', nombre: 'Fórmula mágica', familia: 'factores',
  descripcion: 'Ordena las empresas dos veces, por lo baratas y por lo rentables que son, suma los dos puestos y compra las que quedan mejor.',
  representa: 'La «fórmula mágica» de Joel Greenblatt: buenas empresas a buen precio.',
  genes: [],
  periodo: [63, 252], matizable: true, apalanca: false, porDefecto: false,

  prepararDia(ctx) {
    const c = ctx.comun;
    if (!c.nota) c.nota = new Float64Array(ctx.M);
    const vale = (j) => ctx.viva[j] && Number.isFinite(ctx.dato(j, IND.PER)) && Number.isFinite(ctx.dato(j, IND.ROE));
    for (let j = 0; j < ctx.M; j++) {
      c.nota[j] = NaN;
      if (!vale(j)) continue;
      let puestos = 0;                                // cuántas la ganan en cada lista
      for (let q = 0; q < ctx.M; q++) {
        if (!vale(q)) continue;
        if (ctx.dato(q, IND.PER) < ctx.dato(j, IND.PER)) puestos++;
        if (ctx.dato(q, IND.ROE) > ctx.dato(j, IND.ROE)) puestos++;
      }
      c.nota[j] = -puestos;
    }
  },

  decidir(ctx, yo, salida) {
    for (let j = 0; j < ctx.M; j++) ctx.puntos[j] = ctx.comun.nota[j];
    carteraDeMejores(ctx, yo, salida, yo.gc.n);
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const datos = `PER ${numero(ctx.dato(a, IND.PER))} y rentabilidad del ${porCien(ctx.dato(a, IND.ROE))}`;
    return yo.acciones[a] > 0 ? `La tiene por barata y rentable a la vez: ${datos}.` : `Sumando precio y rentabilidad no llega a las primeras: ${datos}.`;
  },
};
