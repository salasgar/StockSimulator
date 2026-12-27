// El banco central: decide el tipo oficial (regla de Taylor, tipo fijo o trayectoria impuesta) y las compras de activos (QE).
// Escribe en m.macro { i, iL, iNeutral, iDeposito, noticiaTipo, ultimoMov, diaUltimoMov, diaUltimaSubida, diaUltimaBajada } y m.banca.qeCompra.
// Los tipos son anuales y en tanto por uno: 0,03 = 3 %; un punto = 0,01.
import { DIAS_ANIO, SUCESO } from '../contratos.js';
import { anotarSuceso } from '../libro.js';
import { ventana } from '../mundo.js';
import { acotar } from '../mates.js';
import { cerrarNoche } from './cuentas.js';

export const PARAMETROS = [
  { clave: 'central.modo', nombre: 'Banco central', ayuda: 'Regla de Taylor (reacciona a la inflación y a la economía), tipo fijo o una trayectoria impuesta', defecto: 'taylor',
    opciones: [{ valor: 'taylor', nombre: 'Regla de Taylor' }, { valor: 'fijo', nombre: 'Tipo fijo' }, { valor: 'trayectoria', nombre: 'Trayectoria impuesta' }], cambio: 'nada' },
  { clave: 'central.sesgo', nombre: 'Sesgo', ayuda: 'Puntos que se desvía de la regla de Taylor: negativo = dinero barato', defecto: 0, min: -0.05, max: 0.05, unidad: 'puntos', cambio: 'nada' },
  { clave: 'central.faseSesgo', nombre: 'Duración de las fases de sesgo', ayuda: 'Años con sesgo que siguen a otros tantos sin él. 0 = siempre con sesgo', defecto: 0, min: 0, max: 30, unidad: 'años', cambio: 'nada', avanzado: true },
  { clave: 'central.rescate', nombre: 'Rescate de la bolsa', ayuda: 'Puntos que baja el tipo por cada 10 % que ha caído la bolsa en 6 meses (si ha caído al menos un 10 %)', defecto: 0, min: 0, max: 0.03, unidad: 'puntos', cambio: 'nada' },
  { clave: 'central.viento', nombre: 'Contra el viento', ayuda: 'Puntos que sube el tipo por cada 10 % que la bolsa sube en un año por encima del primer 10 %', defecto: 0, min: 0, max: 0.02, unidad: 'puntos', cambio: 'nada' },
  { clave: 'central.tipoFijo', nombre: 'Tipo fijo', ayuda: 'Tipo oficial cuando el banco central no reacciona', defecto: 0.03, min: 0, max: 0.2, cambio: 'nada', visible: (p) => p['central.modo'] === 'fijo' },
  { clave: 'central.trayectoria', nombre: 'Trayectoria del tipo', ayuda: 'Lista de [sesión, tipo]: cada tipo vale desde su sesión hasta la siguiente. Antes de la primera manda la regla de Taylor', tipo: 'trayectoria', defecto: null, cambio: 'nada', avanzado: true, visible: (p) => p['central.modo'] === 'trayectoria' },
  { clave: 'central.noticias', nombre: 'Los tipos son noticia', ayuda: 'Cuánto recoge la bolsa el mismo día un cambio de tipos con el que nadie contaba (1 = lo que cambia el valor de unos beneficios descontados con el nuevo tipo largo; 0 = nada: cada inversor lo nota cuando le toca revisar su cartera)', defecto: 1, min: 0, max: 2, cambio: 'nada', avanzado: true },
  { clave: 'central.neutralReal', nombre: 'Tipo real neutral', ayuda: 'Tipo, descontada la inflación, que ni frena ni acelera la economía', defecto: 0.01, min: -0.01, max: 0.04, cambio: 'nada', avanzado: true },
  { clave: 'central.objetivo', nombre: 'Objetivo de inflación', ayuda: 'Inflación anual que persigue', defecto: 0.02, min: 0, max: 0.1, cambio: 'nada', avanzado: true },
  { clave: 'central.prima', nombre: 'Prima de plazo', ayuda: 'Lo que el tipo largo paga de más sobre los tipos cortos esperados', defecto: 0.012, min: 0, max: 0.04, cambio: 'nada', avanzado: true },
  { clave: 'central.qe', nombre: 'Compra de deuda (QE)', ayuda: 'Parte de la deuda pública que compra al año mientras el tipo está en 0: baja el tipo largo', defecto: 0, min: 0, max: 0.3, cambio: 'nada' },
  { clave: 'central.qeAcciones', nombre: 'Compra de acciones (QE)', ayuda: 'Parte de la bolsa que compra al año, con el fondo índice, mientras el tipo está en 0', defecto: 0, min: 0, max: 0.05, cambio: 'nada' },
  // Contrafactuales: se encienden al restaurar una instantánea. Cada módulo lee el suyo; apagados no hacen nada.
  { clave: 'contrafactual.congelarTipo', nombre: '¿Y si los tipos no se hubieran movido?', ayuda: 'El tipo oficial y el largo se quedan como están', defecto: false, cambio: 'nada', avanzado: true },
  { clave: 'contrafactual.congelarCredito', nombre: '¿Y si no hubiera crédito para comprar?', ayuda: 'Ni préstamos nuevos ni ventas forzosas por margen: la deuda que hay se queda', defecto: false, cambio: 'nada', avanzado: true },
  { clave: 'contrafactual.anularStops', nombre: '¿Y si nadie tuviera stops?', ayuda: 'Las ventas automáticas por caída no se envían', defecto: false, cambio: 'nada', avanzado: true },
  { clave: 'contrafactual.pararFomo', nombre: '¿Y si no hubiera FOMO?', ayuda: 'Quien compra por miedo a perdérselo deja de operar y se queda con lo que tiene; la moda se detiene', defecto: false, cambio: 'nada', avanzado: true },
  { clave: 'contrafactual.sinQuiebras', nombre: '¿Y si no quebrara ninguna empresa?', ayuda: 'La empresa que iba a quebrar sigue, con el resultado que se esperaba', defecto: false, cambio: 'nada', avanzado: true },
];

