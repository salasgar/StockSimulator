// Lo que los inversores piden por tener bolsa en vez de dinero seguro (la prima de riesgo) no es siempre lo mismo: sube con las malas noticias de la
// economía, los tipos o la política y vuelve despacio a la normal. Las empresas ganan igual, pero valen menos. En las bolsas reales eso mueve los
// precios tanto o más que los beneficios (Campbell, 1991: entre la mitad y dos tercios de la varianza).
// Es una noticia que viene DE FUERA: aquí no nace de lo que hacen los inversores. Escribe m.macro.{prima, valorPrima, noticiaPrima}.
import { DIAS_ANIO } from '../contratos.js';
import { acotar, ln, exp } from '../mates.js';
import { azarEmpresa, PARA } from './comun.js';

export const PARAMETROS = [
  { clave: 'economia.prima', nombre: 'Noticias sobre la prima de riesgo', ayuda: 'Cuánto cambia en un año, por las noticias generales, lo que se pide a la bolsa por encima del dinero seguro (0 = apagado: siempre lo mismo)', defecto: 0.025, min: 0, max: 0.06, unidad: 'puntos', cambio: 'nada' },
  { clave: 'economia.primaMemoria', nombre: 'Duración de los cambios de la prima', ayuda: 'Años que tarda en deshacerse la mitad de un cambio en lo que se pide a la bolsa', defecto: 4, min: 0.25, max: 20, unidad: 'años', cambio: 'nada', avanzado: true },
];
const TOPE = 0.08, DIVIDENDO = 0.04;

export function crearPrima(m) { Object.assign(m.macro, { prima: 0, valorPrima: 0, noticiaPrima: 0 }); }

/**
 * prima: puntos de más (o de menos) que se piden hoy. valorPrima: lo que eso cambia el valor de la bolsa, en logaritmo: si la prima se deshace a un ritmo k
 * al año, cada punto vale 1 / (k + rentabilidad por dividendo) (Campbell y Shiller, 1988); con 4 años, un 4,7 % por punto. noticiaPrima: lo que ha cambiado hoy.
 */
export function pasoPrima(m) {
  const c = m.macro, p = m.p['economia.prima'];
  if (!(p > 0)) { if (c.prima !== 0 || c.noticiaPrima !== 0) { c.noticiaPrima = -c.valorPrima; c.prima = 0; c.valorPrima = 0; } return; }
  const k = ln(2) / m.p['economia.primaMemoria'], antes = c.valorPrima;
  const r = azarEmpresa(m, -1, PARA.PRIMA);
  c.prima = acotar(c.prima * exp(-k / DIAS_ANIO) + p / Math.sqrt(DIAS_ANIO) * r.student(4), -TOPE, TOPE);
  c.valorPrima = -c.prima / (k + DIVIDENDO);
  c.noticiaPrima = c.valorPrima - antes;
}
