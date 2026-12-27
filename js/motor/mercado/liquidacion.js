// Cobros, pagos y cambio de titular, en céntimos y acciones enteros. El creador es la contrapartida de todos: cobra a los
// compradores, paga a los vendedores y lo que no casa es suyo (sus acciones las ajusta subasta.js de una vez).
import { CTA, K, CONCEPTO, MOTIVO } from '../contratos.js';
import { mover, cuentaEmpresa } from '../libro.js';
import { nInversores } from '../mundo.js';

export const PARAMETROS = [
  { clave: 'mercado.comision', nombre: 'Comisión', ayuda: 'Parte del importe que cobra el banco por cada operación', defecto: 0.0005, min: 0, max: 0.02, cambio: 'nada' },
  { clave: 'mercado.horquilla', nombre: 'Media horquilla', ayuda: 'Parte del importe que cobra el creador de mercado', defecto: 0.0015, min: 0, max: 0.02, cambio: 'nada' },
  { clave: 'mercado.horquillaVol', nombre: 'Horquilla por agitación', ayuda: 'Lo que se suma a la media horquilla por cada punto de volatilidad diaria de la acción', defecto: 0.05, min: 0, max: 0.5, cambio: 'nada', avanzado: true },
];

/** Media horquilla de la empresa a hoy. */
export function horquilla(m, a) {
  return m.p['creador.activo'] ? m.p['mercado.horquilla'] + m.p['mercado.horquillaVol'] * m.creador.sigma[a] : 0;
}

/** Ejecuta q (> 0) acciones de la orden o del activo a al precio p. */
export function liquidar(m, o, a, q, p) {
  const l = m.libro, t = l.t[o], compra = l.cant[o] > 0, importe = q * p;
  const propia = t >= K + m.N, cuenta = propia ? cuentaEmpresa(m, a) : t, fila = t * m.A + a;
  l.ejec[o] = compra ? q : -q;
  const concepto = !propia ? CONCEPTO.COMPRAVENTA : compra ? CONCEPTO.RECOMPRA : CONCEPTO.AMPLIACION;
  if (compra) mover(m, cuenta, CTA.CREADOR, importe, concepto); else mover(m, CTA.CREADOR, cuenta, importe, concepto);
  mover(m, cuenta, CTA.BANCO, Math.floor(importe * m.p['mercado.comision']), CONCEPTO.COMISION);
  mover(m, cuenta, CTA.CREADOR, Math.floor(importe * horquilla(m, a)), CONCEPTO.HORQUILLA);
  if (propia) {                       // la empresa emite o amortiza
    m.emitidas[a] += compra ? -q : q;
    const v = compra ? m.econ.recompraQ : m.econ.ampliacionQ;
    v[a] = Math.max(0, v[a] - q);
    return;
  }
  if (l.motivo[o] === MOTIVO.OPV) m.econ.opvQ[a] = Math.max(0, m.econ.opvQ[a] - q);
  const inversor = t >= K && t < K + nInversores(m);
  if (compra && inversor) anotarCompra(m, t - K, a, q, p);
  m.pos[fila] += compra ? q : -q;
  if (!compra && inversor && m.pos[fila] === 0) olvidarCompra(m, t - K, a);
}

/** Precio medio de compra y máximo desde la compra. Se llama ANTES de sumar las acciones. */
export function anotarCompra(m, i, a, q, p) {
  const c = i * m.A + a, n = m.pos[(K + i) * m.A + a];
  m.coste[c] = (m.coste[c] * n + p * q) / (n + q);
  if (n === 0 || p > m.maxCompra[c]) m.maxCompra[c] = p;
}
/** Ha vendido todo lo que tenía de a. */
export function olvidarCompra(m, i, a) { m.coste[i * m.A + a] = 0; m.maxCompra[i * m.A + a] = 0; }
