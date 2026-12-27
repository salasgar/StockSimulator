// El historial del navegador. Cada entrada lleva de qué simulación es: así «Atrás» solo cambia de pantalla, aunque la dirección de entonces
// no lleve los cambios de reglas hechos después.
export function crearHistorial(direccion) {
  let n = 0;
  const marca = () => `${performance.timeOrigin}-${n}`;
  return {
    otraSimulacion() { n++; },
    anotar(nueva = false) { history[nueva ? 'pushState' : 'replaceState']({ simulacion: marca() }, '', direccion()); },
    esDeEsta: (e) => e?.state?.simulacion === marca(),
  };
}
