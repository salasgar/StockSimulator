// Los 17 hechos estilizados: lo que se mide, el rango en que se da por bueno y el de la bolsa real.
// Los rangos reales y sus fuentes están en datos/referencia-real.json; una prueba comprueba que coinciden con los de aquí.
import { exp, ln } from '../mates.js';
import { momentos, media, mediana, cuantilDe, ordenar, rentabilidades, absolutos, correlacion, autocorrelacion, hill, correlacionMedia, anualizada, DIAS_ANIO } from './estadistica.js';
import { fasesBajistas, caidasDesdeMaximo, detectarCrashes, desplomes } from './crashes.js';

const INF = Infinity, SEMANA = 5, MES = 21, VOLUMEN_MEDIO = 63;
/** Con un 1 % de margen: 2 caídas en 40 años son 5 por siglo, aunque a la serie le falte un día. */
const entre = (x, [a, b]) => (a === -INF || x >= a - Math.abs(a) * 0.01) && (b === INF || x <= b + Math.abs(b) * 0.01);
/**
 * clave: la medida principal. `aceptable` y `real`: [mínimo, máximo] de la principal. `tambien`: otras medidas con su rango. `calibra`: sirvió para ajustar el modelo (ESPECIFICACION.md); el 14 era de comprobación hasta que se añadieron dos mecanismos pensando en él.
 * `fiabilidad`: cuánto se puede creer en 40 años de una sola simulación. `azar`: cumplirlo dice poco, porque un paseo al azar sin colas ni memoria lo cumple a
 * menudo (LEEME.md da las cifras).
 */
export const HECHOS = [
  { n: 1, id: 'volIndice', nombre: 'Volatilidad del índice', medida: 'desviación típica anual', unidad: '%1', clave: 'volIndice', aceptable: [0.12, 0.22], real: [0.116, 0.182], calibra: true, fiabilidad: 'alta', azar: true },
  { n: 2, id: 'volAccion', nombre: 'Volatilidad de una acción', medida: 'desviación típica anual, mediana de las empresas', unidad: '%1', clave: 'volAccion', aceptable: [0.22, 0.45], real: [0.23, 0.30], calibra: true, fiabilidad: 'alta' },
  { n: 3, id: 'colasIndice', nombre: 'Días extremos del índice', medida: 'curtosis en exceso (0 = campana de Gauss)', unidad: '', clave: 'curtosis', aceptable: [4, 30], real: [5.1, 40], calibra: true, fiabilidad: 'baja' },
  { n: 4, id: 'exponenteCola', nombre: 'Exponente de cola', medida: 'Hill, 2,5 % de días más movidos (menor = más extremos)', unidad: '', clave: 'hill', aceptable: [2.2, 4.5], real: [2.8, 3.8], calibra: true, fiabilidad: 'media' },
  { n: 5, id: 'sinMemoria', nombre: 'Lo de ayer no predice lo de hoy', medida: 'autocorrelación de la rentabilidad diaria, 1 día', unidad: '', clave: 'acf1', aceptable: [-0.10, 0.20], real: [-0.043, 0.20], calibra: true, fiabilidad: 'alta', azar: true },
  { n: 6, id: 'agrupacion', nombre: 'Los días movidos vienen juntos', medida: 'autocorrelación de |r| a 1, 20 y 60 días', unidad: '', clave: 'acfAbs1', aceptable: [0.15, 0.5], real: [0.19, 0.35],
    tambien: [{ clave: 'acfAbs20', aceptable: [0.08, INF], real: [0.12, 0.25] }, { clave: 'acfAbs60', aceptable: [0.03, INF], real: [0.045, 0.19] }], calibra: true, fiabilidad: 'media' },
  { n: 7, id: 'apalancamiento', nombre: 'Las bajadas traen más nervios que las subidas', medida: 'correlación de r con |r| de los 5 días siguientes, media', unidad: '', clave: 'palanca', aceptable: [-0.25, -0.02], real: [-0.11, -0.081], calibra: true, fiabilidad: 'media' },
  { n: 8, id: 'correlacion', nombre: 'Las acciones se mueven juntas', medida: 'correlación semanal media entre pares de empresas', unidad: '', clave: 'corrPares', aceptable: [0.15, 0.5], real: [0.15, 0.43],
    tambien: [{ clave: 'corrExtraCaidas', aceptable: [0, INF], real: [0.24, 0.24] }], calibra: true, fiabilidad: 'alta' },
  { n: 9, id: 'per', nombre: 'PER del mercado', medida: 'mediana, y percentil 90 entre percentil 10', unidad: 'veces', clave: 'perMediano', aceptable: [12, 22], real: [12.4, 21.4],
    tambien: [{ clave: 'perAmplitud', aceptable: [1.5, INF], real: [2.1, 3.3] }], calibra: true, fiabilidad: 'media' },
  { n: 10, id: 'rentReal', nombre: 'Rentabilidad real de la bolsa', medida: 'anual compuesta, con dividendos y sin inflación', unidad: '%1', clave: 'rentReal', aceptable: [0.04, 0.09], real: [0.055, 0.081], calibra: false, fiabilidad: 'baja' },
  { n: 11, id: 'prima', nombre: 'Lo que la bolsa da de más sobre las letras', medida: 'anual compuesta', unidad: '%1', clave: 'prima', aceptable: [0.02, 0.07], real: [0.048, 0.080], calibra: false, fiabilidad: 'baja' },
  { n: 12, id: 'bajistas', nombre: 'Caídas de más del 20 %', medida: 'por siglo, y profundidad media', unidad: 'por siglo', clave: 'bajistasSiglo', aceptable: [100 / 12, 100 / 3], real: [17, 38],
    tambien: [{ clave: 'bajistasCaida', aceptable: [-0.50, -0.25], real: [-0.35, -0.29] }], calibra: false, fiabilidad: 'baja', azar: true },
  { n: 13, id: 'hundimientos', nombre: 'Caídas de más del 50 %', medida: 'por siglo, desde el máximo histórico', unidad: 'por siglo', clave: 'hundimientosSiglo', aceptable: [0, 5], real: [2.3, 5.0], calibra: false, fiabilidad: 'baja', azar: true },
  { n: 14, id: 'volumenVolatilidad', nombre: 'Se negocia más cuando el precio se mueve', medida: 'correlación de |r| con el volumen, mediana de las empresas', unidad: '', clave: 'corrVolumen', aceptable: [0.15, 1], real: [0.28, 0.63], calibra: true, fiabilidad: 'alta' },
  { n: 15, id: 'rotacion', nombre: 'Rotación', medida: 'negociado al año entre capitalización', unidad: 'veces', clave: 'rotacion', aceptable: [0.3, 3], real: [0.51, 4.1], calibra: true, fiabilidad: 'alta' },
  { n: 16, id: 'normalidadAgregada', nombre: 'Al mes, menos extremos que al día', medida: 'curtosis mensual menos diaria', unidad: '', clave: 'curtosisCambio', aceptable: [-INF, 0], real: [-31, -3.6], calibra: false, fiabilidad: 'baja', azar: true },
  { n: 17, id: 'asimetria', nombre: 'Las bajadas son más bruscas que las subidas', medida: 'asimetría de la rentabilidad diaria del índice', unidad: '', clave: 'asimetria', aceptable: [-INF, 0], real: [-1.6, -0.14], calibra: false, fiabilidad: 'baja', azar: true },
];
/** Medidas que son recuentos: entre semillas se hace la media (la mediana de «0, 0, 1» no dice nada); las demás, la mediana. */
const RECUENTOS = new Set(['crashesDecada', 'bajistasSiglo', 'hundimientosSiglo', 'desplomesSiglo']);