/** Sesiones entre dos reuniones (unas 8 al año) y movimiento mínimo del tipo. */
const REUNION = 31;
const paso = (x) => Math.round(x * 400) / 400;      // múltiplos de 0,25 puntos
const SEIS_MESES = 126;
/** Parte de un cambio duradero del tipo oficial que pasa al largo, y años de beneficios que se descuentan con él: un punto por sorpresa cambia un 5 % lo que vale la bolsa. */
const PASA = 0.5, PLAZO_LARGO = 10;

export function crearCentral(m) {
  const { macro, p } = m, neutral = p['central.neutralReal'] + p['central.objetivo'];
  const i = p['central.modo'] === 'fijo' ? p['central.tipoFijo'] : impuesto(m) ?? neutral;
  macro.i = i; macro.iNeutral = neutral; macro.iL = largoDeseado(p, i, neutral, 0);
  ponerDeposito(m);
  // suave: tipo que pide la regla, sin redondear; rescate: puntos bajados ahora por la bolsa; qeDeuda: parte de la deuda comprada
  // decidido: puntos que el banco central se aparta hoy de lo que pide su regla por la inflación y la actividad
  m.banca.central = { suave: i, rescate: 0, qeDeuda: 0, decidido: 0 };
  m.banca.central.decidido = decidido(m);
  macro.noticiaTipo = 0;
  m.banca.qeCompra = 0;     // céntimos que el banco central quiere gastar HOY en el fondo índice (los envía institucional.js)
}

export function pasoCentral(m) {
  cerrarNoche(m);           // cuentas del banco cotizado desde los riesgos de ayer
  const { macro, p } = m, c = m.banca.central;
  macro.iNeutral = p['central.neutralReal'] + p['central.objetivo'];
  macro.noticiaTipo = 0;
  if (!p['contrafactual.congelarTipo']) {
    if (p['central.modo'] === 'fijo') { imponer(m, p['central.tipoFijo']); } else {
      const t = impuesto(m);
      if (t !== null) imponer(m, t); else reunion(m);
    }
    sorpresa(m);
    macro.iL += 0.02 * (largoDeseado(p, macro.i, macro.iNeutral, c.qeDeuda) - macro.iL);
  }
  ponerDeposito(m);
  const enCero = macro.i <= 0;
  if (enCero) c.qeDeuda += p['central.qe'] / DIAS_ANIO; else if (c.qeDeuda > 0) c.qeDeuda *= 1 - 0.1 / DIAS_ANIO;   // vence un 10 % al año
  m.banca.qeCompra = enCero && p['central.qeAcciones'] > 0 ? Math.floor(p['central.qeAcciones'] * m.mercado.capitalizacion / DIAS_ANIO) : 0;
}

/** Tipo largo al que se tiende: media del corto y del neutral, más la prima de plazo, menos 0,05 puntos por cada 1 % de deuda comprada. */
function largoDeseado(p, i, neutral, qeDeuda) { return PASA * i + (1 - PASA) * neutral + p['central.prima'] - 0.05 * qeDeuda; }

/**
 * Lo que el banco central decide por su cuenta: el tipo que impone (frente al neutral) o, con la regla de Taylor, su sesgo y su rescate. Lo que la regla pide por
 * la inflación y la actividad no es sorpresa: cualquiera puede calcularlo, y va llegando poco a poco. «Contra el viento» tampoco cuenta: es parte de la regla.
 */
