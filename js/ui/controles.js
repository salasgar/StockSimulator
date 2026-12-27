// Piezas de interfaz (que las vistas también usan) y la cabecera con sus mandos.
import { fecha, numero, porcentaje, anio, claseCambio, pegarUnidades, SESIONES_ANIO, SESIONES_MES } from './formato.js';

/** h('div', { class: 'x', onclick }, hijos…): crea un elemento. Los textos entran como texto, nunca como HTML. */
export function h(etiqueta, atributos = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (typeof x === 'string' ? pegarUnidades(x) : x)));
  return e;
}
export const boton = (texto, alPulsar, atributos = {}) => h('button', { type: 'button', class: 'boton', onclick: alPulsar, ...atributos }, texto);

/** [{ valor, nombre }] → <select> con su etiqueta accesible. */
export function seleccion(etiqueta, opciones, valor, alCambiar, atributos = {}) {
  return h('select', { class: 'campo', 'aria-label': etiqueta, onchange: (e) => alCambiar(e.target.value), ...atributos },
    opciones.map((o) => h('option', { value: o.valor, selected: String(o.valor) === String(valor) }, o.nombre)));
}

/** Botones de una sola elección. Devuelve el grupo; grupo.poner(valor) lo cambia desde fuera. */
export function segmentado(etiqueta, opciones, valor, alCambiar) {
  const botones = opciones.map((o) => h('button', { type: 'button', 'aria-pressed': String(o.valor === valor), onclick: () => { grupo.poner(o.valor); alCambiar(o.valor); } }, o.nombre));
  const grupo = h('div', { class: 'segmentado', role: 'group', 'aria-label': etiqueta }, botones);
  grupo.poner = (v) => botones.forEach((b, i) => b.setAttribute('aria-pressed', String(opciones[i].valor === v)));
  return grupo;
}

/** Texto de por qué se ha parado la simulación. */
export function textoParada(motivo, estado, estrategias = []) {
  if (!motivo) return '';
  const cuando = fecha(Math.max(0, estado.dia - 1));
  return {
    dia: `Parada al acabar el ${anio(estado.dia - 1)}.`,
    crash: `Parada: hay un crash (el índice ha caído un ${porcentaje(Math.abs(motivo.valor ?? 0.2))} desde su máximo). ${cuando}.`,
    quiebraBanco: `Parada: el Estado ha tenido que rescatar al banco. ${cuando}.`,
    extincion: `Parada: se ha extinguido la estrategia «${estrategias.find((e) => e.etiqueta === motivo.estrategia)?.nombre ?? motivo.estrategia}». ${cuando}.`,
    sinInversores: 'No queda ningún inversor vivo.',
    error: 'La simulación se ha parado por un error.',
  }[motivo.tipo] || '';
}

export const VELOCIDADES = [
  { valor: 1, nombre: '1 día/s' }, { valor: 5, nombre: '1 semana/s' }, { valor: SESIONES_MES, nombre: '1 mes/s' },
  { valor: SESIONES_ANIO, nombre: '1 año/s' }, { valor: 0, nombre: 'Máxima' },
];
const PARADAS = [{ valor: '', nombre: 'No parar' }, { valor: 'dia', nombre: 'Al acabar el año…' }, { valor: 'crash', nombre: 'En el próximo crash' },
  { valor: 'quiebraBanco', nombre: 'Si quiebra el banco' }, { valor: 'extincion', nombre: 'Si se extingue una estrategia' }];

function velocidadReal(d) {
  if (!d) return '';
  return d >= SESIONES_ANIO ? `${numero(d / SESIONES_ANIO, 1)} años/s` : d >= SESIONES_MES ? `${numero(d / SESIONES_MES, 1)} meses/s` : `${numero(d, 0)} días/s`;
}

/**
 * La cabecera fija. acciones: alternar, paso(dias), velocidad(v), semilla(n), reiniciar, parar(tipo, anio), restaurar,
 * panel, archivos, compartir, tema. Devuelve { estado(e, objetivo), titulo(texto, modificado), semilla(n) }.
 */
