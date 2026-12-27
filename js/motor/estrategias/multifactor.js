import { IND, carteraDeMejores, porCien } from './comunes.js';

// Los cinco pesos se guardan sueltos y se usan repartidos para que sumen 1.
const gen = (clave, nombre, ayuda) => ({ clave, nombre, ayuda, min: 0, max: 1, escala: 'lineal', entero: false });
const FACTORES = [IND.PER, IND.R12_1, IND.ROE, IND.VOL252, IND.PESO], SIGNOS = [-1, 1, 1, -1, -1];
const NOMBRES = ['lo barata', 'la subida reciente', 'la rentabilidad', 'la tranquilidad', 'el tamaño pequeño'];

function peso(yo, f) {
  const s = yo.g[0] + yo.g[1] + yo.g[2] + yo.g[3] + yo.g[4];
  return s > 0 ? yo.g[f] / s : 0.2;
}

export default {
  id: 'multifactor', nombre: 'Multifactor', familia: 'factores',
  descripcion: 'Puntúa cada empresa por cinco cosas a la vez (si está barata, si ha subido, si es rentable, si es tranquila y si es pequeña) y compra las de mejor nota. Cada inversor da a cada cosa su propia importancia.',
  representa: 'La inversión por factores de Fama y French y de gestoras como AQR.',
  genes: [
    gen('wValor', 'Importancia de lo barato', 'Cuánto cuenta que el precio sea bajo para lo que gana'),
    gen('wInercia', 'Importancia de la subida', 'Cuánto cuenta haber subido en el último año, sin el último mes'),
    gen('wCalidad', 'Importancia de la rentabilidad', 'Cuánto cuenta ganar mucho con el dinero de los dueños'),
    gen('wCalma', 'Importancia de la tranquilidad', 'Cuánto cuenta que el precio se mueva poco'),
    gen('wPequena', 'Importancia del tamaño pequeño', 'Cuánto cuenta que la empresa sea pequeña'),
  ],
  periodo: [21, 126], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    for (let j = 0; j < ctx.M; j++) ctx.puntos[j] = ctx.viva[j] ? 0 : NaN;
    for (let f = 0; f < 5; f++) {
      const z = ctx.z(FACTORES[f]), w = SIGNOS[f] * peso(yo, f);
      for (let j = 0; j < ctx.M; j++) ctx.puntos[j] += w * z[j];
    }
    carteraDeMejores(ctx, yo, salida, yo.gc.n);
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    let k = 0;
    for (let f = 1; f < 5; f++) if (peso(yo, f) > peso(yo, k)) k = f;
    const que = `lo que más le importa es ${NOMBRES[k]} (${porCien(peso(yo, k), 0)} de la nota)`;
    return yo.acciones[a] > 0 ? `La tiene por su nota conjunta; ${que}.` : `Su nota conjunta no llega; ${que}.`;
  },
};
