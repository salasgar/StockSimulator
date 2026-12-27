// Formato de números, dinero, porcentajes y fechas simuladas, en español de España.
// Funciones puras (sin DOM ni Intl): dan lo mismo en cualquier navegador y en Node.
//
//   numero(1234.5)            → «1.235»            numero(12.345) → «12,3»     numero(0.000012) → «1,2·10⁻⁵»
//   numero(1234.5, 2)         → «1.234,50»
//   compacto(1234567)         → «1,23 M»           compacto(2.5e9) → «2,5 mil M»
//   dinero(123456)            → «1.234,56 €»       (el motor cuenta en CÉNTIMOS)
//   euros(1234.5)             → «1.234,50 €»       euros(2.5e6, { compacto: true }) → «2,5 M€»
//   porcentaje(0.125)         → «12,5 %»           (entra en tanto por uno)
//   porcentaje(0.125, { signo: true }) → «+12,5 %»
//   puntos(0.015)             → «1,5 p. p.»        (diferencia de tipos)
//   fecha(dia)                → «14 de marzo del año 23»
//   fechaCorta(dia)           → «14 mar. año 23»   mesAnio(dia) → «mar. año 23»   anio(dia) → «año 23»
//
// El año simulado tiene 252 sesiones (12 meses de 21). El día 0 es el 1 de enero del año 1.

export const SESIONES_ANIO = 252;
export const SESIONES_MES = 21;

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
  'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'];
const DIAS_DEL_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const MENOS = '−';            // signo menos tipográfico
const ESPACIO = ' ';     // espacio duro: «12,5 %», «1.234 €»
const SUPER = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

const malo = v => v === null || v === undefined || typeof v !== 'number' || v !== v;

