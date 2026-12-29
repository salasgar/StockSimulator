// Fichas: todo lo que se sabe hoy de una empresa, un inversor, una estrategia, el banco o el banco central. Dinero en euros, tipos en tanto por uno.
import { SECTORES, FUND, FUND_N, IND, IND_N, K, CTA, GEN_N, GENES_COMUNES, COMUNES_N, MOTIVO, METALES } from '../motor/contratos.js';
import { explicar } from '../motor/motor.js';
import { genesDe, estrategiaDe, riesgoTotal, apalancamientoDe, describirRasgo, todosSeEndeudan } from '../motor/mundo.js';
import { cuentaEmpresa } from '../motor/libro.js';
import { ultimasOperaciones } from '../motor/registro/inversores.js';
import { datosDeActivo, accionistas, vida, listar } from './listas.js';
import { contratosDe } from './derivados.js';
import { metalesDe, idActivo } from './metales.js';

const FICHAS = { empresa, inversor, estrategia, banco, central };
const MOTIVOS = Object.keys(MOTIVO);

export function ficha(sim, clase, clave) {
  const f = FICHAS[clase];
  if (!f) throw new Error(`no existe la ficha «${clase}»`);
  return { clase, dia: sim.m.dia - 1, ...f(sim, clave) };
}

/** clave: id de empresa, 'indice' o 'equi'. De una quebrada solo quedan su nombre, sus fechas y sus resultados. */
function empresa(sim, clave) {
  const { m, reg } = sim, e = reg.empresa(clave), a = e.casilla;
  const base = { id: e.id, nombre: e.nombre, simbolo: e.simbolo, nace: e.nace, muere: e.muere };
  if (e.fondo) return { ...base, fondo: true, ...datosDeActivo(m, a), accionistas: accionistas(m, reg, a), cartera: carteraDe(m, reg, CTA.FONDO_INDICE + a - m.M) };
  const datos = { ...base, sector: SECTORES[e.sector].id, sectorNombre: SECTORES[e.sector].nombre, resultados: listar(sim, { lista: 'resultados', empresa: e.id, limite: 20 }).filas,
    sucesos: listar(sim, { lista: 'sucesos', empresa: e.id, limite: 30 }).filas };
  if (e.muere >= 0) return datos;
  const F = (k) => m.fund[a * FUND_N + k] / 100, n = m.emitidas[a];
  return { ...datos, ...datosDeActivo(m, a), esBanco: a === m.banco, peso: m.ind[a * IND_N + IND.PESO],
    cuentas: { caja: m.saldo[cuentaEmpresa(m, a)] / 100, deuda: F(FUND.DEUDA), recursosPropios: F(FUND.VC), capital: F(FUND.K), rentabilidadCapital: m.fund[a * FUND_N + FUND.ROIC],
      reparto: m.fund[a * FUND_N + FUND.REPARTO], beneficioEsperado: F(FUND.BENEF_ESP) },
    valor: { conTiposDeHoy: m.econ.Vr[a] / n / 100, conTipoNeutral: m.econ.Vn[a] / n / 100 },
    accionistas: accionistas(m, reg, a) };
}

function carteraDe(m, reg, t) {
  const r = [];
  for (let a = 0; a < m.A; a++) {
    const q = m.pos[t * m.A + a];
    if (q === 0) continue;
    r.push({ casilla: a, id: idActivo(m, a), nombre: m.nombre[a], simbolo: m.simbolo[a], acciones: q, precio: m.precio[a] / 100, valor: q * m.precio[a] / 100 });
  }
  return r.sort((x, y) => y.valor - x.valor);
}

