// Las medidas de una simulación del experimento 14, una fila por bolsa. Las usan analizar.mjs y tipos-mas-bolsas/analizar.mjs.
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length, objeto = (o) => Object.fromEntries(o);
/** Un dato que falta se guarda como null, y null contaría como 0 al restar. */
const sinNulos = (x) => (x === null ? NaN : Array.isArray(x) ? x.map(sinNulos) : typeof x === 'object' ? objeto(Object.entries(x).map(([k, v]) => [k, sinNulos(v)])) : x);
export function fila(crudo) {
  const x = sinNulos(crudo), r = x.resumen, e = x.extra, c = e.crashes, siglo = 100 / x.anios, C = e.comparacion, H = e.cohorte, est = (q, k) => { const y = r.estrategias; return y.filas[q] ? y.filas[q][y.columnas.indexOf(k)] : NaN; };
  const tarde = c.filter((y) => y.pico >= 10 * 252), f = { crashesTarde: tarde.length * 100 / (x.anios - 5), hondosTarde: tarde.filter((y) => y.caida <= -0.4).length * 100 / (x.anios - 5), crashesDecada: c.length * siglo / 10, crashesSiglo: c.length * siglo, hondos: c.filter((y) => y.caida <= -0.4).length * siglo, caidaCrash: c.length ? media(c.map((y) => y.caida)) : NaN, mayorCaida: e.caidaMaxima, perAlto: r.medidas.perP90, burbuja: r.medidas.perP90 >= 100 ? 1 : 0, hundida: e.caidaMaxima <= -0.9 ? 1 : 0, nadie: Object.values(r.estrategias.filas).every((y) => !(y[r.estrategias.columnas.indexOf('inversoresFinal')] > 0)) ? 1 : 0, dentroSiglo: c.filter((y) => y.dentro / y.total > 0.5).length * siglo,
    volIndice: r.medidas.volIndice, volMensual: e.volMensual, bajistasSiglo: r.medidas.bajistasSiglo, bajistasCaida: r.medidas.bajistasCaida, hundimientosSiglo: r.medidas.hundimientosSiglo, desplomesSiglo: r.medidas.desplomesSiglo, rentReal: r.medidas.rentReal, perMediano: r.medidas.perMediano, peorDia: e.peorDia,
    credito: e.credito.medio, creditoPico: e.credito.pico, llamadas: e.credito.llamadas, forzadas: e.forzadas.llamada + e.forzadas.recorte + e.forzadas.embargo, forzadasCrash: c.length ? media(c.map((y) => y.llamada + y.recorte)) : NaN, recorteCrash: c.length ? media(c.map((y) => y.recorte)) : NaN,
    quiebrasBanco: e.banco.quebrado * siglo, rescatesBanco: e.banco.rescates * siglo, puestoBanco: e.banco.puesto, perdidoBanco: e.banco.perdidoAlAnio, capitalMinimo: e.banco.capitalMinimo, bancoQuiebra: e.banco.quebrado > 0 ? 1 : 0,
    ruinaTodos: H.todos.ruina, xTodos: H.todos.x, familiaTodos: H.todos.familia, ventajaApalancado: est('apalancado', 'ventaja') - est('indexado', 'ventaja'), ruinaApalancado: est('apalancado', 'ruinaAnual'), ruinaIndexado: est('indexado', 'ruinaAnual'), quedanApalancados: est('apalancado', 'inversoresFinal'),
    margenAlAnio: (e.ruinas.margen || 0) / x.anios, ruinasAlAnio: Object.values(e.ruinas).reduce((a, b) => a + b, 0) / x.anios, testigo: C.testigo.con - C.testigo.sin, ruinaTestigo: H.testigo.ruinaCon - H.testigo.ruinaSin };
  if (C.con) {
    const ult = e.seleccion[e.seleccion.length - 1], g = e.grupos, w = [1, 2, 3].map((q) => g[q].aniosPersona), pesa = (k) => { let a = 0, b = 0; for (const q of [1, 2, 3]) { a += w[q - 1] * g[q][k]; b += w[q - 1]; } return a / b; };
    Object.assign(f, { ganaCon: C.con.con, ganaSin: C.con.sin, ventajaDeuda: C.con.con - C.con.sin, ...objeto(['poca', 'media', 'mucha'].flatMap((k) => [[`ventaja_${k}`, C[k].con - C[k].sin], [`ruina_${k}`, H[k].ruinaCon - H[k].ruinaSin], [`ruinaCon_${k}`, H[k].ruinaCon]])),
      ruinaCon: H.con.ruinaCon, ruinaSin: H.con.ruinaSin, ruinaDeMas: H.con.ruinaCon - H.con.ruinaSin, ruina10DeMas: H.con.ruina10Con - H.con.ruina10Sin, porMargen: H.con.margenCon, supera: H.con.supera, xCon: H.con.xCon, xSin: H.con.xSin, familiaCon: H.con.familiaCon, familiaSin: H.con.familiaSin,
      seleccionPersonas: ult.personas.cambio - ult.personas.testigos, seleccionDinero: ult.dinero.cambio - ult.dinero.testigos, conAlFinal: ult.con, conDineroAlFinal: ult.conW, porEncimaDeTestigos: ult.personas.porEncimaDe,
      vecesCon: pesa('veces'), vecesMucha: g[3].veces, interesCon: pesa('interes'), interesMucha: g[3].interes, conDeuda: pesa('conDeuda'), nacenCon: pesa('nacen'), nacenSin: g[0].nacen, muerenCon: pesa('mueren'), muerenSin: g[0].mueren });
    for (const [a, b] of [[5, 1], [10, 2], [15, 3], [20, 4]]) { const s = e.seleccion[b]; f[`seleccion${a}`] = s.dinero.cambio - s.dinero.testigos; }
  }
  return f;
}
