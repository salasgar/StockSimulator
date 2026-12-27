// Valores de referencia de cada empresa, en céntimos por la empresa entera, para medir burbujas (doc. 3, 5.1):
//  · V_r: dividendos y recompras futuros esperados, descontados con los tipos de HOY;  · V_n: los mismos, con el tipo neutral.
// SOLO PARA MEDIR: ninguna estrategia ni ctx los ve. Se calculan con las mismas reglas que mueven los beneficios, sin los sorteos.
import { SECTORES, FUND, FUND_N } from '../contratos.js';
import { cuentaEmpresa } from '../libro.js';
import { exp, ln, acotar, competencia, crecimientoNominal, inversion, cuesta, PALANCA, CAJA_NORMAL, ROE_BANCO, VUELTA, VUELTA_R0, CICLO } from './comun.js';

export const PARAMETROS = [
  { clave: 'valor.prima', nombre: 'Prima de riesgo del valor de referencia', ayuda: 'Lo que se suma al tipo largo para descontar los dividendos. Solo afecta a la medida de burbuja, no a los inversores', defecto: 0.0375, min: 0.01, max: 0.1, cambio: 'nada', avanzado: true },
];
const T = 40;                 // años que se siguen uno a uno; después, crecimiento constante
const PLAZO = 10;             // el tipo largo es la media de los tipos esperados a 10 años: después se supone el neutral
const anual = (q) => 1 - (1 - q) * (1 - q) * (1 - q) * (1 - q);
const VUELTA_ANUAL = anual(VUELTA), VUELTA_R0_ANUAL = anual(VUELTA_R0);

export function crearValor(m) { pasoValor(m); }

export function pasoValor(m) {
  const { Vr, Vn } = m.econ, c = preparar(m);
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) { Vr[j] = 0; Vn[j] = 0; continue; }
    valorar(m, j, c);
    Vr[j] = c.vr; Vn[j] = c.vn;
  }
}

/** Lo común a todas las empresas hoy: factores de descuento y competencia esperada de cada sector. */
export function preparar(m) {
  const { macro, p } = m, g = crecimientoNominal(m), S = SECTORES.length;
  const c = m.tmp.valor || (m.tmp.valor = { dr: new Float64Array(T + 1), dn: new Float64Array(T + 1), comp: new Float64Array(S * (T + 1)), y: new Float64Array(T + 1), vr: 0, vn: 0 });
  const neutral = macro.iNeutral + p['central.prima'];
  const rn = Math.max(g + 0.01, neutral + p['valor.prima']);
  c.g = g; c.interes = neutral + p['empresas.margenDeuda'];
  for (let t = 0; t <= T; t++) {
    const plazo = t + 0.5;
    c.dn[t] = exp(-ln(1 + rn) * plazo);
    c.dr[t] = c.dn[t] * exp(-(macro.iL - neutral) * Math.min(plazo, PLAZO));
    c.y[t] = t === 0 ? macro.y : c.y[t - 1] * 0.55;
  }
  c.final = (1 + g) / (rn - g);
  for (let s = 0; s < S; s++) {
    let x = competencia(m, s);
    for (let t = 0; t <= T; t++) {
      c.comp[s * (T + 1) + t] = x;
      x = acotar(x * exp(-p['empresas.competencia'] * (inversion(m, s, SECTORES[s].r0 * x) - g)), 0.4, 1.6);
    }
  }
  return c;
}

/** Deja en c.vr y c.vn el valor de la empresa j. */
export function valorar(m, j, c) {
  const { fund, p } = m, f = j * FUND_N, s = m.sector[j];
  let vr = 0, vn = 0, flujo = 0;
  if (j === m.banco) {                       // gana lo normal sobre su capital y reparte lo que no necesita para crecer
    flujo = Math.max(0, fund[f + FUND.VC]) * (ROE_BANCO - c.g);
    for (let t = 0; t <= T; t++) { vr += flujo * c.dr[t]; vn += flujo * c.dn[t]; if (t < T) flujo *= 1 + c.g; }
    c.vr = vr + flujo * c.dr[T] * c.final; c.vn = vn + flujo * c.dn[T] * c.final;
    return;
  }
  const K0 = fund[f + FUND.K], d = PALANCA[s], neto = 1 - p['empresas.impuesto'], r0 = SECTORES[s].r0;
  let K = K0, fondo = fund[f + FUND.R0], roic = fund[f + FUND.ROIC] + r0 * fund[f + FUND.X] * 0.8;
  for (let t = 0; t <= T; t++) {
    const comp = c.comp[s * (T + 1) + t];
    roic += VUELTA_ANUAL * (fondo * comp - roic);
    fondo += VUELTA_R0_ANUAL * (r0 - fondo);
    const g = t < T ? inversion(m, s, roic) : c.g, bruto = roic + CICLO * m.beta[j] * c.y[t] - d * c.interes;
    flujo = K * (bruto * (bruto > 0 ? neto : 1) - cuesta(g) * (1 - d));
    vr += flujo * c.dr[t]; vn += flujo * c.dn[t];
    K *= 1 + g;
  }
  // la deuda y la caja que se salen de lo normal son del accionista; la responsabilidad es limitada: nunca vale menos que un poco
  const sobra = m.saldo[cuentaEmpresa(m, j)] - CAJA_NORMAL * K0 - (fund[f + FUND.DEUDA] - d * K0), suelo = 0.03 * K0;
  c.vr = Math.max(suelo, vr + flujo * c.dr[T] * c.final + sobra);
  c.vn = Math.max(suelo, vn + flujo * c.dn[T] * c.final + sobra);
}
