// Vida de cada inversor (por id, que no se reutiliza), su patrimonio a fin de mes, sus últimas operaciones y los «seguidos» con todo detalle.
import { K, F, DIAS_MES, SUCESO } from '../contratos.js';
import { nInversores, esMetal } from '../mundo.js';
import { crearLista, anotar } from './tabla.js';

/** Operaciones que se recuerdan de cada casilla. */
export const OPS = 32;
export const MAX_SEGUIDOS = 8;
export const CAUSAS = ['', 'gastos', 'descubierto', 'margen', 'quiebra', 'otra'];

export function crearInversores(m, completo) {
  const v = { desde: m.dia, vidas: crearLista({ casilla: 'i32', padre: 'i32', linaje: 'i32', estr: 'u8', nace: 'i32', muere: 'i32', causa: 'u8', maximo: 'f64' }, 256),
    meses: completo ? [] : null, ops: null, seguidos: [] };
  if (completo) {
    const n = m.N * OPS;
    v.ops = { n: new Int32Array(m.N), dia: new Int32Array(n), activo: new Int32Array(n), cant: new Int32Array(n), precio: new Float32Array(n), motivo: new Uint8Array(n) };
  }
  while (v.vidas.n < m.siguienteId) anotar(v.vidas, { casilla: -1, padre: -1, linaje: -1, muere: -1 });
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) apuntar(m, v, i);
  return v;
}
function apuntar(m, v, i) {
  const id = m.idInv[i];
  while (v.vidas.n <= id) anotar(v.vidas, { casilla: -1, padre: -1, linaje: -1, muere: -1 });
  const x = v.vidas.col;
  x.casilla[id] = i; x.padre[id] = m.padre[i]; x.linaje[id] = m.linaje[i]; x.estr[id] = m.estr[i]; x.nace[id] = m.nace[i]; x.muere[id] = -1; x.maximo[id] = 0;
}

export function medirInversores(m, v, hoy) {
  if (v.ops) operaciones(m, v, hoy);
  if (hoy.muertos.length) {
    const causas = new Map();
    for (const u of m.sucesos) if (u.tipo === SUCESO.RUINA) causas.set(u.inversor, Math.max(0, CAUSAS.indexOf(u.causa || 'otra')));
    for (const i of hoy.muertos) { const id = hoy.idAntes[i]; v.vidas.col.muere[id] = m.dia; v.vidas.col.causa[id] = causas.get(id) ?? CAUSAS.length - 1; }
  }
  for (const i of hoy.nacidos) { apuntar(m, v, i); if (v.ops) v.ops.n[i] = 0; }
  const { maximo } = v.vidas.col;
  for (let i = 0; i < m.N; i++) if (m.vivo[i] && hoy.w[i] > maximo[m.idInv[i]] * 100) maximo[m.idInv[i]] = hoy.w[i] / 100;
  if (v.meses && m.dia % DIAS_MES === DIAS_MES - 1) mes(m, v, hoy);
  for (const s of v.seguidos) {
    const i = s.casilla;
    if (s.fin >= 0) continue;
    if (!m.vivo[i] || m.idInv[i] !== s.id) { s.fin = m.dia; continue; }
    anotar(s.diario, { dia: m.dia, patrimonio: hoy.w[i] / 100, efectivo: m.saldo[K + i] / 100 });
  }
}

function mes(m, v, hoy) {
  const id = new Int32Array(m.vivos), w = new Float32Array(m.vivos);
  for (let i = 0, q = 0; i < m.N; i++) if (m.vivo[i]) { id[q] = m.idInv[i]; w[q++] = hoy.w[i] / 100; }
  v.meses.push({ dia: m.dia, id, w });
}

/** Activo de una operación tal como se guarda: el idEmp, o −1 (fondo índice), −2 (equiponderado), −3 (oro) y −4 (plata). */
export const codigoActivo = (m, a) => (a < m.M ? m.idEmp[a] : esMetal(m, a) ? -3 - m.metal.cual[a - m.M - F] : m.M - a - 1);

