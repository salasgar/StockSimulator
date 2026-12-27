import { IND, carteraDeMejores, porCien } from './comunes.js';
import { HIST_TRIM as Q, DIAS_TRIM } from '../contratos.js';
import { exp, pot } from '../mates.js';

// Memoria: huecos 0-7, la confianza en cada señal a favor; 8-15, en contra; 16, día de la última revisión + 1.
const N = 8, PASADO = 252, SUELO = 0.01;
const NOMBRES = ['lo barato', 'lo que ha subido', 'lo que cayó durante años', 'lo rentable', 'lo que crece', 'lo tranquilo', 'el dividendo', 'lo pequeño'];
/** Posición, en la ventana que se pide, del precio que se veía el día que se mira. */
const HOY = 756;

const suma = (v, desde) => v[desde] + v[desde + 1] + v[desde + 2] + v[desde + 3];
const crece = (hoy, antes) => (hoy > 0 && antes > 0 ? pot(hoy / antes, 0.2) - 1 : NaN);

/** Las 8 señales de la empresa j tal como se veían hace s sesiones, en x[f * M + j]. NaN = sin dato. */
function crudas(ctx, j, s, x) {
  const v = ctx.ventana(j, s + HOY + 1), p = v[HOY], M = ctx.M;
  // los trimestres publicados desde entonces no se cuentan
  const desde = ctx.publica[j] - (ctx.dia - s), salto = desde > 0 ? 1 + Math.floor((desde - 1) / DIAS_TRIM) : 0;
  const fin = j * Q + Q - 4 - salto, bpa = suma(ctx.bpa, fin), dpa = suma(ctx.dpa, fin);
  let vc = ctx.precio[j] / ctx.dato(j, IND.PVC);
  for (let k = 0; k < salto; k++) vc -= ctx.bpa[j * Q + Q - 1 - k] - ctx.dpa[j * Q + Q - 1 - k];
  let s1 = 0, s2 = 0;
  for (let q = HOY - 251; q <= HOY; q++) { const r = v[q] / v[q - 1] - 1; s1 += r; s2 += r * r; }
  const gv = crece(suma(ctx.ventas, fin), suma(ctx.ventas, fin - 20)), gb = crece(bpa, suma(ctx.bpa, fin - 20));
  x[j] = bpa > 0 ? -p / bpa : NaN;
  x[M + j] = v[HOY - 21] / v[HOY - 252] - 1;
  x[2 * M + j] = -(p / v[0] - 1);
  x[3 * M + j] = vc > 0 ? bpa / vc : NaN;
  x[4 * M + j] = gb === gb ? (gv === gv ? (gv + gb) / 2 : gb) : gv;
  x[5 * M + j] = -Math.sqrt(Math.max(0, (s2 - s1 * s1 / 252) / 251));
  x[6 * M + j] = dpa / p;
  x[7 * M + j] = -p * ctx.dato(j, IND.CAP) / ctx.precio[j];
}

/** Señales tipificadas (±3; sin dato = 0) de hace s sesiones. Se calculan una vez al día para todos los aprendices. */
function senales(ctx, s) {
  const c = ctx.comun, M = ctx.M, x = c.z[s] || (c.z[s] = new Float64Array(N * M));
  if (c.hecho[s]) return x;
  c.hecho[s] = 1;
  x.fill(NaN);
  for (let j = 0; j < M; j++) if (ctx.viva[j]) crudas(ctx, j, s, x);
  for (let f = 0; f < N; f++) {
    let n = 0, t = 0, t2 = 0;
    for (let q = f * M; q < (f + 1) * M; q++) if (Number.isFinite(x[q])) { n++; t += x[q]; t2 += x[q] * x[q]; }
    const media = t / n, dt = Math.sqrt(Math.max(0, t2 / n - media * media));
    for (let q = f * M; q < (f + 1) * M; q++) x[q] = Number.isFinite(x[q]) && dt > 1e-12 * Math.abs(media) ? Math.max(-3, Math.min(3, (x[q] - media) / dt)) : 0;
  }
  return x;
}

