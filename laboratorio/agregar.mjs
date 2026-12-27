// Junta las salidas de un experimento en resultados.json (≤ 100 KB): por brazo, mediana e intervalo entre semillas, y diferencias emparejadas
// (misma semilla) contra el brazo de control. Sin fechas ni duraciones: las mismas salidas dan el mismo fichero, byte a byte.
//   node laboratorio/agregar.mjs --experimento 03 [--semillas 1-20] [--anios 40] [--calentamiento 5] [--salidas carpeta]
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, buscarExperimento, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from './comun.mjs';

export const TOPE_RESULTADOS = 100000;
const COLUMNAS = ['ventaja', 'cuotaFinal', 'rptBruta', 'tir', 'volatilidad', 'caidaMaxima', 'ruinaAnual', 'ritmoCuota'];

export const referencia = (def) => {
  const id = typeof def.b0 === 'string' && def.b0 !== 'control' ? def.b0 : def.control || def.brazos[0].id;
  const b = def.brazos.find((x) => x.id === id);
  if (!b) throw new Error(`no existe el brazo de referencia «${id}»`);
  return b;
};
const num = (x) => (typeof x === 'number' ? x : typeof x === 'boolean' ? Number(x) : NaN);

/** Todos los números de un resumen, con nombre plano: crashesDecada, recuento.crashes, estrategias.momentum.ventaja, cuota.mono.mutacion… */
export function aplanar(r) {
  const o = {};
  for (const [k, v] of Object.entries(r.medidas)) o[k] = num(v);
  for (const g of ['recuento', 'burbujas', 'contexto', 'numeroEfectivo']) for (const [k, v] of Object.entries(r[g] || {})) {
    if (k !== 'episodios' && k !== 'b0Propio') o[`${g}.${k}`] = num(v);
  }
  for (const g of ['estrategias', 'cuota']) for (const [e, fila] of Object.entries(r[g]?.filas || {})) r[g].columnas.forEach((c, i) => { o[`${g}.${e}.${c}`] = num(fila[i]); });
  return o;
}

/**
 * Lee las salidas que sirven: las de la definición de hoy (parámetros, semilla, años…). Todas tienen que ser del mismo código del motor;
 * si no es el de ahora, se dice (codigoDistinto). Mezclar versiones es un error.
 */
