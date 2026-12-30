// Panel de reglas: se genera solo de PARAMETROS. Lo que vale en caliente se aplica al momento; lo demás espera a reiniciar.
import { PARAMETROS, ESTRATEGIAS, composicionPorDefecto, hayMetales } from '../motor/motor.js';
import { FAMILIAS } from '../motor/contratos.js';
import { numero } from './formato.js';
import { h, boton, seleccion, segmentado, dialogo } from './controles.js';

/** Lo que hay que saber además de la ayuda del motor. */
const NOTAS = { 'evolucion.rescate': 'En la aplicación viene encendido; los experimentos del laboratorio van sin él.' };

export const GRUPOS = {
  mundo: 'El mundo', apalancamiento: 'Apalancamiento', economia: 'La economía', empresas: 'Las empresas', valor: 'Valor de referencia', central: 'Banco central',
  banco: 'Banco y crédito', mercado: 'El mercado', creador: 'Creador de mercado', ejecucion: 'Órdenes', atencion: 'Atención',
  exposicion: 'Cuánto se invierte en bolsa', fondos: 'Fondos', moda: 'La moda', derivados: 'Opciones y futuros', metales: 'Oro y plata', evolucion: 'Selección natural', mutacion: 'Mutaciones',
  contrafactual: '¿Y si…?',
};
/** Lo que se cuenta al abrir un grupo, antes y después de sus reglas. */
const PRESENTACION = { derivados: 'Las opciones y los futuros son tratos sobre lo que hará la bolsa. Ejemplo: el fondo vale 100 €; pagando 2 € compras el derecho a venderlo a 95 € dentro de un mes, y si cae a 80 € cobras 15 €. La explicación completa está en la pestaña «Derivados».', metales: 'Una onza de oro (31,1 gramos) cuesta 1 500 €; no da dividendos ni intereses y guardarla cuesta 1,80 € al año. Se compra por si sube cuando la bolsa baja: a veces pasa y a veces no. Lo que rinde a la larga aquí es un dato de entrada (un 1,3 % real al año), no un resultado. La explicación completa está en la pestaña «Oro y plata».', apalancamiento: 'Invertir con dinero prestado multiplica lo que ganas y lo que pierdes: con 100 € tuyos y 100 € prestados, una caída del 30 % te quita el 60 %.' };
const DESPUES = { apalancamiento: 'Con esos 200 €, una caída del 50 % se lleva todo lo tuyo y, si la bolsa cae más, debes dinero. Si lo tuyo baja demasiado frente a lo que tienes comprado, el banco vende por ti (llamada de margen). Si ni así llega, el agujero lo paga el banco. Los inversores no empiezan a endeudarse por su cuenta hasta que acaban los años de rodaje.' };
/** Lo que hay que saber antes de abrir mucho el crédito. Lo de las burbujas se midió en el experimento 14; con los topes de fábrica no pasa. */
const FABRICA = Object.fromEntries(PARAMETROS.map((q) => [q.clave, q.defecto])), TOPES = ['banco.topeCreditoBolsa', 'banco.topeCreditoCapital'];
export function avisosDeCredito(v) {
  if (v['banco.margen'] === false || !TOPES.some((k) => v[k] > FABRICA[k])) return [];
  const avisos = ['Con los topes del crédito subidos, empieza la simulación con los de fábrica y súbelos después, en marcha. Si están subidos desde el primer día, muchos inversores de la estrategia Apalancado se arruinan a la vez al acabar los años de rodaje, y a menudo hay que rescatar al banco.'];
  if (v['banco.apalancamiento'] > 2) {
    avisos.unshift('Con más de 2 veces y tanto crédito, esta bolsa puede entrar en una burbuja irreal: los precios se multiplican por cientos y nada los frena. Es un fallo del modelo. No dice lo que pasaría en una bolsa de verdad.');
  }
  return avisos;
}
/** Lo que se busca más: sale arriba del todo, sin abrir ningún grupo (y no se repite en el suyo). */
const DESTACADAS = ['derivados.activo', 'metales.activo', 'banco.margen'];
const NOTA_DESTACADAS = 'Encender las opciones y futuros (apostar o asegurarse: pagas 2 € y, si la bolsa cae mucho, cobras 15 €), el oro y la plata (lingotes que se guardan pagando custodia: una onza de oro a 1 500 € cuesta 1,80 € al año guardarla) y elegir quién puede invertir con dinero prestado (con 100 € tuyos y 100 € del banco, una caída del 30 % te quita 60 €).';
export const grupoDe = (q) => q.grupo || q.clave.split('.')[0];
const editable = (q) => q.unidad !== 'trayectoria' && (q.tipo !== 'composicion');
const factor = (q) => (q.unidad === 'puntos' ? 100 : 1);
const sufijo = (q) => ({ puntos: '%', '€': '€', 'años': 'años', sesiones: 'sesiones', veces: 'veces' }[q.unidad] || '');
const sinTildes = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Un valor como se escribe en la casilla: coma decimal, sin separador de miles. */
export const aTexto = (q, v) => (typeof v === 'number' ? String(Number((v * factor(q)).toPrecision(6))).replace('.', ',') : String(v));
/** Lo escrito → valor acotado, o null si no es un número. */
export function deTexto(q, t) {
  let v = Number(String(t).trim().replace(/\s/g, '').replace(',', '.'));
  if (String(t).trim() === '' || !Number.isFinite(v)) return null;
  v /= factor(q);
  if (q.entero) v = Math.round(v);
  return Math.min(q.max ?? Infinity, Math.max(q.min ?? -Infinity, v));
}
/** Deslizador de 0 a 1000 ↔ valor (en logaritmo si el parámetro lo pide). */
export function aDeslizador(q, v) {
  const log = q.escala === 'log' && q.min > 0;
  return Math.round(1000 * (log ? Math.log(v / q.min) / Math.log(q.max / q.min) : (v - q.min) / (q.max - q.min)));
}
export function deDeslizador(q, u) {
  const log = q.escala === 'log' && q.min > 0;
  const v = log ? q.min * (q.max / q.min) ** (u / 1000) : q.min + (q.max - q.min) * (u / 1000);
  return q.entero ? Math.round(v) : Number(v.toPrecision(3));
}

