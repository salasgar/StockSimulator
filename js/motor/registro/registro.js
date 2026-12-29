// El registro: mira el mundo al acabar cada día y guarda series. Solo lee: con registro o sin él, la simulación es la misma.
//   const reg = crearRegistro(m);  avanzarDia(m, reg);  reg.serie('indices', 'global')
// Todo el dinero sale en EUROS (en el motor son céntimos) y los precios sin ajustar por splits (reg.cierres los da ajustados).
import { DIAS_MES, SUCESO } from '../contratos.js';
import { CANALES } from './INDICE.js';
import { crearTabla, anotarFila, columna, sumaColumnas, compactar, expandir, bytesDe } from './tabla.js';
import { crearHoy, medirHoy, recordarHoy } from './hoy.js';
import { crearEmpresas, medirEmpresas, ajustes } from './empresas.js';
import { crearInversores, medirInversores } from './inversores.js';

const FORMATO = 1;
/** Canales del modo 'resumen' (laboratorio): lo que hace falta para el análisis, sin lo que solo se mira en la aplicación. Y 'derivados' y 'metales', si los hay. */
export const RESUMEN = ['indices', 'empresas', 'estrategias', 'flujos', 'banca'];

/**
 * op.modo: 'completo' (la aplicación) o 'resumen' (el laboratorio: sin fundamentales, genes, accionariado, patrimonio ni operaciones de cada
 * inversor). op.canales: lista de canales, si se quiere otra. Se puede crear en cualquier momento de la simulación: empieza en m.dia.
 */
export function crearRegistro(m, op = {}) {
  const modo = op.modo || 'completo', ids = op.canales || (modo === 'resumen' ? RESUMEN.concat('derivados', 'metales') : CANALES.map((c) => c.id)).filter((id) => { const { hay } = CANALES.find((c) => c.id === id); return !hay || hay(m); });
  const d = { formato: FORMATO, modo, desde: m.dia, dias: 0, sucesos: [], empresas: crearEmpresas(m), inversores: crearInversores(m, modo === 'completo'),
    canales: {} };
  for (const id of ids) {
    const def = CANALES.find((c) => c.id === id);
    if (!def) throw new Error(`no existe el canal «${id}»`);
    d.canales[id] = { tabla: crearTabla(def.canales(m).length, def.cada === 'mes' ? 12 : 252, def.vacio), primero: def.cada === 'mes' ? finDeMes(m.dia) : m.dia };
  }
  return montar(m, d);
}
/** Lo que en un suceso es dinero pasa a euros. El `valor` lo es siempre, menos en los movimientos de tipos y en los splits. */
function enEuros(s) {
  const r = { ...s };
  for (const c of ['valor', 'deuda', 'acciones', 'cartera', 'patrimonio', 'deudaCamara']) if (typeof r[c] === 'number' && !(c === 'valor' && (s.tipo === SUCESO.TIPOS || s.tipo === SUCESO.SPLIT))) r[c] /= 100;
  return r;
}
const finDeMes = (dia) => dia + DIAS_MES - 1 - dia % DIAS_MES;

