import { DER } from '../contratos.js';
import { acotar } from '../mates.js';
import { TOLERANCIA_FIJA, soloFondo, contratosPara, cerrarSalvo, ajustar, porCien } from './comunes.js';

/** Parte en el fondo y parte en futuros (con signo) en cada situación: en paz, futuro caro y futuro barato. */
const FONDO = [0.5, 0.85, 0], FUTUROS = [0, -0.35, 0.5];
const situacion = (ventaja, umbral) => (ventaja > umbral ? 1 : ventaja < -umbral ? 2 : 0);
/** Céntimos que mueven los futuros del índice que tiene, con signo. */
function enFuturos(d, yo) {
  const t = yo.contratos;
  let x = 0;
  for (let k = 0; k < t.n; k++) if (d.tipo(t.c[k]) === DER.FUTURO && d.subyacente(t.c[k]) === 0) x += t.pos[k] * d.nocional(t.c[k]);
  return x;
}

export default {
  id: 'arbitraje', nombre: 'Futuro contra contado', familia: 'otras',
  descripcion: 'Tiene siempre la mitad de su dinero expuesto a la bolsa, pero elige cómo: con el fondo o con futuros, según cuál salga más barato.',
  representa: 'Los arbitrajistas, que impiden que el futuro se aparte mucho del precio al contado.',
  genes: [
    { clave: 'umbral', nombre: 'Ventaja que pide', ayuda: 'Cuánto al año tiene que separarse el futuro de su precio justo para moverse', min: 0.005, max: 0.03, escala: 'log', entero: false },
  ],
  periodo: [1, 5], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, derivados: true,
  tolerancia: () => TOLERANCIA_FIJA,

  // Memoria: 0, situación del último cambio + 1; 1, contrato con el que la montó + 1.
  decidir(ctx, yo, salida) {
    const d = ctx.deriv, { mem } = yo;
    if (!d) { soloFondo(ctx, salida, FONDO[0]); mem[0] = 0; mem[1] = 0; return; }
    const c = d.buscar(0, DER.FUTURO, 0), hay = enFuturos(d, yo);
    if (c < 0) { soloFondo(ctx, salida, hay ? yo.peso[ctx.FONDO_INDICE] : FONDO[0]); return; }
    const s = situacion(d.ventaja(0), yo.g[0]), cambia = mem[0] !== s + 1 || mem[1] !== c + 1;
    // Al cambiar, la regla tal cual. Después, el fondo se ajusta a los futuros que de verdad tiene, para que la exposición siga en la mitad.
    soloFondo(ctx, salida, cambia ? FONDO[s] : acotar(FONDO[0] - hay / yo.patrimonio, 0, 1));
    mem[0] = s + 1; mem[1] = c + 1;
    cerrarSalvo(yo, salida, c);
    const n = contratosPara(d, c, Math.abs(FUTUROS[s]) * yo.patrimonio);
    ajustar(yo, salida, c, FUTUROS[s] < 0 ? -n : n);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'No compra empresas sueltas: solo el fondo y sus futuros.';
    const base = `Quiere la mitad de su dinero expuesto a la bolsa. Cambia fondo por futuros cuando uno de los dos aventaja al otro en más de un ${porCien(yo.g[0])} al año.`;
    return ctx.deriv ? `${base} Hoy la ventaja de vender el futuro es del ${porCien(ctx.deriv.ventaja(0))}.` : base;
  },
};
