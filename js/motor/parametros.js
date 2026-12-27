// Tabla única de parámetros: junta los PARAMETROS que exporta cada módulo (INDICE_PARAMETROS.js, generado).
// Cada uno: { clave: 'modulo.nombre', nombre, ayuda, defecto, min, max, entero, escala: 'lineal'|'log', unidad, opciones: [..],
//             tipo: 'composicion', cambio: 'nada'|'reiniciar', visible: (p) => bool, avanzado }.
// Interruptor = defecto booleano. En el motor se leen con m.p['modulo.nombre'].
import { LISTAS } from './INDICE_PARAMETROS.js';
import { composicionPorDefecto, estrategiaPorId } from './plantel.js';

export const PARAMETROS = LISTAS.flat();
const POR_CLAVE = new Map();
for (const q of PARAMETROS) {
  if (POR_CLAVE.has(q.clave)) throw new Error(`parámetro repetido: ${q.clave}`);
  POR_CLAVE.set(q.clave, q);
}

/** Los derivados.* solo están en m.p si el interruptor está encendido: así, apagados, el estado es el de siempre, bit a bit. */
const APARTE = 'derivados.', ENCIENDE = 'derivados.activo';

/** Valores de fábrica. Los de los derivados, solo si p los tiene encendidos. */
export function defectos(p) {
  const si = p?.[ENCIENDE] === true;
  return Object.fromEntries(PARAMETROS.filter((q) => si || !q.clave.startsWith(APARTE)).map((q) => [q.clave, q.defecto]));
}

/** Valida un valor (acepta textos de la línea de órdenes). Devuelve el valor bueno; lo que se sale del rango se acota y se avisa. */
export function validar(clave, valor, avisos = []) {
  const q = POR_CLAVE.get(clave);
  if (!q) throw new Error(`no existe el parámetro «${clave}»`);
  if (q.tipo === 'composicion') {
    if (typeof valor === 'string') valor = JSON.parse(valor);
    if (!valor || !Object.keys(valor).length) return {};      // vacía = la de fábrica, que depende de si hay derivados: la pone resolverParametros
    Object.keys(valor).forEach(estrategiaPorId);
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, Number(v)]));
  }
  if (q.opciones) {
    if (typeof q.defecto === 'boolean' && (String(valor) === '1' || String(valor) === '0')) valor = String(valor) === '1';   // un interruptor que creció
    const o = q.opciones.map((x) => (x !== null && typeof x === 'object' ? x.valor : x)).find((x) => String(x) === String(valor));
    if (o === undefined) throw new Error(`${clave}: «${valor}» no es una de sus opciones`);
    return o;
  }
  if (typeof q.defecto === 'boolean') {
    if (valor === true || valor === 1 || valor === 'true' || valor === '1') return true;
    if (valor === false || valor === 0 || valor === 'false' || valor === '0') return false;
    throw new Error(`${clave}: se esperaba true o false, no «${valor}»`);
  }
  if (typeof q.defecto !== 'number') return valor;   // textos, listas o null (trayectorias): los valida su módulo
  let v = typeof valor === 'number' ? valor : typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : NaN;
  if (v !== v) throw new Error(`${clave}: «${valor}» no es un número`);
  if (q.entero) v = Math.round(v);
  const w = Math.min(q.max ?? Infinity, Math.max(q.min ?? -Infinity, v));
  if (w !== v) avisos.push(`${clave}: ${v} se sale del rango; se usa ${w}`);
  return w;
}

/** Parámetros completos a partir de los cambios. Una clave desconocida es un error (una errata no pasa inadvertida). */
export function resolverParametros(cambios = {}) {
  const avisos = [], si = ENCIENDE in cambios && validar(ENCIENDE, cambios[ENCIENDE]), p = defectos({ [ENCIENDE]: si });
  p['mundo.composicion'] = {};
  for (const clave of Object.keys(cambios)) {
    const valor = validar(clave, cambios[clave], avisos);
    if (si || !clave.startsWith(APARTE)) p[clave] = valor;
    else if (clave !== ENCIENDE) avisos.push(`${clave}: no cuenta, porque el mercado de derivados está apagado`);
  }
  if (!Object.keys(p['mundo.composicion']).length) p['mundo.composicion'] = composicionPorDefecto(si, p['derivados.peso']);
  return { p, avisos };
}

/**
 * Cambia parámetros en caliente. Los de cambio 'reiniciar' no se aplican (ni los de los derivados en un mundo que nació sin ellos). Lo aplicado queda en m.cambios con su día.
 * Devuelve { aplicados, reiniciar, avisos }.
 */
export function aplicarParametros(m, cambios) {
  const r = { aplicados: [], reiniciar: [], avisos: [] };
  const nuevos = Object.keys(cambios).map((clave) => [clave, validar(clave, cambios[clave], r.avisos)]);
  for (const [clave, valor] of nuevos) {
    if (POR_CLAVE.get(clave).cambio === 'reiniciar' || (clave.startsWith(APARTE) && !(ENCIENDE in m.p))) { r.reiniciar.push(clave); continue; }
    const antes = m.p[clave];
    if (antes === valor) continue;
    m.p[clave] = valor;
    m.cambios.push({ dia: m.dia, clave, antes, valor });
    r.aplicados.push(clave);
  }
  return r;
}
