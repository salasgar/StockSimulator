// Azar reproducible: sfc32. Hay dos clases de secuencia:
//  · una por MÓDULO, cuyo estado vive en m.azar (se guarda con el mundo):   const r = azar(m, FLUJO.ECONOMIA)
//  · una por INVERSOR y día, sembrada con (semilla, sorteo, id, día, uso):  azarInversor(m, id, USO.DECIDIR)
// Así, quitar a un inversor o apagar un mecanismo no desplaza los sorteos de los demás.
import { FLUJO_N } from './contratos.js';
import { ln, normalInversa } from './mates.js';

/** Mezcla enteros de 32 bits en uno (murmur3). */
export function mezcla(a, b = 0, c = 0, d = 0, e = 0) {
  let h = 0x9e3779b9 | 0;
  h = paso(h, a | 0); h = paso(h, b | 0); h = paso(h, c | 0); h = paso(h, d | 0); h = paso(h, e | 0);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
function paso(h, k) {
  k = Math.imul(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593);
  h ^= k; h = (h << 13) | (h >>> 19);
  return (Math.imul(h, 5) + 0xe6546b64) | 0;
}

export class Azar {
  /** @param {Uint32Array} s cuatro huecos de estado (puede ser un trozo de m.azar) */
  constructor(s = new Uint32Array(4)) { this.s = s; }

  sembrar(a, b = 0, c = 0, d = 0, e = 0) {
    const s = this.s, h = mezcla(a, b, c, d, e);
    s[0] = h; s[1] = mezcla(h, 1); s[2] = mezcla(h, 2); s[3] = 1;
    for (let i = 0; i < 8; i++) this.bits();
    return this;
  }
  bits() {
    const s = this.s, a = s[0], b = s[1], c = s[2];
    const t = (a + b + s[3]) | 0;
    s[3] = s[3] + 1;
    s[0] = b ^ (b >>> 9);
    s[1] = c + (c << 3);
    s[2] = ((c << 21) | (c >>> 11)) + t;
    return t >>> 0;
  }
  /** Uniforme en (0, 1): nunca 0 ni 1. Gasta un sorteo. */
  uniforme() { return (this.bits() + 0.5) / 4294967296; }
  /** Entero en [0, n). Gasta un sorteo. */
  entero(n) { return Math.floor(this.uniforme() * n); }
  /** Normal típica. Gasta un sorteo (siempre uno: las secuencias no se descolocan). */
  normal() { return normalInversa(this.uniforme()); }
  /** t de Student con gl grados (PAR, ≥ 4) reescalada a varianza 1. Gasta 1 + gl/2 sorteos. */
  student(gl = 4) {
    const z = this.normal();
    let p = 1;
    for (let i = 0; i < gl; i += 2) p *= this.uniforme();
    return z / Math.sqrt(-2 * ln(p) / (gl - 2));
  }
}

/** Estado inicial de los flujos de los módulos. */
export function crearAzar(semilla, sorteo = 0) {
  const s = new Uint32Array(FLUJO_N * 4);
  for (let f = 0; f < FLUJO_N; f++) new Azar(s.subarray(f * 4, f * 4 + 4)).sembrar(semilla, sorteo, f, 0x0b01);
  return s;
}

/** El azar de un módulo. */
export function azar(m, flujo) {
  const t = m.tmp;
  if (!t.flujos) t.flujos = [];
  return t.flujos[flujo] || (t.flujos[flujo] = new Azar(m.azar.subarray(flujo * 4, flujo * 4 + 4)));
}

/** El azar de un inversor hoy. Es un objeto único que se vuelve a sembrar: no se guarda la referencia. */
export function azarInversor(m, id, uso = 0) {
  const t = m.tmp;
  return (t.azarInv || (t.azarInv = new Azar())).sembrar(m.semilla, m.sorteo, id, m.dia, uso);
}

/** Réplica: el mismo mundo con el futuro sorteado de nuevo (contrafactuales). */
export function resortear(m, sorteo) {
  m.sorteo = sorteo;
  for (let f = 0; f < FLUJO_N; f++) {
    const s = m.azar.subarray(f * 4, f * 4 + 4);
    new Azar(s).sembrar(mezcla(s[0], s[1], s[2], s[3]), sorteo, f, m.dia);
  }
  if (m.metal) { const s = m.metal.azar; new Azar(s).sembrar(mezcla(s[0], s[1], s[2], s[3]), sorteo, FLUJO_N, m.dia); }   // el de los metales (metales/metales.js), también
}
