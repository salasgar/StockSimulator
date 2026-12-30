// «Empezar con oro y plata»: la misma simulación (semilla y reglas) con los metales encendidos.
import { leerRuta, soloConfig, desdeElPrincipio } from '../../rutas.js';
import { conMetales } from './textos.js';

/** hash: la dirección de la página; semilla y estrategias: las de la simulación en marcha. */
export function conOroYPlata(hash, semilla, estrategiasDeMetal = []) {
  return conMetales(desdeElPrincipio(soloConfig(leerRuta(hash))), semilla, estrategiasDeMetal);
}
