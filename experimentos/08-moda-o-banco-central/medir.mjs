// Las medidas y el veredicto del experimento 08, para sus dos partes (analizar.mjs y dinero.mjs).
import { deCrashes, efecto, media } from '../07-por-que-hay-crashes/comun.mjs';

/** Precio frente al valor calculado con el tipo neutral (logaritmo), por semanas. */
export const tot = (x) => x.extra.semanal.carestia.map((v, i) => v + x.extra.semanal.T[i]);
/** Media de lo que v pasa de b. */
export const encima = (v, b) => media(v.map((x) => Math.max(0, x - b)));
export const mas = (a, b, z = 1) => a.slice(0, b.length).map((x, i) => x + z * b[i]);
/** g: { r, n }, lo normal con los tipos de hoy y con el neutral. propia: la mediana de la propia variante. */
export function medir(x, g, propia, bur) {
  const w = x.extra.semanal, B = w.carestia.map((v) => v - g.r);
  return { burbujaMedia: encima(w.carestia, g.r), carestiaMedia: encima(tot(x), g.n), oscilacion: encima(tot(x), propia), nivelMedio: media(tot(x)) - g.n, efectoTipos: media(w.T),
    burbujaSinPrima: encima(w.carestia.map((v, i) => v - w.prima[i]), g.r), episodiosDecada: bur.episodios(B, { minimo: 13, memoria: 151, estalla: 50 }).length * 10 / x.anios,
    ...deCrashes(x), cuotaFomo: media(w.fomo), tipoMedio: media(w.tipo) };
}
/** F y M: efecto de la moda y del banco central, por semilla; I, lo que se multiplican; min, el efecto mínimo que importa. */
export const crearVeredicto = (inf) => function veredicto(F, M, I, min) {
  const e = (v) => efecto(inf, v), f = e(F), m = e(M), i = e(I), fm = e(mas(F, M, -1.5)), mf = e(mas(M, F, -1.5)), f2 = e(mas(F, M, -0.67)), m2 = e(mas(M, F, -0.67));
  let v = 'no se sabe';
  if (f.bajo > 0 && m.bajo > 0 && f.media >= min && m.media >= min && i.bajo > 0 && i.media > 0.5 * Math.min(f.media, m.media)) v = 'hacen falta los dos';
  else if (f.alto < min && m.alto < min) v = 'ninguno';
  else if (f.bajo > 0 && fm.bajo > 0 && f.media >= min) v = 'la moda';
  else if (m.bajo > 0 && mf.bajo > 0 && m.media >= min) v = 'el banco central';
  else if (f.bajo > 0 && m.bajo > 0 && f2.bajo > 0 && m2.bajo > 0) v = 'parecido';
  return { moda: f, bancoCentral: m, interaccion: i, veredicto: v };
};
