// El oro y la plata: lingotes en onzas enteras, con custodia, que se compran y se venden en una subasta diaria contra el resto del mundo («fuera»).
// Diseño: reparto/diseno/5-oro-plata.md (y lo que cambió, reparto/diseno/decisiones/38-oro-plata.md). Solo existe si m.metal existe: apagado, ni un campo.
// Son activos como los demás, detrás de los dos fondos (a = M + F + g): la cartera, el patrimonio, el crédito, el embargo, la ruina y la bipartición los
// recogen solos. Aquí está lo que es solo suyo: el estado, lo de cada mañana (noticias de fuera, minas y custodia) y lo que una estrategia puede ver.
import { CTA, K, F, CONCEPTO, DIAS_MES, FLUJO_N, METALES, HIST_DIAS } from '../contratos.js';
import { Azar } from '../azar.js';
import { ln } from '../mates.js';
import { mover } from '../libro.js';
import { metalesEncendidos, nInversores } from '../mundo.js';
import { inventarCierresMetal } from '../historia.js';
import { sorpresas, noticias, moverRef, recordarPrevio, tipoRealEsperado } from './precio.js';

export { subastaMetales } from './subasta.js';
export { tipoRealEsperado };

/** Precio de salida del oro (1 500 € la onza) y relación oro/plata de salida (la mediana desde 1971, 62,9): la plata, a 23,81 €. */
export const PRECIO_ORO = 150000, RELACION = 63;
const PROFUNDIDAD = ['metales.profundidadOro', 'metales.profundidadPlata'], RUIDO = ['metales.ruidoOro', 'metales.ruidoPlata'];
const MINAS = ['metales.minasOro', 'metales.minasPlata'], CUSTODIA = ['metales.custodiaOro', 'metales.custodiaPlata'];
const DIAS_ANIO = 252;

/**
 * Con las empresas ya creadas (hace falta lo que vale la bolsa): precio, onzas que hay (todas de fuera) y su historia inventada. Lo llama crearModulos justo
 * después de crearEmpresas. No gasta sorteos de nadie: siembra el suyo (el índice FLUJO_N, que ningún módulo usa, sin cambiar FLUJO).
 */
export function crearMetales(m) {
  const cuales = metalesEncendidos(m.p);
  if (!cuales.length) return;
  const G = cuales.length, { M, A, p, macro: k } = m, f64 = () => new Float64Array(G);
  let cap = 0;
  for (let j = 0; j < M; j++) if (m.viva[j]) cap += m.precio[j] * m.emitidas[j];
  const mt = m.metal = {
    G, cual: Uint8Array.from(cuales), a: Int32Array.from(cuales, (c, g) => M + F + g),
    z: f64(), ref: f64(), H: f64(), resto: f64(), P0: f64(), ipc0: k.ipc, inicial: f64(), azar: new Uint32Array(4),
    base: f64(), previo: { pi: 0, y: 0, yAnt: 0, iL: 0, pib: 1, ipc: 1, decidido: 0 }, minado: f64(), consumido: f64(),
    hoy: { fuera: f64(), minado: f64(), consumido: f64(), custodia: f64(), Hantes: f64() },
  };
  const r = new Azar(mt.azar).sembrar(m.semilla, m.sorteo, FLUJO_N, 0x0b01);
  for (let c = 0; c < METALES.length; c++) {        // la historia de un metal apagado gasta los mismos sorteos: así uno no depende de si el otro está
    const g = mt.cual.indexOf(c);
    if (g < 0) { for (let k = 0; k < HIST_DIAS; k++) r.normal(); continue; }
    const a = mt.a[g], P0 = c === 0 ? PRECIO_ORO : Math.round(PRECIO_ORO / RELACION), H0 = Math.max(1, Math.round(p[PROFUNDIDAD[c]] * cap / P0));
    m.precio[a] = P0; m.emitidas[a] = H0; m.pos[CTA.REAL * A + a] = H0;
    mt.P0[g] = P0; mt.H[g] = H0; mt.inicial[g] = H0; mt.base[g] = ln(P0); mt.ref[g] = mt.base[g];
    inventarCierresMetal(m, a, r, p[RUIDO[c]] / Math.sqrt(DIAS_ANIO));
  }
  recordarPrevio(m);
}

