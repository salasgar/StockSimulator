// Series para las gráficas: { serie, claves, desde, hasta, puntos, reduce, … } → { x, y: { clave: array }, paso, … }, ya reducidas a los puntos pedidos.
import { FAMILIAS, MOTIVO } from '../motor/contratos.js';
import { ESTRATEGIAS } from '../motor/motor.js';
import { hacerVelas, periodoPara, PERIODOS } from '../motor/registro/velas.js';
import { patrimonioDe } from '../motor/registro/inversores.js';

const FAMILIA = new Map(ESTRATEGIAS.map((e) => [e.id, e.familia]));
export const familiaDe = (etiqueta) => FAMILIA.get(etiqueta.split('#')[0]);

/** sim: { m, reg }. */
export function consultar(sim, q) {
  if (q.serie === 'velas') return velas(sim, q);
  if (q.serie === 'inversor') return inversor(sim, q);
  const { reg } = sim, desde = q.desde ?? 0, hasta = q.hasta ?? Infinity, y = {}, agrega = {}, unidades = {}, nombres = {};
  const canal = q.serie === 'familias' ? (/^(compras|ventas):/.test(q.claves[0]) ? 'flujos' : 'estrategias') : q.serie;
  const x = reg.x(canal, desde, hasta);
  for (const clave of expandir(sim, q)) {
    const s = q.serie === 'familias' ? deFamilia(reg, canal, clave, desde, hasta) : deCanal(reg, canal, clave, desde, hasta, q, x);
    y[clave] = s.y; agrega[clave] = s.agrega; unidades[clave] = s.unidad; nombres[clave] = s.nombre;
  }
  return { ...reducir(x, y, agrega, q.puntos, q.reduce, canal === 'genes' || canal === 'fundamentales' || canal === 'accionariado' ? 21 : 1), unidades, nombres };
}

/** 'patrimonio:*' = una clave por estrategia (o por familia, o por empresa cotizada). */
function expandir(sim, q) {
  if (!Array.isArray(q.claves) || !q.claves.length) throw new Error('la consulta necesita claves');
  return q.claves.flatMap((c) => {
    if (!c.includes('*')) return [c];
    const { reg, m } = sim;
    const todas = q.serie === 'familias' ? Object.keys(FAMILIAS).filter((f) => reg.plantel.some((e) => familiaDe(e) === f))
      : ['empresas', 'fundamentales'].includes(q.serie) ? reg.d.empresas.ficha.filter((e) => e && m.viva[e.casilla] && m.idEmp[e.casilla] === e.id).map((e) => e.id)
        : q.serie === 'accionariado' ? ['banco', 'central', 'creador', 'fondo-indice', 'fondo-equi', 'real'].concat(reg.plantel) : reg.plantel;
    return todas.map((t) => c.replace('*', t));
  });
}

/** Derivadas de «estrategias»: 'cuota:e' (parte del patrimonio total), 'indice:e' e 'indiceBruto:e' (1000 al empezar el tramo). */
function deCanal(reg, canal, clave, desde, hasta, q, x) {
  const [campo, ...resto] = clave.split(':'), quien = resto.join(':');
  if (canal === 'estrategias') {
    if (campo === 'cuota') {
      const w = reg.serie(canal, `patrimonio:${quien}`, desde, hasta), t = total(reg, desde, hasta);
      return { y: w.map((v, k) => v / t[k]), agrega: 'ultimo', unidad: '%1', nombre: 'Parte del patrimonio total' };
    }
    if (campo === 'indice' || campo === 'indiceBruto') {
      const r = reg.serie(canal, `${campo === 'indice' ? 'rentNeta' : 'rentBruta'}:${quien}`, desde, hasta);
      let v = 1000;
      return { y: r.map((u) => (v *= 1 + u)), agrega: 'ultimo', unidad: 'puntos', nombre: 'Valor de 1000 € invertidos en su «fondo»' };
    }
  }
  const info = reg.info(canal, clave), y = reg.serie(canal, clave, desde, hasta);
  if (canal === 'empresas' && campo === 'cierre') ajustar(y, reg.ajuste(quien, x, q.ajuste));
  if (canal === 'empresas' && campo === 'volumen' && q.ajuste !== 'ninguno') ajustar(y, reg.ajuste(quien, x), true);
  if (canal === 'fundamentales' && ['valorR', 'valorN', 'bpa', 'bpa10', 'dpa'].includes(campo)) ajustar(y, reg.ajuste(quien, x, q.ajuste === 'ninguno' ? 'ninguno' : 'precio'));
  return { y, agrega: info.agrega, unidad: info.unidad, nombre: info.nombre };
}
function ajustar(y, f, dividir) { if (f) for (let k = 0; k < y.length; k++) y[k] = dividir ? y[k] / f[k] : y[k] * f[k]; }
const total = (reg, desde, hasta) => reg.suma('estrategias', reg.plantel.map((e) => `patrimonio:${e}`), desde, hasta);

