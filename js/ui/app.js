// Arranque y pegamento: el cliente del worker, la cabecera, las vistas y la dirección. Contrato de vistas en LEEME.md.
import { VERSION } from '../version.js';
import { SESIONES_ANIO } from './formato.js';
import { crearCliente, crearAmbito } from './cliente.js';
import { leer, anotar, ponerTema, TEMAS, estrecha } from './estado.js';
import { leerRuta, escribirRuta, firmaSimulacion, mensajeCrear, soloConfig, DE_LA_APP } from './rutas.js';
import { h, boton, avisar, textoParada, crearCabecera, crearNavegacion, bienvenida } from './controles.js';
import { abrirPanel } from './panel.js';
import { abrirArchivos, descargar, guardarAqui, leerGuardada } from './archivos.js';

const ANIOS_INICIALES = 40, SEMILLA = 7;
const RAIZ = new URL('../../', import.meta.url);
const principal = document.getElementById('principal');
const vistas = await import('./vistas/INDICE.js').then((m) => m.VISTAS)
  .catch(async (e) => { console.error(e); avisar('Alguna vista no carga; se muestra solo el mercado.'); return [(await import('./vistas/mercado.js')).default]; });
vistas.sort((a, b) => a.orden - b.orden);

const cliente = crearCliente();
let velocidad = leer('velocidad', 21);
let config, experimento = null, vista = null, ambito = null, params = {}, objetivo = null, hayCambios = false, firma = '';

const acciones = {
  alternar() { if (cliente.estado?.enMarcha) cliente.pausa(); else { cliente.ritmo(velocidad); cliente.marcha(); } },
  paso(dias) { objetivo = { desde: cliente.estado?.dia ?? 0, hasta: (cliente.estado?.dia ?? 0) + dias }; return cliente.paso(dias); },
  velocidad(v) { velocidad = v; anotar('velocidad', v); cliente.ritmo(v); },
  semilla(n) { if (Number.isFinite(n) && n >= 0) simular({ ...conReglasActuales(), semilla: Math.floor(n) }); },
  reiniciar: () => simular(conReglasActuales()),
  restaurar: () => simular({ exp: config.exp, brazo: config.brazo, semilla: config.semilla, propios: estrecha() && !config.exp ? { 'mundo.inversores': 500 } : {} }),
  parar(tipo, anio) {
    const dia = tipo === 'dia' && anio > 0 ? anio * SESIONES_ANIO : 0;
    cliente.paradas({ dia, crash: tipo === 'crash', quiebraBanco: tipo === 'quiebraBanco', extincion: tipo === 'extincion' });
    if (dia > (cliente.estado?.dia ?? 0)) { objetivo = { desde: cliente.estado.dia, hasta: dia }; cliente.ritmo(velocidad); cliente.marcha(); }
    else if (dia) avisar('Ese año ya ha pasado.');
  },
  panel: () => abrirPanel({ valores: cliente.info.parametros, composicion: config.composicion, defectos: experimento ? {} : DE_LA_APP, alCambiar: cambiarEnCaliente, alReiniciar: (cambios, compo) => {
    const c = conReglasActuales();
    simular({ ...c, propios: { ...c.propios, ...cambios }, composicion: compo === undefined ? c.composicion : compo });
  } }),
  archivos: () => abrirArchivos({
    async exportar(que, formato) { const x = await cliente.exportar(que, formato); descargar(x.nombre, x.texto, x.tipo + ';charset=utf-8'); },
    async guardar() { const g = await cliente.guardar(); descargar(g.nombre, g.buffer); },
    guardarAqui: () => guardarAqui(cliente, config),
    cargar, continuar,
  }),
  async compartir() {
    const url = new URL(location.href);
    url.hash = escribirRuta({ ...config, propios: { ...config.propios, 'mundo.inversores': cliente.info.parametros['mundo.inversores'] }, dia: cliente.estado?.dia, vista: vista?.id, params });
    try { await navigator.clipboard.writeText(url.href); avisar('Enlace copiado: abre esta misma pantalla.'); } catch { prompt('Copia este enlace:', url.href); }
  },
  tema: () => ponerTema(TEMAS[(TEMAS.indexOf(leer('tema', 'sistema')) + 1) % TEMAS.length]),
};
const cabecera = crearCabecera(document.getElementById('cabecera'), acciones, { velocidad, tema: ponerTema() });
const navegacion = crearNavegacion(document.getElementById('navegacion'), vistas, (id) => ir(id));

