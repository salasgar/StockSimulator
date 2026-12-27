// Arranque y pegamento: el cliente del worker, la cabecera, las vistas y la dirección. Contrato de vistas en LEEME.md.
import { VERSION } from '../version.js';
import { SESIONES_ANIO } from './formato.js';
import { crearCliente, crearAmbito } from './cliente.js';
import { leer, anotar, ponerTema, TEMAS, estrecha } from './estado.js';
import { leerRuta, escribirRuta, firmaSimulacion, mensajeCrear, soloConfig, configDeCargada, desdeElPrincipio, DE_LA_APP } from './rutas.js';
import { crearHistorial } from './historial.js';
import { h, boton, avisar, textoParada, crearCabecera, crearNavegacion, bienvenida, alPulsarEspacio } from './controles.js';
import { abrirPanel } from './panel.js';
import { fichaExperimento } from './experimento.js';
import { rodar, avisoRodaje, alOcultarPausar } from './rodaje.js';
import { abrirArchivos, descargar, guardarAqui, leerGuardada } from './archivos.js';

const ANIOS_INICIALES = 40, SEMILLA = 7;
const RAIZ = new URL('../../', import.meta.url);
const principal = document.getElementById('principal');
const vistas = await import('./vistas/INDICE.js').then((m) => m.VISTAS)
  .catch(async (e) => { console.error(e); avisar('Alguna vista no carga; se muestra solo el mercado.'); return [(await import('./vistas/mercado.js')).default]; });
vistas.sort((a, b) => a.orden - b.orden);

const cliente = crearCliente();
let velocidad = leer('velocidad', 21);
let config, experimento = null, vista = null, ambito = null, params = {}, objetivo = null, hayCambios = false, firma = '', rodando = false, generacion = 0;

