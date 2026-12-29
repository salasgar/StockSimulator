// Lo que ve una estrategia: ctx (el mercado, solo lectura) y yo (el inversor que decide). Son objetos únicos que se
// rellenan cada vez: no se guardan referencias. Aquí NO se exponen m, V_r, V_n ni nada de otros inversores.
import { IND_N, GEN_N, MEM_N, COMUNES_N, PROPIOS_MAX, GENES_COMUNES, GEN, K, F, USO } from './contratos.js';
import { azarInversor } from './azar.js';
import { patrimonio, ventana, estrategiaDe, apalancamientoDe } from './mundo.js';
import { ranking, z, carterasRicos } from './indicadores.js';
import { vistaDerivados, cargarContratos, crearContratos } from './derivados/vista.js';
import { activoDe, vistaMetales } from './metales/metales.js';

/** El contexto de hoy. Llamar después de pasoIndicadores. */
export function contexto(m) {
  const t = m.tmp;
  if (!t.ctx) t.ctx = crearContexto(m);
  const ctx = t.ctx;
  ctx.dia = m.dia; ctx.vivas = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) ctx.vivas++;
  ctx.deriv = m.deriv ? vistaDerivados(m) : null;
  ctx.metales = vistaMetales(m, ctx.metales);
  return ctx;
}

function crearContexto(m) {
  const { ind } = m, a0 = m.tmp;
  return {
    dia: m.dia, M: m.M, A: m.A, FONDO_INDICE: m.M, FONDO_EQUI: m.M + 1,
    /** Activo del oro y de la plata, o −1 si ese metal está apagado (siempre −1 sin metales). */
    ORO: activoDe(m, 0), PLATA: activoDe(m, 1),
    /** null sin metales; si no: { relacion: precio del oro / precio de la plata de ayer (NaN si falta uno), tipoReal: tipo largo menos inflación }. */
    metales: null,
    /** ¿Es a un metal? Lo demás de un metal se lee como el de cualquier activo: ctx.precio[a], ctx.dato(a, IND.CAIDA252), ctx.rentabilidad(a, h)… */
    esMetal: (a) => a >= m.M + F && a < m.A,
    vivas: 0,                                   // empresas cotizadas hoy
    precio: m.precio, ind, viva: m.viva, sector: m.sector, macro: m.macro, nombre: m.nombre, simbolo: m.simbolo,
    /** Indicador k del activo a. Igual que ind[a * IND_N + k]. */
    dato: (a, k) => ind[a * IND_N + k],
    /** Azar del inversor que está decidiendo. En prepararDia no hay azar. */
    uniforme: () => a0.azarInv.uniforme(),
    normal: () => a0.azarInv.normal(),
    /** Entero en [0, n). */
    entero: (n) => a0.azarInv.entero(n),
    ranking: (k) => ranking(m, k),
    z: (k) => z(m, k),
    ventana: (a, h) => ventana(m, a, h),
    /** Rentabilidad simple de h sesiones saltándose las s últimas (h ≤ 1299). NaN si no hay historia. */
    rentabilidad: (a, h, s = 0) => { const v = ventana(m, a, h + 1); return v[h - s] / v[0] - 1; },
    /** Media y máximo de los cierres de las h últimas sesiones (el máximo, de las que haya). */
    media: (a, h) => { const v = ventana(m, a, h); let x = 0; for (let q = 0; q < h; q++) x += v[q]; return x / h; },
    maximo: (a, h) => { const v = ventana(m, a, h); let x = 0; for (let q = 0; q < h; q++) if (v[q] > x) x = v[q]; return x; },
    /** Desviación típica diaria de las rentabilidades de las h últimas sesiones. */
    volatilidad: (a, h) => {
      const v = ventana(m, a, h + 1);
      let s1 = 0, s2 = 0;
      for (let q = 1; q <= h; q++) { const x = v[q] / v[q - 1] - 1; s1 += x; s2 += x * x; }
      return Math.sqrt(Math.max(0, (s2 - s1 * s1 / h) / (h - 1)));
    },
    carterasRicos: (cabeza) => carterasRicos(m, cabeza),
    /** Resultados ya publicados, POR ACCIÓN: HIST_TRIM trimestres por empresa, del más viejo al más nuevo; y el día del último. */
    bpa: m.hist.bpa, ventas: m.hist.ventas, dpa: m.hist.dpa, publica: m.hist.publica,
    /** Cajón de la estrategia que está decidiendo: lo rellena prepararDia CADA día (no se guarda de un día a otro). */
    comun: null,
    /** Opciones y futuros (derivados/vista.js), o null si no se puede operar con ellos. */
    deriv: null,
    /** Borradores de longitud A para puntuar y ordenar dentro de decidir (ver mejores() en estrategias/comunes.js). */
    puntos: new Float64Array(m.A), lista: new Int32Array(m.A),
  };
}

/** Pone ctx.comun en el cajón de la estrategia e del plantel. */
export function usarEstrategia(m, e) {
  const t = m.tmp;
  if (!t.comunes) t.comunes = [];
  t.ctx.comun = t.comunes[e] || (t.comunes[e] = {});
}

/** prepararDia de todas las estrategias del plantel. Una vez al día, antes de decidir. */
export function prepararEstrategias(m) {
  const ctx = contexto(m);
  for (let e = 0; e < m.plantel.length; e++) {
    const est = estrategiaDe(m, e);
    if (!est.prepararDia) continue;
    usarEstrategia(m, e);
    est.prepararDia(ctx);
  }
  return ctx;
}