/** Correlación, entre empresas, de la señal f de hace s sesiones con lo que cada una ha rentado desde entonces. */
function acierto(ctx, s, f) {
  const z = senales(ctx, s), M = ctx.M;
  let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0;
  for (let j = 0; j < M; j++) {
    const r = ctx.viva[j] ? ctx.rentabilidad(j, s) : NaN;
    if (!Number.isFinite(r)) continue;
    const x = z[f * M + j];
    n++; a += x; b += r; aa += x * x; bb += r * r; ab += x * r;
  }
  const va = aa - a * a / n, vb = bb - b * b / n;
  return va > 1e-12 && vb > 1e-12 ? (ab - a * b / n) / Math.sqrt(va * vb) : 0;
}

/** Revisa lo que acertó cada señal desde la revisión anterior y cambia la confianza en ella. */
function aprender(ctx, yo) {
  const { mem } = yo;
  if (!mem[16]) { mem.fill(1 / (2 * N), 0, 2 * N); mem[16] = ctx.dia + 1; return; }
  const pasadas = ctx.dia - (mem[16] - 1);
  if (pasadas < Math.max(1, yo.gc.periodo)) return;            // hoy actúa por otra cosa: no es una revisión
  const s = Math.min(PASADO, pasadas), vel = yo.g[0];
  for (let f = 0; f < N; f++) {
    const ci = acierto(ctx, s, f);
    mem[f] *= exp(vel * ci);
    mem[N + f] *= exp(-vel * ci);
  }
  let total = 0;
  for (let k = 0; k < 2 * N; k++) { if (mem[k] < SUELO) mem[k] = SUELO; total += mem[k]; }
  for (let k = 0; k < 2 * N; k++) mem[k] /= total;
  mem[16] = ctx.dia + 1;
}

export default {
  id: 'aprendiz', nombre: 'Aprendiz', familia: 'otras',
  descripcion: 'No trae ninguna idea fija. Prueba ocho pistas (lo barato, lo que sube, lo rentable…), a favor y en contra, y va haciendo más caso a las que últimamente han acertado. Sus descendientes heredan lo aprendido.',
  representa: 'Los inversores que aprenden sobre la marcha, como los del mercado artificial del Instituto de Santa Fe.',
  genes: [
    { clave: 'vel', nombre: 'Velocidad de aprendizaje', ayuda: 'Cuánto cambia de opinión con cada acierto o fallo', min: 0.1, max: 5, escala: 'log', entero: false },
  ],
  periodo: [21, 63], matizable: true, apalanca: false,

  prepararDia(ctx) {
    const c = ctx.comun;
    if (!c.hecho) { c.hecho = new Uint8Array(PASADO + 1); c.z = []; }
    c.hecho.fill(0);
  },

  decidir(ctx, yo, salida) {
    aprender(ctx, yo);
    const z = senales(ctx, 0), M = ctx.M, { mem } = yo;
    for (let j = 0; j < M; j++) {
      // el azar, muy pequeño, solo desempata: al nacer todas las notas son iguales
      let nota = ctx.viva[j] ? 1e-9 * ctx.uniforme() : NaN;
      for (let f = 0; f < N; f++) nota += (mem[f] - mem[N + f]) * z[f * M + j];
      ctx.puntos[j] = nota;
    }
    carteraDeMejores(ctx, yo, salida, yo.gc.n);
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const { mem } = yo;
    let k = 0;
    for (let q = 1; q < 2 * N; q++) if (mem[q] > mem[k]) k = q;
    const pista = mem[16] ? `ahora la pista en la que más confía es ${NOMBRES[k % N]}, ${k < N ? 'a favor' : 'en contra'} (${porCien(mem[k], 0)})` : 'todavía no ha aprendido nada';
    return yo.acciones[a] > 0 ? `La tiene por la nota que le dan sus pistas; ${pista}.` : `Sus pistas no la puntúan bastante; ${pista}.`;
  },
};