/** 'patrimonio:tendencia', 'cuota:valor', 'ventas:tendencia' (todos los motivos) o 'ventas:tendencia:STOP'. */
function deFamilia(reg, canal, clave, desde, hasta) {
  const [campo, familia, motivo] = clave.split(':'), suyas = reg.plantel.filter((e) => familiaDe(e) === familia);
  if (!FAMILIAS[familia]) throw new Error(`no existe la familia «${familia}»`);
  const base = campo === 'cuota' ? 'patrimonio' : campo;
  if (base.startsWith('rent')) throw new Error('las rentabilidades no se suman: pídelas por estrategia');
  const claves = canal === 'flujos' ? suyas.flatMap((e) => (motivo ? [motivo] : Object.keys(MOTIVO)).map((x) => `${base}:${e}:${x}`)) : suyas.map((e) => `${base}:${e}`);
  if (!claves.length) return { y: new Float32Array(reg.x(canal, desde, hasta).length), agrega: 'suma', unidad: '', nombre: FAMILIAS[familia] };
  const s = reg.suma(canal, claves, desde, hasta), info = reg.info(canal, claves[0]);
  if (campo === 'cuota') { const t = total(reg, desde, hasta); return { y: Float32Array.from(s, (v, k) => v / t[k]), agrega: 'ultimo', unidad: '%1', nombre: FAMILIAS[familia] }; }
  return { y: Float32Array.from(s), agrega: info.agrega, unidad: info.unidad, nombre: FAMILIAS[familia] };
}

/** { serie: 'velas', quien: id de empresa | 'indice' | 'equi' | 'global' | 'total' | 'sector:energia', periodo, puntos, ajuste }. */
function velas({ reg }, q) {
  const desde = q.desde ?? 0, hasta = Math.min(q.hasta ?? Infinity, reg.desde + reg.dias), quien = String(q.quien);
  const pedido = q.periodo || 'semana';
  if (!PERIODOS[pedido]) throw new Error(`no existe el periodo «${pedido}»`);
  const periodo = periodoPara(pedido, hasta - Math.max(desde, reg.desde), q.puntos), n = PERIODOS[periodo];
  const d0 = Math.floor(desde / n) * n, d1 = Math.ceil((hasta + 1) / n) * n - 1;       // velas enteras en los bordes
  if (/^(global|total)$|^sector:/.test(quien)) {
    return { ...hacerVelas(reg.x('indices', d0, d1), reg.serie('indices', quien, d0, d1), null, periodo), unidad: 'puntos', nombre: reg.info('indices', quien).nombre };
  }
  const { x, y } = reg.cierres(quien, d0, d1, q.ajuste), v = reg.serie('empresas', `volumen:${quien}`, d0, d1), e = reg.empresa(quien);
  if (q.ajuste !== 'ninguno') ajustar(v, reg.ajuste(quien, x), true);
  return { ...hacerVelas(x, y, v, periodo), unidad: '€', nombre: e.nombre, simbolo: e.simbolo };
}

