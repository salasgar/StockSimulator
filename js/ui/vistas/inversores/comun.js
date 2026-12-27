// Piezas que comparten las vistas de estrategias, evolución e inversor.
import { h, boton } from '../../controles.js';
import { numero, porcentaje } from '../../formato.js';

export const FAMILIA_NOMBRE = Object.freeze({
  azar: 'Azar', indexada: 'Indexada', valor: 'Valor', crecimiento: 'Crecimiento', tendencia: 'Tendencia',
  contraria: 'Contraria', factores: 'Factores', otras: 'Otras',
});
export const FAMILIA_QUE_ES = Object.freeze({
  azar: 'elige al azar, como un mono tirando dardos',
  indexada: 'compra un poco de todo y no intenta acertar',
  valor: 'busca empresas baratas respecto a lo que ganan o valen',
  crecimiento: 'busca empresas cuyos beneficios crecen mucho',
  tendencia: 'sigue lo que ya está subiendo y suelta lo que baja',
  contraria: 'compra cuando los demás venden',
  factores: 'elige empresas con reglas numéricas fijas (tranquilas, de calidad…)',
  otras: 'reglas que no encajan en las demás',
});

/** { etiqueta: { etiqueta, nombre, familia, color (dentro de su familia), … } }. El color va con la estrategia, no con su puesto. */
export function estrategiasDe(info) {
  const r = {}, cuantas = {};
  for (const e of info.estrategias) {
    const k = cuantas[e.familia] = (cuantas[e.familia] || 0) + 1;
    r[e.etiqueta] = { ...e, color: `--serie-${((k - 1) % 8) + 1}` };
  }
  return r;
}

export const punto = (familia) => h('span', { class: 'punto', style: `background: var(--fam-${familia})`, 'aria-hidden': 'true' });
export const explica = (...texto) => h('p', { class: 'explica' }, ...texto);
export const seccion = (titulo, ...hijos) => h('section', { class: 'tarjeta' }, h('h2', { class: 'vi-titulo' }, titulo), ...hijos);
/** Genes que son una parte (0,2 = 20 %): se leen mejor en tanto por ciento. */
const EN_PARTES = new Set(['banda', 'prisa', 'caida', 'objetivo', 'miedo', 'stop', 'margen', 'umbral', 'defensa', 'payMax', 'gsal', 'cabeza', 'filtro', 'rotacion', 'suelo', 'hundido', 'accion', 'tolerancia', 'busca']);
export const formatoGen = (clave) => (EN_PARTES.has(clave) ? 'porcentaje' : 'numero');
export const valorGen = (clave, v) => (EN_PARTES.has(clave) ? porcentaje(v) : clave === 'apalancamiento' ? `${numero(v, 2)} veces` : numero(v));

/** Una cifra con su unidad y, debajo, qué significa. */
export const cifra = (nombre, valor, ayuda) => h('div', {}, h('dt', {}, nombre), h('dd', {}, valor), ayuda ? h('dd', { class: 'vi-ayuda' }, ayuda) : null);

export function campo(nombre, control) {
  return h('label', { class: 'vi-campo' }, h('span', {}, nombre), control);
}

/** El aviso que acompaña siempre a una clasificación (doc. 3 §3.2). */
export function avisoSuerte(cliente) {
  const hay = (cliente.vistas || []).some((v) => v.id === 'experimentos');
  return h('div', { class: 'vi-aviso', role: 'note' },
    h('p', {}, h('strong', {}, 'Una sola simulación no dice qué estrategia es mejor: la suerte produce ganadores. '),
      'Aunque todas las estrategias fueran igual de buenas, alguna acabaría muy por delante. Compara cada una con el mono (que elige al azar) y, para sacar conclusiones, hacen falta muchas simulaciones con semillas distintas.'),
    hay ? boton('Ver los experimentos (muchas simulaciones)', () => cliente.ir('experimentos'))
      : h('p', { class: 'explica' }, 'La semilla de arriba es el sorteo de esta historia: cámbiala y mira si gana la misma.'));
}

/**
 * Llama a fn() al montar y luego según avance la simulación: en pausa, en cuanto cambia el día; en marcha, como mucho cada `cadaMs`.
 * Nunca dos a la vez. Devuelve una función que la vuelve a llamar ya (al cambiar un mando).
 */
export function alDia(cliente, fn, cadaMs = 4000) {
  let fuera = false, ocupado = false, pendiente = false, dia = -1, hora = 0;
  async function lanzar() {
    if (fuera) return;
    if (ocupado) { pendiente = true; return; }
    ocupado = true; dia = cliente.estado?.dia ?? -1; hora = Date.now();
    try { await fn(() => !fuera); } catch (e) { if (!fuera) console.error(e); }
    ocupado = false;
    if (pendiente) { pendiente = false; lanzar(); }
  }
  cliente.al('estado', (e) => { if (e.dia !== dia && (!e.enMarcha || Date.now() - hora > cadaMs)) lanzar(); });
  cliente.alSalir(() => { fuera = true; });
  lanzar();
  return lanzar;
}
