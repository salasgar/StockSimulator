// Qué hace con una noticia quien se fija en ella. Son dos cosas distintas, cada una con su mando:
//  · Diferencias de opinión: todos ven el mismo hecho público, pero unos creen que es más importante y otros que menos; por eso unos compran y otros venden
//    el mismo día, y se negocia más cuando hay noticias (Harris y Raviv, 1993; Kandel y Pearson, 1995).
//  · Memoria de las noticias: compara lo que las noticias de las últimas semanas daban a entender con lo que se ha movido el precio, y compra lo que se ha
//    quedado corto. Es lo que hace que una noticia no se deshaga en un mes. No opina de nada más: lo que el precio se mueva sin noticias no le dice nada.
import { GEN, GEN_N, USO, MOTIVO } from '../contratos.js';
import { mezcla } from '../azar.js';
import { exp, acotar, normalInversa } from '../mates.js';

export const PARAMETROS = [
  { clave: 'atencion.dispersion', nombre: 'Diferencias de opinión', ayuda: 'Cuánto se aparta la lectura que hace cada inversor de una noticia de la que hace el conjunto (0 = todos leen lo mismo; 0,5 = lo normal es la mitad de la noticia, arriba o abajo)', defecto: 0.5, min: 0, max: 2, cambio: 'nada' },
  { clave: 'atencion.memoria', nombre: 'Memoria de las noticias', ayuda: 'Sesiones que tarda en olvidarse la mitad de una noticia. Mientras se recuerda, quien se fija en la empresa compra si el precio se ha quedado corto y vende si se ha pasado (0 = solo cuenta la de hoy)', defecto: 42, min: 0, max: 252, cambio: 'nada' },
  { clave: 'atencion.discrepar', nombre: 'Lo que se actúa por una opinión', ayuda: 'Cuánto cambia su posición, en partes de ella, quien cree que la acción vale un 1 % más o menos de lo que dice el mercado', defecto: 0.2, min: 0, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'ejecucion.cotizacion', nombre: 'Ver el precio de hoy', ayuda: 'Quien pone hoy una orden parte de la cotización de hoy, que ya recoge las noticias, y no del cierre de ayer', defecto: true, cambio: 'nada', avanzado: true },
];
const LN2 = 0.6931471805599453, MITAD = Math.sqrt(0.5);
const DIGERIBLE = 0.2;             // más de esto no se cree nadie que esté sin recoger
const activas = (m) => m.p['atencion.dispersion'] > 0 || m.p['atencion.memoria'] > 0;

/** m.mercado.reciente[j]: suma de las noticias que aún se recuerdan. pendiente[j]: esa suma menos lo que se ha movido el precio. En logaritmo. */
export function crearOpiniones(m) { m.mercado.reciente = new Float64Array(m.M); m.mercado.pendiente = new Float64Array(m.M); }
/** Al empezar el día: la noticia de ayer y lo que ayer se movió el precio. */
export function recordarNoticia(m, j, noticia, movido, misma) {
  const v = m.p['atencion.memoria'], { reciente: s, pendiente: f } = m.mercado, queda = v > 0 && misma ? exp(-LN2 / v) : 0;
  s[j] = queda > 0 ? s[j] * queda + noticia : 0;
  f[j] = queda > 0 ? f[j] * queda + noticia - movido : 0;
}
/** Lo que las noticias recientes dicen que le falta al precio: nunca más que ellas mismas ni en contra. Sin noticias, 0, haga lo que haga el precio. */
export function falta(m, j) {
  const s = acotar(m.mercado.reciente[j], -DIGERIBLE, DIGERIBLE), f = m.mercado.pendiente[j];
  return s > 0 ? acotar(f, 0, s) : acotar(f, s, 0);
}

/** Lo que la noticia de hoy ha movido la cotización del creador: la ve cualquiera. En logaritmo. Sin creador, nadie cotiza. */
export function cotizacion(m, a) { return a < m.M && m.p['creador.activo'] ? m.p['creador.noticias'] * m.mercado.noticia[a] : 0; }

