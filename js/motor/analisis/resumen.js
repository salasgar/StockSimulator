// El resumen de una simulación que guarda el laboratorio: un objeto pequeño (≤ 15 KB en JSON) con todo lo que se compara entre semillas.
import { hechosEstilizados } from './hechos.js';
import { detectarCaidas } from './crashes.js';
import { explicarCrash } from './explicar.js';
import { analizarBurbujas } from './burbujas.js';
import { clasificacion, descomponerCuota, numeroEfectivo } from './metricas.js';
import { media, redondo, DIAS_ANIO } from './estadistica.js';

export const TOPE_BYTES = 15000;
const COLUMNAS = ['ventaja', 'rpt', 'rptBruta', 'tir', 'volatilidad', 'sharpe', 'beta', 'alfa', 'caidaMaxima', 'peorAnio', 'costes', 'ruinaAnual', 'descendencia', 'ritmoCuota', 'cuotaInicial', 'cuotaFinal', 'inversoresFinal', 'anios'];
const CUOTA = ['total', 'ventaja', 'fuga', 'mutacion', 'ruina'];

/** Bytes de un texto en UTF-8. */
export function bytes(s) { let n = 0; for (const c of s) { const k = c.codePointAt(0); n += k < 0x80 ? 1 : k < 0x800 ? 2 : k < 0x10000 ? 3 : 4; } return n; }
const redondear = (o, c = 4) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? redondo(v, c) : v]));

/**
 * e: la entrada del análisis (LEEME.md), ya sin el rodaje. op.b0: la carestía normal, común a todas las celdas del experimento (burbujas.js).
 * op.estrategias = false: sin NADA que diga cómo le va a cada estrategia (lo que tiene que usar el calibrador: DISENO §7).
 */
export function resumenSimulacion(e, op = {}) {
  const conEstrategias = op.estrategias !== false && !!e.estrategias, desde = e.desde || 0, n = e.global.length;
  const { medidas, hechos } = hechosEstilizados(e), c = detectarCaidas(e), hayValor = !!(e.valorR && e.valorN && e.capitalizacion);
  const b = hayValor ? analizarBurbujas(e, op) : null, b0 = b ? b.b0 : 0;
  const crashes = c.crashes.map((x) => {
    const r = { pico: x.pico + desde, suelo: x.suelo + desde, caida: redondo(x.caida), duracion: x.duracion, recuperacion: x.recuperacion === null ? null : x.recuperacion - x.pico, abierto: x.abierto };
    if (!hayValor) return r;
    const y = explicarCrash(e, x, { b0 }), v = y.ventas;
    Object.assign(r, { phi: redondo(y.descomposicion.phi, 3), clase: y.descomposicion.clase, forzadas: redondo(v.forzadas, 3), motivos: v.porMotivo.slice(0, 3).map((z) => [z.clave, redondo(z.parte, 2)]),
      burbuja: redondo(y.antes.burbuja.valor, 3), credito: y.antes.credito ? redondo(y.antes.credito.valor, 3) : null, detonante: y.detonante.tipo });
    if (conEstrategias) r.vendedores = v.porGrupo.slice(0, 3).map((z) => [z.clave, redondo(z.parte, 2)]);
    return r;
  });
  const s = {
    formato: 1, desde, dias: n, anios: redondo(n / DIAS_ANIO), medidas: redondear(medidas), cumple: Object.fromEntries(hechos.map((h) => [h.id, h.cumple])),
    recuento: { crashes: c.crashes.length, bajistas: c.bajistas.length, correcciones: c.correcciones.length, desplomes: c.desplomes.length, sectoriales: c.sectoriales.length },
    crashes,
    burbujas: b && { b0: redondo(b0), b0Propio: b.b0Propio, ...redondear(b.medidas), episodios: b.episodios.map((x) => ({ inicio: x.inicio + desde, maximo: x.maximo + desde, fin: x.fin === null ? null : x.fin + desde, B: redondo(x.B, 3), estalla: x.estalla })) },
    contexto: { tipo: e.tipo ? redondo(media(e.tipo)) : null, credito: e.creditoMargen && e.capitalizacion ? redondo(media(e.creditoMargen) / media(e.capitalizacion)) : null, inflacion: e.inflacion ? redondo(media(e.inflacion)) : null },
  };
  if (conEstrategias) {
    const l = clasificacion(e), de = new Map(e.estrategias.map((x) => [x.etiqueta, x])), pesos = (t) => e.estrategias.map((x) => x.patrimonio[t]);
    s.estrategias = { columnas: COLUMNAS, filas: Object.fromEntries(l.map((x) => [x.etiqueta, COLUMNAS.map((k) => redondo(x[k]))])) };
    s.cuota = { columnas: CUOTA, filas: Object.fromEntries(l.map((x) => { const d = descomponerCuota(de.get(x.etiqueta), e); return [x.etiqueta, CUOTA.map((k) => redondo(d[k], 3))]; })) };
    s.numeroEfectivo = { inicial: redondo(numeroEfectivo(pesos(0))), final: redondo(numeroEfectivo(pesos(n - 1))) };
  }
  // Si no cabe, se quitan detalles (los recuentos y las medidas siguen siendo de todo) y se dice cuántos.
  for (const l of [s.crashes, s.burbujas ? s.burbujas.episodios : []]) while (l.length > 3 && bytes(JSON.stringify(s)) > TOPE_BYTES - 60) { l.pop(); s.omitidos = (s.omitidos || 0) + 1; }
  return s;
}
