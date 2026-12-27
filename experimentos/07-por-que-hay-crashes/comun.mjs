// Lo que comparten los análisis de los experimentos 07 y 08: leer las salidas, resumir por semilla y escribir resultados.json en el formato del laboratorio.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SALIDAS, canonico, cargarExperimento, buscarExperimento, congelarMotor, corta, escribirAtomico, importarDe, leerJson, libreria, semillas, trabajos } from '../../laboratorio/comun.mjs';

export const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
export function mediana(v) { const o = v.filter(Number.isFinite).sort((a, b) => a - b), n = o.length; return n ? (o[(n - 1) >> 1] + o[n >> 1]) / 2 : NaN; }
export const R = (x, c = Math.abs(x) >= 1 ? 2 : 4) => (Number.isFinite(x) ? Number(x.toFixed(c)) : null);

/** Las semillas de un brazo: las del experimento o, si el brazo lleva las suyas, las que estén en las dos listas. */
export const semillasDe = (def, b) => (b.semillas ? def.semillas.filter((s) => semillas(b.semillas).includes(s)) : def.semillas);
/** Los trabajos de un brazo. Si el brazo lleva `dinero` ({ estrategia, parte }), lo hace obrero.mjs (no es una regla del motor) y entra en la huella. */
export function trabajosDe(def, b, motor, lib) {
  const l = trabajos({ ...def, semillas: semillasDe(def, b) }, b, motor, lib);
  return b.dinero ? l.map((t) => ({ ...t, dinero: b.dinero, huella: corta(`${t.huella}:${canonico(b.dinero)}`) })) : l;
}
/** Lee todas las salidas de un experimento (con op.parcial, solo las variantes completas). → { def, S (semillas), celda: Map(id → [salida por semilla]), motor, inf (inferencia.js), bur (burbujas.js) }. */
export async function leer(experimento, op = {}) {
  const ruta = buscarExperimento(experimento), def = cargarExperimento(ruta, op), salidas = op.salidas || SALIDAS, motor = congelarMotor(salidas), lib = await libreria(motor);
  const destino = join(salidas, def.carpeta), celda = new Map(), faltan = [];
  for (const b of def.brazos) celda.set(b.id, trabajosDe(def, b, motor, lib).map((t) => {
    const x = leerJson(join(destino, t.archivo));
    if (x && x.huella === t.huella && x.extra) return x;
    faltan.push(t.archivo); return null;
  }));
  if (op.parcial) {                                   // sin las variantes que no estén completas, y diciéndolo
    const sin = def.brazos.filter((b) => celda.get(b.id).includes(null)).map((b) => b.id);
    for (const id of sin) celda.delete(id);
    def.brazos = def.brazos.filter((b) => celda.has(b.id));
    if (sin.length) console.log(`sin ${sin.length} variantes incompletas: ${sin.join(' ')}`);
  } else if (faltan.length) throw new Error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 5).join(', ')}…`);
  const [inf, bur] = await Promise.all(['analisis/inferencia.js', 'analisis/burbujas.js'].map((f) => importarDe(motor.dir, f)));
  return { def, S: def.semillas, celda, motor, modelo: lib.VERSION_MODELO, inf, bur, carpeta: dirname(ruta), destino };
}

/** Medidas de crashes de una simulación, por siglo. De fuera: beneficios más prima suman la mitad o más de la caída. De dentro: lo de dentro suma más de la mitad. */
export function deCrashes(x) {
  const l = x.extra.crashes, siglo = 100 / x.anios;
  return { crashesSiglo: l.length * siglo, crashesDentroSiglo: l.filter((c) => c.dentro / c.total > 0.5).length * siglo, crashesFueraSiglo: l.filter((c) => (c.beneficios + c.prima) / c.total >= 0.5).length * siglo,
    bajistasSiglo: x.resumen.recuento.bajistas * siglo, volIndice: x.resumen.medidas.volIndice };
}

/** Un efecto: { media, bajo, alto, aFavor (semillas en que es > 0), valores }. */
export function efecto(inf, v) { const i = inf.intervalo(v); return { media: R(i.valor), bajo: R(i.bajo), alto: R(i.alto), aFavor: v.filter((x) => x > 0).length, n: v.length, valores: v.map((x) => R(x)) }; }

/** resultados.json (≤ 100 KB): brazos con sus medidas y diferencias con el control, más `analisis`. valores: Map(id → { medida: [por semilla] }). Con muchos brazos no caben todas: `solo` dice qué medidas van en cada parte. */
export function escribir(d, valores, control, analisis, solo = {}) {
  const { def, S, inf, motor } = d, todas = Object.keys(valores.get(control)), claves = solo.brazos || todas, enDif = solo.diferencias || claves;
  const cuenta = (v) => { const i = inf.intervalo(v); return { media: R(i.valor), mediana: R(mediana(v)), bajo: R(i.bajo), alto: R(i.alto) }; };
  const montar = (conTodo) => {
    const r = { formato: 1, id: def.id, titulo: def.titulo, pregunta: def.pregunta, version: def.version, codigo: motor.codigo, codigoDistinto: false, modelo: d.modelo, anios: def.anios, calentamiento: def.calentamiento,
      semillas: S, control, principal: def.principal, faltan: [], desconocidas: [], recortado: claves.length < todas.length ? 1 : 0, analisis };
    r.brazos = def.brazos.map((b) => { const v = valores.get(b.id); return { id: b.id, nombre: b.nombre, n: v[claves[0]].length, medidas: Object.fromEntries(claves.map((k) => [k, { ...cuenta(v[k]), ...(conTodo || k === def.principal ? { valores: v[k].map((x) => R(x, 3)) } : {}) }])) }; });
    r.diferencias = def.brazos.filter((b) => b.id !== control).map((b) => {
      const v = valores.get(b.id), a = valores.get(control);
      return { brazo: b.id, contra: control, n: v[claves[0]].length, medidas: Object.fromEntries(enDif.map((k) => { const x = inf.emparejar(a[k], v[k]); return [k, { n: x.n, media: R(x.valor), bajo: R(x.bajo), alto: R(x.alto), p: R(x.p), aFavor: x.aFavor }]; })) };
    });
    return JSON.stringify(r) + '\n';
  };
  let texto = montar(true);
  if (Buffer.byteLength(texto) > 100000) texto = montar(false);
  escribirAtomico(join(d.carpeta, 'resultados.json'), texto);
  console.log(`resultados.json: ${Buffer.byteLength(texto)} bytes`);
}
export const opciones = (l) => { const o = {}; for (let i = 0; i < l.length; i++) if (l[i].startsWith('--') && l[i + 1] && !l[i + 1].startsWith('--')) o[l[i].slice(2)] = l[i + 1]; return o; };
export const leerSi = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
