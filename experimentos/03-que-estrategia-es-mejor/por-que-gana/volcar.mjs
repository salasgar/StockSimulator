// Repite simulaciones de la variante normal de E3 y vuelca a disco lo crudo (precios, acciones, dividendos, cartera de cada estrategia), sin pasar
// por el índice ni por el registro del programa, que se guardan aparte solo para comparar.   node volcar.mjs <destino> <semilla> [semilla…]
import { writeFileSync, mkdirSync } from 'node:fs';
const RAIZ = new URL('../../../js/motor/', import.meta.url).href, DEST = process.argv[2];
const { crearMundo, avanzarDia, cuadre } = await import(RAIZ + 'motor.js'), { crearRegistro } = await import(RAIZ + 'registro/registro.js');
const C = await import(RAIZ + 'contratos.js');
mkdirSync(DEST, { recursive: true });
const DIAS = 55 * 252, { K, CTA, CONCEPTO, CONCEPTO_N } = C;
const EXTRA = JSON.parse(process.env.CAMBIOS || '{}'), MARCA = process.env.MARCA || '';
for (const semilla of process.argv.slice(3).map(Number)) {
  const m = crearMundo(EXTRA, semilla), reg = crearRegistro(m, { modo: 'resumen' }), { M, A, N } = m, E = m.plantel.length;
  const f = (n) => new Float64Array(DIAS * n);
  const P = f(M), Q = f(M), D = f(M), ID = f(M), S = f(M).fill(1), SEC = f(M), FP = f(2), BEN = f(M), X = f(M);   // precio, emitidas, dividendo total, id, factor de split, sector, liquidativos
  const POS = f(E * A), CASH = f(E), COSTE = f(E), INTERES = f(E), N_ = f(E), FONDO = f(M), FCAJA = f(1), REAL = f(M), CREA = f(M), MAC = f(3), IND = f(3), CMN = f(4);
  const sucesos = [], cm = m.plantel.indexOf('comprar-mantener'), entradas = [];
  for (let d = 0; d < DIAS; d++) {
    avanzarDia(m, reg);
    const b = d * M, e0 = d * E;
    for (let j = 0; j < M; j++) {
      const v = m.viva[j];
      ID[b + j] = v ? m.idEmp[j] : -1; if (!v) continue;
      P[b + j] = m.precio[j]; Q[b + j] = m.emitidas[j]; D[b + j] = m.econ.divHoy[j]; SEC[b + j] = m.sector[j]; X[b + j] = m.fund[j * C.FUND_N + C.FUND.X];
      BEN[b + j] = m.fund[j * C.FUND_N + C.FUND.BENEF_ESP];
      FONDO[b + j] = m.pos[CTA.FONDO_INDICE * A + j]; REAL[b + j] = m.pos[CTA.REAL * A + j]; CREA[b + j] = m.pos[CTA.CREADOR * A + j];
    }
    FP[2 * d] = m.precio[M]; FP[2 * d + 1] = m.precio[M + 1]; FCAJA[d] = m.saldo[CTA.FONDO_INDICE];
    MAC[3 * d] = m.macro.i; MAC[3 * d + 1] = m.macro.iDeposito; MAC[3 * d + 2] = m.macro.ipc;
    IND[3 * d] = m.mercado.indGlobal; IND[3 * d + 1] = m.mercado.indTotal; IND[3 * d + 2] = m.mercado.indEqui;
    for (const u of m.sucesos) { if (u.tipo === 'split') S[b + u.casilla] *= u.valor; if (['split', 'opv', 'quiebra', 'ampliacion'].includes(u.tipo)) sucesos.push(u); }
    for (let i = 0; i < N; i++) {
      if (!m.vivo[i]) continue;
      const e = m.estr[i], t = (K + i) * A, o = (e0 + e) * A;
      N_[e0 + e]++; CASH[e0 + e] += m.saldo[K + i];
      for (let a = 0; a < A; a++) { const n = m.pos[t + a]; if (n) POS[o + a] += n; }
    }
    for (let e = 0; e < E; e++) {
      const q = e * CONCEPTO_N, F = m.flujoEstr;
      COSTE[e0 + e] = -(F[q + CONCEPTO.COMISION] + F[q + CONCEPTO.HORQUILLA]);
      INTERES[e0 + e] = F[q + CONCEPTO.INTERES_DEPOSITO] + F[q + CONCEPTO.INTERES_MARGEN] + F[q + CONCEPTO.INTERES_DESCUBIERTO];
    }
  }
  const c = cuadre(m); if (!c.ok) throw new Error('no cuadra');
  const REG = f(E * 3);
  m.plantel.forEach((x, e) => ['rentNeta', 'rentBruta', 'patrimonio'].forEach((k, z) => { const s = reg.serie('estrategias', `${k}:${x}`, 0, DIAS - 1); for (let d = 0; d < DIAS; d++) REG[(d * E + e) * 3 + z] = s[d]; }));
  const r = { P, Q, D, ID, S, SEC, FP, BEN, X, POS, CASH, COSTE, INTERES, N_, FONDO, FCAJA, REAL, CREA, MAC, IND, REG }, dir = `${DEST}/${MARCA}s${semilla}`;
  mkdirSync(dir, { recursive: true });
  for (const [k, v] of Object.entries(r)) writeFileSync(`${dir}/${k}.f64`, Buffer.from(v.buffer));
  writeFileSync(`${dir}/meta.json`, JSON.stringify({ M, A, E, DIAS, plantel: m.plantel, sucesos, banco: m.banco }));
  console.log(semilla, 'hecha', new Date().toISOString());
}
