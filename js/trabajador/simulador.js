// El simulador que vive dentro del worker: crea el mundo, lo hace avanzar a trozos y contesta a la página. No sabe si está en un worker: recibe
// mensajes por recibir() y manda los suyos con enviar(), así que se prueba igual en Node.
import { crearMundo, avanzarDia, aplicarParametros, serializar, restaurar, cuadre, huella, VERSION_MODELO } from '../motor/motor.js';
import { SECTORES, FAMILIAS, MOTIVO, SUCESO } from '../motor/contratos.js';
import { estrategiaDe } from '../motor/mundo.js';
import { crearRegistro, restaurarRegistro } from '../motor/registro/registro.js';
import { seguir } from '../motor/registro/inversores.js';
import { VERSION } from '../version.js';
import { consultar, transferibles } from './consultas.js';
import { listar, ponerNombre } from './listas.js';
import { ficha } from './fichas.js';
import { exportar } from './exportar.js';
import { crearInstantaneas, comprimir, descomprimir, estaComprimido } from './instantaneas.js';
import { crearVigia } from './vigia.js';

const TRAMO_MS = 12, ESTADO_MS = 250;
/** Marca de los ficheros guardados. Con derivados es otra: una versión de la app que no los conozca debe decir que no lo entiende, y no abrirlo a medias. */
const FORMATO = 'bolsa', CON_DERIVADOS = 'bolsa+derivados', CON_METALES = '+metales';
/** La marca de un mundo: 'bolsa', 'bolsa+derivados', 'bolsa+metales' o 'bolsa+derivados+metales'. */
const formatoDe = (m) => (m.deriv ? CON_DERIVADOS : FORMATO) + (m.metal ? CON_METALES : '');
const FORMATOS = [FORMATO, CON_DERIVADOS, FORMATO + CON_METALES, CON_DERIVADOS + CON_METALES];
/** Sucesos que se mandan a la página según ocurren (los demás se piden con la lista 'sucesos'). */
const AVISOS = new Set([SUCESO.QUIEBRA, SUCESO.OPV, SUCESO.SPLIT, SUCESO.AMPLIACION, SUCESO.TIPOS, SUCESO.RESCATE, SUCESO.MESA, 'crash', 'extincion']);

/**
 * enviar(mensaje, transferibles); ahora() en ms; programar(fn, ms) llama a fn después de dejar pasar los mensajes pendientes;
 * lanzarContrafactual(op, alProgreso) → { promesa, cancelar }.
 */