/** clave: id del inversor. Si ya no está, queda su vida y, mientras nadie ocupe su sitio, sus últimas operaciones. */
function inversor(sim, clave) {
  const { m, reg } = sim, id = Number(clave), v = reg.d.inversores, c = v.vidas.col;
  if (!(id >= 0 && id < v.vidas.n) || c.casilla[id] < 0) throw new Error(`no existe el inversor ${clave}`);
  const i = c.casilla[id], vive = c.muere[id] < 0, est = estrategiaDe(m, c.estr[id]), parientes = (cumple) => { const r = []; for (let k = 0; k < v.vidas.n; k++) if (c.casilla[k] >= 0 && k !== id && cumple(k)) r.push({ id: k, vive: c.muere[k] < 0, estrategia: reg.plantel[c.estr[k]] }); return r; };
  const operaciones = ultimasOperaciones(v, id).map((o) => ({ ...o, motivo: MOTIVOS[o.motivo], ...nombreActivo(m, reg, o.activo) }));
  const r = { ...vida(reg, id, vive ? m.patr[i] / 100 : 0), estrategiaNombre: est.nombre, representa: est.representa, vive, seguido: v.seguidos.some((s) => s.id === id), operaciones,
    hijas: parientes((k) => c.padre[k] === id), hermanas: c.padre[id] < 0 ? [] : parientes((k) => c.padre[k] === c.padre[id]) };
  const llamadas = sucesosDe(reg, 'margen', (s) => s.inversor === id);
  r.llamadasMargen = llamadas.length; r.ultimaLlamada = llamadas.length ? llamadas.at(-1).dia : null;
  if (!vive) return r;
  const saldo = m.saldo[K + i], linea = m.lineaMargen[i], w = m.patr[i], propor = m.p['banco.fuga'] === 'proporcional';
  const sueldo = propor ? 0 : m.p['banco.sueldo'] * m.macro.L / 12, gasto = propor ? Math.max(0, m.p['banco.gasto'] - m.p['banco.sueldo']) * w / 12 : m.p['banco.gasto'] * m.macro.L / 12;
  const cartera = carteraDe(m, reg, K + i).map(({ casilla: a, ...x }) => {
    const coste = m.coste[i * m.A + a] / 100;
    return { ...x, peso: w > 0 ? x.valor * 100 / w : NaN, coste, ganancia: coste > 0 ? x.precio / coste - 1 : NaN, porque: explicar(m, i, a) || '' };
  });
  return { ...r, efectivo: Math.max(0, saldo) / 100, deuda: Math.max(0, -saldo) / 100, lineaMargen: linea / 100, gastoMensual: gasto / 100, sueldoMensual: sueldo / 100,
    mesesDeColchon: saldo > 0 && gasto > 0 ? saldo / gasto : 0, diasEnDescubierto: m.diasRojo[i], embargado: m.embargado[i] === 1, proximaRevision: m.proxima[i], entusiasmo: m.entus[i],
    apalancamiento: apalancamiento(m, i, est), enLlamada: m.embargado[i] === 2, cartera, genes: genesDeInversor(m, i), puestoPorRiqueza: puesto(m, w), ...contratosDe(m, i), ...metalesDe(m, i) };
}
/** hoy: cartera / patrimonio (null si no le queda patrimonio). quiere: null si no se endeuda por su cuenta. garantia: patrimonio / cartera. */
function apalancamiento(m, i, est) {
  const r = riesgoTotal(m, i), suyo = est.apalanca === true ? m.genes[i * GEN_N + COMUNES_N + est.genes.findIndex((g) => g.clave === 'L')] : apalancamientoDe(m, i), quien = m.p['banco.margen'];
  return { hoy: Number.isFinite(r.veces) ? r.veces : null, garantia: r.expuesto > 0 ? r.neto / r.expuesto : null, maximo: m.p['banco.apalancamiento'],
    quiere: quien !== false && (est.apalanca === true || todosSeEndeudan(m)) ? suyo : null };
}
/** Sucesos de un tipo desde un día, en orden. */
function sucesosDe(reg, tipo, cumple, desde = 0) { return reg.d.sucesos.filter((s) => s.tipo === tipo && s.dia >= desde && cumple(s)); }
function puesto(m, w) { let n = 1; for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.patr[i] > w) n++; return { puesto: n, de: m.vivos }; }
function nombreActivo(m, reg, x) {
  if (x <= -3) { const { id, nombre, simbolo } = METALES[-3 - x]; return { activo: id, nombre, simbolo }; }       // −3 el oro, −4 la plata (registro/inversores.js)
  if (x < 0) return { activo: x === -1 ? 'indice' : 'equi', nombre: m.nombre[m.M - x - 1], simbolo: m.simbolo[m.M - x - 1] };
  const e = reg.d.empresas.ficha[x];
  return { activo: x, nombre: e ? e.nombre : '', simbolo: e ? e.simbolo : '' };
}
function genesDeInversor(m, i) {
  const e = m.estr[i], G = genesDe(m, e), suma = new Float64Array(G.length);
  let n = 0;
  for (let j = 0; j < m.N; j++) if (m.vivo[j] && m.estr[j] === e) { n++; for (let k = 0; k < G.length; k++) suma[k] += m.genes[j * GEN_N + k]; }
  const suyos = G.map(({ clave, nombre, ayuda, min, max, escala, entero }, k) => ({ clave, nombre, ayuda, min, max, escala, entero, comun: k < GENES_COMUNES.length, valor: m.genes[i * GEN_N + k], media: suma[k] / n }));
  if (todosSeEndeudan(m) && estrategiaDe(m, e).apalanca !== true) {
    let s = 0;
    for (let j = 0; j < m.N; j++) if (m.vivo[j] && m.estr[j] === e) s += apalancamientoDe(m, j);
    suyos.push({ ...describirRasgo(m), comun: true, valor: apalancamientoDe(m, i), media: s / n });
  }
  return suyos;
}

