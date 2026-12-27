// La dirección de la página: cualquier pantalla se comparte por enlace. Funciones puras (sin DOM).
//   #exp=03&brazo=sin-bc&semilla=7&p=mercado.comision:0.001&comp=mono:1,per:2&int=504:moda.F:2&dia=2520&vista=empresa&e=REP
// Lo que no es de la simulación (exp, brazo, semilla, p, comp, int, dia, auto) ni `vista` son parámetros de la vista.

const PROPIAS = new Set(['exp', 'brazo', 'semilla', 'p', 'comp', 'int', 'dia', 'auto', 'vista', 'rodaje']);

/** «clave:valor» → [clave, valor]; el valor se queda en texto (el motor lo valida y lo convierte). */
const par = (t) => { const k = t.indexOf(':'); return k < 0 ? null : [t.slice(0, k), t.slice(k + 1)]; };

export function leerRuta(hash = '') {
  const q = new URLSearchParams(String(hash).replace(/^#/, ''));
  const entero = (k) => { const v = Number(q.get(k)); return q.get(k) !== null && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null; };
  const comp = (q.get('comp') || '').split(',').map(par).filter((x) => x && Number(x[1]) >= 0);
  const porDia = new Map();
  for (const t of q.getAll('int')) {
    const [dia, resto] = par(t) || [], c = resto && par(resto);
    if (!c || !(Number(dia) >= 0)) continue;
    if (!porDia.has(Number(dia))) porDia.set(Number(dia), {});
    porDia.get(Number(dia))[c[0]] = c[1];
  }
  return {
    exp: q.get('exp'), brazo: q.get('brazo'), semilla: entero('semilla'), dia: entero('dia'), auto: q.get('auto') !== '0', verRodaje: q.get('rodaje') === '1',
    propios: Object.fromEntries(q.getAll('p').map(par).filter(Boolean)),
    composicion: comp.length ? Object.fromEntries(comp.map(([k, v]) => [k, Number(v)])) : null,
    intervenciones: [...porDia].sort((a, b) => a[0] - b[0]).map(([dia, cambios]) => ({ dia, cambios })),
    vista: q.get('vista'),
    params: Object.fromEntries([...q].filter(([k]) => !PROPIAS.has(k))),
  };
}

export function escribirRuta({ exp, brazo, semilla, propios, composicion, intervenciones, dia, auto, vista, params, verRodaje } = {}) {
  const q = [];
  const poner = (k, v) => { if (v !== null && v !== undefined && v !== '') q.push(`${encodeURIComponent(k)}=${encodeURIComponent(v).replaceAll('%3A', ':').replaceAll('%2C', ',')}`); };
  poner('exp', exp); poner('brazo', brazo); poner('semilla', semilla);
  for (const [k, v] of Object.entries(propios || {})) if (v === null || typeof v !== 'object') poner('p', `${k}:${v}`);
  if (composicion) poner('comp', Object.entries(composicion).map(([k, v]) => `${k}:${v}`).join(','));
  for (const i of intervenciones || []) for (const [k, v] of Object.entries(i.cambios)) if (v === null || typeof v !== 'object') poner('int', `${i.dia}:${k}:${v}`);
  if (verRodaje) poner('rodaje', 1);
  if (dia) poner('dia', dia);
  if (auto === false) poner('auto', 0);
  poner('vista', vista);
  for (const [k, v] of Object.entries(params || {})) if (!PROPIAS.has(k)) poner(k, v);
  return '#' + q.join('&');
}

/** Solo lo que define una simulación (lo que la app recuerda de la que está en marcha). */
export const soloConfig = ({ exp = null, brazo = null, semilla = null, propios = {}, composicion = null, intervenciones = [], verRodaje = false } = {}) =>
  ({ exp, brazo, semilla, propios: { ...propios }, composicion, intervenciones: intervenciones.slice(), verRodaje: !!verRodaje });

/** La configuración de una simulación abierta de un archivo: con qué reglas se creó y qué se cambió después, para que el enlace y «Reiniciar» den la misma. r: lo que contesta el worker al cargar. */
export function configDeCargada(r) {
  const { 'mundo.composicion': composicion = null, ...propios } = r.elegidos || {};
  for (const [k, v] of Object.entries(DE_LA_APP)) if (!(k in propios)) propios[k] = r.parametros?.[k] ?? false; else if (propios[k] === v) delete propios[k];
  const hechos = (r.cambios || []).map(({ dia, clave, valor }) => ({ dia, cambios: { [clave]: valor } })), previstos = (r.intervenciones || []).filter((v) => v.dia >= r.dia);
  return soloConfig({ semilla: r.semilla, propios, composicion, intervenciones: hechos.concat(previstos), verRodaje: !r.ocultoHasta });
}

/** Lo que identifica a una simulación: si no cambia, cambiar de dirección solo cambia de vista. */
export const firmaSimulacion = (r) => escribirRuta({ exp: r.exp, brazo: r.brazo, semilla: r.semilla, propios: r.propios, composicion: r.composicion, intervenciones: r.intervenciones, verRodaje: r.verRodaje });

/** Una ficha de experimento y uno de sus brazos → lo que hay que dar al motor. */
export function deExperimento(ficha, brazoId = null) {
  const brazo = (ficha.brazos || []).find((b) => b.id === brazoId) || (ficha.brazos || [])[0] || { id: null, cambios: {} };
  return {
    brazo: brazo.id,
    parametros: { ...ficha.base, ...brazo.cambios },
    composicion: brazo.poblacion || ficha.poblacion || null,
    intervenciones: (ficha.intervenciones || []).concat(brazo.intervenciones || []),
  };
}

/** Lo que la aplicación enciende y el motor trae apagado. Un experimento manda con lo suyo. */
export const DE_LA_APP = Object.freeze({ 'evolucion.rescate': true });

/** Parámetros e intervenciones que se mandan al worker: los de la app o los del experimento y, encima, los propios. */
export function mensajeCrear(config, experimento = null) {
  const e = experimento ? deExperimento(experimento, config.brazo) : { parametros: {}, composicion: null, intervenciones: [] };
  const parametros = { ...(experimento ? {} : DE_LA_APP), ...e.parametros, ...config.propios };
  const composicion = config.composicion || e.composicion;
  if (composicion) parametros['mundo.composicion'] = composicion;
  return {
    parametros, semilla: config.semilla, esconderRodaje: !config.verRodaje, experimento: config.exp || null, brazo: e.brazo ?? null,
    intervenciones: e.intervenciones.concat(config.intervenciones || []),
  };
}

/** Las reglas en vigor, para volver a empezar con ellas: los cambios hechos a mitad pasan a valer desde el día 0. */
export function desdeElPrincipio(config) {
  const propios = { ...config.propios };
  for (const i of config.intervenciones) Object.assign(propios, i.cambios);
  return { ...config, propios, intervenciones: [] };
}
