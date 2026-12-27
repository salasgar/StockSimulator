// Cuentas y textos puros de la vista de realismo.
import { numero, porcentaje } from '../../formato.js';

export const SIGNIFICADO = {
  volIndice: 'Cuánto se mueve la bolsa entera en un año.', volAccion: 'Cuánto se mueve una acción cualquiera: bastante más que el conjunto.',
  colasIndice: 'Cuántos días de movimientos enormes hay, más que en una campana de Gauss.', exponenteCola: 'Lo gruesa que es la cola de días extremos: cuanto menor, más probable un día enorme.',
  sinMemoria: 'Que haya subido hoy no ayuda a saber si subirá mañana.', agrupacion: 'Los días tranquilos vienen en racha, y los movidos también.',
  apalancamiento: 'Tras bajar, la bolsa se mueve más al día siguiente; tras subir, menos.', correlacion: 'Cuando el mercado sube o baja, casi todas las acciones lo hacen a la vez.',
  per: 'Cuántos años de beneficios se pagan por una acción.', rentReal: 'Lo que ha dado la bolsa al año, descontada la inflación.', prima: 'Lo que ha dado la bolsa al año por encima de lo que da el dinero a plazo corto.',
  bajistas: 'Cada cuánto cae la bolsa un 20 % o más, y cuánto cae.', hundimientos: 'Caídas de más de la mitad desde el máximo: muy raras.',
  volumenVolatilidad: 'Los días en que el precio se mueve mucho, se negocia mucho.', rotacion: 'Cuántas veces al año cambia de manos el valor de la bolsa.',
  normalidadAgregada: 'Al sumar días en meses, los extremos se diluyen.', asimetria: 'Las caídas grandes son más bruscas que las subidas grandes.',
};

/**
 * De dónde sale cada hecho, medido apagando las noticias de fuera (ESPECIFICACION.md §13): `sin`, sus medidas sin las noticias generales ni sus rachas
 * (mediana de ocho simulaciones de 40 años, semillas 401-408). `clase`: 'puesto' (sin ellas desaparece), 'ayuda' (sin ellas baja mucho o se queda corto) o ausente.
 */
export const DE_FUERA = {
  1: { sin: [0.126], clase: 'ayuda', texto: 'Sin las noticias generales la bolsa se mueve bastante menos (12,6 %) y se queda cerca del mínimo.' },
  2: { sin: [0.295] },
  3: { sin: [4.36], texto: 'Una parte viene de fuera: sin las noticias generales hay menos días extremos y se cumple por los pelos.' },
  4: { sin: [4.19] },
  5: { sin: [-0.002] },
  6: { sin: [0.056, 0.008, 0.004], clase: 'puesto', texto: 'No lo explica el simulador: viene puesto. Las noticias llegan en rachas, y sin esas rachas los días movidos dejan de venir juntos.' },
  7: { sin: [-0.009], clase: 'puesto', texto: 'Viene casi todo puesto: las noticias malas traen más noticias. El nerviosismo de los inversores solo pone una parte pequeña.' },
  8: { sin: [0.125, 0.012], clase: 'ayuda', texto: 'Un tercio lo ponen las noticias generales, que llegan a todas las empresas a la vez. Sin ellas no llega al mínimo.' },
  9: { sin: [14.5, 1.63], texto: 'El nivel depende de un número elegido sin una fuente que lo mida: el sueldo que cobran los inversores.' },
  10: { sin: [0.046] }, 11: { sin: [0.036] },
  12: { sin: [18.1, -0.299], clase: 'ayuda', texto: 'Sin las noticias generales hay casi la mitad menos de caídas de este tamaño, aunque el hecho se sigue cumpliendo.' },
  13: { sin: [0.63], clase: 'puesto', texto: 'Casi todas llegan con noticias generales malas: sin ellas pasan de 2 o 3 por siglo a menos de 1.' },
  14: { sin: [0.193], texto: 'Se cumple por los pelos, y casi solo por los días en que las empresas publican resultados.' },
  15: { sin: [0.6] }, 16: { sin: [-1.78] }, 17: { sin: [-0.14] },
};
export const ETIQUETAS = {
  calibra: { nombre: 'Calibración', que: 'Se usó para ajustar el simulador: se movieron sus números hasta que saliera. Que se cumpla no demuestra nada.' },
  comprueba: { nombre: 'Comprobación', que: 'No se usó para ajustar: es una prueba de verdad, porque podía haber salido mal.' },
  puesto: { nombre: 'Puesto desde fuera', que: 'Viene todo, o casi todo, de las noticias que el programa inventa al azar. No lo provocan los inversores: el simulador lo enseña, pero no explica por qué pasa.' },
  ayuda: { nombre: 'Con ayuda de fuera', que: 'Una parte importante la ponen las noticias generales: sin ellas baja mucho o se sale del rango. El resto lo ponen los inversores y las empresas.' },
};
/** Las etiquetas de un hecho: si sirvió para ajustar o para comprobar y, si es el caso, cuánto viene de fuera. */
export const etiquetasDe = (x) => [x.calibra ? 'calibra' : 'comprueba', DE_FUERA[x.n]?.clase].filter(Boolean);