function montar(m, d) {
  const plantel = m.plantel.slice(), hoy = crearHoy(m), idAntes = m.idEmp.slice(), canales = {};
  for (let j = 0; j < m.M; j++) if (!m.viva[j]) idAntes[j] = -1;
  for (const id of Object.keys(d.canales)) {
    const def = CANALES.find((c) => c.id === id), lista = def.canales(m), mapa = new Map();
    lista.forEach((c, k) => { if (!mapa.has(c.clave)) mapa.set(c.clave, k); });
    canales[id] = { def, lista, mapa, paso: def.cada === 'mes' ? DIAS_MES : 1, ...d.canales[id], fila: new Float64Array(lista.length) };
  }
  const canal = (id) => { const c = canales[id]; if (!c) throw new Error(`el registro no lleva «${id}»`); return c; };
  const M = m.M;

  /** Ficha de una empresa por su id, o de un fondo por 'indice' o 'equi'. */
  const empresa = (x) => {
    if (x === 'indice' || x === 'equi') { const f = x === 'indice' ? 0 : 1; return { id: x, casilla: M + f, nombre: m.nombre[M + f], simbolo: m.simbolo[M + f], sector: -1, nace: 0, muere: -1, fondo: true }; }
    const e = d.empresas.ficha[Number(x)];
    if (!e || x === '') throw new Error(`no existe la empresa «${x}»`);
    return e;
  };
  /** Columna de una clave y, si es de una empresa, los días en que esa casilla fue suya. */
  const columnaDe = (c, clave) => {
    let k = c.mapa.get(clave), vida = null;
    if (k === undefined && c.def.porEmpresa) {
      const corte = clave.lastIndexOf(':'), base = c.mapa.get(clave.slice(0, corte));
      if (corte > 0 && base !== undefined) { vida = empresa(clave.slice(corte + 1)); k = base + vida.casilla; }
    }
    if (k === undefined) throw new Error(`el canal «${c.def.id}» no tiene «${clave}»`);
    return { k, vida };
  };

  const reg = {
    d, plantel, empresa,
    get desde() { return d.desde; }, get dias() { return d.dias; },
    /** Lo llama avanzarDia al acabar el día. */
    dia(mundo) {
      medirHoy(mundo, hoy);
      medirEmpresas(mundo, d.empresas, hoy, idAntes);
      medirInversores(mundo, d.inversores, hoy);
      const finMes = mundo.dia % DIAS_MES === DIAS_MES - 1;
      for (const id in canales) {
        const c = canales[id];
        if (c.paso !== 1 && !finMes) continue;
        c.def.medir(mundo, c.fila, hoy);
        anotarFila(c.tabla, c.fila);
      }
      for (const s of mundo.sucesos) if (s.tipo !== SUCESO.RESULTADOS) d.sucesos.push(enEuros(s));
      recordarHoy(mundo, hoy);
      d.dias++;
    },
    canales: () => Object.keys(canales),
    /** Descripción de las series de un canal: [{ clave, nombre, unidad, agrega }]. En los de empresas, la clave lleva detrás ':<id>'. */
    descripcion: (id) => { const c = canal(id); return c.def.porEmpresa ? c.lista.filter((x) => x.casilla === 0).map(({ casilla, ...x }) => x) : c.lista; },
    info: (id, clave) => { const c = canal(id); return c.lista[columnaDe(c, clave).k]; },
    tiene: (id) => id in canales,
    /** Días de las filas de un canal que caen en [desde, hasta]. */
    x(id, desde = 0, hasta = Infinity) { const c = canal(id), [a, b] = tramo(c, desde, hasta); return Float64Array.from({ length: b - a }, (_, f) => c.primero + (a + f) * c.paso); },
    /** Serie entera, o el tramo de días [desde, hasta]. NaN = ese día no había dato (la empresa no cotizaba). */
    serie(id, clave, desde = 0, hasta = Infinity) {
      const c = canal(id), { k, vida } = columnaDe(c, clave), [a, b] = tramo(c, desde, hasta), y = columna(c.tabla, k, a, b);
      if (vida && (vida.nace > c.primero || vida.muere >= 0)) for (let f = a; f < b; f++) {
        const dia = c.primero + f * c.paso;
        if (dia < vida.nace || (vida.muere >= 0 && dia >= vida.muere)) y[f - a] = NaN;
      }
      return y;
    },
    /** Suma de varias series del mismo canal (Float64Array). */
    suma(id, claves, desde = 0, hasta = Infinity) { const c = canal(id), [a, b] = tramo(c, desde, hasta); return sumaColumnas(c.tabla, claves.map((k) => columnaDe(c, k).k), a, b); },
    /** Cierres de una empresa o fondo en euros: ajuste 'precio' (splits; el normal), 'dividendos' (splits y dividendos) o 'ninguno'. */
    cierres(quien, desde = 0, hasta = Infinity, ajuste = 'precio') {
      const x = reg.x('empresas', desde, hasta), y = reg.serie('empresas', `cierre:${quien}`, desde, hasta), f = reg.ajuste(quien, x, ajuste);
      if (f) for (let q = 0; q < y.length; q++) y[q] *= f[q];
      return { x, y };
    },
    /** Factores por los que multiplicar los precios de esos días para que sean comparables con los de hoy; null si no hacen falta. */
    ajuste(quien, x, ajuste = 'precio') {
      if (ajuste === 'ninguno' || empresa(quien).fondo) return null;
      const c = canal('empresas'), k = columnaDe(c, `cierre:${quien}`).k;
      return ajustes(d.empresas, Number(quien), x, ajuste === 'dividendos', (dia) => columna(c.tabla, k, dia - c.primero, dia - c.primero + 1)[0]);
    },
    bytes: () => Object.fromEntries(Object.keys(canales).map((id) => [id, bytesDe(canales[id].tabla)])),
    /** Objeto que serializar() sabe guardar. */
    guardar() {
      const g = { ...d, canales: {} };
      for (const id of Object.keys(canales)) g.canales[id] = { claves: canales[id].lista.map((x) => (x.casilla === undefined ? x.clave : `${x.clave}@${x.casilla}`)), primero: canales[id].primero, tabla: compactar(canales[id].tabla) };
      return g;
    },
  };
  return reg;
}
function tramo(c, desde, hasta) {
  const a = Math.max(0, Math.ceil((desde - c.primero) / c.paso)), b = Math.min(c.tabla.n, Math.floor((hasta - c.primero) / c.paso) + 1);
  return [a, Math.max(a, b)];
}

/** Rehace el registro de m a partir de lo que devolvió guardar(). Los canales que hayan cambiado de columnas se recolocan por su clave. */
export function restaurarRegistro(m, g) {
  if (g.formato !== FORMATO) throw new Error('el registro guardado es de otra versión');
  const d = { ...g, canales: {} };
  for (const id of Object.keys(g.canales)) {
    const def = CANALES.find((c) => c.id === id), s = g.canales[id];
    if (!def) continue;
    const t = expandir(s.tabla), claves = def.canales(m).map((x) => (x.casilla === undefined ? x.clave : `${x.clave}@${x.casilla}`));
    if (claves.length !== s.claves.length || claves.some((c, k) => c !== s.claves[k])) {
      const donde = new Map(s.claves.map((c, k) => [c, k]));
      t.bloques = t.bloques.map((b) => claves.map((c) => (donde.has(c) ? b[donde.get(c)] : null)));
      t.cols = claves.length;
    }
    d.canales[id] = { tabla: t, primero: s.primero };
  }
  return montar(m, d);
}
