import { DER } from '../contratos.js';
import { IND, vaciar, mejores, tenido, contratosPara, porCien, numero } from './comunes.js';

// Memoria, por apuesta (hasta 3): 0-2, contrato + 1; 3-5, lo que movía al abrirla (un split no lo cambia); 6-8, el día. 9-14, ventas por pérdida (día × 1024 + empresa + 1).
const APUESTAS = 3, DESCANSO = 21, FUERA = 9, FIN = 15, PLAZO = 40;
/** Un pedido dura 5 sesiones: pasadas, una apuesta sin posición es que no llegó a hacerse. */
const PEDIDO = 5;

const esBajista = (d) => (c, n) => (d.tipo(c) === DER.FUTURO && n < 0) || (d.tipo(c) === DER.VENTA && n > 0);
/** ¿Ha subido ya lo que aguanta desde que la abrió? */
function perdida(ctx, yo, c) {
  for (let k = 0; k < APUESTAS; k++) if (yo.mem[k] === c + 1) return ctx.deriv.nocional(c) >= yo.mem[3 + k] * (1 + yo.g[3]);
  return false;
}
function descansa(ctx, mem, j) {
  for (let k = FUERA; k < FIN; k++) if (mem[k] > 0 && (mem[k] - 1) % 1024 === j && ctx.dia - Math.floor((mem[k] - 1) / 1024) < DESCANSO) return true;
  return false;
}
function descansar(ctx, mem, j) {
  let k = FUERA;
  for (let q = FUERA; q < FIN; q++) {
    if (mem[q] > 0 && (mem[q] - 1) % 1024 === j) { k = q; break; }
    if (mem[q] < mem[k]) k = q;
  }
  mem[k] = ctx.dia * 1024 + j + 1;
}
/** La mediana del PER de las que ganan dinero. */
function mediana(ctx) {
  for (let j = 0; j < ctx.M; j++) { const x = ctx.dato(j, IND.PER); ctx.puntos[j] = x > 0 && x < Infinity ? x : NaN; }
  const n = mejores(ctx);
  return n ? (ctx.puntos[ctx.lista[(n - 1) >> 1]] + ctx.puntos[ctx.lista[n >> 1]]) / 2 : NaN;
}
/** ¿Hay contratos de este tipo sobre alguna empresa? (aunque venzan hoy) */
function hayDeEmpresas(d, tipo) { for (let c = 0; c < d.n; c++) if (d.subyacente(c) > 0 && d.tipo(c) === tipo) return true; return false; }

