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

export function darFormato(unidad, v) {
  if (v === undefined || v === null || v !== v) return 'sin medir';
  if (unidad === '%1') return porcentaje(v, { decimales: 1 });
  if (unidad === 'veces') return `${numero(v, 1)} veces`;
  if (unidad === 'por siglo') return `${numero(v, 0)} por siglo`;
  return numero(v, Math.abs(v) < 1 ? 2 : 1);
}

export function textoRango(unidad, r) {
  if (!r) return '—';
  const f = (x) => (x === null || !Number.isFinite(x) ? null : darFormato(unidad, x).replace(' por siglo', ''));
  const [a, b] = [f(r[0]), f(r[1])];
  const suf = unidad === 'por siglo' ? ' por siglo' : '';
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
  return { medidos: medidos.length, cumplen: medidos.filter((x) => x.cumple).length, calibran: cal.length, cumplenCalibran: cal.filter((x) => x.cumple).length };
}
