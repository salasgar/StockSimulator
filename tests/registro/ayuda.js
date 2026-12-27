// Lo común de estas pruebas: mundo pequeño y una evolución de mentira (partir y arruinar) para no depender del módulo de verdad.
import { crearMundo, avanzarDia } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO, GEN_N, SUCESO } from '../../js/motor/contratos.js';
import { mover, anotarSuceso } from '../../js/motor/libro.js';
import { altaInversor, bajaInversor, patrimonio } from '../../js/motor/mundo.js';

export const P = { 'mundo.inversores': 60, 'mundo.casillas': 90, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 20, 'mundo.composicion': { mono: 1, momentum: 1, indexado: 1 } };
export const mundo = (semilla = 1, mas = {}) => crearMundo({ ...P, ...mas }, semilla);
export function correr(m, dias, reg, antes) {
  for (let d = 0; d < dias; d++) avanzarDia(m, reg && { dia(x) { if (antes) antes(x); reg.dia(x); } });
  return m;
}
/** Parte al inversor de la casilla i en dos; la hija, de la estrategia e. */
export function partir(m, i, e) {
  const h = altaInversor(m, e, i);
  m.genes.copyWithin(h * GEN_N, i * GEN_N, (i + 1) * GEN_N);
  for (let a = 0; a < m.A; a++) { const q = Math.floor(m.pos[(K + i) * m.A + a] / 2); m.pos[(K + i) * m.A + a] -= q; m.pos[(K + h) * m.A + a] = q; m.coste[h * m.A + a] = m.coste[i * m.A + a]; }
  mover(m, K + i, K + h, Math.floor(Math.max(0, m.saldo[K + i]) / 2), CONCEPTO.BIPARTICION);
  m.patr[h] = patrimonio(m, h); m.patr[i] = patrimonio(m, i);
  m.proxima[h] = m.dia + 30;
  anotarSuceso(m, SUCESO.NACIMIENTO, { inversor: m.idInv[h], padre: m.idInv[i] });
  return h;
}
/** Se lleva todo lo del inversor i (sus acciones, al creador) y lo da de baja. */
export function arruinar(m, i) {
  let acciones = 0;
  for (let a = 0; a < m.A; a++) { const k = (K + i) * m.A + a, q = m.pos[k]; acciones += q * m.precio[a]; m.pos[CTA.CREADOR * m.A + a] += q; m.pos[k] = 0; }
  const s = m.saldo[K + i];
  anotarSuceso(m, SUCESO.RUINA, { inversor: m.idInv[i], casilla: i, causa: 'gastos', acciones, valor: s + acciones });
  if (s >= 0) mover(m, K + i, CTA.REAL, s, CONCEPTO.RUINA); else mover(m, CTA.BANCO, K + i, -s, CONCEPTO.RUINA);
  bajaInversor(m, i);
}
