// Llevarse datos, guardar y cargar la simulación entera (.bolsa) y «Continuar donde lo dejé» (IndexedDB).
import { h, boton, dialogo, avisar } from './controles.js';
import { fecha } from './formato.js';

export function descargar(nombre, contenido, tipo = 'application/octet-stream') {
  const url = URL.createObjectURL(contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo }));
  const a = h('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function conBase(modo, fn) {
  return new Promise((bien, mal) => {
    const p = indexedDB.open('bolsa', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('guardadas');
    p.onerror = () => mal(p.error);
    p.onsuccess = () => {
      const base = p.result, t = base.transaction('guardadas', modo), r = fn(t.objectStore('guardadas'));
      t.oncomplete = () => { base.close(); bien(r.result); };
      t.onabort = t.onerror = () => { base.close(); mal(t.error); };
    };
  });
}

/** Guarda la simulación en este navegador. `extra` (la configuración) vuelve al recuperarla. */
export async function guardarAqui(cliente, extra) {
  const g = await cliente.guardar();
  await conBase('readwrite', (s) => s.put({ buffer: g.buffer, dia: g.dia, extra }, 'ultima'));
  return g;
}
/** { buffer, dia, extra } o null. */
export async function leerGuardada() {
  try { return (await conBase('readonly', (s) => s.get('ultima'))) || null; } catch { return null; }
}

const EXPORTABLES = [
  ['indices', 'Índices, día a día'], ['precios', 'Precios de las empresas'], ['empresas', 'Tabla de empresas'], ['estrategias', 'Estrategias, día a día'],
  ['clasificacion', 'Clasificación de estrategias'], ['banca', 'Bancos y tipos'], ['sucesos', 'Sucesos'],
];

/** acciones: { exportado(que, formato), guardar(), cargar(buffer), guardarAqui(), continuar() } */
export async function abrirArchivos(acciones) {
  const intentar = (fn, hecho) => async () => {
    try { await fn(); if (hecho) avisar(hecho); } catch (e) { avisar(`No se ha podido: ${e.message}`); }
  };
  const fichero = h('input', { type: 'file', accept: '.bolsa', id: 'cargar-fichero', class: 'visualmente-oculto', onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    d.close();
    await intentar(async () => acciones.cargar(await f.arrayBuffer()), 'Simulación cargada.')();
  } });
  const continuar = boton('Recuperar la guardada en este navegador', async () => { d.close(); await intentar(acciones.continuar, 'Simulación recuperada.')(); }, { hidden: true, id: 'continuar' });
  const d = dialogo('Archivos', 'archivos',
    h('h3', {}, 'La simulación entera'),
    h('div', { class: 'fila-botones' },
      boton('Guardar en un archivo (.bolsa)', intentar(acciones.guardar), { id: 'guardar-archivo' }),
      h('label', { class: 'boton', for: 'cargar-fichero' }, 'Cargar un archivo…'), fichero,
      boton('Guardar en este navegador', intentar(acciones.guardarAqui, 'Guardada en este navegador.'), { id: 'guardar-aqui' }), continuar),
    h('h3', {}, 'Datos para una hoja de cálculo'),
    h('p', { class: 'panel-ayuda' }, 'CSV con «;» de separador y coma decimal. Cada gráfica tiene además su botón «PNG».'),
    h('div', { class: 'fila-botones' }, EXPORTABLES.map(([que, nombre]) => boton(nombre, intentar(() => acciones.exportar(que, 'csv')), { 'data-exportar': que }))),
    h('div', { class: 'fila-botones' },
      boton('Reglas (JSON)', intentar(() => acciones.exportar('parametros', 'json')), { 'data-exportar': 'parametros' }),
      boton('Resumen (JSON)', intentar(() => acciones.exportar('clasificacion', 'json')), { 'data-exportar': 'resumen' })));
  const g = await leerGuardada();
  if (g) { continuar.hidden = false; continuar.append(` (${fecha(Math.max(0, g.dia - 1))})`); }
}