export default {
  id: 'bajista', nombre: 'Apuesta a la baja', familia: 'otras',
  descripcion: 'Busca las empresas carísimas y apuesta a que caerán vendiendo futuros sobre ellas. Si suben demasiado, lo deja.',
  representa: 'Los vendedores en corto, que ganan cuando una empresa sobrevalorada se desinfla.',
  genes: [
    { clave: 'parte', nombre: 'Parte que apuesta', ayuda: 'Parte de su patrimonio que mueven todas sus apuestas juntas', min: 0.1, max: 0.5, escala: 'lineal', entero: false },
    { clave: 'cuantas', nombre: 'Empresas', ayuda: 'En cuántas reparte la apuesta', min: 1, max: 3, escala: 'lineal', entero: true },
    { clave: 'exige', nombre: 'Lo cara que la quiere', ayuda: 'PER mínimo, en veces el PER de la empresa de en medio', min: 1.2, max: 3, escala: 'log', entero: false },
    { clave: 'stop', nombre: 'Subida que aguanta', ayuda: 'Cierra la apuesta si la empresa sube esto', min: 0.1, max: 0.3, escala: 'lineal', entero: false },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,

  vigilar(ctx, yo) {
    const d = ctx.deriv;
    return !!d && tenido(yo, (c, n) => esBajista(d)(c, n) && d.quedan(c) > 1 && perdida(ctx, yo, c)) >= 0;
  },

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    const d = ctx.deriv, { mem, g } = yo;
    if (!d) return;
    const [parte, cuantas, exige, stop] = g, umbral = exige * mediana(ctx), cada = parte / cuantas;
    // fuera de la memoria, las apuestas que ya no existen
    for (let k = 0; k < APUESTAS; k++) {
      const c = mem[k] - 1;
      if (c >= 0 && (d.subyacente(c) < 0 || (!yo.tiene(c) && ctx.dia - mem[6 + k] >= PEDIDO))) mem[k] = 0;
    }
    let vivas = 0;
    const t = yo.contratos;
    for (let q = 0; q < t.n; q++) {
      const c = t.c[q], n = t.pos[q];
      if (!esBajista(d)(c, n)) { salida.contrato(c, 0); continue; }
      let k = 0;
      while (k < APUESTAS && mem[k] !== c + 1) k++;
      if (k === APUESTAS) {                          // heredada (bipartición o cambio de estrategia): la apunta hoy
        k = 0;
        while (k < APUESTAS && mem[k] !== 0) k++;
        if (k === APUESTAS) { salida.contrato(c, 0); continue; }
        mem[k] = c + 1; mem[3 + k] = d.nocional(c); mem[6 + k] = ctx.dia;
      }
      if (d.nocional(c) >= mem[3 + k] * (1 + stop)) {
        salida.contrato(c, 0);
        if (d.subyacente(c) > 0) descansar(ctx, mem, d.activo(d.subyacente(c)));
        continue;
      }
      vivas++;
      const hay = Math.abs(n), quiere = contratosPara(d, c, cada * yo.patrimonio);   // completa lo que la mesa no le dio
      salida.contrato(c, quiere - hay > yo.gc.banda * hay ? Math.sign(n) * quiere : n);
    }
    const futuros = hayDeEmpresas(d, DER.FUTURO), opciones = hayDeEmpresas(d, DER.VENTA);
    const tipo = futuros ? DER.FUTURO : DER.VENTA;
    for (let j = 0; j < ctx.M; j++) {
      const per = ctx.dato(j, IND.PER);
      ctx.puntos[j] = ctx.viva[j] && per >= umbral && per < Infinity && !descansa(ctx, mem, j) ? per : NaN;
    }
    const n = mejores(ctx);
    for (let q = 0; q < n && vivas < cuantas; q++) {
      const u = futuros || opciones ? d.de(ctx.lista[q]) : 0;   // sin contratos de empresas, seguros sobre toda la bolsa
      const c = u >= 0 ? d.buscar(u, tipo, PLAZO, 1) : -1;
      if (c < 0 || yo.tiene(c)) continue;
      let k = 0;
      while (k < APUESTAS && mem[k] !== 0 && mem[k] !== c + 1) k++;
      const quiere = contratosPara(d, c, (u === 0 ? parte : cada) * yo.patrimonio);
      if (k === APUESTAS || !quiere) continue;
      mem[k] = c + 1; mem[3 + k] = d.nocional(c); mem[6 + k] = ctx.dia;
      salida.contrato(c, tipo === DER.FUTURO ? -quiere : quiere);
      vivas++;
      if (u === 0) break;
    }
  },

  explicar(ctx, yo, a) {
    const [parte, cuantas, exige, stop] = yo.g;
    const base = `Apuesta un ${porCien(parte, 0)} de su patrimonio a que caigan hasta ${cuantas} empresas con un PER de al menos ${numero(exige, 2)} veces el normal, y lo deja si suben un ${porCien(stop, 0)}.`;
    if (a >= ctx.M) return `No tiene fondos. ${base}`;
    const per = ctx.dato(a, IND.PER), texto = per > 0 && per < Infinity ? `Su PER es ${numero(per)} y el de en medio, ${numero(mediana(ctx))}.` : 'No tiene PER porque pierde dinero, y así no la mira.';
    return `No compra acciones. ${texto} ${base}`;
  },
};
