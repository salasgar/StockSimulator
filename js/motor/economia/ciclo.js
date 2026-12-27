// TOCÓN (tarea 05): economía constante. Fija los campos de m.econ que leen otros módulos.
export const PARAMETROS = [];

export function crearEconomia(m) {
  const v = () => new Float64Array(m.M);
  Object.assign(m.econ, {
    // órdenes de las empresas: las pone la economía, las envía mercado/institucional.js y liquidacion.js descuenta lo ejecutado
    recompraQ: v(),                       // acciones que la empresa quiere recomprar HOY (se rehace cada día)
    ampliacionQ: v(), ampliacionLim: v(), // acciones por emitir y precio mínimo en céntimos (0 = a mercado)
    opvQ: v(), opvLim: v(),               // acciones de CTA.REAL por colocar y precio mínimo
    divHoy: v(),                          // dividendo total pagado hoy, céntimos
    // valor total en céntimos, SOLO PARA MEDIR: ninguna estrategia lo ve
    Vr: v(), Vn: v(),
  });
}

/** Escribe m.macro.{y, pi, ipc, pib}. */
export function pasoEconomia(m) { }
