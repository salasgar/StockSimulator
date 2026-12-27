// Cuentas puras de la vista de crashes (probadas en tests/ui/vistas-crashes.test.js).
import { MOTIVOS } from '../../../motor/analisis/explicar.js';

export const TIPOS = { crash: 'Crash', bajista: 'Mercado bajista', correccion: 'Corrección', sector: 'Un sector' };
export const MECANISMOS = [
  { clave: 'contrafactual.congelarTipo', nombre: 'el banco central no toca los tipos', pregunta: '¿Y si el tipo de interés se hubiera quedado quieto?' },
  { clave: 'contrafactual.congelarCredito', nombre: 'el banco no da más préstamos para comprar acciones ni obliga a vender por ellos', pregunta: '¿Y si el banco no diera más préstamos para comprar acciones ni obligara a vender por ellos?' },
  { clave: 'contrafactual.anularStops', nombre: 'nadie usa órdenes de stop', pregunta: '¿Y si nadie vendiera automáticamente al caer un precio (órdenes de stop)?' },
  { clave: 'contrafactual.pararFomo', nombre: 'se para la moda', pregunta: '¿Y si se parara la moda: ni inversores FOMO (miedo a quedarse fuera) ni contagio entre los demás?' },
  { clave: 'contrafactual.sinQuiebras', nombre: 'ninguna empresa quiebra', pregunta: '¿Y si ninguna empresa hubiera quebrado?' },
  // `valor`: lo que se pone (los demás son interruptores). Solo se ofrece si la simulación se está cubriendo en la bolsa.
  { clave: 'derivados.cobertura', valor: 'fuera', nombre: 'el creador de derivados se cubre sin tocar la bolsa', pregunta: '¿Y si la cobertura de los derivados no moviera la bolsa?' },
];

/** Todas las caídas de `detectarCaidas`, con días absolutos y ordenadas por fecha. `tipos`: los que se quieren. */
export function listaCaidas(caidas, desde, tipos = ['crash', 'bajista', 'sector']) {
  const l = [];
  const poner = (tipo, lista) => { if (tipos.includes(tipo)) for (const c of lista) l.push({ ...c, tipo, picoAbs: desde + c.pico, suelo: desde + c.suelo, sueloPos: c.suelo, picoPos: c.pico, id: `${tipo}-${desde + c.pico}` }); };
  poner('crash', caidas.crashes); poner('bajista', caidas.bajistas); poner('correccion', caidas.correcciones);
  for (const s of caidas.sectoriales) if (tipos.includes('sector')) l.push({ ...s, tipo: 'sector', picoAbs: desde + s.pico, suelo: desde + s.suelo, sueloPos: s.suelo, picoPos: s.pico, id: `sector-${s.sector}-${desde + s.pico}` });
  return l.sort((a, b) => a.picoAbs - b.picoAbs || (a.tipo < b.tipo ? -1 : 1));
}

/** Variación de cada empresa (y de cada sector) entre el primer y el último día de `e.empresas[].cierre`. → { mejores, peores, sectores }. */
export function ganadoresPerdedores(empresas, n = 5) {
  const filas = [];
  for (const f of empresas || []) {
    const c = f.cierre;
    if (!c || !c.length || !(c[0] > 0) || !(c[c.length - 1] > 0)) continue;
    filas.push({ id: f.id, simbolo: f.simbolo, nombre: f.nombre, sector: f.sector, cambio: c[c.length - 1] / c[0] - 1 });
  }
  filas.sort((a, b) => b.cambio - a.cambio);
  const porSector = new Map();
  for (const f of filas) { const s = porSector.get(f.sector) || { sector: f.sector, suma: 0, n: 0 }; s.suma += f.cambio; s.n++; porSector.set(f.sector, s); }
  const sectores = [...porSector.values()].map((s) => ({ sector: s.sector, cambio: s.suma / s.n, n: s.n })).sort((a, b) => b.cambio - a.cambio);
  return { total: filas.length, mejores: filas.slice(0, n), peores: filas.slice(-n).reverse(), sectores };
}

/** La cascada de la caída: { nombre, valor } en puntos logarítmicos (suman EXACTAMENTE el total). La última es un resto: lo que no explican las otras tres. No es una medida de lo que hacen los inversores. */
export function cascada(d) {
  const prima = d.prima || 0;
  return [
    { clave: 'beneficios', nombre: 'Lo que ganan las empresas', valor: 100 * d.beneficios, ayuda: 'Las noticias sobre sus beneficios cambian lo que valen.' },
    { clave: 'tipos', nombre: 'El tipo de interés', valor: 100 * d.tipos, ayuda: 'Con el dinero más caro, lo mismo vale menos hoy.' },
    { clave: 'prima', nombre: 'Las noticias generales', valor: 100 * prima, ayuda: 'Vienen puestas de fuera y cambian lo que se le pide a la bolsa a cambio del riesgo (la «prima»): si se le pide más, se paga menos por lo mismo.' },
    { clave: 'animo', nombre: 'Lo que no explican esas tres', valor: 100 * (d.animo - prima), ayuda: 'El resto de la cuenta. Aquí cae lo que hacen los inversores al comprar y vender, pero también las noticias que el precio recoge de más, de menos o a destiempo.' },
  ];
}

