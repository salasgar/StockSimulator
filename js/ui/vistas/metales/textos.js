// Frases y cuentas puras del oro y la plata (las usan la vista «Oro y plata» y la ficha del inversor; probadas en tests/ui/vistas-metales.test.js).
import { numero, euros, porcentaje } from '../../formato.js';

export const eur = (v) => euros(v, { decimales: Math.abs(v) >= 10000 ? 0 : 2 });
export const NOMBRE = { oro: 'oro', plata: 'plata' };

/** La serie en base 100 desde su primer valor positivo. */
export function aBase100(y) {
  let base = NaN;
  for (let i = 0; i < y.length; i++) if (y[i] > 0) { base = y[i]; break; }
  return Array.from(y, (v) => (v > 0 ? 100 * v / base : NaN));
}

/** Los valores de (xFuente, yFuente) en los días de x, el último conocido hasta cada día. */
export function alineada(x, xFuente, yFuente) {
  const r = new Array(x.length).fill(NaN);
  let k = 0;
  for (let i = 0; i < x.length; i++) {
    while (k + 1 < xFuente.length && xFuente[k + 1] <= x[i]) k++;
    if (xFuente.length && xFuente[k] <= x[i]) r[i] = yFuente[k];
  }
  return r;
}

/** La suma de los últimos `n` valores de una serie diaria. */
export const sumaFinal = (y, n) => { let s = 0; for (let i = Math.max(0, y.length - n); i < y.length; i++) if (y[i] === y[i]) s += y[i]; return s; };

/** Lo que cuesta guardar una onza al año, en euros. */
export const custodiaDe = (precio, tasa) => precio * tasa;

/** Cuántas veces vale «el de fuera» el precio de hoy, y la frase que lo explica. */
export function fraseRef(precio, ref) {
  if (!(precio > 0) || !(ref > 0)) return '';
  const dif = precio / ref - 1;
  if (Math.abs(dif) < 0.02) return 'Hoy el precio es casi el de fuera: los inversores de aquí apenas lo mueven.';
  return dif > 0
    ? `Hoy el precio está un ${porcentaje(dif, { decimales: 0 })} por encima del de fuera: los inversores de aquí han comprado más de lo que el resto del mundo habría pagado, y han empujado el precio hacia arriba.`
    : `Hoy el precio está un ${porcentaje(-dif, { decimales: 0 })} por debajo del de fuera: los inversores de aquí han vendido, y han empujado el precio hacia abajo.`;
}

/** El metal de la ficha de un inversor, en una frase. m: { cual, onzas, valor, parte, custodiaMes }. */
export function fraseMetal(m) {
  const onzas = numero(m.onzas, Number.isInteger(m.onzas) ? 0 : 2), parte = Number.isFinite(m.parte) ? `: un ${porcentaje(m.parte, { decimales: m.parte < 0.01 ? 1 : 0 })} de lo suyo` : '';
  const paga = m.custodiaMes > 0 ? `; paga ${eur(m.custodiaMes)} al mes por guardarlas` : '';
  return `Tiene ${onzas} ${m.onzas === 1 ? 'onza' : 'onzas'} de ${NOMBRE[m.cual] ?? m.cual}, ${eur(m.valor)}${parte}${paga}.`;
}

/** Lo que hizo un metal en un crash: rend (−0,2 = −20 %), fuera y dentro (en logaritmo, que se multiplican). */
export function enElCrash(x) {
  if (!x) return null;
  return { rend: x.rend, fuera: Math.exp(x.fuera) - 1, dentro: Math.exp(x.dentro) - 1 };
}

/** «Empezar con oro y plata»: la configuración de esta simulación con los metales encendidos. Las estrategias de metal entran si la composición es la elegida a mano. */
export function conMetales(config, semilla, estrategiasDeMetal = []) {
  const composicion = config.composicion && { ...config.composicion, ...Object.fromEntries(estrategiasDeMetal.filter((id) => !(id in config.composicion)).map((id) => [id, 1])) };
  return { exp: config.exp, brazo: config.brazo, semilla: config.semilla ?? semilla, propios: { ...config.propios, 'metales.activo': true }, composicion };
}
