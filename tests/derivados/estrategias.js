// Estrategias de derivados SOLO para probar el mercado: usan de todo, sin pretender ser buenas ni parecerse a nadie. Hay que importar este fichero antes que
// el motor: se apuntan en la lista de estrategias al cargarse.
import { ESTRATEGIAS } from '../../js/motor/estrategias/INDICE.js';
import { DER, IND } from '../../js/motor/contratos.js';

const { FUTURO, COMPRA, VENTA } = DER;
const nueva = (id, decidir, resto = {}) => ({ id: `p-${id}`, nombre: id, familia: 'otras', descripcion: 'De prueba', representa: '', genes: [], periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true, decidir, ...resto });
const soloFondo = (ctx, salida, w) => { salida.peso.fill(0); salida.peso[ctx.FONDO_INDICE] = w; };
/** Cierra lo que tenga que no sea c. */
const cerrarLoDemas = (yo, salida, c) => { for (let k = 0; k < yo.contratos.n; k++) if (yo.contratos.c[k] !== c) salida.contrato(yo.contratos.c[k], 0); };
/** Contratos para mover `parte` del patrimonio. */
const cuantos = (d, yo, c, parte) => Math.trunc(parte * yo.patrimonio / d.nocional(c));
const futuro = (yo, salida, d, parte) => { const c = d ? d.buscar(0, FUTURO, 40) : -1; if (c >= 0) salida.contrato(c, cuantos(d, yo, c, parte)); };

export const PRUEBAS = [
  nueva('seguros', (ctx, yo, salida) => {
    soloFondo(ctx, salida, 1);
    const d = ctx.deriv;
    if (!d) return;
    for (let k = 0; k < yo.contratos.n; k++) if (d.quedan(yo.contratos.c[k]) > 10) return;
    const c = d.buscar(0, VENTA, 60, 0.9);
    if (c >= 0) salida.contrato(c, cuantos(d, yo, c, yo.peso[ctx.FONDO_INDICE]));
  }),
  nueva('vende-seguros', (ctx, yo, salida) => {
    salida.peso.fill(0);
    const d = ctx.deriv, c = d ? d.buscar(0, VENTA, 25, 0.95) : -1;
    if (c >= 0 && yo.contratos.n === 0) salida.contrato(c, -cuantos(d, yo, c, 1), d.real(0));
  }),
  nueva('loteria', (ctx, yo, salida) => {
    soloFondo(ctx, salida, 0.98);
    const d = ctx.deriv;
    if (!d || yo.contratos.n >= 3) return;
    let mejor = 0, r = -Infinity;
    for (let u = 1; u < 13; u++) { const a = d.activo(u); if (a >= 0 && ctx.dato(a, IND.R21) > r) { r = ctx.dato(a, IND.R21); mejor = u; } }
    const c = Math.max(d.buscar(mejor, COMPRA, 30, 1.08), -1);
    if (c >= 0) salida.contrato(c, Math.trunc(0.01 * yo.patrimonio / d.prima(c, 1)));
  }),
  nueva('alquila', (ctx, yo, salida) => {
    soloFondo(ctx, salida, 0.85);
    const d = ctx.deriv, c = d ? d.buscar(0, COMPRA, 25, 1.05) : -1;
    if (c >= 0 && yo.contratos.n === 0) salida.contrato(c, -cuantos(d, yo, c, yo.peso[ctx.FONDO_INDICE]));
  }),
  nueva('vende-si-baja', (ctx, yo, salida) => {
    soloFondo(ctx, salida, 0.85);
    futuro(yo, salida, ctx.deriv, -Math.min(1, Math.max(0, ctx.dato(ctx.FONDO_INDICE, IND.CAIDA252) / 0.15)));
  }, { periodo: [1, 5] }),
  nueva('tendencia', (ctx, yo, salida) => { salida.peso.fill(0); futuro(yo, salida, ctx.deriv, ctx.dato(ctx.FONDO_INDICE, IND.R63) > 0 ? 1.5 : -1.5); }),
  nueva('arbitraje', (ctx, yo, salida) => {
    const v = ctx.deriv ? ctx.deriv.ventaja(0) : 0;
    soloFondo(ctx, salida, v > 0.01 ? 0.85 : v < -0.01 ? 0 : 0.5);
    futuro(yo, salida, ctx.deriv, v > 0.01 ? -0.35 : v < -0.01 ? 0.5 : 0);
  }, { periodo: [1, 5] }),
  nueva('bajista', (ctx, yo, salida) => {
    salida.peso.fill(0);
    const d = ctx.deriv;
    if (!d) return;
    let peor = -1, x = 0;
    for (let u = 1; u < 13; u++) { const a = d.activo(u); if (a >= 0 && ctx.dato(a, IND.PER) > x && d.buscar(u, FUTURO, 40) >= 0) { x = ctx.dato(a, IND.PER); peor = u; } }
    const c = peor >= 0 ? d.buscar(peor, FUTURO, 40) : -1;
    cerrarLoDemas(yo, salida, c);
    if (c >= 0) salida.contrato(c, -cuantos(d, yo, c, 0.4)); else { const v = d.buscar(0, VENTA, 40, 1); if (v >= 0) salida.contrato(v, cuantos(d, yo, v, 0.3)); }
  }),
  // pide a voleo: de todo, de todos los signos, con y sin límite, y a veces disparates
  nueva('loco', (ctx, yo, salida) => {
    soloFondo(ctx, salida, 0.2 + 0.7 * ctx.uniforme());
    const d = ctx.deriv;
    if (!d) return;
    for (let v = 0; v < 5; v++) {
      const c = ctx.entero(d.n + 2) - 1, tamano = ctx.uniforme(), signo = ctx.uniforme() < 0.5 ? -1 : 1, u = ctx.uniforme();
      if (c < 0 || c >= d.n || d.subyacente(c) < 0) { salida.contrato(c, 3); continue; }
      salida.contrato(c, u < 0.2 ? 0 : signo * cuantos(d, yo, c, (u > 0.95 ? 20 : 2) * tamano), u > 0.6 ? d.sigma(c) * (0.8 + 0.4 * tamano) : NaN);
    }
  }, { periodo: [1, 5] }),
  // no hace nada por su cuenta: las pruebas le ponen los contratos a mano
  nueva('mano', () => {}),
];
ESTRATEGIAS.push(...PRUEBAS);
/** Composición: 2 de cada una de las de siempre y `peso` de cada una de estas (sin «loco», salvo que se pida). */
export const composicion = (peso = 1, loco = 0) => Object.fromEntries([...ESTRATEGIAS.filter((e) => e.porDefecto !== false).map((e) => [e.id, 2]), ...PRUEBAS.filter((e) => e.id !== 'p-mano' && (e.id !== 'p-loco' || loco > 0)).map((e) => [e.id, e.id === 'p-loco' ? loco : peso])]);
