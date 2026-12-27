// La misma noticia, leída de formas distintas. Todos ven el mismo hecho público, pero unos creen que es más importante y otros que menos: por eso unos
// compran y otros venden el mismo día, y se negocia más cuando hay noticias (Harris y Raviv, 1993; Kandel y Pearson, 1995).
import { GEN, GEN_N, USO, MOTIVO } from '../contratos.js';
import { mezcla } from '../azar.js';
import { exp, acotar, normalInversa } from '../mates.js';

export const PARAMETROS = [
  { clave: 'atencion.dispersion', nombre: 'Diferencias de opinión', ayuda: 'Cuánto se aparta la lectura que hace cada inversor de una noticia de la que hace el conjunto (0 = todos leen lo mismo; 0,5 = lo normal es la mitad de la noticia, arriba o abajo)', defecto: 0.5, min: 0, max: 2, cambio: 'nada' },
  { clave: 'atencion.discrepar', nombre: 'Lo que se actúa por una opinión', ayuda: 'Cuánto cambia su posición, en partes de ella, quien cree que la acción vale un 1 % más o menos de lo que dice el mercado', defecto: 0.2, min: 0, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'atencion.memoria', nombre: 'Memoria de las noticias', ayuda: 'Sesiones que tarda en olvidarse la mitad de lo que una noticia aún no ha movido el precio. Quien se fija en la empresa lo compara: si subió menos de lo que merecía, compra (0 = solo cuenta la noticia de hoy)', defecto: 42, min: 0, max: 252, cambio: 'nada', avanzado: true },
  { clave: 'ejecucion.cotizacion', nombre: 'Ver el precio de hoy', ayuda: 'Quien pone hoy una orden parte de la cotización de hoy, que ya recoge las noticias, y no del cierre de ayer', defecto: true, cambio: 'nada', avanzado: true },
];
const LN2 = 0.6931471805599453;
const DIGERIBLE = 0.2;             // más de esto no se cree nadie que esté sin recoger
const MITAD = Math.sqrt(0.5);

/** m.mercado.falta[j]: lo que las noticias pasadas dan a entender que aún le falta por moverse al precio, en logaritmo. Es público: basta comparar. */
export function crearOpiniones(m) { m.mercado.falta = new Float64Array(m.M); }
/** Al empezar el día: la noticia de ayer, menos lo que ayer se movió el precio. */
export function recordarNoticia(m, j, noticia, movido, misma) {
  const v = m.p['atencion.memoria'], f = m.mercado.falta;
  f[j] = v > 0 && misma ? f[j] * exp(-LN2 / v) + noticia - movido : 0;
}
/** Lo que la acción debería moverse hoy según i: lo que falta y su lectura de la noticia. */
function justo(m, i, a) { return acotar(a < m.M ? m.mercado.falta[a] : 0, -DIGERIBLE, DIGERIBLE) + lectura(m, i, a); }

/** Lo que la noticia de hoy ha movido la cotización del creador: la ve cualquiera. En logaritmo. */
export function cotizacion(m, a) { return a < m.M ? m.p['creador.noticias'] * m.mercado.noticia[a] : 0; }

/** Una normal fija para estos ingredientes: no gasta sorteos de nadie. */
const normalDe = (a, b, c, d, e) => normalInversa((mezcla(a, b, c, d, e) + 0.5) / 4294967296);

/**
 * Lo que cree el inversor i que cambia hoy el valor de la empresa a, en logaritmo: la noticia, exagerada o rebajada. La mitad de la varianza es su
 * carácter (hay quien siempre exagera y quien siempre desconfía) y la otra mitad, de cada noticia.
 */
export function lectura(m, i, a) {
  const x = a < m.M ? m.mercado.noticia[a] : 0, d = m.p['atencion.dispersion'];
  if (x === 0 || !(d > 0)) return x;
  const id = m.idInv[i], caracter = normalDe(m.semilla, id, -1, 0, USO.OPINION), deHoy = normalDe(m.semilla, id, m.idEmp[a], m.dia, USO.OPINION + 16 * m.sorteo);
  return x * (1 + d * MITAD * (caracter + deHoy));
}

/**
 * Al inversor i le ha llamado la atención la empresa a, que tiene y quiere seguir teniendo: si su lectura de la noticia es mejor que la del mercado,
 * tiene un poco más; si es peor, un poco menos. En la próxima revisión, su estrategia vuelve a decidir. Es solo un cambio de tamaño: no elige empresas.
 */
export function opinar(m, i, yo, salida, a) {
  if (!(m.p['atencion.dispersion'] > 0) || !(yo.acciones[a] > 0) || salida.peso[a] === 0) return;
  const discrepa = justo(m, i, a) - m.mercado.noticia[a], invertible = yo.patrimonio - yo.reserva;
  if (discrepa === 0 || !(invertible > 0)) return;
  salida.peso[a] = yo.acciones[a] * m.precio[a] / invertible * acotar(1 + 100 * m.p['atencion.discrepar'] * discrepa, 0, 2);
  salida.motivo[a] = MOTIVO.SENAL;
}

/** Con una noticia, el límite de una orden que ya estaba puesta cambia tanto como atento esté su dueño: el todo atento la recoge como la lee; el que no, no se entera. */
export function segunNoticia(m, i, a) {
  if (a >= m.M || m.mercado.noticia[a] === 0) return 1;
  return exp(m.genes[i * GEN_N + GEN.atencion] * lectura(m, i, a));
}
/** Precio del que parte quien pone una orden hoy: el que él cree justo si la pone por esa noticia; si no, la cotización del día. */
export function precioDeHoy(m, i, a, porLaNoticia) {
  if (porLaNoticia && m.p['atencion.dispersion'] > 0) return m.precio[a] * exp(justo(m, i, a));
  return m.p['ejecucion.cotizacion'] ? m.precio[a] * exp(cotizacion(m, a)) : m.precio[a] * segunNoticia(m, i, a);
}