/** clave: etiqueta del plantel ('momentum'). */
function estrategia(sim, clave) {
  const { m, reg } = sim, e = reg.plantel.indexOf(clave);
  if (e < 0) throw new Error(`no juega la estrategia «${clave}»`);
  const est = estrategiaDe(m, e), valor = new Float64Array(m.A);
  let w = 0;
  for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.estr[i] === e) { w += m.patr[i]; for (let a = 0; a < m.A; a++) valor[a] += m.pos[(K + i) * m.A + a] * m.precio[a]; }
  const cartera = Array.from(valor, (v, a) => ({ id: idActivo(m, a), nombre: m.nombre[a], simbolo: m.simbolo[a], valor: v / 100, peso: v / w })).filter((x) => x.valor > 0).sort((x, y) => y.valor - x.valor);
  return { etiqueta: clave, nombre: est.nombre, familia: est.familia, descripcion: est.descripcion, representa: est.representa, matizable: est.matizable, apalanca: est.apalanca === true,
    genes: genesDe(m, e).map(({ clave: c, nombre, ayuda, min, max, escala, entero }) => ({ clave: c, nombre, ayuda, min, max, escala, entero })).concat(conSerieDelRasgo(reg, clave) ? [describirRasgo(m)] : []), patrimonio: w / 100, cartera,
    ricos: listar(sim, { lista: 'inversores', orden: 'ricos', estrategia: clave, limite: 5 }).filas };
}

/** El registro solo lleva la serie del rasgo del apalancamiento si la simulación empezó con la regla en «todos». */
function conSerieDelRasgo(reg, etiqueta) { return reg.tiene('genes') && reg.descripcion('genes').some((c) => c.clave === `media:${etiqueta}:apalancamiento`); }