/**
 * Carga al inversor i en el objeto `yo` y siembra su azar del día. Quien quiere endeudarse (banco.margen = 'todos') decide como si lo que está dispuesto
 * a pedir ya fuera suyo: `patrimonio` es el suyo por su apalancamiento, `caja` lleva sumado ese crédito y los pesos se miden sobre el total. Así cada
 * estrategia aplica su regla de siempre a más dinero, también las que nunca venden o las que solo gastan el efectivo que les sobra.
 */
export function cargarYo(m, i, uso = USO.DECIDIR) {
  const { A, precio } = m, t = m.tmp;
  if (!t.yo) {
    t.yo = { id: 0, edad: 0, caja: 0, patrimonio: 0, acciones: new Float64Array(A), peso: new Float64Array(A), coste: new Float64Array(A),
      maxCompra: new Float64Array(A), g: new Float64Array(PROPIOS_MAX), gc: {}, mem: null, contratos: crearContratos(), valorContratos: 0, tiene: null };
    /** Contratos c que tiene (> 0 comprados, < 0 vendidos). yo.contratos: { n, c, pos }; yo.valorContratos: lo que valen sus opciones, con signo. */
    t.yo.tiene = (c) => { const { n, c: cs, pos } = t.yo.contratos; for (let k = 0; k < n; k++) if (cs[k] === c) return pos[k]; return 0; };
    t.memorias = [];
    for (const g of GENES_COMUNES) t.yo.gc[g.clave] = 0;
  }
  const yo = t.yo, b = (K + i) * A, c = i * A, g = i * GEN_N, suyo = patrimonio(m, i), veces = suyo > 0 ? apalancamientoDe(m, i) : 1, w = veces > 1 ? Math.floor(suyo * veces) : suyo;
  yo.id = m.idInv[i];
  yo.edad = m.dia - m.nace[i];
  yo.caja = m.saldo[K + i] + (w - suyo);
  yo.patrimonio = w;
  cargarContratos(m, i, yo);
  /** Lo que la ejecución nunca gasta: su colchón y, con derivados, la garantía, lo pedido y lo que ya tiene en opciones. Lo invertible es patrimonio − reserva. */
  yo.reserva = m.genes[g + GEN.colchon] * m.p['banco.gasto'] * m.macro.L / 12 + (m.deriv ? m.deriv.bloqueo[i] + m.deriv.aparta[i] + Math.max(0, m.deriv.valor[i]) : 0);
  for (let a = 0; a < A; a++) {
    const n = m.pos[b + a];
    yo.acciones[a] = n;
    yo.peso[a] = n && w > 0 ? n * precio[a] / w : 0;
    yo.coste[a] = m.coste[c + a];
    yo.maxCompra[a] = m.maxCompra[c + a];
  }
  for (const q of GENES_COMUNES) yo.gc[q.clave] = m.genes[g + GEN[q.clave]];
  for (let k = COMUNES_N; k < COMUNES_N + PROPIOS_MAX; k++) yo.g[k - COMUNES_N] = m.genes[g + k];
  yo.mem = t.memorias[i] || (t.memorias[i] = m.memoria.subarray(i * MEM_N, (i + 1) * MEM_N));
  usarEstrategia(m, m.estr[i]);
  azarInversor(m, yo.id, uso);
  return yo;
}

/** Salida de una estrategia, a estrenar: todo NaN («no toco»). Con derivados, salida.contrato(c, objetivo) dice cuántos contratos c quiere tener. */
export function crearSalida(A) {
  return { peso: new Float64Array(A), limite: new Float64Array(A), motivo: new Uint8Array(A), contrato: pedirContrato,
    nc: 0, cc: new Int16Array(CONTRATOS), cq: new Float64Array(CONTRATOS), cl: new Float64Array(CONTRATOS) };
}
/** salida.contrato: `objetivo` es la posición que quiere (< 0, vendidos; 0, ciérralo); volLimite, no comprar a más volatilidad que esa, o no vender a menos. No nombrar un contrato = no lo toco. */
function pedirContrato(c, objetivo, volLimite = NaN) {
  let k = 0;
  while (k < this.nc && this.cc[k] !== c) k++;
  if (k === CONTRATOS) return;
  if (k === this.nc) this.nc++;
  this.cc[k] = c; this.cq[k] = objetivo; this.cl[k] = volLimite;
}
/** Contratos que puede nombrar una estrategia en una decisión. */
const CONTRATOS = 16;
export function limpiarSalida(s) { s.peso.fill(NaN); s.limite.fill(NaN); s.motivo.fill(0); s.nc = 0; return s; }

/** Inversor recién creado (o recién cambiado de estrategia): memoria a cero y nacer(ctx, yo) de su estrategia, si lo tiene. */
export function nacerInversor(m, i) {
  m.memoria.fill(0, i * MEM_N, (i + 1) * MEM_N);
  const est = estrategiaDe(m, m.estr[i]);
  if (!est.nacer) return;
  const ctx = contexto(m);
  est.nacer(ctx, cargarYo(m, i, USO.NACER));
}

/** Texto de explicar() para el inversor i y el activo a, para su ficha. */
export function explicar(m, i, a) {
  const est = estrategiaDe(m, m.estr[i]);
  if (!est.explicar) return '';
  const ctx = prepararEstrategias(m);
  return est.explicar(ctx, cargarYo(m, i, USO.EXPLICAR), a);
}
