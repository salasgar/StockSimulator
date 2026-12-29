// Lo que varios canales necesitan del día, calculado una sola vez. Se llama cuando el día ha terminado (también la evolución), así que lo que
// hace falta de antes de la evolución (de quién era cada casilla al operar) se recuerda de un día para otro.
import { K, CTA, CONCEPTO, CONCEPTO_N, MOTIVO, MOTIVO_N, SUCESO, DIAS_MES } from '../contratos.js';
import { patrimonio } from '../mundo.js';
import { CAMPOS } from './canales/estrategias.js';
import { INSTITUCIONES } from './canales/flujos.js';

/** Lo que entra o sale de un inversor sin ser ganancia ni pérdida de su cartera. */
const EXTERNOS = [CONCEPTO.INICIAL, CONCEPTO.SUELDO, CONCEPTO.GASTO, CONCEPTO.RESCATE, CONCEPTO.INMIGRACION, CONCEPTO.OTROS];
const COSTES = [CONCEPTO.COMISION, CONCEPTO.HORQUILLA, CONCEPTO.GASTO_FONDO];     // GASTO_FONDO: la custodia del metal (los fondos pagan su gasto desde su propia cuenta)

export function crearHoy(m) {
  const E = m.plantel.length, G = (E + INSTITUCIONES.length) * MOTIVO_N, estr = {};
  for (const [c] of CAMPOS) estr[c] = new Float64Array(E);
  const h = { estr, compras: new Float64Array(G), ventas: new Float64Array(G), cinco: new Float64Array(5),
    credito: 0, efectivo: 0, enDescubierto: 0, embargados: 0, forzosas: 0,
    cierreAntes: m.mercado.previo.slice(), idAntes: m.idInv.slice(), estrAntes: m.estr.slice(), wAntes: new Float64Array(E), nacidos: [], muertos: [],
    w: new Float64Array(m.N), tocada: new Uint8Array(E).fill(1), cuantos: new Int32Array(E), orden: new Int32Array(m.N), valores: new Float32Array(m.N) };
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) h.w[i] = patrimonio(m, i), h.wAntes[m.estr[i]] += h.w[i];
  return h;
}

export function medirHoy(m, h) {
  ordenes(m, h);
  const { N, vivo, idInv, estr, saldo, lineaMargen, embargado } = m, s = h.estr;
  for (const [c] of CAMPOS) s[c].fill(0);
  h.nacidos.length = 0; h.muertos.length = 0;
  for (let i = 0; i < N; i++) if (idInv[i] !== h.idAntes[i]) {
    if (h.idAntes[i] >= 0) h.muertos.push(i);
    if (vivo[i]) h.nacidos.push(i);
  }
  // m.patr es el patrimonio al cierre; si la evolución ha movido algo después, se vuelve a calcular
  const rehacer = h.nacidos.length > 0 || h.muertos.length > 0 || m.dia % DIAS_MES === DIAS_MES - 1 || m.flujo[CONCEPTO.RESCATE] > 0;
  h.credito = 0; h.efectivo = 0; h.enDescubierto = 0; h.embargados = 0;
  for (let i = 0; i < N; i++) {
    if (!vivo[i]) continue;
    const e = estr[i], w = h.w[i] = rehacer ? patrimonio(m, i) : m.patr[i], x = saldo[K + i];
    s.inversores[e]++; s.patrimonio[e] += w;
    if (x < 0) { s.deuda[e] -= x; h.credito -= x; if (x < -lineaMargen[i]) h.enDescubierto++; } else { s.efectivo[e] += x; h.efectivo += x; }
    if (embargado[i]) h.embargados++;
  }
  flujos(m, h);
  for (let e = 0; e < m.plantel.length; e++) {
    const antes = h.wAntes[e], gana = s.patrimonio[e] - antes - s.flujo[e] - s.mutaEntra[e] + s.mutaSale[e];
    s.rentNeta[e] = antes > 0 ? gana / antes : 0;
    s.rentBruta[e] = antes > 0 ? (gana + s.costes[e]) / antes : 0;
    h.wAntes[e] = s.patrimonio[e];
  }
}

/** Lo último: recordar cómo queda todo para mañana. */
export function recordarHoy(m, h) {
  h.cierreAntes.set(m.precio);
  if (h.nacidos.length || h.muertos.length) { h.idAntes.set(m.idInv); h.estrAntes.set(m.estr); }
}

/** Importes ejecutados hoy por grupo y motivo. Lo que hace la mesa de derivados para cubrirse va con la economía real, que es quien está detrás de ella. */
function ordenes(m, h) {
  const { libro: l, precio } = m, E = m.plantel.length, fin = K + m.N;
  h.compras.fill(0); h.ventas.fill(0);
  let forzosas = 0;
  for (let o = 0; o < l.n; o++) {
    const q = l.ejec[o];
    if (q === 0) continue;
    const t = l.t[o], x = l.motivo[o];
    const g = t >= fin ? E + 1 : x === MOTIVO.COBERTURA ? E + 3 : t >= K ? h.estrAntes[t - K] : t === CTA.FONDO_INDICE || t === CTA.FONDO_EQUI ? E : t === CTA.CENTRAL ? E + 2 : E + 3;
    const importe = (q > 0 ? q : -q) * precio[l.a[o]];
    (q > 0 ? h.compras : h.ventas)[g * MOTIVO_N + x] += importe;
    if (q < 0 && (x === MOTIVO.MARGEN || x === MOTIVO.EMBARGO)) forzosas += importe;
  }
  h.forzosas = forzosas;
}

/** Flujos externos, costes, ruinas y mutaciones de cada estrategia. */
function flujos(m, h) {
  const s = h.estr, F = m.flujoEstr;
  for (let e = 0; e < m.plantel.length; e++) {
    const b = e * CONCEPTO_N;
    for (const c of EXTERNOS) s.flujo[e] += F[b + c];
    for (const c of COSTES) s.costes[e] -= F[b + c];
  }
  if (h.nacidos.length === 0 && h.muertos.length === 0) return;
  // lo que tenía al morir sale del fondo de su estrategia (si debía dinero, esa deuda perdonada entra)
  for (const i of h.muertos) { s.muertes[h.estrAntes[i]]++; h.tocada[h.estrAntes[i]] = 1; }
  for (let e = 0; e < m.plantel.length; e++) s.flujo[e] += F[e * CONCEPTO_N + CONCEPTO.RUINA];
  for (const u of m.sucesos) if (u.tipo === SUCESO.RUINA && u.acciones > 0) s.flujo[h.estrAntes[u.casilla]] -= u.acciones;
  // y la deuda con la cámara que se borra tampoco es una ganancia: con lo que le quedó, pagó parte, y el resto lo pusieron otros
  for (const u of m.sucesos) if (u.tipo === SUCESO.RUINA && u.deudaCamara > 0) s.flujo[h.estrAntes[u.casilla]] += u.deudaCamara;
  for (const i of h.nacidos) {
    const e = m.estr[i], w = h.w[i], madre = casillaDe(h, m.padre[i]);
    s.nacimientos[e]++; h.tocada[e] = 1;
    if (madre < 0) continue;                 // inmigrante: su dinero ya está en el flujo INMIGRACION
    const d = h.estrAntes[madre];
    if (d === e) continue;
    s.mutaEntra[e] += w; s.mutaSale[d] += w;
  }
}
function casillaDe(h, id) { return id < 0 ? -1 : h.idAntes.indexOf(id); }