export function crearSimulador({ enviar, ahora = () => performance.now(), programar, lanzarContrafactual, modo = 'completo' }) {
  let sim = null, marcha = false, objetivo = Infinity, alLlegar = [], ritmo = 0, debe = 0, ultimo = 0, programado = false, vuelta = 0;
  let paradas = {}, motivo = null, tEstado = -Infinity, dEstado = 0, velocidad = 0, avisos = [];
  const subs = new Map(), enCurso = new Map();

  // ---------------------------------------------------------------- crear, guardar y cargar
  function poner(m, reg, extra) {
    marcha = false; objetivo = Infinity; debe = 0;
    if (sim) soltar();
    motivo = null; avisos = []; dEstado = m.dia; velocidad = 0;
    for (const id of [...enCurso.keys()]) mensajes.cancelar({ id });
    subs.clear();
    sim = { m, reg, inst: crearInstantaneas(), vigia: crearVigia(m, reg), extra };
    sim.inst.mirar(m);
  }
  function presentar() {
    const { m, reg, extra } = sim;
    return { version: VERSION, modelo: VERSION_MODELO, dia: m.dia, parametros: { ...m.p }, semilla: m.semilla, avisos: m.avisos || [], cambios: m.cambios.slice(), ...extra,
      empresas: listar(sim, { lista: 'empresas', quebradas: true }).filas.map(({ id, nombre, simbolo, sector, muere }) => ({ id, nombre, simbolo, sector, muere })), sectores: SECTORES.map(({ id, nombre }) => ({ id, nombre })),
      estrategias: reg.plantel.map((etiqueta, e) => { const { id, nombre, familia, descripcion, representa } = estrategiaDe(m, e); return { etiqueta, id, nombre, familia, descripcion, representa }; }),
      familias: { ...FAMILIAS }, motivos: Object.keys(MOTIVO), canales: Object.fromEntries(reg.canales().filter((c) => !['flujos', 'genes', 'accionariado'].includes(c)).map((c) => [c, reg.descripcion(c)])) };
  }
  const intervenir = () => { for (const v of sim.extra.intervenciones) if (v.dia === sim.m.dia) aplicarParametros(sim.m, v.cambios); };

  // ---------------------------------------------------------------- avanzar
  function undia() {
    const { m, reg, inst, vigia } = sim, anotados = reg.d.sucesos;
    intervenir();
    const n = anotados.length;
    avanzarDia(m, reg);
    for (let k = n; k < anotados.length; k++) if (AVISOS.has(anotados[k].tipo)) avisos.push(anotados[k]);
    const v = vigia.dia(m, reg);
    for (const s of v.sucesos) { reg.d.sucesos.push(s); avisos.push(s); if (s.tipo === 'crash') inst.conservar(s.pico); }
    inst.mirar(m);
    if (m.dia >= objetivo) { parar('objetivo'); return; }
    if (paradas.dia && m.dia >= paradas.dia) { paradas = { ...paradas, dia: 0 }; parar('dia'); return; }
    for (const c of ['crash', 'quiebraBanco', 'extincion']) if (paradas[c] && v[c]) { parar(c, v[c]); return; }
    if (m.vivos === 0) parar('sinInversores');
  }
  function parar(por, detalle) { marcha = false; motivo = por ? { tipo: por, ...(typeof detalle === 'object' ? detalle : {}) } : null; objetivo = Infinity; }

  function tramo() {
    programado = false;
    if (!sim || !marcha) return;
    const t0 = ahora();
    if (ritmo > 0) { debe = Math.min(debe + (t0 - ultimo) * ritmo / 1000, Math.max(1, ritmo / 4)); ultimo = t0; }
    try {
      while (marcha && (ritmo === 0 || objetivo !== Infinity || debe >= 1)) { undia(); debe -= 1; if (ahora() - t0 >= TRAMO_MS) break; }
    } catch (e) { parar('error'); fallo(e); }
    if (debe < 0 || ritmo === 0) debe = 0;
    informar(!marcha);
    if (marcha) seguirMarcha(ritmo > 0 && debe < 1 && objetivo === Infinity ? Math.min(100, (1 - debe) * 1000 / ritmo) : 0);
    else soltar();
  }
  /** Contesta a los «paso» pendientes con el estado de ahora. */
  function soltar() { const r = alLlegar; alLlegar = []; for (const id of r) enviar({ tipo: 'estado', id, ...estado() }); }
  function seguirMarcha(ms = 0) { if (programado) return; programado = true; const v = ++vuelta; programar(() => { if (v === vuelta) tramo(); }, ms); }

  // ---------------------------------------------------------------- informar
  function estado() {
    const { m, vigia } = sim;
    return { dia: m.dia, enMarcha: marcha, diasPorSegundo: marcha ? velocidad : 0, vivos: m.vivos, empresas: vigia.empresas(m), motivoParada: motivo, indice: m.mercado.indGlobal, variacion: vigia.variacion(), variacionAnual: vigia.variacion(252),
      tipoInteres: m.macro.i, inflacion: m.macro.pi };
  }
  function informar(ya = false) {
    const t = ahora();
    if (!ya && t - tEstado < ESTADO_MS) { servir(t); return; }
    if (t > tEstado && tEstado > -Infinity && sim.m.dia > dEstado) velocidad = (sim.m.dia - dEstado) * 1000 / (t - tEstado);
    tEstado = t; dEstado = sim.m.dia;
    enviar({ tipo: 'estado', ...estado() });
    const visibles = avisos.filter((s) => !(s.dia < oculto()));
    if (visibles.length) enviar({ tipo: 'sucesos', sucesos: visibles.slice(-50).map((s) => ponerNombre(sim.reg, s)), omitidos: Math.max(0, visibles.length - 50) });
    avisos = [];
    servir(t, ya);
  }
  /** Datos de las vistas suscritas. */
  function servir(t, ya) {
    for (const [id, s] of subs) {
      if (s.dia === sim.m.dia || (!ya && t - s.t < s.cadaMs)) continue;
      s.dia = sim.m.dia; s.t = t;
      try { responder(id, 'datos', { suscripcion: true, dia: sim.m.dia, datos: s.consultas.map(contestar) }); } catch (e) { subs.delete(id); fallo(e, id); }
    }
  }
  /** Los años de rodaje que se esconden: nada de lo que se pide a la simulación empieza antes. */
  const oculto = () => sim.extra?.ocultoHasta ?? 0;
  const recortar = (q) => (oculto() && (q.serie || ['entrada', 'estrategias', 'sucesos'].includes(q.lista)) ? { ...q, desde: Math.max(q.desde ?? 0, oculto()) } : q);
  const contestar = (q) => (q.lista ? listar(sim, recortar(q)) : q.ficha ? ficha(sim, q.ficha, q.clave) : consultar(sim, recortar(q)));
  function responder(id, tipo, datos) { const x = { tipo, id, ...datos }; enviar(x, [...transferibles(x)]); }
  function fallo(e, id) { enviar({ tipo: 'error', id, mensaje: e.message, pila: e.stack }); }

  // ---------------------------------------------------------------- mensajes
  const mensajes = {
    crear({ id, parametros = {}, semilla = 1, experimento = null, brazo = null, intervenciones = [], esconderRodaje = false }) {
      const m = crearMundo(parametros, semilla);
      const cuando = intervenciones.map((v) => ({ dia: v.dia ?? v.anio * 252, cambios: v.cambios }));
      poner(m, crearRegistro(m, { modo }), { experimento, brazo, intervenciones: cuando, elegidos: parametros, ocultoHasta: esconderRodaje ? Math.round((m.p['evolucion.rodaje'] || 0) * 252) : 0 });
      responder(id, 'creado', presentar());
      informar(true);
    },
    marcha({ id }) { soltar(); objetivo = Infinity; if (!marcha) { marcha = true; motivo = null; ultimo = ahora(); debe = Math.max(debe, ritmo > 0 ? 1 : 0); tEstado = ahora(); dEstado = sim.m.dia; seguirMarcha(); } enviar({ tipo: 'estado', id, ...estado() }); },
    pausa({ id }) { parar(null); velocidad = 0; vuelta++; programado = false; if (id !== undefined) alLlegar.push(id); informar(true); soltar(); },
    ritmo({ diasPorSegundo }) {
      ritmo = Math.max(0, Number(diasPorSegundo) || 0); debe = Math.min(debe, 1); ultimo = ahora();
      if (marcha) { vuelta++; programado = false; seguirMarcha(); }        // no esperar a la vuelta que ya estaba citada
    },
    /** Avanza esos días a toda velocidad y responde al llegar (o al pararse antes: motivoParada). */
    paso({ id, dias = 1 }) { if (!(dias >= 1)) throw new Error('paso: hace falta al menos un día'); marcha = true; motivo = null; objetivo = sim.m.dia + Math.floor(dias); if (id !== undefined) alLlegar.push(id); vuelta++; programado = false; seguirMarcha(); },
    paradas({ tipo, id, ...c }) { paradas = c; },
    parametros({ id, cambios }) { const r = aplicarParametros(sim.m, cambios); enviar({ tipo: 'parametros', id, ...r, dia: sim.m.dia, parametros: { ...sim.m.p } }); },
    suscribir({ id, consultas, cadaMs = 250 }) {
      if (id === undefined) throw new Error('suscribir necesita un id');
      if (!consultas || !consultas.length) { subs.delete(id); return; }
      subs.set(id, { consultas, cadaMs, t: ahora(), dia: sim.m.dia });
      responder(id, 'datos', { suscripcion: true, dia: sim.m.dia, datos: consultas.map(contestar) });
    },
    consultar({ id, consulta, consultas }) { responder(id, 'datos', { dia: sim.m.dia, datos: consultas ? consultas.map(contestar) : contestar(consulta) }); },
    ficha({ id, clase, clave }) { responder(id, 'ficha', { ficha: ficha(sim, clase, clave) }); },
    seguir({ id, inversor, activo = true }) { enviar({ tipo: 'seguidos', id, seguidos: seguir(sim.m, sim.reg.d.inversores, inversor, activo) }); },
    async contrafactual({ id, desdeDia, hastaDia = desdeDia + 126, cambios, replicas = 10 }) {
      const { m, reg, inst } = sim, f = inst.antesDe(desdeDia);
      if (!f) throw new Error('no queda ninguna instantánea anterior a ese día');
      if (desdeDia >= m.dia) throw new Error('ese día todavía no ha llegado');
      const suya = sim, buffer = await inst.bufferDe(f);
      if (sim !== suya) return;
      if (enCurso.has(id)) enCurso.get(id).cancelar();
      const historia = m.cambios.concat(suya.extra.intervenciones.flatMap((v) => Object.entries(v.cambios).map(([clave, valor]) => ({ dia: v.dia, clave, valor }))));
      const tarea = lanzarContrafactual({ buffer, desdeDia, hastaDia, cambios, replicas, historia }, (hechas, total) => enviar({ tipo: 'progreso', id, hechas, total }));
      enCurso.set(id, tarea);
      try {
        const r = await tarea.promesa.catch((e) => { if (enCurso.get(id) === tarea) throw e; });      // cancelada: ya se ha dicho
        if (enCurso.get(id) !== tarea) return;
        const real = reg.serie('indices', 'global', desdeDia - 1, hastaDia - 1);
        responder(id, 'contrafactual', { ...r, real: real.map((v) => 1000 * v / real[0]), instantanea: f.dia });
      } finally { if (enCurso.get(id) === tarea) enCurso.delete(id); }
    },
    cancelar({ id }) { const t = enCurso.get(id); if (t) { enCurso.delete(id); t.cancelar(); } enviar({ tipo: 'cancelado', id }); },
    async guardar({ id }) {
      const { m, reg, extra } = sim, dia = m.dia;
      let buffer = serializar({ formato: formatoDe(m), version: VERSION, mundo: new Uint8Array(serializar(m)), registro: reg.guardar(), extra });
      if (typeof CompressionStream !== 'undefined') buffer = await comprimir(buffer);
      responder(id, 'guardado', { buffer, dia, nombre: `bolsa-semilla-${m.semilla}-dia-${dia}.bolsa` });
    },
    async cargar({ id, buffer }) {
      const g = restaurar(estaComprimido(buffer) ? await descomprimir(buffer) : buffer);
      if (!FORMATOS.includes(g.formato)) throw new Error('esto no es una simulación guardada');
      const m = restaurar(g.mundo.slice().buffer);
      poner(m, restaurarRegistro(m, g.registro), g.extra);
      responder(id, 'creado', { ...presentar(), cargado: true });
      informar(true);
    },
    exportar({ id, que, formato }) { enviar({ tipo: 'exportado', id, ...exportar(sim, que, formato) }); },
    /** Para las pruebas y para quien dude: huella del estado y cuadre de dinero y acciones. */
    comprobar({ id }) { const { ok, errores } = cuadre(sim.m); enviar({ tipo: 'comprobado', id, huella: huella(sim.m), dia: sim.m.dia, ok, errores, memoria: sim.reg.bytes(), instantaneas: sim.inst.lista() }); },
  };

  return {
    async recibir(msg) {
      const f = Object.hasOwn(mensajes, msg.tipo) ? mensajes[msg.tipo] : null;
      try {
        if (!f) throw new Error(`mensaje desconocido: ${msg.tipo}`);
        if (!sim && !['crear', 'cargar', 'ritmo', 'paradas'].includes(msg.tipo)) throw new Error('todavía no hay ninguna simulación');
        await f(msg);
      } catch (e) { fallo(e, msg.id); }
    },
    get sim() { return sim; },
  };
}