/** Quien compra y vende sin ser un inversor con estrategia. */
const GRUPOS = { fondos: 'Los fondos', empresas: 'Las propias empresas', central: 'El banco central', real: 'La economía real' };

/** Ventas del análisis (explicar.js → vendedores) como filas para barras. `familias`: id → nombre. */
export function ventasEnFilas(lista, tipo, familias = {}) {
  return lista.slice(0, 6).map((x) => ({ nombre: tipo === 'motivo' ? MOTIVOS[x.clave] || x.clave : familias[x.clave]?.nombre ?? familias[x.clave] ?? GRUPOS[x.clave] ?? x.clave, parte: x.parte }));
}

/** Lo que el análisis dice con más seguridad de la que tiene: el resto de una cuenta no es una causa, y buscar noticias solo en los días del máximo no dice nada de las que llegan durante la caída. */
const MATICES = [
  ['el resto salió de la propia bolsa', 'el resto no lo explican ni los beneficios, ni los tipos, ni esas noticias'],
  ['la caída salió de la propia bolsa', 'la caída no la explican ni los beneficios, ni los tipos, ni las noticias generales'],
  ['No hubo ninguna noticia fuera de lo normal en los días del máximo.', 'En los días del máximo no destaca ninguna noticia suelta. Las que llegaron después, durante la caída, cuentan en el reparto de más abajo.'],
];

/** Las frases del análisis citan la estrategia por su etiqueta interna («fomo»): aquí se cambia por su nombre. `estrategias`: info.estrategias. */
export function conNombres(frase, estrategias = []) {
  const nombre = new Map(estrategias.map((e) => [e.etiqueta, e.nombre]));
  for (const [a, b] of MATICES) frase = frase.replace(a, b);
  return frase.replace(/quien más vendió, «([^»]+)»/, (todo, g) => (nombre.has(g) ? `la estrategia que más vendió, «${nombre.get(g)}»` : GRUPOS[g] ? `quien más vendió, ${GRUPOS[g].toLowerCase()}` : todo));
}

/** Lo que se cuenta del estado previo: { clave, nombre, formato }. */
export const ESTADO_PREVIO = [
  { clave: 'burbuja', nombre: 'Lo cara que estaba la bolsa', formato: 'exceso', ayuda: 'Sobre su precio normal en esta simulación' },
  { clave: 'per', nombre: 'PER del mercado', formato: 'veces', ayuda: 'Años de beneficios que se pagaban' },
  { clave: 'credito', nombre: 'Dinero prestado para comprar acciones', formato: 'porcentaje', ayuda: 'Sobre lo que valía la bolsa' },
  { clave: 'fomo', nombre: 'Dinero en manos de inversores FOMO', formato: 'porcentaje', ayuda: 'Compran porque otros compran' },
  { clave: 'tipo', nombre: 'Tipo de interés oficial', formato: 'porcentaje', ayuda: '' },
  { clave: 'subidaTipos12m', nombre: 'Subida del tipo en el último año', formato: 'puntos', ayuda: '' },
  { clave: 'subida12m', nombre: 'Lo que había subido la bolsa en el último año', formato: 'variacion', ayuda: '' },
  { clave: 'volatilidad', nombre: 'Cuánto se movía el índice', formato: 'porcentaje', ayuda: 'Volatilidad anual' },
  { clave: 'amplitud', nombre: 'Empresas que subían ese día', formato: 'porcentaje', ayuda: 'Media del último mes' },
  { clave: 'concentracion', nombre: 'Peso de las mayores empresas', formato: 'porcentaje', ayuda: '' },
];

/** Qué mecanismos se pueden probar según los parámetros que conoce la simulación. */
export function mecanismosPosibles(parametros) {
  return MECANISMOS.filter((m) => parametros && m.clave in parametros && (m.valor === undefined || parametros[m.clave] === 'subasta'));
}

/** Días entre los que lanzar el contrafactual de un crash: 126 sesiones antes del pico y hasta 20 después del suelo, sin pasar de hoy. null si no cabe. */
export function ventanaContrafactual(c, hoy) {
  const desdeDia = Math.max(1, c.picoAbs - 126), hastaDia = Math.min(hoy - 1, c.suelo + 21);
  return hastaDia > desdeDia + 20 ? { desdeDia, hastaDia } : null;
}