/** Volumen entre su media de las 63 sesiones anteriores: quita la tendencia. Los días sin operaciones salen NaN (el precio no puede moverse). */
export function volumenRelativo(v, h = VOLUMEN_MEDIO) {
  const r = new Float64Array(v.length).fill(NaN);
  let s = 0, n = 0;
  for (let t = 0; t < v.length; t++) {
    if (n >= h / 2 && s > 0 && v[t] > 0) r[t] = v[t] / (s / n);
    if (v[t] === v[t]) { s += v[t]; n++; }
    if (t >= h && v[t - h] === v[t - h]) { s -= v[t - h]; n--; }
  }
  return r;
}

/** Las medidas del índice que solo necesitan una serie de cierres. */
export function medidasPrecio(p) {
  const r = rentabilidades(p), a = absolutos(r), m = momentos(r), mes = momentos(rentabilidades(p, MES)), anios = r.length / DIAS_ANIO;
  const meses = Array.from({ length: Math.floor((p.length - 1) / MES) }, (_, k) => ln(p[MES * (k + 1)] / p[MES * k]));      // sin solaparse
  let palanca = 0;
  for (let k = 1; k <= 5; k++) palanca += correlacion(r, a, k) / 5;
  const baj = fasesBajistas(p, 0.20);
  return {
    volIndice: Math.sqrt(m.varianza * DIAS_ANIO), curtosis: m.curtosis, asimetria: m.asimetria, curtosisMensual: mes.curtosis, curtosisCambio: mes.curtosis - m.curtosis,
    hill: hill(r), acf1: autocorrelacion(r, 1), acfAbs1: autocorrelacion(a, 1), acfAbs20: autocorrelacion(a, 20), acfAbs60: autocorrelacion(a, 60), acfMes: autocorrelacion(meses, 1), palanca,
    crashesDecada: detectarCrashes(p).length * 10 / anios, bajistasSiglo: baj.length * 100 / anios, bajistasCaida: baj.length ? media(baj.map((b) => b.caida)) : NaN,
    hundimientosSiglo: caidasDesdeMaximo(p, 0.5).length * 100 / anios, desplomesSiglo: desplomes(p).length * 100 / anios,
  };
}
/** Las medidas que necesitan las empresas: [{ cierre, volumen }], series diarias con NaN mientras no cotiza. `global`, para saber cuándo cae la bolsa. */
export function medidasEmpresas(empresas, global) {
  const vol = [], cur = [], corr = [], acf = [], col = [], semanal = [];
  for (const x of empresas) {
    const r = rentabilidades(x.cierre), m = momentos(r);
    semanal.push(rentabilidades(x.cierre, SEMANA));
    if (m.n < DIAS_ANIO) continue;
    vol.push(Math.sqrt(m.varianza * DIAS_ANIO)); cur.push(m.curtosis); acf.push(autocorrelacion(r, 1)); col.push(hill(r));
    if (x.volumen) corr.push(correlacion(absolutos(r), volumenRelativo(x.volumen).subarray(1)));
  }
  const s = { volAccion: mediana(vol), curtosisAccion: mediana(cur), acf1Accion: mediana(acf), hillAccion: mediana(col), corrVolumen: mediana(corr), corrPares: correlacionMedia(semanal), corrCaidas: NaN, corrExtraCaidas: NaN };
  if (global) {
    const cae = [], no = [], fases = fasesBajistas(global, 0.10);
    for (let k = 0; k < Math.floor((global.length - 1) / SEMANA); k++) (fases.some((f) => k * SEMANA >= f.pico && (k + 1) * SEMANA <= f.suelo) ? cae : no).push(k);
    s.corrCaidas = correlacionMedia(semanal, cae); s.corrExtraCaidas = s.corrCaidas - correlacionMedia(semanal, no);
  }
  return s;
}
/** Todas las medidas de una simulación, a partir de la entrada del análisis (LEEME.md). Lo que no se pueda medir con lo que hay sale NaN. */
export function medir(e) {
  const m = medidasPrecio(e.global);
  Object.assign(m, e.empresas ? medidasEmpresas(e.empresas, e.global) : { volAccion: NaN, corrPares: NaN, corrExtraCaidas: NaN, corrVolumen: NaN });
  const per = ordenar(e.per || []);
  m.perMediano = cuantilDe(per, 0.5); m.perP10 = cuantilDe(per, 0.1); m.perP90 = cuantilDe(per, 0.9); m.perAmplitud = m.perP90 / m.perP10;
  const nominal = e.total ? anualizada(e.total) : NaN;
  m.rentReal = e.precios ? (1 + nominal) / (1 + anualizada(e.precios)) - 1 : NaN;
  m.prima = e.tipo ? (1 + nominal) / exp(mediaLn(e.tipo)) - 1 : NaN;
  m.rotacion = e.volumen && e.capitalizacion ? media(cociente(e.volumen, e.capitalizacion)) * DIAS_ANIO : NaN;
  return m;
}
/** Un tipo i anual renta i/252 cada sesión: en un año, e^i. */
const mediaLn = (tipo) => media(tipo);
function cociente(a, b) { const r = new Float64Array(a.length); for (let i = 0; i < r.length; i++) r[i] = b[i] > 0 ? a[i] / b[i] : NaN; return r; }

