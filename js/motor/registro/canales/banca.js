// Tipos, precios, crédito y cuentas del banco y del banco central, a diario. Tipos e inflación, anuales en tanto por uno; dinero, en euros.
import { CTA } from '../../contratos.js';

const MACRO = [['tipo', 'Tipo oficial', '%1', 'i'], ['tipoLargo', 'Tipo a largo plazo', '%1', 'iL'], ['tipoNeutral', 'Tipo neutral', '%1', 'iNeutral'],
  ['tipoDeposito', 'Tipo de los depósitos', '%1', 'iDeposito'], ['inflacion', 'Inflación', '%1', 'pi'], ['brecha', 'Brecha de producción', '%1', 'y'],
  ['precios', 'Nivel de precios', '', 'ipc'], ['pib', 'Producto interior bruto (1 al empezar)', '', 'pib'],
  ['prima', 'Puntos de más que se piden a la bolsa, por las noticias', '%1', 'prima'], ['valorPrima', 'Lo que eso cambia el valor de la bolsa (logaritmo)', '', 'valorPrima'], ['racha', 'Tamaño de las noticias generales (1 = lo normal)', '', 'racha']];
const CUENTAS = [
  ['credito', 'Lo que deben los inversores al banco', '€', (m, h) => h.credito / 100],
  ['efectivo', 'Efectivo de los inversores', '€', (m, h) => h.efectivo / 100],
  ['enDescubierto', 'Inversores en descubierto', '', (m, h) => h.enDescubierto],
  ['embargados', 'Inversores embargados', '', (m, h) => h.embargados],
  ['forzosas', 'Ventas forzosas (margen y embargo)', '€', (m, h) => h.forzosas / 100, 'suma'],
  ['perdidas', 'Pérdidas acumuladas del banco por deudas sin pagar', '€', (m) => m.banca.perdidas / 100],
  ['compraCentral', 'Compras del banco central', '€', (m) => m.banca.qeCompra / 100, 'suma'],
  ['creditoMargen', 'Crédito para comprar acciones', '€', (m) => m.banca.creditoMargen / 100],
  ['prestamos', 'Préstamos del banco a la economía real y a las empresas', '€', (m) => m.banca.prestamos / 100],
  ['depositos', 'Depósitos de los inversores', '€', (m) => m.banca.depositos / 100],
  ['ayudas', 'Dinero público puesto en el banco', '€', (m) => m.banca.rescates / 100],
  ['cajaBanco', 'Capital del banco', '€', (m) => m.saldo[CTA.BANCO] / 100],
  ['cajaCreador', 'Caja del creador de mercado', '€', (m) => m.saldo[CTA.CREADOR] / 100],
  ['carteraCreador', 'Acciones del creador de mercado', '€', (m) => cartera(m, CTA.CREADOR)],
  ['carteraCentral', 'Cartera del banco central', '€', (m) => cartera(m, CTA.CENTRAL)],
  ['nivelVida', 'Nivel de vida L', '€', (m) => m.macro.L / 100],
  ['patrimonioMedio', 'Patrimonio total / población de referencia', '€', (m) => m.macro.Wmedio / 100],
];

export default {
  id: 'banca', cada: 'dia', vacio: 0,
  canales: () => MACRO.concat(CUENTAS).map(([clave, nombre, unidad, , agrega]) => ({ clave, nombre, unidad, agrega: agrega || 'ultimo' })),
  medir(m, fila, hoy) {
    for (let q = 0; q < MACRO.length; q++) fila[q] = m.macro[MACRO[q][3]];
    for (let q = 0; q < CUENTAS.length; q++) fila[MACRO.length + q] = CUENTAS[q][3](m, hoy);
  },
};
function cartera(m, t) {
  let s = 0;
  for (let a = 0, b = t * m.A; a < m.A; a++) if (m.pos[b + a]) s += m.pos[b + a] * m.precio[a];
  return s / 100;
}