export function crearCabecera(cont, acciones, { velocidad, tema }) {
  const dato = (nombre) => { const v = h('span', { class: 'dato-valor cifra' }, '—'); return [h('div', { class: 'dato' }, h('span', { class: 'dato-nombre' }, nombre), v), v]; };
  const [dFecha, vFecha] = dato('Fecha'), [dIndice, vIndice] = dato('Índice'), [dTipo, vTipo] = dato('Tipo de interés'), [dVivos, vVivos] = dato('Inversores');
  const experimento = h('span', { class: 'cab-experimento' }), modificado = h('span', { class: 'etiqueta etiqueta-aviso', hidden: true }, 'modificado');
  const restaurar = boton('Restaurar', () => acciones.restaurar(), { class: 'boton boton-suave', hidden: true });
  const real = h('span', { class: 'cab-real cifra' }), barra = h('progress', { class: 'cab-progreso', max: 1, value: 0, 'aria-label': 'Avance de la simulación', hidden: true });
  const marcha = boton('▶', () => acciones.alternar(), { class: 'boton boton-primario mando-marcha', 'aria-label': 'Reproducir', title: 'Reproducir o pausar (barra espaciadora)', id: 'marcha' });
  const semilla = h('input', { class: 'campo campo-corto cifra', inputmode: 'numeric', 'aria-label': 'Semilla', id: 'semilla', onchange: (e) => acciones.semilla(Number(e.target.value)) });
  const anioParar = h('input', { class: 'campo campo-corto cifra', type: 'number', min: 1, max: 200, value: 40, hidden: true, 'aria-label': 'Año en el que parar' });
  const tipoParar = seleccion('Parar en', PARADAS, '', (v) => { anioParar.hidden = v !== 'dia'; acciones.parar(v, Number(anioParar.value)); }, { id: 'parar' });
  anioParar.addEventListener('change', () => acciones.parar(tipoParar.value, Number(anioParar.value)));

  const extra = h('div', { class: 'mandos-extra', id: 'mandos-extra' },
    h('label', { class: 'mando' }, h('span', {}, 'Velocidad'), seleccion('Velocidad', VELOCIDADES, velocidad, (v) => acciones.velocidad(Number(v)), { id: 'velocidad' }), real),
    h('div', { class: 'mando' }, h('span', {}, 'Semilla'), semilla,
      boton('🎲', () => acciones.semilla(1 + Math.floor(Math.random() * 99999)), { title: 'Semilla al azar', 'aria-label': 'Semilla al azar' }),
      boton('Reiniciar', () => acciones.reiniciar(), { id: 'reiniciar' })),
    h('div', { class: 'mando' }, h('span', {}, 'Parar en…'), tipoParar, anioParar));
  const mas = boton('Más', () => { const abierto = extra.classList.toggle('abierto'); mas.setAttribute('aria-expanded', String(abierto)); }, { class: 'boton solo-movil', 'aria-expanded': 'false', 'aria-controls': 'mandos-extra' });

  const bTema = boton('', () => { bTema.pintar(acciones.tema()); }, { id: 'tema' });
  bTema.pintar = (t) => { bTema.textContent = { sistema: '◐', claro: '☀', oscuro: '☾' }[t]; bTema.setAttribute('aria-label', `Tema: ${t}. Cambiar`); bTema.title = `Tema: ${t}`; };
  bTema.pintar(tema);

  cont.append(
    h('div', { class: 'cab-fila' },
      h('div', { class: 'cab-titulo' }, h('h1', {}, h('span', { class: 'solo-ancho' }, 'Simulador de '), 'bolsa'), experimento, modificado, restaurar),
      h('div', { class: 'cab-acciones' },
        boton('Reglas', () => acciones.panel(), { id: 'abrir-panel' }), boton('Archivos', () => acciones.archivos(), { id: 'abrir-archivos' }),
        boton('Enlace', () => acciones.compartir(), { id: 'compartir', title: 'Copiar un enlace a esta pantalla' }), bTema)),
    h('div', { class: 'cab-fila cab-datos' }, dFecha, dIndice, dTipo, dVivos),
    h('div', { class: 'cab-fila mandos' }, marcha,
      boton('+1 día', () => acciones.paso(1), { id: 'paso-dia' }), boton('+1 mes', () => acciones.paso(SESIONES_MES), { id: 'paso-mes' }),
      boton('+1 año', () => acciones.paso(SESIONES_ANIO), { id: 'paso-anio' }), mas, extra),
    barra);

  return {
    estado(e, objetivo) {
      vFecha.textContent = fecha(Math.max(0, e.dia - 1));
      vIndice.replaceChildren(numero(e.indice, 0), ' ', h('span', { class: claseCambio(e.variacionAnual), title: 'Variación en el último año' }, porcentaje(e.variacionAnual, { signo: true })));
      vTipo.textContent = porcentaje(e.tipoInteres, { decimales: 2 });
      vVivos.textContent = numero(e.vivos, 0);
      marcha.textContent = e.enMarcha ? '❚❚' : '▶';
      marcha.setAttribute('aria-label', e.enMarcha ? 'Pausar' : 'Reproducir');
      real.textContent = e.enMarcha ? velocidadReal(e.diasPorSegundo) : '';
      barra.hidden = !(e.enMarcha && objetivo && objetivo.hasta > objetivo.desde);
      if (!barra.hidden) barra.value = (e.dia - objetivo.desde) / (objetivo.hasta - objetivo.desde);
    },
    titulo(texto, cambiado) { experimento.textContent = texto || ''; modificado.hidden = restaurar.hidden = !cambiado; },
    semilla(n) { semilla.value = n; },
    sinParadas() { tipoParar.value = ''; anioParar.hidden = true; },
  };
}

