// Cuentas de las vistas de inversores, sin DOM (se prueban en Node). Parten de la entrada del análisis (LEEME.md del análisis).
import { clasificacion } from '../../../motor/analisis/metricas.js';
import { detectarCaidas } from '../../../motor/analisis/crashes.js';
import { analizarBurbujas } from '../../../motor/analisis/burbujas.js';

const ANIO = 252;

/** Primer día que se mide: los años de rodaje no cuentan, salvo que todavía no haya nada más. */
export function primerDia(dia, rodaje) {
  const r = Math.round(rodaje * ANIO);
  return dia >= r + ANIO ? r : 0;
}

/** Media anual de la diferencia diaria entre dos series de rentabilidades y su margen de suerte (dos errores típicos). */
export function diferencia(a, b, vale) {
  let n = 0, s = 0, q = 0;
  for (let t = 1; t < a.length; t++) {
    if (!vale(t)) continue;
    const d = Math.log1p(a[t]) - Math.log1p(b[t]);
    n++; s += d; q += d * d;
  }
  if (n < ANIO) return { media: n ? s / n * ANIO : NaN, margen: NaN };
  const media = s / n, varianza = Math.max(0, (q - n * media * media) / (n - 1));
  return { media: media * ANIO, margen: 2 * Math.sqrt(varianza / n) * ANIO };
}

/** Años que vivieron, de media, los inversores de cada estrategia que ya se han arruinado. g: lista 'genealogia'. */
export function vidaDeArruinados(g) {
  const suma = {}, n = {};
  for (let k = 0; k < g.id.length; k++) {
    if (g.muere[k] < 0) continue;
    const e = g.plantel[g.estr[k]];
    suma[e] = (suma[e] || 0) + (g.muere[k] - g.nace[k]) / ANIO;
    n[e] = (n[e] || 0) + 1;
  }
  return Object.fromEntries(Object.keys(n).map((e) => [e, suma[e] / n[e]]));
}

/** La clasificación con, además, la distancia al mono y su margen de suerte. */
export function tabla(e) {
  const mono = e.estrategias.find((s) => s.etiqueta === 'mono') || e.estrategias.find((s) => s.etiqueta.startsWith('mono'));
  const porEtiqueta = new Map(e.estrategias.map((s) => [s.etiqueta, s]));
  const medidas = clasificacion(e), mMono = medidas.find((m) => m.etiqueta === mono?.etiqueta);
  return medidas.map((m) => {
    const s = porEtiqueta.get(m.etiqueta);
    let nacidos = 0, muertos = 0;
    for (let t = 0; t < s.nacimientos.length; t++) { nacidos += s.nacimientos[t]; muertos += s.muertes[t]; }
    let frenteMono = null;
    if (mono && mono !== s) {
      const d = diferencia(s.rentNeta, mono.rentNeta, (t) => s.patrimonio[t - 1] > 0 && mono.patrimonio[t - 1] > 0);
      // Solo con los días en que las dos existían (una extinguida no se compara con años en los que no estaba).
      frenteMono = { media: (1 + mMono.rpt) * Math.expm1(d.media), margen: d.margen };
    }
    return { ...m, frenteMono, esMono: mono === s, nacidos, muertos };
  });
}

/** Rentabilidad anual de los últimos `anios` años, mes a mes: { x, y: [una por serie] }. */
export function movil(series, anios = 5) {
  const v = anios * ANIO, n = series[0].length, x = [], y = series.map(() => []);
  const acumulados = series.map((r) => {
    const a = new Float64Array(n);
    for (let t = 1; t < n; t++) a[t] = a[t - 1] + Math.log1p(r[t]);
    return a;
  });
  for (let t = v; t < n; t += 21) {
    x.push(t);
    acumulados.forEach((a, k) => y[k].push(Math.expm1((a[t] - a[t - v]) / anios)));
  }
  return { x, y };
}

export const rentaDiaria = (serie) => Float64Array.from(serie, (v, t) => (t && serie[t - 1] > 0 && v > 0 ? v / serie[t - 1] - 1 : 0));