/** Pone cada medida en su hecho: [{ n, id, nombre, valor, cumple (true, false, o null si no se ha podido medir), aceptable, real, tambien, … }]. */
export function juzgar(medidas) {
  return HECHOS.map((h) => {
    const partes = [{ clave: h.clave, aceptable: h.aceptable, real: h.real }, ...(h.tambien || [])].map((x) => ({ ...x, valor: medidas[x.clave] }));
    const falla = partes.some((x) => x.valor === x.valor && x.valor !== undefined && !entre(x.valor, x.aceptable)), falta = partes.some((x) => x.valor === undefined || x.valor !== x.valor);
    // La profundidad media de las caídas no existe si no ha habido ninguna: en ese caso ya falla el recuento.
    return { ...h, valor: partes[0].valor, tambien: partes.slice(1), cumple: falla ? false : falta ? null : true };
  });
}
/** Los 17 hechos de una simulación. */
export function hechosEstilizados(e) { const medidas = medir(e); return { medidas, hechos: juzgar(medidas) }; }
/** Junta las medidas de varias semillas: { medidas (mediana; en los recuentos, media), rango: { clave: [mínimo, máximo] }, hechos }. El criterio se aplica al resultado. */
export function juntarSemillas(lista) {
  const medidas = {}, rango = {};
  for (const k of Object.keys(lista[0] || {})) {
    const v = lista.map((x) => (x[k] === null || x[k] === undefined ? NaN : x[k])), o = ordenar(v);
    medidas[k] = RECUENTOS.has(k) ? media(v) : cuantilDe(o, 0.5);
    rango[k] = [o.length ? o[0] : NaN, o.length ? o[o.length - 1] : NaN];
  }
  return { n: lista.length, medidas, rango, hechos: juzgar(medidas) };
}