/** Una normal fija para estos ingredientes: no gasta sorteos de nadie. */
const normalDe = (a, b, c, d, e) => normalInversa((mezcla(a, b, c, d, e) + 0.5) / 4294967296);
/**
 * Lo que cree el inversor i que la noticia de hoy cambia el valor de la empresa a, en logaritmo: la noticia, exagerada o rebajada. La mitad de la varianza es
 * su carácter (hay quien siempre exagera y quien siempre desconfía) y la otra mitad, de cada noticia.
 */
export function lectura(m, i, a) {
  const x = a < m.M ? m.mercado.noticia[a] : 0, d = m.p['atencion.dispersion'];
  if (x === 0 || !(d > 0)) return x;
  const id = m.idInv[i], caracter = normalDe(m.semilla, id, -1, 0, USO.OPINION), deHoy = normalDe(m.semilla, id, m.idEmp[a], m.dia, USO.OPINION + 16 * m.sorteo);
  return x * (1 + d * MITAD * (caracter + deHoy));
}
/** Lo que la acción debería moverse hoy según i. */
const justo = (m, i, a) => (a < m.M ? falta(m, a) : 0) + lectura(m, i, a);

/**
 * Al inversor i le ha llamado la atención la empresa a, que tiene y quiere seguir teniendo: si la ve mejor que la cotización de hoy, tiene más de lo que
 * pide su estrategia (hasta el doble); si la ve peor, menos. comprando: céntimos de a que aún tiene encargados. Es solo un cambio de tamaño, siempre sobre lo que pide la estrategia: no elige empresas ni se acumula.
 */
export function opinar(m, i, yo, salida, a, comprando = 0) {
  if (!activas(m) || !(yo.acciones[a] > 0) || salida.peso[a] === 0) return;
  const discrepa = justo(m, i, a) - cotizacion(m, a), invertible = yo.patrimonio - yo.reserva;
  if (discrepa === 0 || !(invertible > 0)) return;
  // si su estrategia dice «no lo toco», parte de lo que tiene y de lo que le quede por comprar, sin pasar del doble de una posición suya corriente
  const dice = salida.peso[a] > 0, tiene = (yo.acciones[a] * m.precio[a] + (dice ? 0 : comprando)) / invertible, pide = dice ? salida.peso[a] : tiene;
  const techo = dice ? 2 * pide : Math.max(tiene, 2 / Math.max(1, yo.gc.n)), quiere = Math.min(techo, pide * acotar(1 + 100 * m.p['atencion.discrepar'] * discrepa, 0, 2));
  // si ya se había ido más allá en ese sentido, se queda como está
  salida.peso[a] = discrepa > 0 ? Math.max(quiere, Math.min(tiene, techo)) : Math.min(quiere, tiene);
  salida.motivo[a] = MOTIVO.SENAL;
}

/**
 * Con una noticia, el límite de una orden que ya estaba puesta sigue a la cotización, como la orden de quien la pone hoy: nadie deja un encargo de semanas al precio
 * de antes de la noticia para que se lo lleve el primero que la lea. A eso, el atento le suma lo que él lee de más o de menos. (Sin `ejecucion.cotizacion`, o si el
 * creador no cotiza las noticias, solo se mueve lo que diga la atención de su dueño.)
 */
export function segunNoticia(m, i, a) {
  if (a >= m.M || m.mercado.noticia[a] === 0) return 1;
  const c = m.p['ejecucion.cotizacion'] ? cotizacion(m, a) : 0;
  return exp(c + m.genes[i * GEN_N + GEN.atencion] * (lectura(m, i, a) - c));
}
/** Precio del que parte quien pone una orden hoy: el que él cree justo si la pone por esa empresa en concreto; si no, la cotización del día. */
export function precioDeHoy(m, i, a, porLaNoticia) {
  if (porLaNoticia && activas(m)) return m.precio[a] * exp(justo(m, i, a));
  return m.p['ejecucion.cotizacion'] ? m.precio[a] * exp(cotizacion(m, a)) : m.precio[a] * segunNoticia(m, i, a);
}
