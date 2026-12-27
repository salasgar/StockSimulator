// Lo que los inversores piden por tener bolsa en vez de dinero seguro (la prima de riesgo) no es siempre lo mismo: sube con las malas noticias de la
// economía, los tipos o la política y vuelve despacio a la normal. Las empresas ganan igual, pero valen menos. En las bolsas reales eso mueve los
// precios tanto o más que los beneficios (Campbell, 1991: entre la mitad y dos tercios de la varianza).
// Es una noticia que viene DE FUERA: aquí no nace de lo que hacen los inversores. Escribe m.macro.{prima, valorPrima, noticiaPrima}.
// Y las rachas: hay meses tranquilos y meses en los que pasa de todo. m.macro.racha multiplica el tamaño de las noticias generales de hoy (1, lo normal).
// También viene DE FUERA: con ellas, parte de que los días movidos vengan juntos no lo hace el mercado, sino el mundo.
import { DIAS_ANIO } from '../contratos.js';
import { acotar, ln, exp } from '../mates.js';
import { azarEmpresa, PARA } from './comun.js';

export const PARAMETROS = [
  { clave: 'economia.prima', nombre: 'Noticias sobre la prima de riesgo', ayuda: 'Cuánto cambia en un año, por las noticias generales, lo que se pide a la bolsa por encima del dinero seguro (0 = apagado: siempre lo mismo)', defecto: 0.026, min: 0, max: 0.06, unidad: 'puntos', cambio: 'nada' },
  { clave: 'economia.primaMemoria', nombre: 'Duración de los cambios de la prima', ayuda: 'Años que tarda en deshacerse la mitad de un cambio en lo que se pide a la bolsa', defecto: 6, min: 0.25, max: 20, unidad: 'años', cambio: 'nada', avanzado: true },
  { clave: 'economia.rachas', nombre: 'Rachas de noticias', ayuda: 'Cuánto cambia de unas épocas a otras el tamaño de las noticias generales, sin que cambie su tamaño medio (0 = apagado: siempre igual de grandes)', defecto: 0.5, min: 0, max: 1, cambio: 'nada' },
  { clave: 'economia.rachasMemoria', nombre: 'Duración de una racha', ayuda: 'Sesiones que tarda en pasarse la mitad de una racha', defecto: 50, min: 2, max: 504, unidad: 'sesiones', cambio: 'nada', avanzado: true },
  { clave: 'economia.rachasMalas', nombre: 'Las malas noticias traen más', ayuda: 'Parte de la incertidumbre nueva que viene de las malas noticias sobre la prima (0 = la incertidumbre llega por su cuenta)', defecto: 0.6, min: 0, max: 1, cambio: 'nada', avanzado: true },
];
const TOPE = 0.1, DIVIDENDO = 0.04;

export function crearPrima(m) { Object.assign(m.macro, { prima: 0, valorPrima: 0, noticiaPrima: 0, racha: 1, rachaLn: 0 }); }

/**
 * prima: puntos de más (o de menos) que se piden hoy. valorPrima: lo que eso cambia el valor de la bolsa, en logaritmo: si la prima se deshace a un ritmo k
 * al año, cada punto vale 1 / (k + rentabilidad por dividendo) (Campbell y Shiller, 1988); con 6 años, un 6,4 % por punto. noticiaPrima: lo que ha cambiado hoy.
 */
export function pasoPrima(m) {
  const c = m.macro, p = m.p['economia.prima'];
  if (!(p > 0)) { pasoRacha(m, 0); if (c.prima !== 0 || c.noticiaPrima !== 0) { c.noticiaPrima = -c.valorPrima; c.prima = 0; c.valorPrima = 0; } return; }
  const k = ln(2) / m.p['economia.primaMemoria'], antes = c.valorPrima;
  const mala = azarEmpresa(m, -1, PARA.PRIMA).student(4);
  c.prima = acotar(c.prima * exp(-k / DIAS_ANIO) + p / Math.sqrt(DIAS_ANIO) * c.racha * mala, -TOPE, TOPE);
  c.valorPrima = -c.prima / (k + DIVIDENDO);
  c.noticiaPrima = c.valorPrima - antes;
  pasoRacha(m, mala);
}

/** El tamaño de las noticias de mañana. rachaLn es normal de desviación s y vuelve a 0; exp(rachaLn − s²) deja en 1 la media de los cuadrados. */
function pasoRacha(m, mala) {
  const c = m.macro, s = m.p['economia.rachas'];
  if (!(s > 0)) { c.racha = 1; c.rachaLn = 0; return; }
  const vuelta = exp(-ln(2) / m.p['economia.rachasMemoria']), parte = mala === 0 ? 0 : m.p['economia.rachasMalas'];
  const nueva = parte * mala + Math.sqrt(1 - parte * parte) * azarEmpresa(m, -1, PARA.RACHAS).normal();
  c.rachaLn = acotar(c.rachaLn * vuelta + s * Math.sqrt(1 - vuelta * vuelta) * nueva, -4 * s, 4 * s);
  c.racha = exp(c.rachaLn - s * s);
}
