// El mercado de opciones y futuros, a diario. Solo existe si la simulación nació con él. Lo que va «de la bolsa» se divide entre la capitalización de hoy.
import { DER, DIAS_ANIO, IND, IND_N, K, MOTIVO } from '../../contratos.js';
import { INDICE, FASE } from '../../mundo.js';
import { volatilidad, aPlazo } from '../../derivados/cotizacion.js';

const MES = 21, SONRISA = [80, 90, 95, 100, 105, 110], TIPOS = [['Futuros', DER.FUTURO], ['Compra', DER.COMPRA], ['Venta', DER.VENTA]];
const FIJAS = [
  ['miedo', 'Índice del miedo: lo que se espera que se mueva la bolsa', '%1'], ['real21', 'Lo que se ha movido la bolsa en el último mes, llevado a un año', '%1'],
  ['prima', 'Miedo de hace un mes menos lo que la bolsa se ha movido desde entonces', '%1'],
  ...SONRISA.map((k) => [`iv${k}`, `Volatilidad de una opción a un mes con el precio pactado al ${k} %`, '%1']),
  ['coste', 'Lo que el futuro del índice se aparta de su precio justo, al año', '%1'], ['futuro', 'Futuro del índice frente al fondo (0 = lo mismo)', '%1'],
  ...TIPOS.map(([t]) => [`volumen${t}`, `Contratado hoy, sobre la bolsa: ${t.toLowerCase()}`, '%1', 'suma']), ...TIPOS.map(([t]) => [`abiertos${t}`, `Contratos abiertos, sobre la bolsa: ${t.toLowerCase()}`, '%1']),
  ['putcall', 'Opciones de venta contratadas por cada una de compra', ''],
  ['delta', 'Acciones que mueven los contratos de los clientes, sobre la bolsa', '%1'],
  ['gamma', 'Lo que el creador de derivados tiene que comprar si la bolsa sube un 1 %, en volúmenes diarios (en negativo: gana con que se mueva poco, y al cubrirse la empuja)', '%1'],
  ['vega', 'Riesgo de volatilidad de los clientes, en veces el capital del creador de derivados', ''],
  ['capital', 'Capital del creador de derivados, sobre la bolsa', '%1'], ['fondo', 'Fondo de la cámara, sobre la bolsa', '%1'],
  ['coberturaCompra', 'Compras del creador para cubrirse, sobre el volumen del día', '%1'], ['coberturaVenta', 'Ventas del creador para cubrirse, sobre el volumen del día', '%1'],
  ['impagos', 'Impagos acumulados', '€'], ['recortado', 'Ganancias que no se han podido cobrar, acumuladas', '€'], ['puesto', 'Dinero puesto por la economía real menos el devuelto', '€'], ['quiebras', 'Quiebras del creador de derivados', ''],
];

export default {
  id: 'derivados', cada: 'dia', vacio: 0,
  hay: (m) => m.deriv !== undefined,
  canales: (m) => FIJAS.map(([clave, nombre, unidad, agrega]) => ({ clave, nombre, unidad, agrega: agrega || 'ultimo' }))
    .concat(m.plantel.map((e) => ({ clave: `resultado:${e}`, nombre: 'Ganado o perdido con derivados', unidad: '€', agrega: 'ultimo' })), m.plantel.map((e) => ({ clave: `primas:${e}`, nombre: 'Primas pagadas menos cobradas', unidad: '€', agrega: 'ultimo' }))),
  medir(m, fila) {
    fila.fill(0);
    const d = m.deriv, abierto = d.fase === FASE.ABIERTO, cap = m.mercado.capitalizacion, real = m.ind[m.M * IND_N + IND.VOL21] * Math.sqrt(DIAS_ANIO), v = {};
    v.miedo = d.miedo; v.real21 = real; v.prima = d.miedoMes - real;
    const S = m.precio[m.M], T = MES / DIAS_ANIO, F = abierto ? aPlazo(m, INDICE, S, m.dia + MES, MES) : NaN;
    for (const k of SONRISA) v[`iv${k}`] = abierto ? volatilidad(m, INDICE, F, S * k / 100, T) : NaN;
    v.coste = abierto ? d.c[INDICE] : NaN; v.futuro = NaN;
    for (const [t] of TIPOS) { v[`volumen${t}`] = 0; v[`abiertos${t}`] = 0; }
    let delta = 0, gamma = 0, vega = 0;
    for (let c = 0; c < d.u.length; c++) {
      const u = d.u[c];
      if (u < 0) continue;
      const n = d.mult[c] * d.S[u] / cap, t = TIPOS.find((x) => x[1] === d.tipo[c])[0];
      v[`volumen${t}`] += d.vol[c] * n; v[`abiertos${t}`] += (2 * d.largos[c] - d.neto[c]) * n;      // comprados y vendidos: enfrente siempre está la mesa
      delta += d.neto[c] * d.dn[c]; gamma += d.neto[c] * d.gam[c]; vega += d.neto[c] * d.vega[c];
      if (u === INDICE && d.tipo[c] === DER.FUTURO) v.futuro = d.w[c] / (d.mult[c] * S) - 1;
    }
    const { compras, ventas, volumen } = cobertura(m);
    v.putcall = v.volumenCompra > 0 ? v.volumenVenta / v.volumenCompra : NaN;
    v.delta = delta / cap; v.gamma = volumen > 0 ? -gamma / volumen : 0; v.vega = d.capital > 0 ? vega / d.capital : NaN;
    v.capital = d.capital / cap; v.fondo = d.fondo / cap;
    v.coberturaCompra = volumen > 0 ? compras / volumen : 0; v.coberturaVenta = volumen > 0 ? ventas / volumen : 0;
    v.impagos = d.impagos / 100; v.recortado = d.recortado / 100; v.puesto = (d.puesto - d.devuelto) / 100; v.quiebras = d.quiebras;
    let q = 0;
    for (const [clave] of FIJAS) fila[q++] = v[clave];
    for (const x of [d.resultado, d.primas]) for (let e = 0; e < m.plantel.length; e++) fila[q++] = x[e] / 100;
  },
};
/** Lo que la mesa ha comprado y vendido hoy en la bolsa, y lo que se ha negociado en total, en céntimos. */
function cobertura(m) {
  const l = m.libro;
  let compras = 0, ventas = 0, volumen = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) volumen += m.mercado.volumen[j] * m.precio[j];
  for (let o = 0; o < l.n; o++) if (l.motivo[o] === MOTIVO.COBERTURA && l.t[o] >= K) { const x = l.ejec[o] * m.precio[l.a[o]]; if (x > 0) compras += x; else ventas -= x; }
  return { compras, ventas, volumen };
}