const acciones = {
  alternar() { if (rodando) return; if (cliente.estado?.enMarcha) cliente.pausa(); else { cliente.ritmo(velocidad); cliente.marcha(); } },
  paso(dias) { if (rodando) return; objetivo = { desde: cliente.estado?.dia ?? 0, hasta: (cliente.estado?.dia ?? 0) + dias }; return cliente.paso(dias); },
  velocidad(v) { velocidad = v; anotar('velocidad', v); cliente.ritmo(v); },
  semilla(n) { if (Number.isFinite(n) && n >= 0) simular({ ...conReglasActuales(), semilla: Math.floor(n) }); },
  reiniciar: () => simular(conReglasActuales()),
  restaurar: () => simular({ exp: config.exp, brazo: config.brazo, semilla: config.semilla, propios: estrecha() && !config.exp ? { 'mundo.inversores': 500 } : {} }),
  parar(tipo, anio) {
    if (rodando) return;
    const dia = tipo === 'dia' && anio > 0 ? anio * SESIONES_ANIO : 0;
    cliente.paradas({ dia, crash: tipo === 'crash', quiebraBanco: tipo === 'quiebraBanco', extincion: tipo === 'extincion' });
    if (dia && dia <= (cliente.estado?.dia ?? 0)) avisar('Ese año ya ha pasado.');
  },
  panel: () => abrirPanel({ valores: cliente.info.parametros, composicion: config.composicion, defectos: experimento ? {} : DE_LA_APP, verRodaje: config.verRodaje, alCambiar: (clave, valor) => cambiarReglas({ [clave]: valor }), alReiniciar: (cambios, compo, verRodaje) => {
    const c = conReglasActuales();
    anotar('verRodaje', !!verRodaje);
    simular({ ...c, propios: { ...c.propios, ...cambios }, composicion: compo === undefined ? c.composicion : compo, verRodaje });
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
const historial = crearHistorial(direccion);
const pintarTitulo = () => cabecera.titulo(experimento ? `${experimento.titulo} · ${config.brazo ?? ''}` : '', hayCambios || Object.keys(config.propios).some((k) => k !== 'mundo.inversores') || !!config.composicion || config.intervenciones.length > 0);

const conReglasActuales = () => desdeElPrincipio(config);
/** Cambia reglas con la simulación en marcha y lo apunta en la dirección. Devuelve si ha cambiado algo. */
async function cambiarReglas(cambios) {
  const r = await cliente.parametros(cambios).catch((e) => ({ avisos: [e.message], aplicados: [] }));
  for (const a of r.avisos) avisar(a);
  if (!r.aplicados.length) return false;
  const hechos = Object.fromEntries(r.aplicados.map((k) => [k, cambios[k]]));
  if (r.dia === 0) Object.assign(config.propios, hechos); else config.intervenciones.push({ dia: r.dia, cambios: hechos });
  hayCambios = true;
  firma = firmaSimulacion(config); pintarTitulo();
  historial.anotar();
  return true;
}

/** Simulación nueva desde el día 0. nueva: { exp, brazo, semilla, propios, composicion, intervenciones }. */
async function simular(nueva, { hastaDia = 0, masAnios = 0, seguir = false, deRepuesto = false } = {}) {
  const mia = ++generacion;
  try {
    const c = soloConfig({ semilla: config?.semilla ?? SEMILLA, verRodaje: config?.verRodaje, ...nueva });
    const ficha = c.exp ? await fichaExperimento(RAIZ, c.exp) : null;
    if (mia !== generacion) return;
    desmontar();
    objetivo = null;
    document.getElementById('banda-rodaje')?.remove();
    const r = await cliente.crear(mensajeCrear(c, ficha));
    if (mia !== generacion) return;
    config = { ...c, brazo: r.brazo };
    experimento = ficha;
    rodando = !!r.ocultoHasta;
    try { await rodar(cliente, principal, r.ocultoHasta ?? 0, (o) => { objetivo = o; }); } finally { rodando = false; }
    if (mia !== generacion) return;
    listo(r);
    const meta = hastaDia > 0 ? hastaDia : masAnios > 0 ? (r.ocultoHasta ?? 0) + masAnios * SESIONES_ANIO : 0;
    if (meta - (cliente.estado?.dia ?? 0) > 0) acciones.paso(meta - (cliente.estado?.dia ?? 0)); else if (seguir) acciones.alternar();
  } catch (e) {
    rodando = false; avisar(`No se ha podido crear la simulación: ${e.message}`, 12000);
    if (cliente.info) { if (!ambito) montar(); } else if (!deRepuesto) { avisar('Ese enlace no vale: se abre la bolsa normal.', 12000); await simular({}, { deRepuesto: true }); }
  }
}
/** Tras crear o cargar. */
function listo(r) {
  hayCambios = false;
  historial.otraSimulacion();
  firma = firmaSimulacion(config);
  for (const a of r.avisos) avisar(a);
  if (r.version !== VERSION) principal.before(h('div', { class: 'banda banda-aviso', role: 'alert' }, 'Hay una versión nueva de la aplicación. ', boton('Recargar', () => location.reload())));
  cabecera.semilla(r.semilla);
  avisoRodaje(principal, r.ocultoHasta ?? 0, () => { anotar('verRodaje', true); simular({ ...conReglasActuales(), verRodaje: true }); });
  cabecera.sinParadas();
  cliente.paradas({});
  pintarTitulo();
  montar();
  historial.anotar();
}
async function cargar(buffer) {
  generacion++;
  desmontar();
  try {
    const r = await cliente.cargar(buffer);
    config = configDeCargada(r);
    experimento = objetivo = null;
    listo(r);
  } catch (e) { montar(); throw e.name === 'Error' ? e : new Error('ese archivo no es una simulación guardada con esta aplicación'); }
}
async function continuar() {
  const g = await leerGuardada();
  if (!g) throw new Error('no hay ninguna simulación guardada en este navegador');
  await cargar(g.buffer);
  if (g.extra) { config = g.extra; firma = firmaSimulacion(config); pintarTitulo(); historial.anotar(); }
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
    fijar(cambios) { Object.assign(params, cambios); historial.anotar(); },
    simular, cambiarReglas, abrirPanel: acciones.panel,
  });
  try { vista.montar(principal, ambito); } catch (e) { console.error(e); principal.append(h('p', { class: 'banda banda-aviso' }, `Esta vista ha fallado: ${e.message}`)); }
}
/** Cambia de vista (queda en el historial del navegador). */
function ir(id, nuevos = {}) {
  if (!vistas.some((v) => v.id === id)) return;
  vista = { ...vistas.find((v) => v.id === id) };
  params = { ...nuevos };
  historial.anotar(true);
  montar();
  window.scrollTo(0, 0);
}
function seguirDireccion(e) {
  const r = leerRuta(location.hash);
  const nueva = { ...r, semilla: r.semilla ?? config.semilla };
  vista = vistas.find((v) => v.id === r.vista) || vistas[0];
  params = r.params;
  if (historial.esDeEsta(e)) { montar(); historial.anotar(); } else if (firmaSimulacion(nueva) !== firma) simular(nueva, { hastaDia: r.dia ?? 0 }); else montar();
}
cliente.al('estado', (e) => {
  cabecera.estado(e, objetivo);
  if (e.enMarcha) { if (objetivo) objetivo.visto = true; } else {
    if (objetivo?.visto) objetivo = null;     // el «parada» de recién creada llega después de pedir el paso
    if (e.motivoParada && e.motivoParada.tipo !== 'objetivo') { avisar(textoParada(e.motivoParada, e, cliente.info.estrategias)); cabecera.sinParadas(); }
  }
});
cliente.al('sucesos', ({ sucesos }) => { const c = sucesos.findLast((s) => s.tipo === 'crash'); if (c && !objetivo) avisar(`Crash: el índice ha caído un ${Math.round(-c.valor * 100)} % desde su máximo.`); });
cliente.al('error', (e) => { console.error(e.pila || e.mensaje); avisar(`Error: ${e.mensaje}`, 15000); });

alPulsarEspacio(acciones.alternar);
alOcultarPausar(cliente, {
  rodando: () => rodando, objetivo: () => objetivo, ponerObjetivo: (o) => { objetivo = o; }, reanudar: (hasta) => (hasta ? acciones.paso(hasta - cliente.estado.dia) : acciones.alternar()),
  guardar: () => (document.getElementById('bienvenida')?.dataset.guardada ? null : guardarAqui(cliente, config)),
});
window.addEventListener('popstate', seguirDireccion);

const ruta = leerRuta(location.hash);
vista = vistas.find((v) => v.id === ruta.vista) || vistas[0];
params = ruta.params;
const propios = { ...ruta.propios }, verRodaje = ruta.verRodaje || (location.hash.length < 2 && leer('verRodaje', false));
if (estrecha() && !ruta.exp && ruta.dia === null && !('mundo.inversores' in propios)) propios['mundo.inversores'] = 500;
cliente.ritmo(velocidad);
if (ruta.auto) {
  const guardada = await leerGuardada(), tiene = (id) => vistas.some((v) => v.id === id);
  if (guardada || !leer('visto', false)) principal.before(bienvenida({
    primera: !leer('visto', false), anios: ruta.dia ? Math.max(1, Math.round(ruta.dia / SESIONES_ANIO)) : ANIOS_INICIALES, inversores: Number(propios['mundo.inversores'] ?? 1000), guardada: !!guardada, alCerrar: () => anotar('visto', true),
    acciones: [guardada && ['Continuar donde lo dejé', () => continuar().catch((e) => avisar(e.message))], tiene('crashes') && ['Mirar un crash', () => ir('crashes')],
      tiene('estrategias') && ['¿Quién va ganando?', () => ir('estrategias')], ['Cambiar las reglas', acciones.panel]].filter(Boolean),
  }));
}
await simular({ ...ruta, semilla: ruta.semilla ?? SEMILLA, propios, verRodaje }, ruta.auto ? (ruta.dia ? { hastaDia: ruta.dia } : { masAnios: ANIOS_INICIALES }) : {});
document.documentElement.dataset.listo = '1';
