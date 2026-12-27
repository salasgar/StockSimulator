import { porCien, euros } from './comunes.js';
import { marcada, olvidarMuertas, cuantasMarcadas, sortearEmpresas } from './comprar-mantener.js';

const sube = (ctx, yo, j) => ctx.media(j, yo.g[0]) > (1 + yo.g[2]) * ctx.media(j, yo.g[1]);

export default {
  id: 'medias-moviles', nombre: 'Medias móviles', familia: 'tendencia',
  descripcion: 'Sigue unas cuantas empresas elegidas por sorteo. Tiene cada una solo mientras su precio medio reciente está por encima del precio medio de largo plazo; si no, guarda ese dinero.',
  representa: 'El análisis técnico: los cruces de medias, como la regla de las 200 sesiones de Meb Faber.',
  genes: [
    { clave: 'corta', nombre: 'Media corta', ayuda: 'Sesiones de la media reciente', min: 5, max: 60, escala: 'log', entero: true },
    { clave: 'larga', nombre: 'Media larga', ayuda: 'Sesiones de la media de largo plazo', min: 60, max: 300, escala: 'log', entero: true },
    { clave: 'filtro', nombre: 'Margen', ayuda: 'Cuánto debe superar la media corta a la larga para comprar', min: 0, max: 0.03, escala: 'lineal', entero: false },
  ],
  periodo: [1, 21], matizable: true, fijaExposicion: true, apalanca: false,

  nacer(ctx, yo) { sortearEmpresas(ctx, yo.mem, Math.min(yo.gc.n, ctx.vivas)); },

  decidir(ctx, yo, salida) {
    const { mem } = yo;
    olvidarMuertas(ctx, mem);
    sortearEmpresas(ctx, mem, Math.min(yo.gc.n, ctx.vivas));
    const n = cuantasMarcadas(ctx, mem);
    salida.peso.fill(0);
    for (let j = 0; j < ctx.M; j++) if (marcada(mem, j) && sube(ctx, yo, j)) salida.peso[j] = 1 / n;
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    if (!marcada(yo.mem, a)) return `${ctx.nombre[a]} no está entre las empresas que sigue.`;
    const medias = `su media reciente es ${euros(ctx.media(a, yo.g[0]))} y la de largo plazo ${euros(ctx.media(a, yo.g[1]))}`;
    return sube(ctx, yo, a) ? `La quiere porque sube: ${medias}.` : `No la quiere: ${medias}, y pide que la primera pase a la segunda en ${porCien(yo.g[2])}.`;
  },
};
