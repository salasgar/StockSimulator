// El modelo está congelado: mismas reglas y mismos valores de fábrica, misma bolsa, bit a bit. Si esta prueba falla, el comportamiento ha cambiado:
//  · si no querías cambiarlo, hay un error;
//  · si querías, sube VERSION_MODELO en contratos.js, rehaz datos/realismo.json y las tablas de ESPECIFICACION.md, y pon aquí las huellas nuevas
//    (HUELLAS=1 node --test tests/motor/huellas.test.js las escribe). Los experimentos hechos con la versión de antes dejan de valer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, huella, defectos, VERSION_MODELO } from '../../js/motor/motor.js';

const CONGELADO = {
  version: 5,
  valores: '316d5401',     // 29-12-2026: banco.parteDeuda, nuevo; con su valor de fábrica la bolsa es la misma bit a bit (las huellas cambian porque guardan los parámetros)
  casos: [
    { nombre: 'de fábrica, 1000 inversores, 1 año', p: {}, semilla: 1, dias: 252, huella: 'fd2ff39b37858da1' },
    { nombre: 'pequeño, 7 años (con ruinas, nacimientos y crédito)', p: { 'mundo.inversores': 200, 'mundo.casillas': 600 }, semilla: 7, dias: 1764, huella: '9a54ea070deb7313' },
    { nombre: 'sin nada de fuera sobre la prima ni rachas', p: { 'mundo.inversores': 200, 'mundo.casillas': 600, 'economia.prima': 0, 'economia.rachas': 0 }, semilla: 7, dias: 756, huella: '7b0b5fd7c6416590' },
  ],
};
/** FNV-1a de 32 bits de los valores de fábrica, por orden alfabético. */
function resumen(o) {
  let h = 0x811c9dc5;
  for (const c of Object.keys(o).sort().map((k) => `${k}=${JSON.stringify(o[k])}`).join('\n')) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
const correr = ({ p, semilla, dias }) => { const m = crearMundo(p, semilla); for (let d = 0; d < dias; d++) avanzarDia(m); return m; };

if (process.env.HUELLAS) {
  console.log(`version: ${VERSION_MODELO}, valores: '${resumen(defectos())}'`);
  for (const c of CONGELADO.casos) console.log(`${c.nombre}: '${huella(correr(c))}'`);
} else {
  test('la versión y los valores de fábrica son los congelados', () => {
    assert.equal(VERSION_MODELO, CONGELADO.version);
    assert.equal(resumen(defectos()), CONGELADO.valores, 'ha cambiado algún valor de fábrica (o hay un parámetro nuevo)');
  });
  for (const c of CONGELADO.casos) test(`huella: ${c.nombre}`, () => {
    const m = correr(c);
    assert.deepEqual(cuadre(m).errores, []);
    assert.equal(huella(m), c.huella);
  });
}
