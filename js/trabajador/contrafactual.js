// ¿Habría habido crash sin…? Se vuelve a un día anterior y se simula muchas veces el futuro, con y sin un cambio, con los mismos sorteos en cada pareja.
// Una sola pareja no prueba nada: el sistema es caótico y a los pocos meses dos historias difieren aunque lo cambiado no importe.
import { restaurar, clonar, avanzarDia, aplicarParametros, resortear } from '../motor/motor.js';
import { Azar } from '../motor/azar.js';

const VENTANA = 42, CAIDA = 0.2;

/**
 * op: { buffer (instantánea), desdeDia, hastaDia, cambios, replicas, historia (m.cambios de la simulación: lo que se tocó en marcha se repite el mismo
 * día en los dos brazos, salvo lo que diga `cambios`), alProgreso(hechas, total) }. Es asíncrona para dejar respirar al worker entre réplicas.
 * Devuelve { x, con: [Float32Array…], sin: […] (índice global, 1000 el primer día), crashCon, crashSin, p1, p0, atribuible… }.
 */
export async function contrafactual(op) {
  const { desdeDia, hastaDia, cambios, replicas = 10, historia = [], alProgreso = () => {} } = op;
  if (!(hastaDia > desdeDia)) throw new Error('el final tiene que ser posterior al principio');
  if (!(replicas >= 1)) throw new Error('hace falta al menos una réplica');
  const base = restaurar(op.buffer), foto = base.dia;
  if (foto > desdeDia) throw new Error('la instantánea es posterior al día pedido');
  while (base.dia < desdeDia) { repetir(base, historia, foto); avanzarDia(base); }
  const con = [], sin = [], n = hastaDia - desdeDia, fijas = new Set(Object.keys(cambios));
  const aplicado = aplicarParametros(clonar(base), cambios);
  if (aplicado.reiniciar.length) throw new Error(`esto solo se puede cambiar al empezar: ${aplicado.reiniciar.join(', ')}`);
  for (let r = 1; r <= replicas; r++) {
    for (const [lista, cambia] of [[con, false], [sin, true]]) {
      const m = clonar(base), v = new Float32Array(n + 1), i0 = m.mercado.indGlobal;
      resortear(m, r);
      if (cambia) aplicarParametros(m, cambios);
      v[0] = 1000;
      for (let d = 1; d <= n; d++) {
        repetir(m, historia, foto, cambia ? fijas : null);
        avanzarDia(m);
        v[d] = 1000 * m.mercado.indGlobal / i0;
      }
      lista.push(v);
    }
    alProgreso(r, replicas);
    await new Promise((sigue) => setTimeout(sigue, 0));
  }
  return { x: Float64Array.from({ length: n + 1 }, (_, d) => desdeDia - 1 + d), con, sin, ...comparar(con.map(hayCrash), sin.map(hayCrash)), replicas, cambios, desdeDia, hastaDia };
}
function repetir(m, historia, foto, menos) {
  for (const c of historia) if (c.dia === m.dia && c.dia >= foto && !(menos && menos.has(c.clave)) && m.p[c.clave] !== c.valor) aplicarParametros(m, { [c.clave]: c.valor });
}

/** ¿Cae un 20 % o más en 42 sesiones o menos? */
export function hayCrash(v) {
  for (let t = 1; t < v.length; t++) {
    let max = 0;
    for (let q = Math.max(0, t - VENTANA); q <= t; q++) if (v[q] > max) max = v[q];
    if (v[t] / max - 1 <= -CAIDA) return true;
  }
  return false;
}

/** p1: con todos los mecanismos; p0: con el cambio. Intervalos del 95 %: de Wilson para cada una; la diferencia y la fracción, remuestreando parejas. */
export function comparar(crashCon, crashSin) {
  const n = crashCon.length, cuenta = (v) => v.reduce((s, x) => s + (x ? 1 : 0), 0), p1 = cuenta(crashCon) / n, p0 = cuenta(crashSin) / n;
  const r = new Azar().sembrar(n, 0xfa), dif = [], fr = [];
  for (let b = 0; b < 2000; b++) {
    let a = 0, c = 0;
    for (let k = 0; k < n; k++) { const q = r.entero(n); a += crashCon[q] ? 1 : 0; c += crashSin[q] ? 1 : 0; }
    dif.push((a - c) / n);
    if (a > 0) fr.push(1 - c / a);
  }
  const entre = (v) => { v.sort((x, y) => x - y); return v.length ? [v[Math.floor(0.025 * v.length)], v[Math.ceil(0.975 * v.length) - 1]] : null; };
  return { crashCon, crashSin, p1, p0, intervalo1: wilson(p1, n), intervalo0: wilson(p0, n), diferencia: p1 - p0, intervaloDiferencia: entre(dif),
    atribuible: p1 > 0 ? 1 - p0 / p1 : null, intervaloAtribuible: p1 > 0 ? entre(fr) : null, malaSuerte: p1 < 0.2 };
}
function wilson(p, n) {
  const z = 1.96, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, a = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - a), Math.min(1, c + a)];
}
