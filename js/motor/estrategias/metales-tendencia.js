import { vaciar, porCien, TOLERANCIA_FIJA } from './comunes.js';

function suben(ctx, yo) {
  const r = [];
  for (const a of [ctx.ORO, ctx.PLATA]) if (a >= 0 && ctx.rentabilidad(a, yo.g[0]) > 0) r.push(a);
  return r;
}

export default {
  id: 'metales-tendencia', nombre: 'Persigue a los metales', familia: 'tendencia',
  descripcion: 'Tiene siempre una parte en el fondo de todo el mercado. El resto lo reparte entre los metales que han subido en el último periodo; si ninguno ha subido, lo deja en efectivo.',
  representa: 'Quien compra oro y plata cuando suben y los deja cuando dejan de subir.',
  genes: [
    { clave: 'h', nombre: 'Memoria', ayuda: 'Sesiones sobre las que mira si un metal ha subido', min: 21, max: 252, escala: 'log', entero: true },
    { clave: 'parte', nombre: 'Parte en metales', ayuda: 'Parte del dinero reservada a los metales (el fondo se queda con el resto, siempre)', min: 0.3, max: 1, escala: 'lineal', entero: false },
  ],
  periodo: [1, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, metales: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = 1 - yo.g[1];
    const s = suben(ctx, yo);
    for (const a of s) salida.peso[a] = yo.g[1] / s.length;
  },

  explicar(ctx, yo, a) {
    if (a === ctx.FONDO_INDICE) return `Mantiene un ${porCien(1 - yo.g[1], 0)} en el fondo de todo el mercado, suceda lo que suceda con los metales.`;
    if (a !== ctx.ORO && a !== ctx.PLATA) return 'Solo usa el fondo, el oro y la plata.';
    const s = suben(ctx, yo), sube = s.includes(a);
    return sube ? `Tiene un ${porCien(yo.g[1] / s.length, 0)} aquí porque ha subido en las últimas ${yo.g[0]} sesiones; reparte su parte en metales entre los que suben.`
      : `No lo tiene: no ha subido en las últimas ${yo.g[0]} sesiones.${s.length ? '' : ' Su parte en metales queda en efectivo.'}`;
  },
};
