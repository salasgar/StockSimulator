// Piezas compartidas por las vistas de mercado, empresa y bancos.
import { h, segmentado } from '../../controles.js';
import { numero, euros, porcentaje, claseCambio } from '../../formato.js';

const NADA = (v) => v !== v || v === null || v === undefined;

/** Formatos con su unidad: ninguna cifra va suelta. */
export const F = {
  puntos: (v) => (NADA(v) ? '—' : `${numero(v, Math.abs(v) >= 100 ? 0 : 1)} pts`),
  eur: (v) => (v === 0 ? '0\u00a0€' : euros(v, { compacto: true, decimales: Math.abs(v) >= 1000 ? 0 : 2 }).replace('mil€', 'mil\u00a0€')),
  precio: (v) => euros(v, { decimales: 2 }),
  vecesEje: (v) => (Number.isInteger(v) ? `${numero(v, 0)} veces` : F.veces(v)),
  veces: (v) => (NADA(v) ? '—' : v === Infinity ? 'sin beneficios' : `${numero(v, 1)} veces`),
  pct: (v) => porcentaje(v),
  pct2: (v) => porcentaje(v, { decimales: 2 }),
  acc: (v) => (NADA(v) ? '—' : `${numero(v, 0)} acc.`),
  inversores: (v) => (NADA(v) ? '—' : `${numero(v, 0)} inversor${Math.round(v) === 1 ? '' : 'es'}`),
};

export function variacion(v) {
  if (NADA(v)) return h('span', {}, '—');
  return h('span', { class: claseCambio(v) }, porcentaje(v, { signo: true }));
}

/** Gráficas y suscripciones de una vista, para deshacerlo todo de una vez. */
export function contexto() {
  const graficas = new Set();
  return {
    g(x) { graficas.add(x); return x; },
    quitar(x) { if (graficas.delete(x)) x.destruir(); },
    destruir() { for (const x of graficas) x.destruir(); graficas.clear(); },
  };
}

export const tarjeta = (titulo, explicacion, ...contenido) => h('section', { class: 'tarjeta' },
  titulo && h('h2', {}, titulo), explicacion && h('p', { class: 'explica' }, explicacion), ...contenido);

/** Una cifra con su nombre y una frase que dice qué es. */
export const cifra = (nombre, valor, ayuda) => h('div', {},
  h('dt', {}, nombre), h('dd', {}, valor), ayuda && h('dd', { class: 'cifra-ayuda' }, ayuda));

export const cifras = (...lista) => h('dl', { class: 'cifras vm-cifras' }, ...lista);

/** Tabla sencilla dentro de una caja con desplazamiento. filas: arrays de celdas (texto o nodo). */
export function tabla(cabeceras, filas, vacio = 'Todavía no hay datos.') {
  if (!filas.length) return h('p', { class: 'explica' }, vacio);
  return h('div', { class: 'desplazable vm-alta', tabindex: '0' }, h('table', { class: 'tabla' },
    h('thead', {}, h('tr', {}, cabeceras.map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, filas.map((f) => h('tr', {}, f.map((c) => h('td', {}, c)))))));
}

export const RANGOS = [{ valor: 21, nombre: '1 mes' }, { valor: 126, nombre: '6 meses' }, { valor: 252, nombre: '1 año' },
  { valor: 1260, nombre: '5 años' }, { valor: 2520, nombre: '10 años' }, { valor: 0, nombre: 'Todo' }];

/** Lleva la gráfica a las últimas `n` sesiones (0 = todo); las de su mismo grupo la siguen. */
export function aplicarRango(g, n, hoy) {
  if (!n || hoy - n <= 0) g.todo(); else g.rango(hoy - n, hoy);
}

export const selectorRango = (valor, alElegir) => segmentado('Periodo que se ve', RANGOS, valor, alElegir);

/** Los crashes, como franjas sombreadas desde el máximo previo hasta el día en que se dio por crash. */
export const franjasDe = (sucesos) => sucesos.filter((s) => s.tipo === 'crash').map((s) => ({
  desde: s.pico, hasta: s.dia, clase: 'crash', texto: `Crash: el índice cayó un ${porcentaje(-s.valor)}`,
}));

const MARCA = {
  quiebra: (s) => ({ icono: '✕', texto: `Quiebra ${s.nombre ?? ''}`, color: '--baja' }),
  opv: (s) => ({ icono: '+', texto: `Sale a bolsa ${s.nombre ?? ''}`, color: '--serie-1' }),
  tipos: (s) => ({ icono: s.cambio > 0 ? '▲' : '▼', texto: `El banco central ${s.cambio > 0 ? 'sube' : 'baja'} el tipo a ${porcentaje(s.valor, { decimales: 2 })}`, color: '--tinta-apagada' }),
  split: (s) => ({ icono: '÷', texto: `Desdoblamiento de acciones (×${numero(s.valor)})`, color: '--serie-7' }),
  mesa: (s) => (s.quien === 'quiebra' ? { icono: '!', texto: 'Quiebra el creador de derivados: se cierran todos los contratos', color: '--serio' } : null),
  vencimiento: (s) => ({ icono: '◆', texto: `Vencen ${numero(s.contratos, 0)} opciones y futuros`, color: '--serie-7' }),
  ampliacion: () => ({ icono: '↑', texto: 'Ampliación de capital', color: '--serie-4' }),
};
export const marcasDe = (sucesos, tipos) => sucesos.filter((s) => tipos.includes(s.tipo) && MARCA[s.tipo])
  .map((s) => [s, MARCA[s.tipo](s)]).filter(([, marca]) => marca)
  .map(([s, marca]) => ({ dia: s.dia, tipo: s.tipo, ...marca })).sort((a, b) => a.dia - b.dia);

/** Casilla con su texto. */
export const casilla = (texto, marcada, alCambiar) => h('label', { class: 'vm-casilla' },
  h('input', { type: 'checkbox', checked: marcada, onchange: (e) => alCambiar(e.target.checked) }), ` ${texto}`);

/** Media móvil simple de n sesiones (NaN mientras no hay n datos). */
export function media(y, n) {
  const r = new Float32Array(y.length).fill(NaN);
  let s = 0, k = 0;
  for (let i = 0; i < y.length; i++) {
    if (y[i] === y[i]) { s += y[i]; k++; } else { s = 0; k = 0; continue; }
    if (k > n) { s -= y[i - n]; k--; }
    if (k === n) r[i] = s / n;
  }
  return r;
}
