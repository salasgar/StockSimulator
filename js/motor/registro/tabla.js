// Almacenes del registro. Nada de aquí mira el mundo.
//  · Tabla: filas de números que se añaden al final (una por día o por mes). Se guarda por columnas y en bloques, y un bloque de
//    columna que solo tendría valores vacíos (0 o NaN, según la tabla) no ocupa nada.
//  · Lista: tabla de sucesos con columnas tipadas que crece.

export function crearTabla(cols, filasBloque = 252, vacio = 0) { return { cols, fb: filasBloque, vacio, n: 0, bloques: [] }; }

export function anotarFila(t, fila) {
  const q = t.n % t.fb, esNaN = t.vacio !== t.vacio, vacio = t.vacio, cols = t.cols;
  if (q === 0) t.bloques.push(new Array(cols).fill(null));
  const b = t.bloques[t.bloques.length - 1];
  for (let c = 0; c < cols; c++) {
    const v = fila[c];
    if (esNaN ? v !== v : v === vacio) continue;
    let x = b[c];
    if (x === null) { x = b[c] = new Float32Array(t.fb); if (vacio !== 0) x.fill(vacio); }
    x[q] = v;
  }
  t.n++;
}

export function valorDe(t, c, f) {
  if (f < 0 || f >= t.n) return NaN;
  const x = t.bloques[Math.floor(f / t.fb)][c];
  return x === null ? t.vacio : x[f % t.fb];
}

/** Copia de las filas [desde, hasta) de la columna c. */
export function columna(t, c, desde = 0, hasta = t.n) {
  desde = Math.max(0, desde); hasta = Math.min(t.n, hasta);
  const r = new Float32Array(Math.max(0, hasta - desde));
  for (let f = desde; f < hasta;) {
    const b = Math.floor(f / t.fb), q = f % t.fb, k = Math.min(t.fb - q, hasta - f), x = t.bloques[b][c];
    if (x === null) { if (t.vacio !== 0) r.fill(t.vacio, f - desde, f - desde + k); } else r.set(q === 0 && k === t.fb ? x : x.subarray(q, q + k), f - desde);
    f += k;
  }
  return r;
}

/** Suma de varias columnas en las filas [desde, hasta), en doble precisión. */
export function sumaColumnas(t, lista, desde = 0, hasta = t.n) {
  desde = Math.max(0, desde); hasta = Math.min(t.n, hasta);
  const r = new Float64Array(Math.max(0, hasta - desde));
  for (let f = desde; f < hasta;) {
    const b = t.bloques[Math.floor(f / t.fb)], q = f % t.fb, k = Math.min(t.fb - q, hasta - f);
    for (const c of lista) { const x = b[c]; if (x !== null) for (let i = 0; i < k; i++) r[f - desde + i] += x[q + i]; }
    f += k;
  }
  return r;
}

/** Forma compacta para guardar: una máscara de bloques con datos y todos los datos seguidos. */
export function compactar(t) {
  const mascara = new Uint8Array(t.bloques.length * t.cols);
  let k = 0;
  t.bloques.forEach((b, i) => { for (let c = 0; c < t.cols; c++) if (b[c] !== null) { mascara[i * t.cols + c] = 1; k++; } });
  const datos = new Float32Array(k * t.fb);
  k = 0;
  for (const b of t.bloques) for (const x of b) if (x !== null) { datos.set(x, k); k += t.fb; }
  return { cols: t.cols, fb: t.fb, vacio: t.vacio, n: t.n, mascara, datos };
}
export function expandir(g) {
  const t = crearTabla(g.cols, g.fb, g.vacio);
  t.n = g.n;
  for (let i = 0, k = 0; i < g.mascara.length; i += g.cols) {
    const b = new Array(g.cols).fill(null);
    for (let c = 0; c < g.cols; c++) if (g.mascara[i + c]) { b[c] = g.datos.slice(k, k + g.fb); k += g.fb; }
    t.bloques.push(b);
  }
  return t;
}
export function bytesDe(t) {
  let k = 0;
  for (const b of t.bloques) for (const x of b) if (x !== null) k++;
  return k * t.fb * 4;
}

// ---------------------------------------------------------------- listas
const TIPOS = { i32: Int32Array, f32: Float32Array, f64: Float64Array, u8: Uint8Array };

/** campos: { dia: 'i32', valor: 'f64' }. Las columnas quedan en l.col.<campo>; valen las l.n primeras filas. */
export function crearLista(campos, cap = 64) {
  const l = { n: 0, cap, col: {} };
  for (const c of Object.keys(campos)) l.col[c] = new TIPOS[campos[c]](cap);
  return l;
}
/** Añade una fila ({ campo: valor }; lo que falte, 0) y devuelve su número. */
export function anotar(l, fila) {
  if (l.n === l.cap) {
    l.cap *= 2;
    for (const c of Object.keys(l.col)) { const x = new l.col[c].constructor(l.cap); x.set(l.col[c]); l.col[c] = x; }
  }
  for (const c of Object.keys(fila)) l.col[c][l.n] = fila[c];
  return l.n++;
}
/** Filas que cumplen la condición, como objetos. */
export function filas(l, cumple = () => true) {
  const r = [], claves = Object.keys(l.col);
  for (let f = 0; f < l.n; f++) if (cumple(f, l.col)) r.push(Object.fromEntries(claves.map((c) => [c, l.col[c][f]])));
  return r;
}
