// Comprobación (con el modelo 4 se hizo después de ver los resultados; con el 5 estaba prevista): ¿cuánto sube la bolsa si el tipo de interés baja 1 punto por sorpresa y se queda ahí?
// En cada bolsa, una vez al año desde el año 7 hasta el 12, se hacen dos copias: una con el tipo quieto donde esté y otra con 1 punto menos (si está en 1,5 % o más),
// y se compara el índice de las dos durante un año. Se hace con la reacción a los tipos de fábrica y con la mitad (central.noticias 1 y 0,5). Escribe sorpresa.json. Una sola simulación a la vez; unos minutos.
//   node experimentos/08-moda-o-banco-central/sorpresa.mjs [primera semilla] [última]        (de fábrica, 601 a 610)
import { writeFileSync } from 'node:fs';
import { SALIDAS, congelarMotor, importarDe } from '../../laboratorio/comun.mjs';

const { dir } = congelarMotor(SALIDAS), { crearMundo, avanzarDia, clonar, aplicarParametros } = await importarDe(dir, 'motor.js'), { VERSION_MODELO } = await importarDe(dir, 'contratos.js'), { intervalo } = await importarDe(dir, 'analisis/inferencia.js');
const [s0 = 601, s1 = 610] = process.argv.slice(2).map(Number), PLAZOS = [1, 5, 21, 63, 126, 252], NOTICIAS = [1, 0.5], R = (x) => Number(x.toFixed(4)), casos = [];
for (let s = s0; s <= s1; s++) {
  const m = crearMundo({}, s);
  for (let d = 0; d < 6 * 252; d++) avanzarDia(m);
  for (let v = 0; v < 6; v++) {
    for (let d = 0; d < 252; d++) avanzarDia(m);
    if (m.macro.i < 0.015) continue;
    const i = m.macro.i, quietas = NOTICIAS.map(() => clonar(m)), copias = NOTICIAS.map(() => clonar(m)), sube = NOTICIAS.map(() => []);
    // al dejar el tipo fijo el programa lo toma también por una sorpresa, la misma en las dos copias: por eso la quieta lleva el mismo valor de central.noticias
    quietas.forEach((c, k) => aplicarParametros(c, { 'central.noticias': NOTICIAS[k], 'central.modo': 'fijo', 'central.tipoFijo': i })); copias.forEach((c, k) => aplicarParametros(c, { 'central.noticias': NOTICIAS[k], 'central.modo': 'fijo', 'central.tipoFijo': i - 0.01 }));
    for (let d = 1; d <= 252; d++) { copias.forEach((c, k) => { avanzarDia(c); avanzarDia(quietas[k]); if (PLAZOS.includes(d)) sube[k].push(R(100 * Math.log(c.precio[c.M] / quietas[k].precio[c.M]))); }); }
    casos.push({ semilla: s, sube });
  }
}
const semillas = [...new Set(casos.map((c) => c.semilla))];
const resumen = Object.fromEntries(NOTICIAS.map((q, j) => [`central.noticias ${q}`, Object.fromEntries(PLAZOS.map((p, k) => {
  const x = intervalo(semillas.map((s) => { const l = casos.filter((c) => c.semilla === s); return l.reduce((a, c) => a + c.sube[j][k], 0) / l.length; }));
  return [p, { media: R(x.valor), bajo: R(x.bajo), alto: R(x.alto) }];
}))]));
writeFileSync(new URL('./sorpresa.json', import.meta.url), JSON.stringify({ que: 'Puntos (logaritmo × 100) que sube el índice por una bajada de 1 punto del tipo oficial, según las sesiones que pasan. La unidad es la bolsa. En los casos, una lista por cada valor de central.noticias.', modelo: VERSION_MODELO, bolsas: semillas.length, veces: casos.length, resumen, plazos: PLAZOS, casos }) + '\n');
console.log(JSON.stringify(resumen, null, 1));