/** Cómo le fue a cada estrategia frente al índice según lo que estaba pasando en la bolsa. Solo los momentos que han ocurrido (≥ 3 meses). */
export function regimenes(e) {
  const n = e.global.length, cual = new Uint8Array(n);        // 0 normal, 1 burbuja, 2 crash o bajada fuerte, 3 recuperación
  if (e.valorR) for (const b of analizarBurbujas(e).episodios) cual.fill(1, b.inicio, (b.fin ?? n - 1) + 1);
  const caidas = detectarCaidas(e);
  for (const c of [...caidas.bajistas, ...caidas.crashes]) {
    cual.fill(3, c.suelo + 1, Math.min(n, c.suelo + 1 + 2 * ANIO, (c.recuperacion ?? n) + 1));
  }
  for (const c of [...caidas.bajistas, ...caidas.crashes]) cual.fill(2, c.pico + 1, c.suelo + 1);
  const indice = rentaDiaria(e.total), dias = [0, 0, 0, 0];
  for (let t = 1; t < n; t++) dias[cual[t]]++;
  const columnas = ['Normal', 'Burbuja', 'Caída fuerte', 'Recuperación'].map((nombre, k) => ({ nombre, k, anios: dias[k] / ANIO })).filter((c) => dias[c.k] >= 63);
  const filas = e.estrategias.map((s) => ({
    etiqueta: s.etiqueta,
    valores: columnas.map((c) => {
      let m = 0, suma = 0;
      for (let t = 1; t < n; t++) if (cual[t] === c.k && s.patrimonio[t - 1] > 0) { suma += Math.log1p(s.rentNeta[t]) - Math.log1p(indice[t]); m++; }
      return m >= 63 ? suma / m * ANIO : NaN;
    }),
  }));
  return { columnas, filas };
}

/** Un punto por estrategia y año: qué parte del dinero tenía al empezar y cuánto le sacó al índice ese año. */
export function cuotaYRentabilidad(e) {
  const r = [], n = e.global.length, indice = rentaDiaria(e.total);
  for (let a = 0; a + ANIO < n; a += ANIO) {
    let todo = 0;
    for (const s of e.estrategias) todo += s.patrimonio[a];
    for (const s of e.estrategias) {
      if (!(s.patrimonio[a] > 0) || !(s.patrimonio[a + ANIO] > 0)) continue;
      let v = 1, i = 1;
      for (let t = a + 1; t <= a + ANIO; t++) { v *= 1 + s.rentNeta[t]; i *= 1 + indice[t]; }
      r.push({ etiqueta: s.etiqueta, familia: s.familia, dia: a, cuota: s.patrimonio[a] / todo, ventaja: v - i });
    }
  }
  return r;
}

/** Nacimientos (por división) y muertes por causa, año a año, desde el primero en que se arruina o se divide alguien. `x`: el centro de cada año. */
export function nacimientosYMuertes(g, hoy) {
  const anios = Math.max(1, Math.ceil(hoy / ANIO));
  const nacen = new Array(anios).fill(0), mueren = g.causas.map(() => new Array(anios).fill(0));
  for (let k = 0; k < g.id.length; k++) {
    if (g.padre[k] >= 0) nacen[Math.min(anios - 1, Math.floor(g.nace[k] / ANIO))]++;
    if (g.muere[k] >= 0) mueren[g.causa[k]][Math.min(anios - 1, Math.floor(g.muere[k] / ANIO))]++;
  }
  const algo = (k) => nacen[k] > 0 || mueren.some((m) => m[k] > 0);
  let a = 0;
  while (a < anios - 1 && !algo(a)) a++;
  if (!algo(a)) a = 0;
  return { x: Array.from({ length: anios - a }, (_, k) => (a + k + 0.5) * ANIO), nacen: nacen.slice(a), mueren: mueren.map((m) => m.slice(a)) };
}

/** Las dinastías de una estrategia que siguen vivas, de la más numerosa a la menos. */
export function dinastias(g, etiqueta) {
  const r = new Map();
  for (let k = 0; k < g.id.length; k++) {
    const l = g.linaje[k];
    if (!r.has(l)) r.set(l, { linaje: l, vivos: 0, total: 0, suyos: 0 });
    const d = r.get(l);
    d.total++;
    if (g.muere[k] < 0) { d.vivos++; if (g.plantel[g.estr[k]] === etiqueta) d.suyos++; }
  }
  return [...r.values()].filter((d) => d.suyos > 0).sort((a, b) => b.total - a.total || b.suyos - a.suyos);
}

/** Dónde cae un valor dentro del recorrido permitido de un gen (0 = mínimo, 1 = máximo). */
export function posicion(v, def) {
  const log = def.escala === 'log' && def.min > 0, f = log ? Math.log : (x) => x;
  return def.max > def.min ? (f(v) - f(def.min)) / (f(def.max) - f(def.min)) : NaN;
}
