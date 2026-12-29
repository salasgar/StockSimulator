// La población y la vara. Cada día, después del cierre: ruina. A fin de mes: W̄ y L(t), biparticiones y entradas.
// W̄ = patrimonio neto de todos / N* (N*, no N: así la población se regula sola). L = media exponencial de W̄ con constante de 2 años.
// Rodaje: los primeros años hay gastos y sueldo pero no nace ni muere nadie (no se miden).
import { CTA, K, DIAS_ANIO, DIAS_MES, CONCEPTO, SUCESO, USO } from '../contratos.js';
import { azarInversor } from '../azar.js';
import { mover, anotarSuceso } from '../libro.js';
import { altaInversor, bajaInversor, sembrarGenes, cerrarCliente, esFondo } from '../mundo.js';
import { crearGenealogia, apuntarNacimiento, apuntarMuerte, ORIGEN } from './genealogia.js';
import { biparticiones, entradas } from './nacimientos.js';
import { crearCartera, pasoCartera } from './cartera.js';

export const PARAMETROS = [
  { clave: 'evolucion.ruina', nombre: 'Ruina', ayuda: 'Desaparece quien se queda sin patrimonio o con menos de un mes de gastos', defecto: true, cambio: 'nada' },
  { clave: 'evolucion.biparticion', nombre: 'Bipartición', ayuda: 'Quien pasa de u veces el patrimonio medio tres cierres de mes seguidos se parte en dos (apagada: se puede estudiar la desigualdad)', defecto: true, cambio: 'nada' },
  { clave: 'evolucion.u', nombre: 'Umbral de reproducción', ayuda: 'Patrimonio para partirse, en veces el patrimonio medio por inversor de referencia. Con 2, cada mitad nace con el patrimonio medio y la población ronda la de referencia; en general, 2/u de ella', defecto: 2, min: 1.5, max: 10, cambio: 'nada' },
  { clave: 'evolucion.cierres', nombre: 'Cierres seguidos', ayuda: 'Cierres de mes seguidos por encima del umbral que hacen falta para partirse', defecto: 3, min: 1, max: 12, entero: true, cambio: 'nada', avanzado: true },
  { clave: 'evolucion.rodaje', nombre: 'Rodaje', ayuda: 'Años del principio sin nacimientos ni muertes, que no se miden', defecto: 5, min: 0, max: 20, unidad: 'años', cambio: 'nada' },
  { clave: 'evolucion.horizonteL', nombre: 'Memoria del nivel de vida', ayuda: 'Años de la media lenta del patrimonio medio con que se miden gastos, sueldo y ruina', defecto: 2, min: 0.25, max: 10, unidad: 'años', cambio: 'nada', avanzado: true },
  { clave: 'evolucion.rescate', nombre: 'Rescate de la población', ayuda: 'Si quedan menos inversores que el umbral, entran nuevos al azar (para que la app no se quede vacía)', defecto: false, cambio: 'nada' },
  { clave: 'evolucion.rescateUmbral', nombre: 'Umbral del rescate', ayuda: 'En partes de la población de referencia', defecto: 0.3, min: 0.05, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'evolucion.goteo', nombre: 'Goteo de inversores', ayuda: 'Inversores nuevos al año, en partes de la población de referencia, con estrategias por igual. Traen dinero nuevo', defecto: 0, min: 0, max: 0.2, cambio: 'nada' },
  { clave: 'evolucion.oleada', nombre: 'Oleada de novatos', ayuda: 'Inversores nuevos al año con la moda al máximo, en partes de la población de referencia; copian a un famoso. Crece con la fuerza de la moda y el entusiasmo medio', defecto: 0, min: 0, max: 0.5, cambio: 'nada' },
  { clave: 'evolucion.control', nombre: 'Ejecución de control', ayuda: 'Liga de monos: todas las estrategias son el mono con otra etiqueta (cuánto gana la mejor por suerte). Etiqueta gemela: una estrategia partida en dos etiquetas iguales',
    defecto: 'ninguno', opciones: [{ valor: 'ninguno', nombre: 'Ninguna' }, { valor: 'ligaMonos', nombre: 'Liga de monos' }, { valor: 'gemela', nombre: 'Etiqueta gemela' }], cambio: 'reiniciar', avanzado: true },
  { clave: 'evolucion.gemela', nombre: 'Estrategia gemela', ayuda: 'La que se parte en dos etiquetas en la ejecución de control «etiqueta gemela»', defecto: 'momentum', cambio: 'reiniciar', avanzado: true },
];

/** Crea los inversores (casilla, id, estrategia y genes). Las acciones y el dinero los pone repartoInicial. */
export function crearEvolucion(m) {
  controlar(m);
  crearGenealogia(m);
  crearCartera(m);
  Object.assign(m.evol, { goteoResto: 0, oleadaResto: 0, rescatados: 0 });
  const quedan = m.evol.siembra.slice(), n = m.p['mundo.inversores'];
  for (let k = 0, e = 0; k < n; k++) {
    while (!quedan[e]) e = (e + 1) % quedan.length;      // por turnos: las estrategias quedan intercaladas
    const i = altaInversor(m, e);
    quedan[e]--;
    e = (e + 1) % quedan.length;
    sembrarGenes(m, i, azarInversor(m, m.idInv[i], USO.GENES));
    apuntarNacimiento(m, i, ORIGEN.SIEMBRA);
  }
}

export function pasoEvolucion(m) {
  pasoCartera(m);
  const rodaje = enRodaje(m);
  if (!rodaje && m.p['evolucion.ruina']) ruinas(m);
  if (m.dia % DIAS_MES !== DIAS_MES - 1) return;
  vara(m);
  if (rodaje) return;
  if (m.p['evolucion.biparticion']) biparticiones(m);
  entradas(m);
}