/** El azar de los metales (su estado vive en m.metal.azar, que se guarda con el mundo). */
export function azarMetales(m) { return m.tmp.azarMetal || (m.tmp.azarMetal = new Azar(m.metal.azar)); }

/** Cada mañana, justo después de pasoSucesos (y de abrirDerivados): noticias de fuera, Ref y H*, minas, custodia. */
export function abrirMetales(m) {
  const mt = m.metal;
  for (const v of Object.values(mt.hoy)) v.fill(0);
  noticias(m, azarMetales(m), sorpresas(m));
  moverRef(m);
  minas(m);
  custodia(m);
  recordarPrevio(m);
}

/**
 * El metal que hay cambia en lo mismo que H* (lo que quiere tener fuera): se mueve la parte entera y los decimales se arrastran. Si baja, sale de lo que
 * tiene fuera, nunca de los inversores. Se enseñan dos flujos enteros: lo que sale de las minas y lo que se llevan la joyería y la industria (minas − neto).
 * Son los únicos sitios donde aparece o desaparece metal: cuadre() lo comprueba con minado y consumido.
 */
function minas(m) {
  const mt = m.metal, { A, pos, emitidas, p } = m;
  for (let g = 0; g < mt.G; g++) {
    const a = mt.a[g], fila = CTA.REAL * A + a, neto = mt.H[g] - mt.hoy.Hantes[g] + mt.resto[g];
    let n = Math.trunc(neto);
    if (n < -pos[fila]) n = -pos[fila];
    mt.resto[g] = neto - n;
    const minado = Math.round(p[MINAS[mt.cual[g]]] * emitidas[a] / DIAS_ANIO), consumido = minado - n;
    emitidas[a] += n; pos[fila] += n;
    mt.minado[g] += minado; mt.consumido[g] += consumido;
    mt.hoy.minado[g] = minado; mt.hoy.consumido[g] = consumido;
  }
}

/** Una vez al mes, el día de sus pagos (la regla de banca/banco.js), cada inversor paga la custodia de su metal a fuera. Sin efectivo, se queda en negativo. */
function custodia(m) {
  const mt = m.metal, { A, pos, precio, p } = m, turno = m.dia % DIAS_MES, tasa = Array.from(mt.cual, (c) => p[CUSTODIA[c]] / 12);
  for (let i = 0, n = nInversores(m); i < n; i++) {
    if (!m.vivo[i] || m.idInv[i] % DIAS_MES !== turno) continue;
    const b = (K + i) * A;
    for (let g = 0; g < mt.G; g++) {
      const a = mt.a[g], q = pos[b + a];
      if (!(q > 0)) continue;
      const paga = Math.floor(q * precio[a] * tasa[g]);
      mover(m, K + i, CTA.REAL, paga, CONCEPTO.GASTO_FONDO);
      mt.hoy.custodia[g] += paga;
    }
  }
}

/** El activo del metal `cual` (0 oro, 1 plata), o −1 si está apagado. */
export function activoDe(m, cual) {
  const mt = m.metal;
  if (!mt) return -1;
  for (let g = 0; g < mt.G; g++) if (mt.cual[g] === cual) return mt.a[g];
  return -1;
}
/** Lo que ve una estrategia: la relación oro/plata de ayer (NaN si falta uno) y el tipo real (largo menos inflación), que es público. null sin metales. */
export function vistaMetales(m, v) {
  if (!m.metal) return null;
  const oro = activoDe(m, 0), plata = activoDe(m, 1), r = v || { relacion: NaN, tipoReal: 0 };
  r.relacion = oro >= 0 && plata >= 0 ? m.precio[oro] / m.precio[plata] : NaN;
  r.tipoReal = m.macro.iL - m.macro.pi;
  return r;
}
/** Para el registro y la pantalla: el nombre corto del metal g ('oro' o 'plata'). */
export const idMetal = (m, g) => METALES[m.metal.cual[g]].id;
