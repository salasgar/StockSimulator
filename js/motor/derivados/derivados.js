// El mercado de derivados, en tres pasos del día: por la mañana abre y pone precios; antes de la subasta de acciones casa lo pedido y la mesa pone sus
// órdenes de cobertura; y al cierre se paga todo. Solo existe si m.deriv existe. No gasta ningún sorteo.
import { DIAS_MES } from '../contratos.js';
import { FASE, INDICE, nInversores, cobrarDeuda, limpiarPedidos, apartar, patrimonio } from '../mundo.js';
import { actualizarVolatilidad, valorar, asustar, medirContrato, medirMiedo } from './cotizacion.js';
import { sucesosDeEmpresas, sacarContratos, estrenar, retirar } from './contratos.js';
import { admitir, liquidarClientes, vigilar } from './camara.js';
import { casar, cubrir, cerrarCobertura, cuentasDeLaMesa, quebrarMesa, inaugurar, crearLista } from './mesa.js';

const lista = (m) => m.tmp.pedidosMesa || (m.tmp.pedidosMesa = crearLista());

/** Por la mañana, con las quiebras y los splits de hoy ya hechos. */
export function abrirDerivados(m) {
  const d = m.deriv, n = nInversores(m);
  lista(m).n = 0;
  d.gana.fill(0); d.vol.fill(0); d.cobertura = 0;
  if (d.fase === FASE.SIN_ABRIR && m.dia < d.abreDia) return;
  sucesosDeEmpresas(m);
  for (let i = 0; i < n; i++) if (d.debe[i] > 0) cobrarDeuda(m, i);
  if (d.fase === FASE.SIN_ABRIR) {
    d.resultado = new Float64Array(m.plantel.length); d.primas = new Float64Array(m.plantel.length);   // el plantel puede haber cambiado al crear el mundo
    estrenar(m, INDICE, m.M, -1);
  } else for (let u = 0; u < d.activo.length; u++) if (d.activo[u] >= 0) actualizarVolatilidad(m, u);
  if (d.fase !== FASE.ABIERTO) { if (m.dia < d.abreDia) return; inaugurar(m); }
  for (let c = 0; c < d.u.length; c++) {
    if (d.u[c] < 0) continue;
    const quedan = d.vence[c] - m.dia + 1;                  // la sesión de hoy también cuenta
    d.cot[c] = valorar(m, c, d.S[d.u[c]], quedan);
    medirContrato(m, c, quedan);
  }
  sacarContratos(m);
  for (let i = 0; i < n; i++) if (d.pedidos[i] > 0) { limpiarPedidos(m, i); apartar(m, i); } else d.aparta[i] = 0;
}

/** Después de que todos hayan decidido y antes de la subasta de acciones. */
export function negociarDerivados(m) {
  const d = m.deriv, l = lista(m);
  l.n = 0;
  if (d.fase === FASE.SIN_ABRIR) return;
  if (d.fase === FASE.ABIERTO) { admitir(m, l); casar(m, l); }
  cubrir(m, l);
}

/** Con los precios de cierre: se paga todo lo de hoy. */
export function cerrarDerivados(m) {
  const d = m.deriv, l = lista(m), t = m.tmp;
  if (d.fase === FASE.SIN_ABRIR) return;
  const viejo = t.wAnoche || (t.wAnoche = new Float64Array(d.w.length)), debia = t.debiaAntes || (t.debiaAntes = new Float64Array(m.N)), tocado = t.tocadoDeriv || (t.tocadoDeriv = new Uint8Array(m.N));
  viejo.set(d.w); debia.set(d.debe); tocado.fill(0);
  for (let u = 0; u < d.activo.length; u++) if (d.activo[u] >= 0) d.S[u] = m.precio[d.activo[u]];
  for (let c = 0; c < d.u.length; c++) {
    if (d.u[c] < 0) continue;
    const quedan = d.vence[c] - m.dia;
    d.w[c] = valorar(m, c, d.S[d.u[c]], quedan);
    if (quedan > 0) asustar(m, c, quedan);
  }
  liquidarClientes(m, l, viejo, tocado);
  for (let c = 0; c < d.u.length; c++) if (d.u[c] >= 0 && d.vence[c] === m.dia) retirar(m, c);
  vigilar(m, debia);
  cerrarCobertura(m);
  if (cuentasDeLaMesa(m)) quebrarMesa(m);
  for (let i = 0, n = nInversores(m); i < n; i++) if (tocado[i] && m.vivo[i]) m.patr[i] = patrimonio(m, i);
  const k = m.dia % DIAS_MES;
  d.miedoMes = d.miedos[k];
  d.miedo = d.fase === FASE.ABIERTO ? medirMiedo(m) : NaN;
  d.miedos[k] = d.miedo;
}
