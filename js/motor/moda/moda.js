// TOCÓN (tarea 07): la moda no hace ni gasta nada.
export const PARAMETROS = [
  { clave: 'moda.F', nombre: 'Fuerza de la moda', ayuda: 'Cuánto se contagian los inversores unos a otros (0 = nada)', defecto: 1, min: 0, max: 3, cambio: 'nada' },
];

/** m.moda.calor[a]: lo de moda que está cada activo (lo lee mercado/exposicion.js). m.entus[i]: entusiasmo, en [−1, 1]. */
export function crearModa(m) { m.moda.calor = new Float32Array(m.A); }
export function pasoModa(m) { }
