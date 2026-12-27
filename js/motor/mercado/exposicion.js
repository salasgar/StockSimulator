// TOCÓN (tarea 04): aquí van el nervio, la sensibilidad al tipo de interés y la moda. Ahora no cambia nada.
export const PARAMETROS = [
  { clave: 'exposicion.v', nombre: 'Aversión a la volatilidad', ayuda: 'Cuánto se retiran los nerviosos cuando la bolsa se agita', defecto: 0.4, min: 0, max: 1, cambio: 'nada' },
  { clave: 'exposicion.a', nombre: 'Sensibilidad a la prima', ayuda: 'Cuánto cambia la parte en bolsa por cada punto de prima frente al tipo de interés', defecto: 3, min: 0, max: 10, cambio: 'nada' },
];

/** Modifica salida.peso (los que no son NaN). Solo se llama para las estrategias con matizable: true. */
export function ajustarExposicion(m, i, yo, salida) { }