/** Qué es cada una de las medidas de un hecho que tiene varias, y su unidad si no es la del hecho. */
const PARTES = { 6: [['a 1 día'], ['a 20 días'], ['a 60 días']], 8: [['de media'], ['de más en las caídas']], 9: [[''], ['lo caro entre lo barato', 'proporcion']], 12: [[''], ['de caída media', '%1']] };
/** Todas las medidas de un hecho, escritas: ['31 por siglo', '−34,2 % de caída media']. */
export const valoresDe = (x, valores) => valores.map((v, k) => {
  const [que, unidad] = PARTES[x.n]?.[k] ?? [''];
  return `${darFormato(unidad ?? x.unidad, v)}${que ? ` ${que}` : ''}`;
});

export function darFormato(unidad, v) {
  if (v === undefined || v === null || v !== v) return 'sin medir';
  if (unidad === '%1') return porcentaje(v, { decimales: 1 });
  if (unidad === 'proporcion') return numero(v, 1);
  if (unidad === 'veces') return `${numero(v, 1)} veces`;
  if (unidad === 'por siglo') return `${numero(v, v > 0 && v < 1 ? 1 : 0)} por siglo`;
  return numero(v, Math.abs(v) < 1 ? 2 : 1);
}

export function textoRango(unidad, r) {
  if (!r) return '—';
  const f = (x) => (x === null || !Number.isFinite(x) ? null : darFormato(unidad, x).replace(/ (por siglo|veces)$/, ''));
  const [a, b] = [f(r[0]), f(r[1])];
  const suf = unidad === 'por siglo' || unidad === 'veces' ? ` ${unidad}` : '';
  if (a !== null && b !== null) return `de ${a} a ${b}${suf}`;
  return a !== null ? `${a} o más${suf}` : b !== null ? `${b} o menos${suf}` : '—';
}

/** Semáforo con texto además del color. */
export function estadoHecho(x) {
  if (x.cumple === true) return { clase: 'si', simbolo: '✓', texto: 'se cumple' };
  if (x.cumple === false) return { clase: 'no', simbolo: '✗', texto: 'no se cumple' };
  return { clase: 'nd', simbolo: '·', texto: 'sin medir' };
}

export function resumenHechos(hechos) {
  const medidos = hechos.filter((x) => x.cumple !== null), cal = medidos.filter((x) => x.calibra);
  const cuantos = (l) => ({ medidos: l.length, cumplen: l.filter((x) => x.cumple).length }), com = cuantos(medidos.filter((x) => !x.calibra));
  return { comprueban: com.medidos, cumplenComprueban: com.cumplen, medidos: medidos.length, cumplen: medidos.filter((x) => x.cumple).length, calibran: cal.length, cumplenCalibran: cal.filter((x) => x.cumple).length };
}

/**
 * La inercia del índice, que no está entre los 17 hechos: cuánto se mueve (al año) según el plazo con que se mida, y cuánto se parece un mes al anterior. Sin
 * inercia, los plazos dan lo mismo. Las mismas cuentas que datos/inercia.mjs, para poder ponerlas al lado. Faltan (NaN) si no hay al menos cuatro tramos.
 */
export function inercia(precios) {
  const n = precios.length - 1, c = new Float64Array(n + 1);
  const m = Math.log(precios[n] / precios[0]) / n;
  for (let i = 1; i <= n; i++) c[i] = Math.log(precios[i] / precios[0]) - m * i;
  const vol = (q) => {
    if (n < 4 * q) return NaN;
    let s = 0;
    for (let i = 0; i + q <= n; i++) s += (c[i + q] - c[i]) ** 2;
    return Math.sqrt(s / (n - q + 1) / q * n / (n - q + 1) * 252);
  };
  const k = Math.floor(n / 21), x = Array.from({ length: k }, (_, i) => c[21 * i + 21] - c[21 * i]), media = x.reduce((a, b) => a + b, 0) / k;
  let arriba = 0, abajo = 0;
  for (let i = 0; i < k; i++) { abajo += (x[i] - media) ** 2; if (i) arriba += (x[i] - media) * (x[i - 1] - media); }
  return { volDia: vol(1), volMes: vol(21), volTrimestre: vol(63), volAnio: vol(252), acfMes: k >= 24 ? arriba / abajo : NaN };
}
