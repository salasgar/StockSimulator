// Guardar, restaurar, clonar y huella. Se recorre el estado entero, sin lista de campos: lo que un módulo cuelgue de su
// objeto (m.econ, m.banca…) se guarda solo, con tal de que sean números, textos, booleanos, null, objetos planos, listas y arrays tipados.
// Formato: «BOL1», longitud de la cabecera (u32), cabecera JSON y los arrays, alineados a 8.
import { VOLATIL, prepararVolatil } from './mundo.js';
import { defectos } from './parametros.js';
import { mezcla } from './azar.js';
import { VERSION_MODELO } from './contratos.js';

const TIPOS = { Float64Array, Float32Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array };
const MAGIA = 0x314c4f42;   // «BOL1»
const alinear = (n) => (n + 7) & ~7;

export function serializar(m) {
  const trozos = [];
  let largo = 0;
  const empaquetar = (v, ruta) => {
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : { $n: Object.is(v, -0) ? '-0' : String(v) };
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (ArrayBuffer.isView(v)) {
      const tipo = v.constructor.name;
      if (!TIPOS[tipo]) throw new Error(`no se puede guardar ${ruta}: ${tipo}`);
      const r = { $a: [tipo, largo, v.length] };
      trozos.push([largo, v]);
      largo = alinear(largo + v.byteLength);
      return r;
    }
    if (Array.isArray(v)) return v.map((x, i) => empaquetar(x, `${ruta}[${i}]`));
    if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
      const o = {};
      for (const c of Object.keys(v)) {
        if (ruta === 'm' && VOLATIL.includes(c)) continue;
        if (v[c] !== undefined) o[c] = empaquetar(v[c], `${ruta}.${c}`);
      }
      return o;
    }
    throw new Error(`no se puede guardar ${ruta}: ${typeof v}`);
  };
  const cabecera = new TextEncoder().encode(JSON.stringify(empaquetar(m, 'm')));
  const inicio = alinear(8 + cabecera.length);
  const buffer = new ArrayBuffer(inicio + largo);
  new Uint32Array(buffer, 0, 2).set([MAGIA, cabecera.length]);
  new Uint8Array(buffer, 8, cabecera.length).set(cabecera);
  for (const [donde, v] of trozos) {
    const copia = new v.constructor(buffer, inicio + donde, v.length);
    copia.set(v);
    // todos los NaN, con los mismos bits: si no, la huella dependería del procesador
    if (v.BYTES_PER_ELEMENT >= 4 && (v instanceof Float64Array || v instanceof Float32Array)) {
      for (let i = 0; i < copia.length; i++) if (copia[i] !== copia[i]) copia[i] = NaN;
    }
  }
  return buffer;
}

export function restaurar(buffer) {
  const [magia, n] = new Uint32Array(buffer, 0, 2);
  if (magia !== MAGIA) throw new Error('esto no es una simulación guardada');
  const inicio = alinear(8 + n);
  const abrir = (v) => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(abrir);
    if (v.$n !== undefined) return Number(v.$n);
    if (v.$a) { const [tipo, donde, largo] = v.$a; return new TIPOS[tipo](buffer, inicio + donde, largo).slice(); }
    const o = {};
    for (const c of Object.keys(v)) o[c] = abrir(v[c]);
    return o;
  };
  const m = abrir(JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, n))));
  if (m.mercado && m.version !== VERSION_MODELO) throw new Error('esta simulación se guardó con otra versión del motor y no se puede continuar');
  m.p = { ...defectos(m.p), ...m.p };   // parámetros añadidos después de guardar
  return prepararVolatil(m);
}

/** Copia independiente, sin pasar por el formato binario. */
export function clonar(m) {
  const copiar = (v) => {
    if (v === null || typeof v !== 'object') return v;
    if (ArrayBuffer.isView(v)) return v.slice();
    if (Array.isArray(v)) return v.map(copiar);
    const o = {};
    for (const c of Object.keys(v)) o[c] = copiar(v[c]);
    return o;
  };
  const o = {};
  for (const c of Object.keys(m)) if (!VOLATIL.includes(c)) o[c] = copiar(m[c]);
  return prepararVolatil(o);
}

/** Huella de 64 bits (16 cifras hexadecimales) de todo el estado. */
export function huella(m) {
  const b = serializar(m), v = new Uint32Array(b, 0, b.byteLength >> 2);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < v.length; i++) {
    h1 = Math.imul(h1 ^ v[i], 2654435761); h1 ^= h1 >>> 15;
    h2 = Math.imul(h2 ^ v[i], 1597334677); h2 ^= h2 >>> 13;
  }
  const hex = (x) => (x >>> 0).toString(16).padStart(8, '0');
  return hex(mezcla(h1, h2, v.length)) + hex(mezcla(h2, h1, 7));
}
