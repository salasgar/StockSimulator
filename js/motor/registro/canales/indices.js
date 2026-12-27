// El mercado en su conjunto, a diario. Índices: puntos, 1000 al empezar. Dinero: euros.
import { SECTORES, IND, IND_N } from '../../contratos.js';

const FIJOS = [
  ['global', 'Índice global', 'puntos', 'ultimo'], ['total', 'Índice global con dividendos', 'puntos', 'ultimo'], ['equi', 'Índice equiponderado', 'puntos', 'ultimo'],
  ['capitalizacion', 'Capitalización', '€', 'ultimo'], ['volumen', 'Volumen negociado', '€', 'suma'], ['empresas', 'Empresas cotizadas', '', 'ultimo'],
  ['per', 'PER del mercado', 'veces', 'ultimo'], ['per10', 'PER a 10 años del mercado', 'veces', 'ultimo'], ['dividendo', 'Rentabilidad por dividendo', '%1', 'ultimo'],
  ['amplitud', 'Empresas que suben', '%1', 'media'], ['sobreMedia', 'Empresas por encima de su media de 200 sesiones', '%1', 'ultimo'],
  ['volatilidad', 'Volatilidad anual (21 sesiones)', '%1', 'ultimo'], ['concentracion', 'Peso de las 5 mayores', '%1', 'ultimo'],
  ['valorR', 'Valor de referencia con los tipos de hoy', '€', 'ultimo'], ['valorN', 'Valor de referencia con el tipo neutral', '€', 'ultimo'],
];
const N0 = FIJOS.length;
const DIAS = Math.sqrt(252);

export default {
  id: 'indices', cada: 'dia', vacio: NaN,
  canales: () => FIJOS.map(([clave, nombre, unidad, agrega]) => ({ clave, nombre, unidad, agrega }))
    .concat(SECTORES.map((s) => ({ clave: `sector:${s.id}`, nombre: s.nombre, unidad: 'puntos', agrega: 'ultimo' }))),
  medir(m, fila, hoy) {
    const { M, precio, emitidas, viva, ind, mercado: k, econ } = m;
    let cap = 0, vol = 0, vivas = 0, e = 0, e10 = 0, d = 0, suben = 0, sobre = 0, vr = 0, vn = 0;
    const cinco = hoy.cinco.fill(0);
    for (let j = 0; j < M; j++) {
      if (!viva[j]) continue;
      const p = precio[j], n = emitidas[j], b = j * IND_N, c = p * n;
      vivas++; cap += c; vol += k.volumen[j] * p;
      const x = ind[b + IND.BPA], y = ind[b + IND.BPA10], z = ind[b + IND.DPA];
      if (x === x) e += x * n;
      if (y === y) e10 += y * n;
      if (z === z) d += z * n;
      if (p > hoy.cierreAntes[j]) suben++;
      if (p > ind[b + IND.MM200]) sobre++;
      vr += econ.Vr[j]; vn += econ.Vn[j];
      if (c > cinco[4]) { let q = 4; while (q > 0 && cinco[q - 1] < c) { cinco[q] = cinco[q - 1]; q--; } cinco[q] = c; }
    }
    fila[0] = k.indGlobal; fila[1] = k.indTotal; fila[2] = k.indEqui;
    fila[3] = cap / 100; fila[4] = vol / 100; fila[5] = vivas;
    fila[6] = e > 0 ? cap / e : Infinity; fila[7] = e10 > 0 ? cap / e10 : Infinity; fila[8] = d / cap;
    fila[9] = suben / vivas; fila[10] = sobre / vivas; fila[11] = ind[M * IND_N + IND.VOL21] * DIAS;
    fila[12] = (cinco[0] + cinco[1] + cinco[2] + cinco[3] + cinco[4]) / cap;
    fila[13] = vr / 100; fila[14] = vn / 100;
    for (let s = 0; s < SECTORES.length; s++) fila[N0 + s] = k.indSector[s];
  },
};
