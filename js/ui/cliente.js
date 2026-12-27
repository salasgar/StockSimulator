// La única puerta de la página al worker (protocolo en js/trabajador/LEEME.md). Promesas, suscripciones y avisos.

const abrirWorker = () => new Worker(new URL('../trabajador/trabajador.js', import.meta.url), { type: 'module' });

/** crearWorker: cualquier cosa con postMessage(msg, transferibles) y onmessage (en las pruebas, el simulador sin worker). */
export function crearCliente({ crearWorker = abrirWorker, alFallar = (e) => console.error(e) } = {}) {
  const w = crearWorker();
  const pendientes = new Map(), subs = new Map(), oyentes = new Map();
  let n = 0, info = null, estado = null;

  const emitir = (tipo, datos) => { for (const fn of [...(oyentes.get(tipo) || [])]) try { fn(datos); } catch (e) { alFallar(e); } };
  const al = (tipo, fn) => {
    if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
    oyentes.get(tipo).add(fn);
    return () => oyentes.get(tipo).delete(fn);
  };
  const fallo = (mensaje, pila) => { const e = new Error(mensaje); if (pila) e.stack = pila; return e; };

  w.onmessage = ({ data: m }) => {
    if (m.tipo === 'progreso') { pendientes.get(m.id)?.progreso?.(m.hechas, m.total); return; }
    if (m.tipo === 'datos' && m.suscripcion) {
      const s = subs.get(m.id);
      if (s) try { s.fn(m.datos, m.dia); } catch (e) { alFallar(e); }
      return;
    }
    if (m.tipo === 'creado') { info = m; estado = null; subs.clear(); emitir('creado', m); }
    if (m.tipo === 'estado') { estado = m; emitir('estado', m); }
    if (m.tipo === 'parametros' && info) info.parametros = m.parametros;
    if (m.tipo === 'sucesos' || m.tipo === 'parametros') emitir(m.tipo, m);
    const p = m.id === undefined ? null : pendientes.get(m.id);
    if (p) pendientes.delete(m.id);
    if (m.tipo === 'error') {
      subs.delete(m.id);
      if (p) p.mal(fallo(m.mensaje, m.pila)); else emitir('error', m);
    } else p?.bien(m);
  };
  w.onerror = (e) => emitir('error', { mensaje: e.message || 'No se ha podido arrancar la simulación' });

  const enviar = (msg, t = []) => w.postMessage(msg, t);
  function pedir(msg, { transferir = [], progreso, id = ++n } = {}) {
    return new Promise((bien, mal) => { pendientes.set(id, { bien, mal, progreso }); enviar({ ...msg, id }, transferir); });
  }
  const datos = async (msg) => (await pedir(msg)).datos;

  return {
    al, enviar, pedir,
    get info() { return info; },
    get estado() { return estado; },
    crear: (msg) => pedir({ ...msg, tipo: 'crear' }),
    cargar: (buffer) => pedir({ tipo: 'cargar', buffer }, { transferir: [buffer] }),
    guardar: () => pedir({ tipo: 'guardar' }),
    /** Una consulta → sus datos; un array → un array. */
    consultar: (c) => datos(Array.isArray(c) ? { tipo: 'consultar', consultas: c } : { tipo: 'consultar', consulta: c }),
    lista: (lista, opciones = {}) => datos({ tipo: 'consultar', consulta: { ...opciones, lista } }),
    ficha: async (clase, clave) => (await pedir({ tipo: 'ficha', clase, clave })).ficha,
    /** fn(datos, dia) recibe siempre un array, en el orden de las consultas. Devuelve { cambiar(consultas), parar() }. */
    suscribir(consultas, fn, { cadaMs = 250 } = {}) {
      const id = ++n;
      const mandar = (c) => { subs.set(id, { fn }); enviar({ tipo: 'suscribir', id, consultas: [].concat(c), cadaMs }); };
      mandar(consultas);
      return {
        cambiar: (c) => { if (subs.has(id)) mandar(c); },
        parar() { if (subs.delete(id)) enviar({ tipo: 'suscribir', id, consultas: [] }); },
      };
    },
    marcha: () => pedir({ tipo: 'marcha' }),
    pausa: () => pedir({ tipo: 'pausa' }),
    paso: (dias) => pedir({ tipo: 'paso', dias }),
    ritmo: (diasPorSegundo) => enviar({ tipo: 'ritmo', diasPorSegundo }),
    paradas: (p) => enviar({ tipo: 'paradas', ...p }),
    parametros: (cambios) => pedir({ tipo: 'parametros', cambios }),
    seguir: async (inversor, activo = true) => (await pedir({ tipo: 'seguir', inversor, activo })).seguidos,
    exportar: (que, formato) => pedir({ tipo: 'exportar', que, formato }),
    /** { promesa, cancelar() }; la promesa da null si se cancela. */
    contrafactual(op, alProgreso) {
      const id = ++n;
      return {
        promesa: pedir({ ...op, tipo: 'contrafactual' }, { id, progreso: alProgreso }).then((m) => (m.tipo === 'cancelado' ? null : m)),
        cancelar: () => { if (pendientes.has(id)) enviar({ tipo: 'cancelar', id }); },
      };
    },
    cerrar: () => { w.terminate?.(); subs.clear(); pendientes.clear(); },
  };
}

/**
 * El cliente que recibe una vista: lo mismo, pero al desmontarla se anulan solas sus suscripciones, sus avisos y sus
 * contrafactuales. `extra` añade lo de la aplicación (params, ir, fijar…).
 */
export function crearAmbito(cliente, extra = {}) {
  const limpiezas = new Set();
  const ambito = {
    ...extra,
    get info() { return cliente.info; },
    get estado() { return cliente.estado; },
    al(tipo, fn) { const quitar = cliente.al(tipo, fn); limpiezas.add(quitar); return quitar; },
    suscribir(consultas, fn, opciones) {
      const s = cliente.suscribir(consultas, fn, opciones);
      limpiezas.add(s.parar);
      return s;
    },
    contrafactual(op, alProgreso) { const t = cliente.contrafactual(op, alProgreso); limpiezas.add(t.cancelar); return t; },
    alSalir(fn) { limpiezas.add(fn); },
    destruir() { for (const f of limpiezas) try { f(); } catch (e) { console.error(e); } limpiezas.clear(); },
  };
  for (const k of ['consultar', 'lista', 'ficha', 'seguir', 'exportar', 'marcha', 'pausa', 'paso', 'parametros']) ambito[k] = cliente[k];
  return ambito;
}