/** Navegación entre vistas: pestañas en pantalla ancha y barra inferior (5 y «Más») en el móvil. */
export function crearNavegacion(cont, vistas, alElegir) {
  const icono = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
  const botones = new Map(), resto = h('div', { class: 'nav-resto' });
  const mas = h('button', { type: 'button', class: 'nav-boton nav-mas', 'aria-expanded': 'false', onclick: () => abrir(!resto.classList.contains('abierto')) }, icono('M5 12h.01M12 12h.01M19 12h.01'), h('span', {}, 'Más'));
  const abrir = (si) => { resto.classList.toggle('abierto', si); mas.setAttribute('aria-expanded', String(si)); };
  vistas.forEach((v, i) => {
    const b = h('button', { type: 'button', class: 'nav-boton', 'data-vista': v.id, onclick: () => { abrir(false); alElegir(v.id); } }, icono(v.icono), h('span', {}, v.nombre));
    botones.set(v.id, b);
    (i < 5 || vistas.length <= 6 ? cont : resto).append(b);
  });
  if (resto.childElementCount) cont.append(mas, resto);
  return {
    marcar(id) {
      for (const [k, b] of botones) if (k === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      mas.classList.toggle('activo', resto.contains(botones.get(id)));
    },
  };
}

/** Aviso flotante que se va solo; también lo lee el lector de pantalla. */
export function avisar(texto, ms = 6000) {
  const zona = document.getElementById('avisos');
  if (!zona || !texto) return;
  const a = h('div', { class: 'aviso-flotante' }, texto);
  zona.append(a);
  while (zona.childElementCount > 3) zona.firstElementChild.remove();
  setTimeout(() => a.remove(), ms);
}

/** <dialog> con título y botón de cerrar; se quita solo al cerrarse. */
export function dialogo(titulo, clase, ...contenido) {
  const d = h('dialog', { class: `dialogo ${clase}`, 'aria-label': titulo },
    h('div', { class: 'dialogo-cabeza' }, h('h2', {}, titulo), boton('✕', () => d.close(), { 'aria-label': 'Cerrar' })), ...contenido);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
  return d;
}

/** Franja de bienvenida: qué se ve y por dónde seguir. acciones: [[texto, fn], …]; la primera «Continuar» va destacada. */
export function bienvenida({ primera, anios: n, inversores = 1000, guardada, alCerrar, acciones }) {
  const caja = h('section', { class: 'banda', id: 'bienvenida', 'data-guardada': guardada ? '1' : null, 'aria-label': 'Para empezar' });
  const cerrar = () => { alCerrar(); caja.remove(); };
  if (primera) caja.append(h('p', {}, `${n} años de una bolsa inventada: los precios salen de lo que compran y venden ${inversores === 1000 ? 'mil' : numero(inversores, 0)} inversores simulados, cada uno con su estrategia. Quien se arruina desaparece; a quien le va muy bien se divide en dos. No sirve para decidir en qué invertir.`));
  caja.append(h('div', { class: 'fila-botones' },
    acciones.map(([texto, fn], i) => boton(texto, () => { cerrar(); fn(); }, { class: guardada && i === 0 ? 'boton boton-primario' : 'boton' })),
    boton('Cerrar', cerrar, { class: 'boton boton-suave' })));
  return caja;
}

/** La barra espaciadora arranca y para, salvo escribiendo o sobre algo que ya la usa. */
export function alPulsarEspacio(alternar) {
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea, button, a, summary, dialog, .gr-zona, [tabindex]')) return;
    e.preventDefault(); alternar();
  });
}