function decidido(m) {
  const { macro, p } = m, modo = p['central.modo'];
  if (modo === 'fijo' || (modo === 'trayectoria' && impuesto(m) !== null)) return macro.i - macro.iNeutral;
  return sesgoDeHoy(m) - Math.min(m.banca.central.rescate, Math.max(0, m.banca.central.suave));      // no hay tipos por debajo de cero
}
/** Un cambio con el que nadie contaba: el tipo largo lo recoge hoy, y la bolsa también (noticiaTipo, en logaritmo; lo que hacen con ella los inversores, en mercado/). */
function sorpresa(m) {
  const { macro, p } = m, c = m.banca.central, ahora = decidido(m), cambio = ahora - c.decidido;
  c.decidido = ahora;
  if (cambio === 0) return;
  macro.iL += PASA * cambio;
  macro.noticiaTipo = -p['central.noticias'] * PLAZO_LARGO * PASA * cambio;
}

/** Lo que cobran los depósitos: el 80 % del tipo oficial menos 0,2 puntos. */
function ponerDeposito(m) { m.macro.iDeposito = Math.max(0, 0.8 * m.macro.i - 0.002); }

/** Tipo de la trayectoria impuesta que toca hoy; null si no hay o no ha empezado. */
function impuesto(m) {
  if (m.p['central.modo'] !== 'trayectoria') return null;
  const t = leerTrayectoria(m);
  let v = null;
  for (let k = 0; k < t.length && t[k][0] <= m.dia; k++) v = t[k][1];
  return v;
}
function leerTrayectoria(m) {
  const bruto = m.p['central.trayectoria'], cache = m.tmp.trayectoria;
  if (cache && cache.bruto === bruto) return cache.lista;
  const lista = typeof bruto === 'string' ? JSON.parse(bruto) : bruto || [];
  let antes = -Infinity;
  for (const x of lista) {
    if (!Array.isArray(x) || !(x[0] > antes) || !(x[1] >= 0 && x[1] <= 1)) throw new Error('central.trayectoria: se espera [[sesión, tipo], …] con las sesiones en orden y los tipos en tanto por uno');
    antes = x[0];
  }
  m.tmp.trayectoria = { bruto, lista };
  return lista;
}
function imponer(m, tipo) {
  const c = m.banca.central;
  c.suave = tipo; c.rescate = 0;
  fijarTipo(m, tipo);
}

/** Tipo que pide la regla de Taylor con el sesgo y el «contra el viento». */
function taylor(m) {
  const { macro, p } = m, obj = p['central.objetivo'], viento = p['central.viento'];
  let i = p['central.neutralReal'] + macro.pi + 0.5 * (macro.pi - obj) + 0.5 * macro.y + sesgoDeHoy(m);
  if (viento > 0) {
    const v = ventana(m, m.M, DIAS_ANIO), subida = m.precio[m.M] / v[0] - 1;
    if (subida > 0.1) i += viento * (subida - 0.1) / 0.1;
  }
  return i;
}
/** El sesgo que toca hoy, con sus fases. */
function sesgoDeHoy(m) {
  const fase = m.p['central.faseSesgo'];
  return !(fase > 0) || Math.floor(m.dia / (fase * DIAS_ANIO)) % 2 === 1 ? m.p['central.sesgo'] : 0;
}
/** Puntos que hay que bajar por la caída de la bolsa desde su máximo de 6 meses. Menos de un 10 % no cuenta. */
function rescateDeHoy(m) {
  const por10 = m.p['central.rescate'];
  if (!(por10 > 0)) return 0;
  const v = ventana(m, m.M, SEIS_MESES), hoy = m.precio[m.M];
  let max = hoy;
  for (let k = 0; k < v.length; k++) if (v[k] > max) max = v[k];
  const caida = 1 - hoy / max;
  return caida >= 0.1 ? por10 * caida / 0.1 : 0;
}

function reunion(m) {
  const c = m.banca.central, toca = m.dia % REUNION === REUNION - 1, r = rescateDeHoy(m);
  const urgente = r >= c.rescate + 0.005;           // reunión extraordinaria: la bolsa se hunde
  if (!toca && !urgente) return;
  if (toca) c.suave = acotar(c.suave + 0.25 * (taylor(m) - c.suave), 0, 1);
  c.rescate = Math.max(r, c.rescate - 0.0025);      // la ayuda se retira despacio
  fijarTipo(m, paso(Math.max(0, c.suave - c.rescate)));
}

function fijarTipo(m, nuevo) {
  const { macro } = m, mov = nuevo - macro.i;
  if (mov === 0) return;
  macro.i = nuevo;
  macro.ultimoMov = mov; macro.diaUltimoMov = m.dia;
  if (mov > 0) macro.diaUltimaSubida = m.dia; else macro.diaUltimaBajada = m.dia;
  anotarSuceso(m, SUCESO.TIPOS, { valor: nuevo, cambio: mov });
}
