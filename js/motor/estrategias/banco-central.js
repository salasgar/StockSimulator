import { vaciar, porCien } from './comunes.js';

const MES = 21;

/** Parte que quiere en bolsa: toda, salvo si el banco central acaba de subir los tipos y el dinero no está barato. */
function quiere(ctx, yo) {
  const { ultimoMov, diaUltimoMov, i, pi } = ctx.macro, [umbral, defensa, memoria] = yo.g;
  if (ultimoMov < 0 || i - pi < umbral) return 1;
  return ultimoMov > 0 && ctx.dia - diaUltimoMov <= memoria * MES ? defensa : 1;
}

export default {
  id: 'banco-central', nombre: 'Seguidor del banco central', familia: 'otras',
  descripcion: 'No mira las empresas, sino al banco central: si baja los tipos de interés (o el dinero está barato) se mete en bolsa; si los sube, se sale en parte.',
  representa: 'La máxima «no luches contra la Reserva Federal», popularizada por Martin Zweig.',
  genes: [
    { clave: 'umbral', nombre: 'Tipo que considera barato', ayuda: 'Si el tipo de interés menos la inflación está por debajo de esto, entra en bolsa', min: -0.02, max: 0.03, escala: 'lineal', entero: false },
    { clave: 'defensa', nombre: 'Parte en bolsa a la defensiva', ayuda: 'Lo que mantiene en bolsa tras una subida de tipos', min: 0, max: 0.6, escala: 'lineal', entero: false },
    { clave: 'memoria', nombre: 'Meses que recuerda una subida', ayuda: 'Cuánto le dura el miedo después de que suban los tipos', min: 3, max: 24, escala: 'lineal', entero: true },
  ],
  periodo: [5, 21], matizable: true, fijaExposicion: true, apalanca: false,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = quiere(ctx, yo);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: entra y sale de la bolsa entera con el fondo índice.';
    const x = quiere(ctx, yo), tipo = porCien(ctx.macro.i, 2);
    return x === 1 ? `El tipo de interés está en el ${tipo} y no ve motivo para salirse.` : `El banco central ha subido los tipos (${tipo}): deja en bolsa solo un ${porCien(x, 0)}.`;
  },
};
