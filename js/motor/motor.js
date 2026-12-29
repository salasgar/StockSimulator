// Puerta del motor: lo de fuera (worker, laboratorio, pruebas) importa solo este fichero.
import { crearEstado } from './mundo.js';
import { resolverParametros, aplicarParametros, PARAMETROS, defectos, hayMetales } from './parametros.js';
import { crearModulos, simularDia } from './dia.js';
import { cuadre } from './libro.js';
import { serializar, restaurar, clonar, huella } from './serializar.js';
import { resortear } from './azar.js';

/** Mundo nuevo. parametros: solo lo que cambie ({ 'mundo.inversores': 500 }). Los avisos quedan en m.avisos. */
export function crearMundo(parametros = {}, semilla = 1) {
  const { p, avisos } = resolverParametros(parametros);
  const m = crearEstado(p, semilla);
  m.avisos = avisos;
  crearModulos(m);
  return m;
}

/** Simula un día. reg (opcional) es un registro con dia(m): solo lee, y se le llama con m.dia = el día que acaba. */
export function avanzarDia(m, reg) { simularDia(m, reg); return m; }

export { cuadre, serializar, restaurar, clonar, huella, aplicarParametros, resortear, PARAMETROS, defectos, hayMetales };
export { VERSION_MODELO } from './contratos.js';
export { ESTRATEGIAS } from './estrategias/INDICE.js';
export { composicionPorDefecto } from './plantel.js';
export { explicar } from './contexto.js';
