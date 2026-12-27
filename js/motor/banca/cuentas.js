// Cuenta de resultados del banco cotizado. Su caja (CTA.BANCO) ES su capital: ganar es que entre dinero y perder, que salga.
// m.banca.beneficio acumula el resultado NETO desde la última publicación (lo lee y lo pone a 0 economia/empresas.js).
import { CTA } from '../contratos.js';

/** Suma un resultado (céntimos, con signo) que ya se ha movido a la caja del banco o desde ella. */
export function apuntar(m, centimos) { m.banca.beneficio += centimos; m.banca.mes += centimos; }

/** Al acabar los riesgos de hoy: foto para saber mañana qué han dejado las subastas, el cierre y las ruinas. */
export function fotografiar(m) {
  const b = m.banca;
  b.cajaAntes = m.saldo[CTA.BANCO];
  b.emitidasAntes = m.banco >= 0 ? m.emitidas[m.banco] : 0;
}

/**
 * Al empezar el día: lo que ha cambiado la caja desde la foto son comisiones, gastos de los fondos, lo que venga del creador y
 * pérdidas por ruinas. Lo que el propio banco ha emitido o amortizado en la subasta es capital, no resultado.
 */
export function cerrarNoche(m) {
  const b = m.banca, j = m.banco;
  const capital = j >= 0 ? (m.emitidas[j] - b.emitidasAntes) * m.precio[j] : 0;
  apuntar(m, m.saldo[CTA.BANCO] - b.cajaAntes - capital);
  b.perdidasAntes = b.perdidas;
}