function operaciones(m, v, hoy) {
  const { libro: l, precio } = m, fin = K + nInversores(m), o = v.ops, seguido = new Map(v.seguidos.filter((s) => s.fin < 0).map((s) => [s.casilla, s]));
  for (let k = 0; k < l.n; k++) {
    const t = l.t[k], q = l.ejec[k];
    if (q === 0 || t < K || t >= fin) continue;
    const i = t - K, h = i * OPS + o.n[i]++ % OPS, a = codigoActivo(m, l.a[k]), p = precio[l.a[k]] / 100;
    o.dia[h] = m.dia; o.activo[h] = a; o.cant[h] = q; o.precio[h] = p; o.motivo[h] = l.motivo[k];
    if (seguido.size) { const s = seguido.get(i); if (s && s.id === hoy.idAntes[i]) anotar(s.ops, { dia: m.dia, activo: a, cant: q, precio: p, motivo: l.motivo[k] }); }
  }
}

/** Últimas operaciones de un inversor (de la más nueva a la más vieja). Vacío si su casilla ya es de otro. */
export function ultimasOperaciones(v, id) {
  const s = v.seguidos.find((x) => x.id === id), r = [];
  if (s) { for (let q = s.ops.n - 1; q >= 0; q--) r.push(filaOp(s.ops.col, q)); if (r.length >= OPS) return r; r.length = 0; }
  const o = v.ops, c = v.vidas.col, i = id >= 0 && id < v.vidas.n ? c.casilla[id] : -1;
  if (!o || i < 0) return r;
  for (let otro = id + 1; otro < v.vidas.n; otro++) if (c.casilla[otro] === i) return r;
  for (let q = o.n[i] - 1; q >= Math.max(0, o.n[i] - OPS); q--) r.push(filaOp(o, i * OPS + q % OPS));
  return r;
}
const filaOp = (o, h) => ({ dia: o.dia[h], activo: o.activo[h], cantidad: o.cant[h], precio: o.precio[h], motivo: o.motivo[h] });

/** Empieza (o deja) de seguir a un inversor vivo: patrimonio diario y todas sus operaciones. Devuelve la lista de seguidos. */
export function seguir(m, v, id, activo) {
  const k = v.seguidos.findIndex((s) => s.id === id);
  if (!activo) { if (k >= 0) v.seguidos.splice(k, 1); }
  else if (k < 0) {
    const i = m.idInv.indexOf(id);
    if (i < 0) throw new Error(`el inversor ${id} no está en el mercado`);
    if (v.seguidos.length === MAX_SEGUIDOS) throw new Error(`solo se puede seguir a ${MAX_SEGUIDOS} inversores a la vez`);
    v.seguidos.push({ id, casilla: i, desde: m.dia, fin: -1, diario: crearLista({ dia: 'i32', patrimonio: 'f64', efectivo: 'f64' }),
      ops: crearLista({ dia: 'i32', activo: 'i32', cant: 'i32', precio: 'f32', motivo: 'u8' }) });
  }
  return v.seguidos.map((s) => s.id);
}

/** Patrimonio de un inversor: a diario desde que se le sigue y a fin de mes antes. Devuelve { x: días, y: euros }. */
export function patrimonioDe(v, id) {
  const x = [], y = [], s = v.seguidos.find((q) => q.id === id), hasta = s && s.diario.n ? s.diario.col.dia[0] : Infinity;
  for (const m of v.meses || []) {
    if (m.dia >= hasta) break;
    const q = m.id.indexOf(id);
    if (q >= 0) { x.push(m.dia); y.push(m.w[q]); }
  }
  if (s) for (let q = 0; q < s.diario.n; q++) { x.push(s.diario.col.dia[q]); y.push(s.diario.col.patrimonio[q]); }
  return { x: Float64Array.from(x), y: Float32Array.from(y) };
}