function agrupar(entero) {
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Decimales automáticos según la magnitud: 1234 → 0; 12,3 → 1; 1,23 → 2; 0,0123 → 4. */
function decimalesAuto(a) {
  return a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 3 : a >= 0.01 ? 4 : 5;
}

function cientifico(v) {
  const a = Math.abs(v);
  let e = Math.floor(Math.log10(a));
  let m = a / 10 ** e;
  if (Number(m.toFixed(1)) >= 10) { m /= 10; e++; }
  const mant = m.toFixed(1).replace(/\.0$/, '').replace('.', ',');
  return (v < 0 ? MENOS : '') + mant + '·10' + String(e).split('').map(c => SUPER[c]).join('');
}

/**
 * Número con punto de miles y coma decimal. Sin `decimales`, se eligen por la magnitud y se quitan los ceros
 * finales. Opciones: { signo: true } pone «+» delante de los positivos.
 */
export function numero(v, decimales, { signo = false } = {}) {
  if (malo(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : MENOS + '∞';
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-4 || a >= 1e15) && decimales === undefined) return cientifico(v);
  const auto = decimales === undefined;
  let t = a.toFixed(auto ? decimalesAuto(a) : decimales);
  if (auto && t.includes('.')) t = t.replace(/\.?0+$/, '');
  const [ent, dec] = t.split('.');
  const cero = Number(t) === 0;
  const s = v < 0 && !cero ? MENOS : signo && v > 0 && !cero ? '+' : '';
  return s + agrupar(ent) + (dec ? ',' + dec : '');
}

/** Número abreviado: «12.345» (hasta 99.999 entero), «123 mil», «1,23 M», «4,5 mil M», «1,2 B» (billón español). */
export function compacto(v, { signo = false } = {}) {
  if (malo(v) || !Number.isFinite(v)) return numero(v);
  const a = Math.abs(v);
  if (a < 1e5) return numero(v, a >= 100 ? 0 : undefined, { signo });
  const [d, suf] = a >= 1e12 ? [1e12, ' B'] : a >= 1e9 ? [1e9, ' mil M'] : a >= 1e6 ? [1e6, ' M'] : [1e3, ' mil'];
  const x = v / d;
  const ax = Math.abs(x);
  return numero(x, ax >= 100 ? 0 : ax >= 10 ? 1 : 2, { signo }).replace(/,0+$|(,\d*?)0+$/, '$1') + suf.replace(' ', ESPACIO);
}

/** Euros (no céntimos). { compacto: true } → «2,5 M€»; { decimales } fija los céntimos (2 por defecto). */
export function euros(v, { compacto: comp = false, decimales, signo = false } = {}) {
  if (malo(v)) return '—';
  if (comp && Math.abs(v) >= 1e5) return compacto(v, { signo }) + '€';
  const dec = decimales ?? (Math.abs(v) >= 1e5 ? 0 : 2);
  return numero(v, dec, { signo }) + ESPACIO + '€';
}

/** Dinero del motor, que va en céntimos enteros. */
export function dinero(centimos, opciones) {
  return euros(malo(centimos) ? centimos : centimos / 100, opciones);
}

/** Porcentaje desde tanto por uno: 0,125 → «12,5 %». Opciones: { decimales, signo }. */
export function porcentaje(v, { decimales, signo = false } = {}) {
  if (malo(v)) return '—';
  const p = v * 100;
  const dec = decimales ?? (Math.abs(p) >= 100 ? 0 : 1);
  return numero(p, dec, { signo }) + ESPACIO + '%';
}

/** Clase del color de una variación, según lo que se lee: si con esos decimales queda en 0, ni verde ni rojo. */
export function claseCambio(v, decimales = 1) {
  const x = malo(v) ? 0 : Number((v * 100).toFixed(decimales));
  return x < 0 ? 'baja' : x > 0 ? 'sube' : '';
}

/** «20 %» y «5 €» no se parten de línea: el espacio entre la cifra y su unidad pasa a ser duro. */
export const pegarUnidades = (t) => t.replace(/(\d) (?=[%€])/g, `$1${ESPACIO}`);

/** Diferencia de dos tipos, en puntos porcentuales: 0,015 → «1,5 p. p.». */
export function puntos(v, { decimales = 1, signo = false } = {}) {
  if (malo(v)) return '—';
  return numero(v * 100, decimales, { signo }) + ESPACIO + 'p.' + ESPACIO + 'p.';
}

/** Multiplicador: 2,5 → «2,5×» (PER, apalancamiento). */
export function veces(v, decimales = 1) {
  return malo(v) ? '—' : numero(v, decimales) + '×';
}

// ------------------------------------------------------------------ fechas simuladas

/** Descompone una sesión en { anio (desde 1), mes (0-11), dia (1-31), sesionMes (0-20), sesionAnio (0-251) }. */
export function partesFecha(sesion) {
  const s = Math.max(0, Math.floor(sesion));
  const anio = Math.floor(s / SESIONES_ANIO) + 1;
  const sesionAnio = s % SESIONES_ANIO;
  const mes = Math.floor(sesionAnio / SESIONES_MES);
  const sesionMes = sesionAnio % SESIONES_MES;
  // Las 21 sesiones se reparten por el mes natural: la 0 es el día 1 y la 20, el penúltimo o el último.
  const dia = 1 + Math.floor((sesionMes * DIAS_DEL_MES[mes]) / SESIONES_MES);
  return { anio, mes, dia, sesionMes, sesionAnio };
}

/** «14 de marzo del año 23». */
export function fecha(sesion) {
  if (malo(sesion)) return '—';
  const f = partesFecha(sesion);
  return `${f.dia} de ${MESES[f.mes]} del año ${f.anio}`;
}

/** «14 mar. año 23». */
export function fechaCorta(sesion) {
  if (malo(sesion)) return '—';
  const f = partesFecha(sesion);
  return `${f.dia} ${MESES_CORTOS[f.mes]} año ${f.anio}`;
}

/** «mar. año 23». */
export function mesAnio(sesion) {
  if (malo(sesion)) return '—';
  const f = partesFecha(sesion);
  return `${MESES_CORTOS[f.mes]} año ${f.anio}`;
}

/** «año 23». */
export function anio(sesion) {
  return malo(sesion) ? '—' : `año ${partesFecha(sesion).anio}`;
}

/** Una duración en sesiones, en palabras: 1 → «1 sesión», 42 → «2 meses», 315 → «1 año y 3 meses». */
export function duracion(sesiones) {
  if (malo(sesiones)) return '—';
  const n = Math.round(sesiones);
  if (n < SESIONES_MES) return `${n} ${n === 1 ? 'sesión' : 'sesiones'}`;
  const meses = Math.round(n / SESIONES_MES);
  const a = Math.floor(meses / 12), m = meses % 12;
  const tm = m ? `${m} ${m === 1 ? 'mes' : 'meses'}` : '';
  if (!a) return tm;
  const ta = `${a} ${a === 1 ? 'año' : 'años'}`;
  return tm ? `${ta} y ${tm}` : ta;
}
