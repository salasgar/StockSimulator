// TOCÓN (tarea 04): cobros, pagos y cambio de titular. El creador es la contrapartida de todos: lo que no casa es suyo.
import { CTA, K, CONCEPTO, MOTIVO } from '../contratos.js';
import { mover, cuentaEmpresa } from '../libro.js';

export const PARAMETROS = [
  { clave: 'mercado.comision', nombre: 'Comisión', ayuda: 'Parte del importe que cobra el banco por cada operación', defecto: 0.0005, min: 0, max: 0.02, cambio: 'nada' },
  { clave: 'mercado.horquilla', nombre: 'Media horquilla', ayuda: 'Parte del importe que cobra el creador de mercado', defecto: 0.0015, min: 0, max: 0.02, cambio: 'nada' },
];

/** Ejecuta q (> 0) acciones de la orden o del activo a al precio p. */
export function liquidar(m, o, a, q, p) {
  const l = m.libro, t = l.t[o], compra = l.cant[o] > 0, importe = q * p;
  const propia = t >= K + m.N, cuenta = propia ? cuentaEmpresa(m, a) : t, fila = t * m.A + a;
  l.ejec[o] = compra ? q : -q;
  const concepto = !propia ? CONCEPTO.COMPRAVENTA : compra ? CONCEPTO.RECOMPRA : CONCEPTO.AMPLIACION;
  if (compra) mover(m, cuenta, CTA.CREADOR, importe, concepto); else mover(m, CTA.CREADOR, cuenta, importe, concepto);
  mover(m, cuenta, CTA.BANCO, Math.floor(importe * m.p['mercado.comision']), CONCEPTO.COMISION);
  mover(m, cuenta, CTA.CREADOR, Math.floor(importe * m.p['mercado.horquilla']), CONCEPTO.HORQUILLA);
  if (propia) {                       // la empresa emite o amortiza
    m.emitidas[a] += compra ? -q : q;
    const v = compra ? m.econ.recompraQ : m.econ.ampliacionQ;
    v[a] = Math.max(0, v[a] - q);
    return;
  }
  if (l.motivo[o] === MOTIVO.OPV) m.econ.opvQ[a] = Math.max(0, m.econ.opvQ[a] - q);
  if (compra && t >= K) anotarCompra(m, t - K, a, q, p);
  m.pos[fila] += compra ? q : -q;
  if (!compra && t >= K && m.pos[fila] === 0) { m.coste[(t - K) * m.A + a] = 0; m.maxCompra[(t - K) * m.A + a] = 0; }
}

/** Precio medio de compra y máximo desde la compra. Se llama ANTES de sumar las acciones. */
export function anotarCompra(m, i, a, q, p) {
  const c = i * m.A + a, n = m.pos[(K + i) * m.A + a];
  m.coste[c] = (m.coste[c] * n + p * q) / (n + q);
  if (n === 0 || p > m.maxCompra[c]) m.maxCompra[c] = p;
}
