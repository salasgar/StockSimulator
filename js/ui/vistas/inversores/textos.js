// Los códigos del motor (motivo de una operación, causa de una ruina) en palabras.
export const MOTIVO_TEXTO = Object.freeze({
  SENAL: 'lo manda su estrategia', REBALANCEO: 'volver a los pesos que quiere', GASTO: 'para pagar sus gastos', STOP: 'corta pérdidas',
  MARGEN: 'venta obligada: debe dinero por invertir a crédito o por sus contratos', EMBARGO: 'embargo del banco', MODA: 'se deja llevar por la moda',
  CIERRE: 'liquidación', FONDO: 'del fondo', RECOMPRA: 'recompra', AMPLIACION: 'ampliación de capital', OPV: 'salida a bolsa', CENTRAL: 'banco central', COBERTURA: 'cobertura de derivados',
});
export const CAUSA_TEXTO = Object.freeze({
  gastos: 'no le llegaba para los gastos', descubierto: 'demasiado tiempo en números rojos', margen: 'la deuda por invertir a crédito',
  quiebra: 'la quiebra de una empresa', otra: 'otra causa', '': 'otra causa',
});