export function enRodaje(m) { return m.dia < Math.round(m.p['evolucion.rodaje'] * DIAS_ANIO); }

/** W̄ = patrimonio total / N*, y L, su media exponencial. */
export function vara(m) {
  let W = 0;
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) W += m.patr[i];
  m.macro.Wmedio = W / m.p['mundo.inversores'];
  m.macro.L += (m.macro.Wmedio - m.macro.L) / (12 * m.p['evolucion.horizonteL']);
}

/** Gasto de un mes de un inversor, en céntimos: por debajo de eso, ruina. */
export function gastoMes(m) { return (m.p['banco.gasto'] ?? 0.08) * m.macro.L / 12; }

/** Ruina: patrimonio neto ≤ 0 al cierre (también el embargado al que no le queda nada) o menor que un mes de gasto. */
function ruinas(m) {
  const minimo = gastoMes(m);
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i] || m.nace[i] === m.dia) continue;
    const w = m.patr[i];
    if (w > 0 && w >= minimo) continue;
    arruinar(m, i, causaRuina(m, i, w));
  }
}

function causaRuina(m, i, w) {
  if (w > 0) return 'gastos';
  if (m.embargado[i] === 2 || (m.lineaMargen[i] > 0 && m.saldo[K + i] < 0)) return 'margen';
  if (m.embargado[i] === 1 || m.diasRojo[i] > 0) return 'descubierto';
  return 'gastos';
}

/**
 * Se lleva todo lo del inversor y lo da de baja. Las acciones se las queda el creador de mercado (filial del banco) al precio de
 * cierre, pagándolas mientras le quede caja; las que no pueda pagar, la economía real, que las irá vendiendo; y las participaciones de los fondos, la economía real, al liquidativo: así no hay ventas que muevan el precio y
 * nada se pierde. Lo que sobra sale al sector exterior; lo que falta lo pierde el banco.
 */
export function arruinar(m, i, causa) {
  const { A, M, pos, precio } = m, t = K + i, b = t * A, w = m.patr[i];
  let cartera = 0;
  for (let a = 0; a < A; a++) {
    const q = pos[b + a];
    if (q === 0) continue;
    const suyas = a < M ? Math.max(0, Math.min(q, Math.floor(m.saldo[CTA.CREADOR] / precio[a]))) : 0;
    for (const [quien, n] of [[CTA.CREADOR, suyas], [CTA.REAL, q - suyas]]) {
      if (n === 0) continue;
      mover(m, quien, t, n * precio[a], esFondo(m, a) ? CONCEPTO.FONDO : CONCEPTO.COMPRAVENTA);     // el metal se lo queda fuera, como en una venta
      pos[quien * A + a] += n;
      if (quien === CTA.REAL && a === m.banco) m.banca.estadoVende = Math.max(m.banca.estadoVende, Math.ceil(n / DIAS_ANIO));   // las del banco las vende así
    }
    pos[b + a] = 0;
    cartera += q * precio[a];
  }
  const deudaCamara = m.deriv ? cerrarCliente(m, i) : 0;     // sus contratos, y lo que deba por ellos, con todo su dinero ya junto
  const s = m.saldo[t];
  if (s > 0) mover(m, t, CTA.REAL, s, CONCEPTO.RUINA);
  else if (s < 0) { mover(m, CTA.BANCO, t, -s, CONCEPTO.RUINA); m.banca.perdidas = (m.banca.perdidas || 0) - s; }
  anotarSuceso(m, SUCESO.RUINA, { inversor: m.idInv[i], casilla: i, estrategia: m.plantel[m.estr[i]], causa, acciones: 0, cartera, valor: s, patrimonio: w, ...(deudaCamara > 0 && { deudaCamara }) });
  apuntarMuerte(m, i, causa);
  bajaInversor(m, i);
}

/**
 * Ejecuciones de control. Liga de monos: tantas etiquetas del mono como estrategias se sembraban, con la misma gente.
 * Etiqueta gemela: la estrategia `evolucion.gemela` se parte en dos etiquetas iguales, con la mitad de inversores cada una.
 */
function controlar(m) {
  const modo = m.p['evolucion.control'];
  if (!modo || modo === 'ninguno') return;
  const viejas = m.plantel, cuantos = m.evol.siembra;
  let etiquetas, siembra;
  if (modo === 'ligaMonos') {
    const n = cuantos.reduce((s, c) => s + c, 0), E = Math.max(1, cuantos.filter((c) => c > 0).length);
    etiquetas = Array.from({ length: E }, (_, k) => `mono#${k + 1}`);
    siembra = etiquetas.map((_, k) => Math.floor(n / E) + (k < n % E ? 1 : 0));
  } else if (modo === 'gemela') {
    const id = m.p['evolucion.gemela'], e = viejas.indexOf(id);
    if (e < 0) throw new Error(`etiqueta gemela: «${id}» no está en la composición`);
    etiquetas = viejas.concat(`${id}#gemela`);
    siembra = cuantos.concat(cuantos[e] >> 1);
    siembra[e] -= siembra[siembra.length - 1];
  } else throw new Error(`evolucion.control: «${modo}» no existe`);
  if (etiquetas.length > 255) throw new Error('demasiadas etiquetas');
  m.plantel = etiquetas;
  m.evol.siembra = siembra;
  m.flujoEstr = new Float64Array(etiquetas.length * m.flujo.length);
  delete m.tmp.plantel; delete m.tmp.genesDe; delete m.tmp.comunes;
}
