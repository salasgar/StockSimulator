// El análisis del experimento 05, escrito antes de tener resultados.   node experimentos/05-invasion/analizar.mjs
// Lee las salidas de laboratorio/lote.mjs (--sin-agregar: con 91 brazos, el resultados.json del laboratorio no cabe) y escribe resultados.json.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, buscarExperimento, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';
import { efecto, media, R } from '../07-por-que-hay-crashes/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), def = cargarExperimento(buscarExperimento('05'), {}), motor = congelarMotor(SALIDAS), lib = await libreria(motor);
const inf = await importarDe(motor.dir, 'analisis/inferencia.js'), S = def.semillas, celda = new Map(), faltan = [];
for (const b of def.brazos) celda.set(b.id, trabajos(def, b, motor, lib).map((t) => { const x = leerJson(join(SALIDAS, def.carpeta, t.archivo)); if (x && x.huella === t.huella) return x; faltan.push(t.archivo); return null; }));
if (faltan.length) throw new Error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 4).join(', ')}…`);
const ventaja = (x, e) => { const f = x.resumen.estrategias.filas[e]; return f ? f[x.resumen.estrategias.columnas.indexOf('ventaja')] : NaN; };

// Ventaja de la invasora sobre la residente, en puntos al año, semilla a semilla. Una bolsa por residente, con las nueve invasoras y la gemela a la vez.
const P = def.brazos.map((b) => b.id.slice(3)), pares = {}, gemelas = {}, contraGemela = {}, pruebas = [];
const prueba = (v) => { const w = v.filter(Number.isFinite), e = efecto(inf, w); e.p = R(inf.emparejar(w.map(() => 0), w).p); e.invade = e.bajo > 0 ? 'invade' : e.alto < 0 ? 'no invade' : 'no se sabe'; return e; };
for (const res of P) {
  const l = celda.get(`en.${res}`), de = (q, contra = res) => l.map((x) => (ventaja(x, q) - ventaja(x, contra)) * 100);
  gemelas[res] = prueba(de(`${res}#gemela`));
  for (const inv of P) if (inv !== res) { pares[`${inv}.en.${res}`] = prueba(de(inv)); contraGemela[`${inv}.en.${res}`] = prueba(de(inv, `${res}#gemela`)); pruebas.push([`${inv}.en.${res}`, pares[`${inv}.en.${res}`].p]); }
}
const ph = inf.holm(pruebas.map((x) => x[1]));
pruebas.forEach(([id], k) => { pares[id].pHolm = R(ph[k]); pares[id].pasaHolm = ph[k] < 0.05; });
// Por parejas, con las dos direcciones sabidas.
const relaciones = [];
for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
  const a = P[i], b = P[j], ab = pares[`${a}.en.${b}`].invade, ba = pares[`${b}.en.${a}`].invade;
  let r = 'no se sabe';
  if (ab !== 'no se sabe' && ba !== 'no se sabe') r = ab === 'invade' && ba === 'invade' ? 'conviven' : ab === 'invade' ? `${a} domina` : ba === 'invade' ? `${b} domina` : 'gana la primera';
  relaciones.push({ a, b, aEnB: ab, bEnA: ba, relacion: r });
}
const invadeA = Object.fromEntries(P.map((a) => [a, P.filter((b) => b !== a && pares[`${a}.en.${b}`].invade === 'invade')]));
const esInvadidaPor = Object.fromEntries(P.map((b) => [b, P.filter((a) => a !== b && pares[`${a}.en.${b}`].invade === 'invade')]));
const matriz = Object.fromEntries(P.map((a) => [a, Object.fromEntries(P.filter((b) => b !== a).map((b) => [b, pares[`${a}.en.${b}`].media]))]));
const lejos = P.filter((r) => gemelas[r].invade !== 'no se sabe'), montajeBien = lejos.length <= 1;
const control = { gemelas: Object.fromEntries(P.map((r) => [r, { media: gemelas[r].media, bajo: gemelas[r].bajo, alto: gemelas[r].alto }])), gemelasLejosDeCero: lejos };
const cuenta = (t) => relaciones.filter((x) => x.relacion === t || (t === 'domina' && x.relacion.endsWith(' domina'))).length;
const analisis = { control: { ...control, montajeBien }, estrategias: P, matriz, contraGemela: montajeBien ? null : Object.fromEntries(Object.entries(contraGemela).map(([k, e]) => [k, { media: e.media, bajo: e.bajo, alto: e.alto, invade: e.invade }])), invadeA, esInvadidaPor, relaciones,
  recuento: { domina: cuenta('domina'), conviven: cuenta('conviven'), ganaLaPrimera: cuenta('gana la primera'), noSeSabe: cuenta('no se sabe'), invasionesQuePasanHolm: pruebas.filter(([id]) => pares[id].pasaHolm).length } };
const r = { formato: 1, id: def.id, titulo: def.titulo, pregunta: def.pregunta, version: def.version, codigo: motor.codigo, codigoDistinto: false, modelo: lib.VERSION_MODELO, anios: def.anios, calentamiento: def.calentamiento,
  semillas: S, control: 'gemela de la residente', principal: 'ventajaSobreLaResidente', faltan: [], desconocidas: [], recortado: 0, analisis,
  brazos: def.brazos.map((b) => ({ id: b.id, nombre: b.nombre, n: S.length, medidas: Object.fromEntries(P.filter((i) => i !== b.id.slice(3)).map((i) => [i, (({ media, bajo, alto, p, pHolm, valores }) => ({ media, bajo, alto, p, pHolm, valores }))(pares[`${i}.en.${b.id.slice(3)}`])])) })), diferencias: [] };
const texto = JSON.stringify(r) + '\n';
escribirAtomico(join(AQUI, 'resultados.json'), texto);
console.log(`resultados.json: ${Buffer.byteLength(texto)} bytes`);
console.log(JSON.stringify({ control: analisis.control, recuento: analisis.recuento, invadeA, esInvadidaPor, relaciones: relaciones.filter((x) => x.relacion !== 'no se sabe') }, null, 1));
for (const a of P) console.log(a.padEnd(18), P.map((b) => (a === b ? '   ·  ' : String(R(matriz[a][b], 2)).padStart(6))).join(' '));
