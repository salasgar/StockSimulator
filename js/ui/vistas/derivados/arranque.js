// «Empezar con derivados»: la misma simulación (semilla y reglas) con el mercado encendido. Puro salvo por lo que se le pase.
import { leerRuta, soloConfig, desdeElPrincipio } from '../../rutas.js';

/** hash: la dirección de la página; semilla y estrategias: las de la simulación en marcha. */
export function conDerivados(hash, semilla, estrategiasDerivadas = []) {
  const c = desdeElPrincipio(soloConfig(leerRuta(hash)));
  const composicion = c.composicion && { ...c.composicion, ...Object.fromEntries(estrategiasDerivadas.filter((id) => !(id in c.composicion)).map((id) => [id, 1])) };
  return { exp: c.exp, brazo: c.brazo, semilla: c.semilla ?? semilla, propios: { ...c.propios, 'derivados.activo': true }, composicion };
}
