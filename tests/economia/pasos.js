// Para probar la economía sin depender del mercado: solo corren sus pasos y los de la banca, y la bolsa se sustituye por un
// precio que siempre es PER × beneficio esperado. Las órdenes de las propias empresas se atienden a ese precio.
import { crearMundo } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO, FUND, FUND_N, IND, IND_N } from '../../js/motor/contratos.js';
import { mover, vaciarLibro, cuentaEmpresa } from '../../js/motor/libro.js';
import { pasoEconomia } from '../../js/motor/economia/ciclo.js';
import { pasoEmpresas } from '../../js/motor/economia/empresas.js';
import { pasoSucesos } from '../../js/motor/economia/sucesos.js';
import { pasoCentral } from '../../js/motor/banca/central.js';
import { pasoPagos, pasoRiesgos } from '../../js/motor/banca/banco.js';
import { pasoIndicadores } from '../../js/motor/indicadores.js';

export const POCOS = { 'mundo.inversores': 10, 'mundo.casillas': 10, 'mundo.composicion': { mono: 1 }, 'banco.gasto': 0, 'banco.sueldo': 0 };
export const mundo = (p = {}, semilla = 1) => crearMundo({ ...POCOS, ...p }, semilla);
export const F = (m, j, clave) => m.fund[j * FUND_N + FUND[clave]];
export const vivas = (m) => { const v = []; for (let j = 0; j < m.M; j++) if (m.viva[j]) v.push(j); return v; };
export const sumar = (m, clave) => vivas(m).reduce((s, j) => s + (j === m.banco ? 0 : F(m, j, clave)), 0);

/** Un día. per: a cuánto cotiza la bolsa (null = los precios no se tocan). mira(m): se llama al acabar, antes de pasar de día. */
export function dia(m, { per = 16, mira = null } = {}) {
  vaciarLibro(m.libro); m.flujo.fill(0); m.flujoEstr.fill(0); m.sucesos.length = 0;
  pasoEconomia(m); pasoCentral(m); pasoEmpresas(m); pasoSucesos(m); pasoPagos(m); pasoRiesgos(m); pasoIndicadores(m);
  const { econ, pos, A } = m;
  for (const j of vivas(m)) {
    const p = m.precio[j], c = cuentaEmpresa(m, j), creador = CTA.CREADOR * A + j;
    let q = Math.min(econ.recompraQ[j], Math.floor(Math.max(0, m.saldo[c]) / p));
    for (let t = CTA.CREADOR; t < K + m.N && q > 0; t++) {
      const n = Math.min(q, pos[t * A + j]);
      mover(m, c, t, n * p, CONCEPTO.RECOMPRA); pos[t * A + j] -= n; m.emitidas[j] -= n; q -= n;
    }
    const nuevas = Math.min(econ.ampliacionQ[j], Math.ceil(0.01 * m.emitidas[j])), opv = Math.min(econ.opvQ[j], Math.ceil(0.05 * m.emitidas[j]));
    mover(m, CTA.CREADOR, c, nuevas * p, CONCEPTO.AMPLIACION); pos[creador] += nuevas; m.emitidas[j] += nuevas; econ.ampliacionQ[j] -= nuevas;
    mover(m, CTA.CREADOR, CTA.REAL, opv * p, CONCEPTO.COMPRAVENTA); pos[creador] += opv; pos[CTA.REAL * A + j] -= opv;
    m.mercado.volumen[j] = Math.round(0.004 * m.emitidas[j]);
  }
  if (mira) mira(m);
  if (per !== null) for (const j of vivas(m)) m.precio[j] = Math.max(1, Math.round((typeof per === 'function' ? per(m) : per) * F(m, j, 'BENEF_ESP') / m.emitidas[j]));
  let cap = 0;
  for (const j of vivas(m)) { cap += m.precio[j] * m.emitidas[j]; }
  m.mercado.capitalizacion = cap;
  m.dia++;
}
export function correr(m, dias, o) { for (let d = 0; d < dias; d++) dia(m, o); return m; }

/** Lo que mide la ficha de la tarea en una simulación larga (sin el banco cotizado, que no tiene un proceso de beneficios). */
export function medir(m, anios, o = {}) {
  const r = { beneficio: 0, dividendo: 0, recompra: 0, ampliacion: 0, empresasAnio: 0, EN0: sumar(m, 'EN'), yMin: 0, piMax: 0, B: [] };
  const q0 = m.econ.quiebras, s0 = m.econ.salidas;
  correr(m, anios * 252, { ...o, mira(x) {
    for (const s of x.sucesos) if (s.tipo === 'resultados' && s.casilla !== x.banco) r.beneficio += s.valor;
    for (const j of vivas(x)) { if (j !== x.banco) r.dividendo += x.econ.divHoy[j]; r.empresasAnio += 1 / 252; }
    r.recompra += x.flujo[CONCEPTO.RECOMPRA]; r.ampliacion += x.flujo[CONCEPTO.AMPLIACION];
    r.yMin = Math.min(r.yMin, x.macro.y); r.piMax = Math.max(r.piMax, x.macro.pi);
    if (x.dia % 21 === 0) { let v = 0, c = 0; for (const j of vivas(x)) { v += x.econ.Vr[j]; c += x.precio[j] * x.emitidas[j]; } r.B.push(v / c); }
    if (o.mira) o.mira(x);
  } });
  r.crece = sumar(m, 'EN') / r.EN0; r.pib = m.macro.pib;
  r.quiebras = (m.econ.quiebras - q0) / r.empresasAnio; r.salidas = (m.econ.salidas - s0) / r.empresasAnio;
  r.reparto = (r.dividendo + r.recompra) / r.beneficio / 16;       // rentabilidad para el accionista si cotiza a PER 16
  return r;
}