export function leerSalidas(def, motor, lib, destino) {
  let b0 = typeof def.b0 === 'number' ? def.b0 : null;
  const faltan = [];
  const leer = (brazo, op) => trabajos(def, brazo, motor, lib, op).map((t) => {
    const x = leerJson(join(destino, t.archivo));
    if (x && x.definicion === t.definicion) return x;
    faltan.push({ brazo: brazo.id, semilla: t.semilla });
    return null;
  });
  let ref = [];
  if (typeof def.b0 === 'string') {
    ref = leer(referencia(def), { prefijo: '_ref-' });
    const v = ref.map((x) => x?.resumen.burbujas?.b0).filter(Number.isFinite).sort((a, c) => a - c);
    if (faltan.length || !v.length) throw new Error('faltan las simulaciones de referencia para b0: termina el lote');
    b0 = (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;
  }
  const brazos = def.brazos.map((b) => ({ brazo: b, salidas: leer(b, { b0 }) }));
  const codigos = new Set(brazos.flatMap((b) => b.salidas).concat(ref).filter(Boolean).map((x) => x.codigo));
  if (codigos.size > 1) throw new Error(`las salidas son de versiones distintas del motor (${[...codigos].join(', ')}): vuelve a lanzar el lote`);
  return { brazos, faltan, b0, codigo: [...codigos][0] ?? null };
}

export async function agregar(def, { motor, destino, salida }) {
  const lib = await libreria(motor);
  const [{ intervalo, emparejar, compararEstrategias }, { juntarSemillas }, { redondo, mediana, media }] = await Promise.all(
    ['analisis/inferencia.js', 'analisis/hechos.js', 'analisis/estadistica.js'].map((f) => importarDe(motor.dir, f)));
  const { brazos, faltan, b0, codigo } = leerSalidas(def, motor, lib, destino);
  const R = (x) => redondo(x, 4);
  const control = referencia({ ...def, b0: null }).id;
  const planos = new Map(brazos.map((b) => [b.brazo.id, new Map(b.salidas.filter(Boolean).map((x) => [x.semilla, aplanar(x.resumen)]))]));
  const declaradas = [...new Set([def.principal, ...(def.medidas || [])].filter(Boolean))];
  const nombres = [...new Set([...planos.values()].flatMap((m) => [...m.values()].flatMap((o) => Object.keys(o))))];
  const general = nombres.filter((k) => !/^(estrategias|cuota)\./.test(k));
  const desconocidas = nombres.length ? declaradas.filter((k) => !nombres.includes(k)) : [];
  const etiquetas = [...new Set(nombres.filter((k) => k.startsWith('estrategias.')).map((k) => k.split('.')[1]))];

  const describir = (v) => { const i = intervalo(v); return { media: R(i.valor), mediana: R(mediana(v)), bajo: R(i.bajo), alto: R(i.alto) }; };
  const mejorMono = () => {
    const m = def.ligaMonos && planos.get(def.ligaMonos);
    return m ? [...m.values()].map((o) => Math.max(...Object.keys(o).filter((k) => /^estrategias\.mono(#[^.]*)?\.ventaja$/.test(k)).map((k) => o[k]))).filter(Number.isFinite) : undefined;
  };

  const montar = (recorte) => {
    const columnas = recorte >= 1 ? COLUMNAS.slice(0, 2) : COLUMNAS;
    const r = { formato: 1, id: def.id, titulo: def.titulo, pregunta: def.pregunta, version: def.version, codigo, codigoDistinto: codigo !== motor.codigo, modelo: lib.VERSION_MODELO,
      anios: def.anios, calentamiento: def.calentamiento, b0: R(b0), semillas: def.semillas, control, principal: def.principal, faltan, desconocidas, recortado: recorte };
    r.brazos = brazos.map(({ brazo, salidas }) => {
      const m = planos.get(brazo.id), sem = [...m.keys()], v = (k) => sem.map((s) => m.get(s)[k] ?? NaN);
      const b = { id: brazo.id, nombre: brazo.nombre, n: sem.length, semillas: sem, medidas: {} };
      for (const k of general) if (recorte < 3 || declaradas.includes(k)) b.medidas[k] = describir(v(k));
      for (const k of declaradas) if (nombres.includes(k)) b.medidas[k] = { ...describir(v(k)), valores: v(k).map(R) };
      const s = salidas.filter(Boolean);
      if (!s.length || recorte >= 4) return b;         // con muchísimos brazos quedan solo las medidas declaradas
      b.hechos = juntarSemillas(s.map((x) => x.resumen.medidas)).hechos.map((h) => ({ n: h.n, id: h.id, valor: R(h.valor), cumple: h.cumple }));
      if (etiquetas.length) {
        b.columnas = columnas;
        b.estrategias = Object.fromEntries(etiquetas.map((e) => [e, columnas.map((c) => { const x = v(`estrategias.${e}.${c}`); const i = intervalo(x); return [R(media(x)), R(i.bajo), R(i.alto)]; })]));
        const ventajas = Object.fromEntries(etiquetas.map((e) => [e, v(`estrategias.${e}.ventaja`)]));
        b.comparacion = compararEstrategias(ventajas, { mejorMono: mejorMono() })
          .map((x) => ({ etiqueta: x.etiqueta, pHolm: R(x.pHolm), superaMonos: x.superaMonos, concluyente: x.concluyente }));
        if (recorte < 2) b.cuota = Object.fromEntries(etiquetas.map((e) => [e, ['total', 'ventaja', 'fuga', 'mutacion', 'ruina'].map((c) => R(media(v(`cuota.${e}.${c}`))))]));
      }
      return b;
    });
    r.diferencias = brazos.filter((b) => b.brazo.id !== control).map(({ brazo }) => {
      const a = planos.get(control), m = planos.get(brazo.id), sem = [...m.keys()].filter((s) => a.has(s));
      const claves = general.filter((k) => recorte < 3 || declaradas.includes(k)).concat(declaradas.filter((k) => !general.includes(k) && nombres.includes(k)),
        recorte < 2 ? etiquetas.flatMap((e) => [`estrategias.${e}.ventaja`, `estrategias.${e}.cuotaFinal`]) : []);
      const medidas = {};
      for (const k of new Set(claves)) {
        const x = emparejar(sem.map((s) => a.get(s)[k] ?? NaN), sem.map((s) => m.get(s)[k] ?? NaN));
        medidas[k] = { n: x.n, media: R(x.valor), mediana: R(x.mediana), bajo: R(x.bajo), alto: R(x.alto), p: R(x.p), aFavor: x.aFavor };
      }
      return { brazo: brazo.id, contra: control, n: sem.length, medidas };
    });
    return r;
  };
  let texto = '', recorte = 0;
  for (;; recorte++) {
    texto = JSON.stringify(montar(recorte)) + '\n';
    if (Buffer.byteLength(texto) <= TOPE_RESULTADOS || recorte === 4) break;
  }
  escribirAtomico(salida, texto);
  return { bytes: Buffer.byteLength(texto), faltan, desconocidas, recorte };
}

async function principal() {
  const op = argumentos(process.argv.slice(2), ['experimento', 'semillas', 'anios', 'calentamiento', 'salidas']);
  const ruta = buscarExperimento(op.experimento), def = cargarExperimento(ruta, op), salidas = op.salidas || SALIDAS;
  const s = await agregar(def, { motor: congelarMotor(salidas), destino: join(salidas, def.carpeta), salida: join(dirname(ruta), 'resultados.json') });
  console.log(`resultados.json: ${s.bytes} bytes; faltan ${s.faltan.length} simulaciones${s.desconocidas.length ? `; medidas que no existen: ${s.desconocidas.join(', ')}` : ''}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e.message); process.exitCode = 1; });
