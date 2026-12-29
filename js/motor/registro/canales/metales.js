// El oro y la plata, a diario (también en el modo 'resumen'). Solo existe si la simulación nació con algún metal. Se pide como 'oro:precio', 'plata:ref'…
// `ref` es lo que valdría el metal si los inversores de esta bolsa no tuvieran ninguno: ningún inversor lo ve (como V_r de las empresas). Quién tiene metal
// por estrategia sale del canal 'accionariado', que recorre todos los activos.
import { K, CTA } from '../../contratos.js';
import { exp } from '../../mates.js';
import { nInversores } from '../../mundo.js';
import { idMetal, tipoRealEsperado } from '../../metales/metales.js';

const CAMPOS = [
  ['precio', 'Precio de una onza', '€'], ['ref', 'Precio de fuera: el que tendría si los inversores de esta bolsa no tuvieran ninguna', '€'],
  ['volumen', 'Onzas negociadas', '', 'suma'], ['inversores', 'Onzas de los inversores', ''],
  ['parte', 'Parte de lo de los inversores que tienen en este metal', '%1'], ['deFuera', 'Parte del metal que tiene el resto del mundo', '%1'],
  ['fuera', 'Onzas que vende el resto del mundo (en negativo, que compra)', '', 'suma'],
  ['minado', 'Onzas que salen de las minas', '', 'suma'], ['consumido', 'Onzas que se llevan la joyería y la industria', '', 'suma'],
  ['custodia', 'Lo que pagan los inversores por guardarlo', '€', 'suma'],
  ['profundidad', 'Lo que vale el metal que quiere tener fuera, al precio de fuera, sobre lo que vale la bolsa', ''],
];
const COMUNES = [['relacion', 'Relación oro/plata: onzas de plata que valen lo que una de oro', ''], ['tipoReal', 'Tipo de interés real que se espera', '%1']];

export default {
  id: 'metales', cada: 'dia', vacio: 0,
  hay: (m) => m.metal !== undefined,
  canales: (m) => Array.from(m.metal.cual, (c, g) => CAMPOS.map(([clave, nombre, unidad, agrega]) => ({ clave: `${idMetal(m, g)}:${clave}`, nombre, unidad, agrega: agrega || 'ultimo' }))).flat()
    .concat(COMUNES.map(([clave, nombre, unidad]) => ({ clave, nombre, unidad, agrega: 'ultimo' }))),
  medir(m, fila) {
    const mt = m.metal, { A, pos, precio } = m, n = nInversores(m), cap = m.mercado.capitalizacion;
    let w = 0;
    for (let i = 0; i < n; i++) if (m.vivo[i]) w += m.patr[i];
    let q = 0;
    for (let g = 0; g < mt.G; g++) {
      const a = mt.a[g], de = pos[CTA.REAL * A + a], ref = exp(mt.ref[g]);
      let suyas = 0;
      for (let i = 0; i < n; i++) if (m.vivo[i]) suyas += pos[(K + i) * A + a];
      fila[q++] = precio[a] / 100; fila[q++] = ref / 100; fila[q++] = m.mercado.volumen[a]; fila[q++] = suyas;
      fila[q++] = w > 0 ? suyas * precio[a] / w : 0; fila[q++] = m.emitidas[a] > 0 ? de / m.emitidas[a] : 0; fila[q++] = mt.hoy.fuera[g];
      fila[q++] = mt.hoy.minado[g]; fila[q++] = mt.hoy.consumido[g]; fila[q++] = mt.hoy.custodia[g] / 100;
      fila[q++] = cap > 0 ? mt.H[g] * ref / cap : NaN;
    }
    const oro = mt.cual.indexOf(0), plata = mt.cual.indexOf(1);
    fila[q++] = oro >= 0 && plata >= 0 ? precio[mt.a[oro]] / precio[mt.a[plata]] : NaN;
    fila[q++] = tipoRealEsperado(m.p, m.macro.pi, m.macro.y);
  },
};
