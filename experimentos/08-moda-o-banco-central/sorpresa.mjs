// Comprobación hecha después de ver los resultados: ¿cuánto sube la bolsa si el tipo de interés baja 1 punto por sorpresa y se queda ahí?
// En cada bolsa, una vez al año desde el año 7 hasta el 12, se hacen dos copias: una con el tipo quieto donde esté y otra con 1 punto menos (si está en 1,5 % o más),
// y se compara el índice de las dos durante un año. Escribe sorpresa.json. Una sola simulación a la vez; unos minutos.
//   node experimentos/08-moda-o-banco-central/sorpresa.mjs [primera semilla] [última]        (de fábrica, 301 a 310)
import { writeFileSync } from 'node:fs';
import { crearMundo, avanzarDia, clonar, aplicarParametros } from '../../js/motor/motor.js';
import { intervalo } from '../../js/motor/analisis/inferencia.js';

const [s0 = 301, s1 = 310] = process.argv.slice(2).map(Number), PLAZOS = [1, 5, 21, 63, 126, 252], casos = [], R = (x) => Number(x.toFixed(4));
for (let s = s0; s <= s1; s++) {
  const m = crearMundo({}, s);
  for (let d = 0; d < 6 * 252; d++) avanzarDia(m);
  for (let v = 0; v < 6; v++) {
    for (let d = 0; d < 252; d++) avanzarDia(m);
    if (m.macro.i < 0.015) continue;
    const quieto = clonar(m), baja = clonar(m), i = m.macro.i, sube = [];
    aplicarParametros(quieto, { 'central.modo': 'fijo', 'central.tipoFijo': i }); aplicarParametros(baja, { 'central.modo': 'fijo', 'central.tipoFijo': i - 0.01 });
    for (let d = 1; d <= 252; d++) { avanzarDia(quieto); avanzarDia(baja); if (PLAZOS.includes(d)) sube.push(R(100 * Math.log(baja.precio[baja.M] / quieto.precio[quieto.M]))); }
    casos.push({ semilla: s, sube });
  }
}
const semillas = [...new Set(casos.map((c) => c.semilla))];
const resumen = Object.fromEntries(PLAZOS.map((p, k) => { const x = intervalo(semillas.map((s) => { const l = casos.filter((c) => c.semilla === s); return l.reduce((a, c) => a + c.sube[k], 0) / l.length; })); return [p, { media: R(x.valor), bajo: R(x.bajo), alto: R(x.alto) }]; }));
writeFileSync(new URL('./sorpresa.json', import.meta.url), JSON.stringify({ que: 'Puntos (logaritmo × 100) que sube el índice por una bajada de 1 punto del tipo oficial, según las sesiones que pasan. La unidad es la bolsa.', bolsas: semillas.length, veces: casos.length, resumen, plazos: PLAZOS, casos }, null, 1) + '\n');
console.log(resumen);
