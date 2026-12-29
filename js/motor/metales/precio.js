// Lo que quiere tener fuera (el resto del mundo) de cada metal: reparto/diseno/5-oro-plata.md, apartado 2.2. Todo VIENE DE FUERA: noticias propias, las
// SORPRESAS del tipo real que se espera y del ciclo (lo que sigue las reglas del modelo ya está en el precio), el IPC y una tendencia real que es un dato de
// entrada. Ningún inversor ve nada de esto: solo el precio que sale de la subasta (subasta.js).
import { DIAS_ANIO, IND, IND_N } from '../contratos.js';
import { exp, ln } from '../mates.js';
import { actualizaHoy, piEsperada, yEsperada } from '../economia/ciclo.js';

/** Tipo real largo que se espera: (objetivo de Taylor con la inflación esperada, la brecha y el neutral)/2 + prima − inflación esperada (2.2). */
const RR0 = 0.027, POR_PI = 0.25, POR_Y = 0.25;
/** Parte de un movimiento de tipos por sorpresa que recoge el tipo largo (la de banca/central.js). */
const PASA = 0.5;
const LN2 = 0.6931471805599453, GL = 4;
const RAIZ_ANIO = Math.sqrt(DIAS_ANIO);
const TENDENCIA = ['metales.tendenciaOro', 'metales.tendenciaPlata'], RUIDO = ['metales.ruidoOro', 'metales.ruidoPlata'];

/** Tipo real largo que se espera con esa inflación y esa brecha. Con la inflación en el 2 % y la brecha en 0, un 2,2 %. */
export function tipoRealEsperado(p, pi, y) { return RR0 - POR_PI * piEsperada(p, pi, y) + POR_Y * y; }

/**
 * Lo que nadie podía prever hoy: { rr, y }. El día en que cambian la inflación y la brecha, lo que se apartan de lo que daban las fórmulas de
 * economia/ciclo.js sin sus sorteos; y la mitad de lo que el banco central se ha apartado hoy de su regla (tipo impuesto, sesgo o rescate). Los demás días, 0.
 */
export function sorpresas(m) {
  const { p, macro: c, metal: { previo: v } } = m, s = m.tmp.sorpresaMetal || (m.tmp.sorpresaMetal = { rr: 0, y: 0 });
  s.rr = 0; s.y = 0;
  if (actualizaHoy(m)) {
    const piE = piEsperada(p, v.pi, v.y), yE = yEsperada(p, v.y, v.yAnt, v.iL, v.pi, m.ind[m.M * IND_N + IND.R252]);
    s.rr = tipoRealEsperado(p, c.pi, c.y) - tipoRealEsperado(p, piE, yE);
    s.y = c.y - yE;
  }
  const decidido = m.banca.central.decidido - v.decidido;
  if (decidido !== 0) s.rr += PASA * decidido;
  return s;
}

/**
 * Noticias de fuera (z), con colas anchas, que se deshacen con vida media `metales.memoria` años. Un sorteo del oro y otro propio de la plata, siempre, aunque
 * nadie opere y aunque uno de los dos esté apagado: así lo de un metal no depende de si el otro está.
 */
export function noticias(m, r, s) {
  const { p, metal: mt } = m, queda = 1 - LN2 / (DIAS_ANIO * p['metales.memoria']), c = p['metales.correlacion'], eOro = r.student(GL), ePropio = r.student(GL);
  for (let g = 0; g < mt.G; g++) {
    const cual = mt.cual[g], e = cual === 0 ? eOro : c * eOro + Math.sqrt(1 - c * c) * ePropio, ciclo = cual === 1 ? p['metales.ciclo'] * s.y : 0;
    mt.z[g] = queda * mt.z[g] + p[RUIDO[cual]] / RAIZ_ANIO * e - p['metales.tipoReal'] * s.rr + ciclo;
  }
}

/**
 * Con el IPC y el PIB de hoy: ln Ref y lo que quiere tener fuera (H*). La tendencia se acumula (cambiarla en marcha solo cambia lo que viene), y H*·Ref
 * crece con el PIB nominal: lo de fuera pesa siempre lo mismo frente a la economía (2.6). m.macro.pib es nominal (economia/ciclo.js le suma la inflación):
 * por eso se divide por lo que ha subido el IPC. Devuelve nada; deja el H* de ayer en mt.hoy.Hantes para las minas.
 */
export function moverRef(m) {
  const { p, macro: k, metal: mt } = m, v = mt.previo, ipc = k.ipc / v.ipc, real = k.pib / v.pib / ipc, dIpc = ln(ipc);
  for (let g = 0; g < mt.G; g++) {
    const mu = p[TENDENCIA[mt.cual[g]]] / DIAS_ANIO;
    mt.base[g] += mu + dIpc;
    mt.ref[g] = mt.base[g] + mt.z[g];
    mt.hoy.Hantes[g] = mt.H[g];
    mt.H[g] *= real * exp(-mu);
  }
}

/** Onzas que compra fuera (> 0) o vende (< 0) del metal g al precio exp(x): lo que quiere tener menos lo que tiene. */
export function fuera(m, g, x, tiene) { const mt = m.metal; return mt.H[g] * exp(-m.p['metales.elasticidad'] * (x - mt.ref[g])) - tiene; }
/** El precio (en logaritmo) al que fuera no quiere ni comprar ni vender. Sin nada que vender, +Infinity: compra a cualquier precio. */
export function sinOperar(m, g, tiene) { const mt = m.metal; return tiene > 0 ? mt.ref[g] - ln(tiene / mt.H[g]) / m.p['metales.elasticidad'] : Infinity; }

/** Lo que el mundo guarda de hoy para mañana. */
export function recordarPrevio(m) {
  const { macro: k, metal: { previo: v } } = m;
  v.pi = k.pi; v.y = k.y; v.yAnt = m.econ.yAntes; v.iL = k.iL; v.pib = k.pib; v.ipc = k.ipc; v.decidido = m.banca.central.decidido;
}