/** Balance del banco cotizado. solvencia = capital / créditos. */
function banco(sim) {
  const { m, reg } = sim, b = m.banca, e = (x) => x / 100, en = (v) => { let n = 0; for (let i = 0; i < m.N; i++) if (m.vivo[i] && v(i)) n++; return n; };
  const capital = m.saldo[CTA.BANCO], activo = b.prestamos + b.creditoInversores;
  return { empresa: m.banco >= 0 ? m.idEmp[m.banco] : null, ...(m.banco >= 0 ? { nombre: m.nombre[m.banco], simbolo: m.simbolo[m.banco], ...datosDeActivo(m, m.banco) } : {}),
    balance: { prestamos: e(b.prestamos), creditoMargen: e(b.creditoMargen), descubiertos: e(b.descubiertos), depositos: e(b.depositos), capital: e(capital) }, solvencia: activo > 0 ? capital / activo : NaN,
    capitalMinimo: m.p['banco.capitalMinimo'], perdidas: e(b.perdidas), ayudasPublicas: e(b.rescates), beneficioDesdeUltimaPublicacion: e(b.beneficio), beneficioPorMes: Float64Array.from(b.meses || [], e),
    sinDividendo: b.vetoDividendo === 1, enDescubierto: en((i) => m.diasRojo[i] > 0), embargados: en((i) => m.embargado[i] === 1), conCredito: en((i) => m.saldo[K + i] < 0),
    credito: creditoParaInvertir(m, reg),
    interesDescubierto: m.macro.i + m.p['banco.interesDescubierto'], interesDepositos: m.macro.iDeposito, sucesos: listar(sim, { lista: 'sucesos', tipos: ['embargo', 'margen', 'rescate', 'ruina'], limite: 30 }).filas,
    ...(m.banco >= 0 ? { resultados: listar(sim, { lista: 'resultados', empresa: m.idEmp[m.banco], limite: 12 }).filas, accionistas: accionistas(m, reg, m.banco) } : {}) };
}

/** Invertir con dinero prestado: quién puede, cuánto se debe frente a la bolsa y qué ha pasado con los que se pasaron. */
function creditoParaInvertir(m, reg) {
  let endeudados = 0, quieren = 0, veces = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    if (apalancamientoDe(m, i) > 1) quieren++;
    if (m.saldo[K + i] < 0 && m.lineaMargen[i] > 0) { const r = riesgoTotal(m, i); endeudados++; if (Number.isFinite(r.veces)) veces += r.veces; }
  }
  const cap = m.mercado.capitalizacion, arruinados = sucesosDe(reg, 'ruina', (s) => s.valor < 0);
  return { quien: m.p['banco.margen'], activoParaTodos: todosSeEndeudan(m), maximo: m.p['banco.apalancamiento'], interes: m.macro.i + m.p['banco.interesMargen'], endeudados, quieren, mediaVeces: endeudados ? veces / endeudados : NaN,
    sobreBolsa: cap > 0 ? m.banca.creditoMargen / cap : NaN, topeSobreBolsa: cap > 0 ? m.banca.topeCredito / cap : NaN, llamadasUltimoAnio: sucesosDe(reg, 'margen', () => true, m.dia - 252).length,
    arruinadosConDeuda: arruinados.length, perdidoConArruinados: arruinados.reduce((s, x) => s - x.valor, 0) };
}

function central(sim) {
  const { m, reg } = sim, x = m.macro, p = m.p, mandos = {};
  for (const c of Object.keys(p)) if (c.startsWith('central.')) mandos[c] = p[c];
  const movimientos = listar(sim, { lista: 'sucesos', tipos: ['tipos'], limite: 40 }).filas;
  return { tipo: x.i, tipoLargo: x.iL, tipoNeutral: x.iNeutral, tipoDepositos: x.iDeposito, inflacion: x.pi, brecha: x.y, nivelDePrecios: x.ipc, pib: x.pib, modo: p['central.modo'], mandos,
    ultimoMovimiento: x.diaUltimoMov >= 0 ? { dia: x.diaUltimoMov, cambio: x.ultimoMov } : null, movimientos,
    cartera: carteraDe(m, reg, CTA.CENTRAL).map(({ casilla, ...r }) => r), dineroCreado: -m.saldo[CTA.CENTRAL] / 100, capitalizacion: m.mercado.capitalizacion / 100,
    nivelDeVida: x.L / 100 };
}