const direccion = () => escribirRuta({ ...config, vista: vista?.id, params });
const pintarTitulo = () => cabecera.titulo(experimento ? `${experimento.titulo} · ${config.brazo ?? ''}` : '', hayCambios || Object.keys(config.propios).some((k) => k !== 'mundo.inversores') || !!config.composicion || config.intervenciones.length > 0);

/** Las reglas en vigor, para volver a empezar con ellas: los cambios hechos a mitad pasan a valer desde el día 0. */
function conReglasActuales() {
  const propios = { ...config.propios };
  for (const i of config.intervenciones) Object.assign(propios, i.cambios);
  return { ...config, propios, intervenciones: [] };
}
async function cambiarEnCaliente(clave, valor) {
  const r = await cliente.parametros({ [clave]: valor }).catch((e) => ({ avisos: [e.message], aplicados: [] }));
  for (const a of r.avisos) avisar(a);
  if (!r.aplicados.length) return;
  if (r.dia === 0) config.propios[clave] = valor; else config.intervenciones.push({ dia: r.dia, cambios: { [clave]: valor } });
  hayCambios = true;
  pintarTitulo();
  history.replaceState(null, '', direccion());
}

async function fichaExperimento(id) {
  const pedir = async (ruta) => { const r = await fetch(new URL(ruta, RAIZ)); if (!r.ok) throw new Error(`no está ${ruta}`); return r.json(); };
  const e = (await pedir('experimentos/indice.json')).find((x) => x.id === id || x.carpeta === id || x.carpeta.startsWith(id + '-'));
  if (!e) throw new Error(`no existe el experimento «${id}»`);
  return pedir(`experimentos/${e.carpeta}/experimento.json`);
}

/** Simulación nueva desde el día 0. nueva: { exp, brazo, semilla, propios, composicion, intervenciones }. */
async function simular(nueva, { hastaDia = 0, seguir = false } = {}) {
  try {
    const c = soloConfig({ semilla: config?.semilla ?? SEMILLA, ...nueva });
    const ficha = c.exp ? await fichaExperimento(c.exp) : null;
    desmontar();
    objetivo = null;
    const r = await cliente.crear(mensajeCrear(c, ficha));
    config = { ...c, brazo: r.brazo };
    experimento = ficha;
    listo(r);
    if (hastaDia > 0) acciones.paso(hastaDia); else if (seguir) acciones.alternar();
  } catch (e) { avisar(`No se ha podido crear la simulación: ${e.message}`, 12000); console.error(e); if (cliente.info && !vista) montar(); }
}
/** Tras crear o cargar. */
function listo(r) {
  hayCambios = false;
  firma = firmaSimulacion(config);
  for (const a of r.avisos) avisar(a);
  if (r.version !== VERSION) principal.before(h('div', { class: 'banda banda-aviso', role: 'alert' }, 'Hay una versión nueva de la aplicación. ', boton('Recargar', () => location.reload())));
  cabecera.semilla(r.semilla);
  cabecera.sinParadas();
  cliente.paradas({});
  pintarTitulo();
  montar();
  history.replaceState(null, '', direccion());
}
async function cargar(buffer) {
  desmontar();
  try {
    const r = await cliente.cargar(buffer);
    config = soloConfig({ semilla: r.semilla });
    experimento = objetivo = null;
    listo(r);
  } catch (e) { montar(); throw e; }
}
async function continuar() {
  const g = await leerGuardada();
  if (!g) throw new Error('no hay ninguna simulación guardada en este navegador');
  await cargar(g.buffer);
  if (g.extra) { config = g.extra; firma = firmaSimulacion(config); pintarTitulo(); history.replaceState(null, '', direccion()); }
}