/** { serie: 'inversor', claves: [id, …] }: su patrimonio. A fin de mes o, si se le sigue, a diario: por eso cada uno lleva su propia x. */
function inversor({ reg }, q) {
  const r = { x: null, y: {}, xDe: {}, unidad: '€', paso: 21 };
  for (const id of q.claves) {
    const s = patrimonioDe(reg.d.inversores, Number(id)), dentro = [];
    for (let k = 0; k < s.x.length; k++) if (s.x[k] >= (q.desde ?? 0) && s.x[k] <= (q.hasta ?? Infinity)) dentro.push(k);
    const x = Float64Array.from(dentro, (k) => s.x[k]), y = Float32Array.from(dentro, (k) => s.y[k]);
    r.y[id] = y; r.xDe[id] = x; r.x = r.x || x;
  }
  return r;
}

/**
 * Reduce a unos `puntos` puntos agrupando días en cajas alineadas al calendario (al desplazarse, la línea no tiembla).
 *  · 'minmax' (por defecto si todo son valores a un día): dos puntos por caja, el mínimo y el máximo, en el orden en que ocurrieron. No se pierde ningún pico.
 *  · en otro caso, un punto por caja: 'ultimo', 'suma', 'media' o 'compuesta', según lo que sea cada serie.
 * paso = días de cada caja; con 1 no se ha tocado nada.
 */
export function reducir(x, y, agrega, puntos = Infinity, reduce, base = 1) {
  const claves = Object.keys(y), n = x.length, mm = reduce ? reduce === 'minmax' : claves.every((c) => agrega[c] === 'ultimo');
  const cajas = Math.max(1, mm ? Math.floor(puntos / 2) : puntos);
  if (!n || n <= puntos) return { x, y, paso: base };
  let k = Math.ceil(n / cajas), cortes;
  for (;; k++) {
    const largo = k * base;
    cortes = [0];
    for (let q = 1; q < n; q++) if (Math.floor(x[q] / largo) !== Math.floor(x[q - 1] / largo)) cortes.push(q);
    if (cortes.length <= cajas + 1) break;
  }
  cortes.push(n);
  const C = cortes.length - 1, X = new Float64Array(mm ? 2 * C : C), Y = {};
  for (let c = 0; c < C; c++) {
    const a = cortes[c], b = cortes[c + 1] - 1;
    if (mm) { X[2 * c] = x[a]; X[2 * c + 1] = a === b ? x[a] : x[b]; } else X[c] = x[b];
  }
  for (const clave of claves) {
    const v = y[clave], r = Y[clave] = new Float32Array(X.length), como = reduce && reduce !== 'minmax' ? reduce : agrega[clave];
    for (let c = 0; c < C; c++) {
      if (mm) {
        let i = -1, j = -1;
        for (let q = cortes[c]; q < cortes[c + 1]; q++) if (v[q] === v[q]) { if (i < 0 || v[q] < v[i]) i = q; if (j < 0 || v[q] > v[j]) j = q; }
        r[2 * c] = i < 0 ? NaN : v[Math.min(i, j)]; r[2 * c + 1] = i < 0 ? NaN : v[Math.max(i, j)];
      } else r[c] = juntar(v, cortes[c], cortes[c + 1], como);
    }
  }
  return { x: X, y: Y, paso: k * base };
}
function juntar(v, a, b, como) {
  let s = 0, n = 0, u = NaN, p = 1;
  for (let q = a; q < b; q++) if (v[q] === v[q]) { s += v[q]; p *= 1 + v[q]; u = v[q]; n++; }
  return !n ? NaN : como === 'suma' ? s : como === 'media' ? s / n : como === 'compuesta' ? p - 1 : u;
}

/** Los buffers de una respuesta, para mandarlos sin copiar. */
export function transferibles(o, r = new Set()) {
  if (ArrayBuffer.isView(o)) { if (o.byteLength === o.buffer.byteLength) r.add(o.buffer); } else if (o instanceof ArrayBuffer) r.add(o);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) transferibles(v, r);
  return r;
}
