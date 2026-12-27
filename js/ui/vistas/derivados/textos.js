// Frases y cuentas puras de los derivados (las usan la vista Derivados y la ficha del inversor; probadas en tests/ui/vistas-derivados.test.js).
import { numero, euros, fechaCorta } from '../../formato.js';

export const eur = (v) => euros(v, { decimales: Math.abs(v) >= 10000 ? 0 : 2 });
const cuantas = (v) => numero(v, Number.isInteger(v) ? 0 : 2);
const plural = (n, uno, varios) => `${numero(n, 0)} ${n === 1 ? uno : varios}`;

/** «el fondo índice» o el nombre de la empresa. */
export const nombreDe = (c, nombres = {}) => (c.u === 0 ? 'el fondo índice' : nombres[c.subyacente] ?? c.simbolo);

/**
 * Un contrato de la ficha de un inversor, en una frase. c: { tipo, posicion, precioPactado, tamano, vence, u, simbolo }.
 * posicion > 0: comprado; < 0: vendido.
 */
export function fraseContrato(c, nombres) {
  const n = Math.abs(c.posicion), que = nombreDe(c, nombres), dia = fechaCorta(c.vence);
  if (c.tipo === 'futuro') {
    return c.posicion > 0
      ? `Tiene ${plural(n, 'futuro comprado', 'futuros comprados')} sobre ${que}: gana si sube y pierde si baja, hasta el ${dia}.`
      : `Tiene ${plural(n, 'futuro vendido', 'futuros vendidos')} sobre ${que}: gana si baja y pierde si sube, hasta el ${dia}.`;
  }
  const venta = c.tipo === 'venta', clase = venta ? 'de venta' : 'de compra', lado = venta ? 'por debajo' : 'por encima';
  return c.posicion > 0
    ? `Ha comprado ${plural(n, 'opción', 'opciones')} ${clase} sobre ${que}: cobra si el ${dia} está ${lado} de ${eur(c.precioPactado)}. Si no, pierde lo que pagó.`
    : `Ha vendido ${plural(n, 'opción', 'opciones')} ${clase} sobre ${que}: cobró por adelantado y tendrá que pagar si el ${dia} está ${lado} de ${eur(c.precioPactado)}.`;
}

/** Cuántas participaciones (o acciones) mueven sus contratos. */
export const unidadesDe = (c) => `${cuantas(Math.abs(c.posicion) * c.tamano)} ${c.u === 0 ? 'participaciones' : 'acciones'}`;

/** Lo que cuesta, por participación o acción, y a partir de qué precio se gana al vencer. c: contrato de la lista 'derivados'. */
export function cuentaOpcion(c) {
  const paga = c.compra / c.tamano;
  return { paga, empata: c.tipo === 'venta' ? c.precioPactado - paga : c.precioPactado + paga };
}

/** El ejemplo con los precios de hoy: qué pasa con una opción de venta si la bolsa cae bastante y si no cae. */
export function ejemploSeguro(c, precio) {
  const { paga } = cuentaOpcion(c), malo = precio * 0.8, cobra = Math.max(0, c.precioPactado - malo), gana = cobra - paga;
  return { paga, malo, cobra, gana };
}

/** Volatilidad anual → cuánto es «lo normal» en un mes, en tanto por uno. */
export const enUnMes = (anual) => anual / Math.sqrt(12);