function desmontar() {
  if (!ambito) return;
  try { vista.desmontar(); } catch (e) { console.error(e); }
  ambito = ambito.destruir() ?? null;
  principal.replaceChildren();
}
function montar() {
  desmontar();
  vista = vistas.find((v) => v.id === (vista?.id)) || vistas[0];
  navegacion.marcar(vista.id);
  if (vista.estilos && !document.querySelector(`link[data-vista="${vista.estilos}"]`)) document.head.append(h('link', { rel: 'stylesheet', href: new URL(vista.estilos, RAIZ).href, 'data-vista': vista.estilos }));
  ambito = crearAmbito(cliente, {
    params: { ...params }, vistas: vistas.map(({ id, nombre }) => ({ id, nombre })), ir, avisar,
    fijar(cambios) { Object.assign(params, cambios); history.replaceState(null, '', direccion()); },
    simular, abrirPanel: acciones.panel,
  });
  try { vista.montar(principal, ambito); } catch (e) { console.error(e); principal.append(h('p', { class: 'banda banda-aviso' }, `Esta vista ha fallado: ${e.message}`)); }
}
/** Cambia de vista (queda en el historial del navegador). */
function ir(id, nuevos = {}) {
  if (!vistas.some((v) => v.id === id)) return;
  vista = { ...vistas.find((v) => v.id === id) };
  params = { ...nuevos };
  history.pushState(null, '', direccion());
  montar();
  window.scrollTo(0, 0);
}
function seguirDireccion() {
  const r = leerRuta(location.hash);
  const nueva = { ...r, semilla: r.semilla ?? config.semilla };
  vista = vistas.find((v) => v.id === r.vista) || vistas[0];
  params = r.params;
  if (firmaSimulacion(nueva) !== firma) simular(nueva, { hastaDia: r.dia ?? 0 }); else montar();
}

cliente.al('estado', (e) => {
  cabecera.estado(e, objetivo);
  if (e.enMarcha) { if (objetivo) objetivo.visto = true; } else {
    if (objetivo?.visto) objetivo = null;     // el «parada» de recién creada llega después de pedir el paso
    if (e.motivoParada && e.motivoParada.tipo !== 'objetivo') { avisar(textoParada(e.motivoParada, e)); cabecera.sinParadas(); }
  }
});
cliente.al('sucesos', ({ sucesos }) => { const c = sucesos.findLast((s) => s.tipo === 'crash'); if (c && !objetivo) avisar(`Crash: el índice ha caído un ${Math.round(-c.valor * 100)} % desde su máximo.`); });
cliente.al('error', (e) => { console.error(e.pila || e.mensaje); avisar(`Error: ${e.mensaje}`, 15000); });

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea, button, a, summary, dialog, .gr-zona, [tabindex]')) return;
  e.preventDefault(); acciones.alternar();
});
let pausadaAlOcultar = false;
document.addEventListener('visibilitychange', () => {
  if (!estrecha() || !cliente.info) return;
  if (document.hidden) {
    pausadaAlOcultar = !!cliente.estado?.enMarcha;
    const hasta = objetivo?.hasta;
    cliente.pausa().then(() => { objetivo = hasta ? { desde: cliente.estado.dia, hasta } : null; if (cliente.estado.dia > 0 && !document.getElementById('bienvenida')?.dataset.guardada) return guardarAqui(cliente, config); }).catch(() => {});
  } else if (pausadaAlOcultar) { pausadaAlOcultar = false; if (objetivo) acciones.paso(objetivo.hasta - cliente.estado.dia); else acciones.alternar(); }
});
window.addEventListener('popstate', seguirDireccion);

const ruta = leerRuta(location.hash);
vista = vistas.find((v) => v.id === ruta.vista) || vistas[0];
params = ruta.params;
const propios = { ...ruta.propios };
if (estrecha() && !ruta.exp && ruta.dia === null && !('mundo.inversores' in propios)) propios['mundo.inversores'] = 500;
cliente.ritmo(velocidad);
if (ruta.auto) {
  const guardada = await leerGuardada(), tiene = (id) => vistas.some((v) => v.id === id);
  if (guardada || !leer('visto', false)) principal.before(bienvenida({
    primera: !leer('visto', false), anios: ANIOS_INICIALES, guardada: !!guardada, alCerrar: () => anotar('visto', true),
    acciones: [guardada && ['Continuar donde lo dejé', () => continuar().catch((e) => avisar(e.message))], tiene('crashes') && ['Mirar un crash', () => ir('crashes')],
      tiene('estrategias') && ['¿Quién va ganando?', () => ir('estrategias')], ['Cambiar las reglas', acciones.panel]].filter(Boolean),
  }));
}
await simular({ ...ruta, semilla: ruta.semilla ?? SEMILLA, propios }, { hastaDia: ruta.auto ? (ruta.dia ?? ANIOS_INICIALES * SESIONES_ANIO) : 0 });
document.documentElement.dataset.listo = '1';
