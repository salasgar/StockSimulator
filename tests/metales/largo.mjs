// Comprobaciones largas de los metales, a mano (no entran en npm test: tardan minutos). Uso:
//   nice -n 10 node tests/metales/largo.mjs cuadre [años=30] [semillas=38001,…,38005]
//   nice -n 10 node tests/metales/largo.mjs coste [años=10] [semillas=38101,38102,38103]   (ni las del experimento de la 41 ni las de su ajuste)
// cuadre: con los dos metales y las estrategias de prueba (2 de cada una de siempre y 1 de cada una de estas), cuadre() exacto cada día; cuánto se aparta el
// precio de ref; si la profundidad (lo de fuera frente a la bolsa) tiene tendencia, con las noticias de fuera y sin ellas (H*·exp(base): solo IPC, tendencia y PIB). coste: ms por año con los metales encendidos frente a apagados, con la
// misma gente (las de prueba guardan su parte de metal en efectivo), por parejas y alternando.
import { composicion } from './estrategias.js';
import { crearMundo, avanzarDia, cuadre } from '../../js/motor/motor.js';
import { exp, ln } from '../../js/motor/mates.js';
import { recta } from '../../js/motor/analisis/estadistica.js';

const [modo = 'cuadre', anios = modo === 'coste' ? 10 : 30, lista] = process.argv.slice(2);
const semillas = (lista || (modo === 'coste' ? '38101,38102,38103' : '38001,38002,38003,38004,38005')).split(',').map(Number), A = Number(anios);
const P = { 'mundo.composicion': composicion(1) };

if (modo === 'cuadre') {
  for (const s of semillas) {
    const m = crearMundo({ ...P, 'metales.activo': true }, s), mt = m.metal, prof = [[], []], base = [[], []], t0 = Date.now();
    let malos = 0, primero = null, lejos = [0, 0], minimo = [Infinity, Infinity], maximo = [0, 0];
    for (let d = 0; d < 252 * A; d++) {
      avanzarDia(m);
      const c = cuadre(m);
      if (!c.ok) { malos++; if (!primero) primero = `día ${m.dia}: ${c.errores.slice(0, 3).join('; ')}`; }
      for (let g = 0; g < mt.G; g++) {
        const a = mt.a[g], x = ln(m.precio[a]) - mt.ref[g];
        lejos[g] = Math.max(lejos[g], Math.abs(x)); minimo[g] = Math.min(minimo[g], m.precio[a] / mt.P0[g]); maximo[g] = Math.max(maximo[g], m.precio[a] / mt.P0[g]);
        if (m.dia % 21 === 0) { prof[g].push(ln(mt.H[g] * exp(mt.ref[g]) / m.mercado.capitalizacion)); base[g].push(ln(mt.H[g] * exp(mt.base[g]) / m.mercado.capitalizacion)); }
      }
    }
    const pendiente = (v) => recta(Float64Array.from(v, (_, k) => k / 12), Float64Array.from(v)).b, tendencia = prof.map(pendiente), sinNoticias = base.map(pendiente);
    console.log(JSON.stringify({ semilla: s, anios: A, diasSinCuadrar: malos, primero, precioFrenteARef: lejos.map((x) => +exp(x).toFixed(2)), precioMin: minimo.map((x) => +x.toFixed(3)),
      precioMax: maximo.map((x) => +x.toFixed(2)), tendenciaProfundidadAlAnio: tendencia.map((x) => +x.toFixed(4)), sinNoticias: sinNoticias.map((x) => +x.toFixed(4)), onzas: Array.from(mt.a, (a) => m.emitidas[a]), inicial: Array.from(mt.inicial),
      segundos: (Date.now() - t0) / 1000 }));
  }
} else {
  const tiempo = (p, s) => { const m = crearMundo(p, s), t0 = process.hrtime.bigint(); for (let d = 0; d < 252 * A; d++) avanzarDia(m); return Number(process.hrtime.bigint() - t0) / 1e6 / A; };
  const sin = [], con = [];
  for (const s of semillas) for (const vuelta of [0, 1]) {
    const a = tiempo(vuelta ? { ...P, 'metales.activo': true } : P, s), b = tiempo(vuelta ? P : { ...P, 'metales.activo': true }, s);
    (vuelta ? con : sin).push(a); (vuelta ? sin : con).push(b);
  }
  const suma = (v) => v.reduce((x, y) => x + y, 0);
  console.log(JSON.stringify({ anios: A, semillas, msAnioApagado: sin.map(Math.round), msAnioEncendido: con.map(Math.round), coste: +(suma(con) / suma(sin) - 1).toFixed(3) }));
}
