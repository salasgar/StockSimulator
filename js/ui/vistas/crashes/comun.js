// Piezas y cuentas que comparten las vistas de crashes, realismo y experimentos. Sin DOM salvo `h`, que solo se usa dentro de funciones.
import { h } from '../../controles.js';
import { SESIONES_ANIO } from '../../formato.js';

export const explica = (...texto) => h('p', { class: 'explica' }, ...texto);
export const seccion = (titulo, ...hijos) => h('section', { class: 'tarjeta cr-seccion' }, titulo ? h('h3', {}, titulo) : null, ...hijos);

/** Filas con una barra proporcional: [{ nombre, parte (0-1), texto, clase? }]. La barra es adorno: el valor va siempre escrito. */
export function barras(filas, { maximo } = {}) {
  const tope = maximo ?? Math.max(1e-9, ...filas.map((f) => Math.abs(f.parte)));
  return h('ul', { class: 'cr-barras' }, filas.map((f) => h('li', {},
    h('span', { class: 'cr-b-nombre' }, f.nombre),
    h('span', { class: 'cr-b-pista', 'aria-hidden': 'true' }, h('span', { class: `cr-b-relleno ${f.clase || ''}`, style: `width: ${Math.min(100, 100 * Math.abs(f.parte) / tope).toFixed(1)}%` })),
    h('span', { class: 'cr-b-valor' }, f.texto))));
}

/** Tabla accesible: columnas (nombres), filas = arrays de texto o nodos. `apilada`: en el móvil cada fila es una ficha con el nombre de la columna delante del dato. */
export function tablaSimple(columnas, filas, { rotulo, apilada = false } = {}) {
  return h('div', { class: 'desplazable' }, h('table', { class: apilada ? 'tabla cr-apilada' : 'tabla' },
    rotulo ? h('caption', { class: 'cr-rotulo-tabla' }, rotulo) : null,
    h('thead', {}, h('tr', {}, columnas.map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, filas.map((f) => h('tr', {}, f.map((c, k) => h('td', { 'data-columna': apilada ? columnas[k] || null : null }, c)))))));
}

/** Primer día que se mide: los años de rodaje no cuentan, salvo que todavía no haya nada más. */
export function primerDia(dia, rodaje) {
  const r = Math.round((rodaje || 0) * SESIONES_ANIO);
  return dia >= r + SESIONES_ANIO ? r : 0;
}

/** Eje de días absolutos de una entrada del análisis. */
export function ejeDias(e) { return Float64Array.from({ length: e.dias }, (_, k) => e.desde + k); }

/** Hace `fn` una vez montada la vista y, después, cada vez que avanza `cadaDias` sesiones. Devuelve { ya(), parar() }; nunca dos a la vez. */
export function alAvanzar(cliente, fn, cadaDias = SESIONES_ANIO) {
  let fuera = false, ocupado = false, ultimo = -Infinity;
  const lanzar = async (fuerza) => {
    const dia = cliente.estado?.dia ?? 0;
    if (fuera || ocupado || (!fuerza && dia - ultimo < cadaDias)) return;
    ocupado = true; ultimo = dia;
    try { await fn(() => !fuera); } catch (e) { if (!fuera) console.error(e); }
    ocupado = false;
  };
  cliente.al('estado', () => lanzar(false));
  lanzar(true);
  return { ya: () => lanzar(true), parar() { fuera = true; } };
}

/** Banda entre el mínimo y el máximo de varias series del mismo largo, con su mediana. */
export function bandaDe(series) {
  const n = series[0].length, inf = new Float32Array(n), sup = new Float32Array(n), y = new Float32Array(n), v = new Array(series.length);
  for (let t = 0; t < n; t++) {
    for (let k = 0; k < series.length; k++) v[k] = series[k][t];
    const o = v.slice().sort((a, b) => a - b), m = o.length >> 1;
    inf[t] = o[0]; sup[t] = o[o.length - 1]; y[t] = o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
  }
  return { inf, sup, y };
}
