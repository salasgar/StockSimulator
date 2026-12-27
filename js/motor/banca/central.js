// TOCÓN (tarea 06): tipo fijo. Escribe en m.macro { i, iL, iNeutral, iDeposito, ultimoMov, diaUltimoMov, diaUltimaSubida, diaUltimaBajada }.
export const PARAMETROS = [];

export function crearCentral(m) {
  Object.assign(m.macro, { i: 0.03, iL: 0.042, iNeutral: 0.03, iDeposito: 0.02 });
  m.banca.qeCompra = 0;     // céntimos que el banco central quiere gastar HOY en el fondo índice (los envía institucional.js)
}
export function pasoCentral(m) { m.banca.qeCompra = 0; }