/**
 * valores: parámetros en vigor. composicion: la elegida o null. alCambiar(clave, valor) para lo que vale en caliente;
 * alReiniciar(cambios, composicion) para lo demás.
 */
export function abrirPanel({ valores, composicion, defectos = {}, verRodaje = false, alCambiar, alReiniciar }) {
  // lo que no está en vigor (los derivados.*, si la simulación nació sin ellos) se enseña con su valor de fábrica y espera a reiniciar
  const vivos = { ...Object.fromEntries(PARAMETROS.map((q) => [q.clave, q.defecto])), ...valores }, pendientes = {}, espera = (q) => q.cambio === 'reiniciar' || !(q.clave in valores);
  let rodajeNuevo = verRodaje;
  let compo = composicion ? { ...composicion } : null, compoTocada = false, avanzados = false, texto = '';

  const pie = h('div', { class: 'panel-pie' });
  const pintarPie = () => {
    const n = Object.keys(pendientes).length + (compoTocada ? 1 : 0) + (rodajeNuevo !== verRodaje ? 1 : 0);
    pie.replaceChildren(h('span', {}, n ? `${n} ${n === 1 ? 'cambio espera' : 'cambios esperan'} a reiniciar` : 'Los cambios sin marca se aplican al momento.'),
      n ? boton('Reiniciar con estos cambios', () => { d.close(); alReiniciar({ ...pendientes }, compoTocada ? compo : undefined, rodajeNuevo); }, { class: 'boton boton-primario', id: 'panel-reiniciar' }) : '');
  };

  // junto a las reglas del crédito: cambia al momento, sin volver a dibujar la lista
  const avisoCredito = h('div', { class: 'panel-aviso', role: 'status' });
  const pintarAviso = () => avisoCredito.replaceChildren(...avisosDeCredito({ ...vivos, ...pendientes }).map((t) => h('p', {}, t)));

  function poner(q, v) {
    const actual = espera(q) ? (q.clave in pendientes ? pendientes[q.clave] : vivos[q.clave]) : vivos[q.clave];
    if (v === actual) return;
    if (espera(q)) { if (v === vivos[q.clave]) delete pendientes[q.clave]; else pendientes[q.clave] = v; } else { vivos[q.clave] = v; alCambiar(q.clave, v); }
    pintarPie(); pintarAviso();
  }

  function campo(q0) {
    const q = q0.clave in defectos ? { ...q0, defecto: defectos[q0.clave] } : q0;
    const v = q.clave in pendientes ? pendientes[q.clave] : vivos[q.clave];
    const id = 'p-' + q.clave.replace('.', '-');
    let control, marca = () => {};
    if (q.opciones && q.aLaVista) {
      control = segmentado(q.nombre, q.opciones, v, (x) => { poner(q, x); refrescar(); });
      control.id = id; control.classList.add('panel-opciones');
    } else if (typeof q.defecto === 'boolean' && !q.opciones) {
      control = h('input', { type: 'checkbox', id, checked: !!v, onchange: (e) => { poner(q, e.target.checked); marca(e.target.checked); if (q.clave === 'derivados.activo') refrescar(); } });
    } else if (q.opciones) {
      const ops = q.opciones.map((o) => (typeof o === 'object' ? o : { valor: o, nombre: o }));
      control = seleccion(q.nombre, ops, v, (x) => { const o = ops.find((y) => String(y.valor) === x); poner(q, o.valor); marca(o.valor); refrescar(); }, { id });
    } else if (typeof q.defecto === 'number') {
      const rango = Number.isFinite(q.min) && Number.isFinite(q.max)
        ? h('input', { type: 'range', min: 0, max: 1000, value: aDeslizador(q, v), 'aria-label': q.nombre, oninput: (e) => { casilla.value = aTexto(q, deDeslizador(q, e.target.value)); }, onchange: (e) => { const x = deDeslizador(q, e.target.value); poner(q, x); marca(x); } })
        : null;
      const casilla = h('input', { class: 'campo campo-corto cifra', id, inputmode: 'decimal', value: aTexto(q, v), onchange: (e) => {
        const x = deTexto(q, e.target.value);
        if (x === null) { e.target.value = aTexto(q, vivos[q.clave]); return; }
        e.target.value = aTexto(q, x); if (rango) rango.value = aDeslizador(q, x); poner(q, x); marca(x);
      } });
      control = h('div', { class: 'panel-numero' }, rango, casilla, h('span', { class: 'panel-unidad' }, sufijo(q)));
    } else {
      control = h('input', { class: 'campo', id, value: v ?? '', onchange: (e) => poner(q, e.target.value) });
    }
    const defecto = q.opciones ? (q.opciones.find((o) => (o?.valor ?? o) === q.defecto)?.nombre ?? q.defecto) : typeof q.defecto === 'boolean' ? (q.defecto ? 'sí' : 'no') : `${aTexto(q, q.defecto)} ${sufijo(q)}`.trim();
    const volver = boton(`Por defecto: ${defecto}`, () => { poner(q, q.defecto); refrescar(); }, { class: 'enlace panel-defecto' });
    marca = (x) => { volver.disabled = x === q.defecto; };
    marca(v);
    return h('div', { class: 'panel-campo', 'data-clave': q.clave },
      h('div', { class: 'panel-rotulo' }, h(q.aLaVista ? 'span' : 'label', q.aLaVista ? {} : { for: id }, q.nombre), espera(q) ? h('span', { class: 'etiqueta' }, 'al reiniciar') : ''),
      h('p', { class: 'panel-ayuda' }, [q.ayuda || '', NOTAS[q.clave]].filter(Boolean).join('. ')), control, volver);
  }

  function composicionPorFamilias() {
    const pesos = () => { const v = { ...vivos, ...pendientes }; return compo ?? composicionPorDefecto({ derivados: v['derivados.activo'] === true, pesoDerivados: v['derivados.peso'], metales: hayMetales({ 'metales.oro': true, 'metales.plata': true, ...v }), pesoMetales: v['metales.peso'] ?? 1 }); };
    const filas = ESTRATEGIAS.map((e) => {
      const salida = h('span', { class: 'cifra panel-unidad' }, numero(pesos()[e.id] ?? 0, 0));
      return h('label', { class: 'panel-peso', title: e.descripcion }, h('span', {}, h('i', { class: 'punto', style: `background:var(--fam-${e.familia})`, title: FAMILIAS[e.familia] }), e.nombre),
        h('input', { type: 'range', min: 0, max: 10, step: 1, value: Math.round(pesos()[e.id] ?? 0), oninput: (ev) => {
          compo = { ...pesos(), [e.id]: Number(ev.target.value) }; compoTocada = true; salida.textContent = ev.target.value; pintarPie();
        } }), salida);
    });
    return h('details', { class: 'panel-grupo', id: 'panel-composicion' }, h('summary', {}, 'Composición inicial'),
      h('p', { class: 'panel-ayuda' }, 'Cuántos inversores empiezan con cada estrategia (peso de 0 a 10). Se aplica al reiniciar.'),
      h('div', { class: 'panel-botones' }, boton('Todas iguales', () => { compo = null; compoTocada = true; refrescar(); pintarPie(); }),
        boton('Ninguna', () => { compo = Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, 0])); compo.mono = 1; compoTocada = true; refrescar(); pintarPie(); }, { title: 'Deja solo a los monos' })),
      filas);
  }

  const lista = h('div', { class: 'panel-lista' });
  function refrescar() {
    pintarAviso();
    const abiertos = new Set([...lista.querySelectorAll('details[open]')].map((x) => x.id));
    const busca = sinTildes(texto.trim()), ahora = { ...vivos, ...pendientes };
    const sirven = PARAMETROS.filter((q) => editable(q) && (!q.visible || q.visible(ahora))
      && (busca ? sinTildes(`${q.nombre} ${q.ayuda} ${q.clave} ${GRUPOS[grupoDe(q)]}`).includes(busca) : avanzados || !q.avanzado || (ahora[q.clave] !== (defectos[q.clave] ?? q.defecto))));
    const claves = Object.keys(GRUPOS).concat(sirven.map(grupoDe)).filter((g, i, a) => a.indexOf(g) === i);
    const arriba = busca ? [] : DESTACADAS.map((k) => sirven.find((q) => q.clave === k)).filter(Boolean);
    const destacadas = arriba.length ? h('section', { class: 'panel-grupo panel-destacadas', id: 'panel-destacadas' }, h('h3', {}, 'Derivados, oro y dinero prestado'), h('p', { class: 'panel-ayuda' }, NOTA_DESTACADAS), arriba.map(campo)) : null;
    const grupos = claves.map((g) => {
      const suyos = sirven.filter((q) => grupoDe(q) === g && !arriba.includes(q));
      return suyos.length ? h('details', { class: 'panel-grupo', id: 'grupo-' + g, open: !!busca || abiertos.has('grupo-' + g) }, h('summary', {}, GRUPOS[g] || g), PRESENTACION[g] ? h('p', { class: 'panel-ayuda' }, PRESENTACION[g]) : null, suyos.map(campo), g === 'apalancamiento' ? avisoCredito : null, DESPUES[g] ? h('p', { class: 'panel-ayuda' }, DESPUES[g]) : null) : null;
    });
    const compoEl = busca ? null : composicionPorFamilias();
    if (compoEl) compoEl.open = abiertos.has('panel-composicion');
    lista.replaceChildren(...[destacadas, compoEl, ...grupos].filter(Boolean));
    if (!lista.childElementCount) lista.append(h('p', { class: 'panel-ayuda' }, 'No hay ninguna regla con ese texto.'));
  }

  const d = dialogo('Reglas de la simulación', 'panel',
    h('div', { class: 'panel-arriba' },
      h('input', { class: 'campo', type: 'search', placeholder: 'Buscar una regla…', 'aria-label': 'Buscar una regla', id: 'panel-buscar', oninput: (e) => { texto = e.target.value; refrescar(); } }),
      segmentado('Qué reglas se enseñan', [{ valor: false, nombre: 'Básicas' }, { valor: true, nombre: 'Todas' }], false, (v) => { avanzados = v; refrescar(); })),
    h('label', { class: 'panel-campo panel-rodaje' }, h('div', { class: 'panel-rotulo' }, h('span', {}, 'Enseñar también los años de rodaje'), h('span', { class: 'etiqueta' }, 'al reiniciar')),
      h('p', { class: 'panel-ayuda' }, 'Los primeros años de una bolsa inventada son una agitación de arranque. Por defecto se simulan sin enseñarlos y no cuentan en las gráficas, la clasificación ni los crashes.'),
      h('input', { type: 'checkbox', id: 'panel-rodaje', checked: verRodaje, onchange: (e) => { rodajeNuevo = e.target.checked; pintarPie(); } })),
    lista, pie);
  refrescar();
  pintarPie();
  return d;
}
