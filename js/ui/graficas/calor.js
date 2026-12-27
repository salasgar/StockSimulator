// Mapa de calor: una matriz filas × columnas. Divergente (rojo ← gris → azul, centrado en `centro`) para valores
// con signo, como rentabilidades (negativo en rojo, positivo en azul; `invertir` lo da la vuelta); secuencial (un solo tono, de claro a oscuro) para magnitudes.
//   const g = crearCalor(cont, { titulo, filas: [nombres], columnas: [nombres], formato, divergente: true, centro: 0,
//     invertir: false /* true: valores altos = frío */, alPulsar({ fila, columna, valor }) });
//   g.poner({ valores })   // Float64Array o array de filas·columnas, por filas; NaN = sin dato
import { crearSimple } from './simple.js';
import { formatear } from './escalas.js';
import { FUENTE, mezclar, tintaSobre } from './lienzo.js';

/** Color de un valor: t en [−1, 1] (divergente) o [0, 1] (secuencial). */
export function colorCalor(tema, t, divergente) {
  if (!(t === t)) return tema.rejilla;
  if (divergente) {
    const a = Math.min(1, Math.abs(t));
    return mezclar(tema.neutro, t < 0 ? tema.calido : tema.frio, 0.12 + 0.88 * a);   // negativo rojo, positivo azul
  }
  return mezclar(tema.neutro, tema.frio, 0.08 + 0.92 * Math.max(0, Math.min(1, t)));
}

export function crearCalor(contenedor, op = {}) {
  let valores = [];
  let celdas = null;
  const nF = () => (op.filas ?? []).length, nC = () => (op.columnas ?? []).length;

  const simple = crearSimple(contenedor, {
    ...op,
    clase: 'gr-calor',
    dibujar(ctx, w, h, tema) {
      const F = nF(), C = nC();
      if (!F || !C) return null;
      ctx.font = `11px ${FUENTE}`;
      const izq = 12 + Math.min(160, Math.max(...op.filas.map(f => ctx.measureText(f).width)));
      const anchoCol = Math.max(...op.columnas.map(c => ctx.measureText(c).width));
      const area = { x: izq, y: 8, w: w - izq - 10, h: h - 8 - 24 };
      const cw = area.w / C;
      const girar = anchoCol + 6 > cw;
      if (girar) { area.h -= Math.min(80, anchoCol); }
      const ch2 = area.h / F;
      // Escala: divergente simétrica alrededor del centro; secuencial de mín a máx.
      const centro = op.centro ?? 0;
      let lo = Infinity, hi = -Infinity;
      for (const v of valores) if (v === v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      const radio = Math.max(Math.abs(hi - centro), Math.abs(lo - centro)) || 1;
      const div = op.divergente !== false;
      const signo = op.invertir ? -1 : 1;
      const tDe = v => (div ? signo * (v - centro) / radio : (hi > lo ? (v - lo) / (hi - lo) : 0.5));
      for (let f = 0; f < F; f++) {
        for (let c = 0; c < C; c++) {
          const v = valores[f * C + c];
          const x = area.x + c * cw, y = area.y + f * ch2;
          const col = colorCalor(tema, tDe(v), div);
          ctx.fillStyle = col;
          ctx.fillRect(x + 1, y + 1, Math.max(1, cw - 2), Math.max(1, ch2 - 2));   // 2 px de separación
          const t = formatear(v, op.formato);
          if (v === v && ctx.measureText(t).width + 6 < cw - 2 && ch2 >= 16) {
            ctx.fillStyle = tintaSobre(col); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(t, x + cw / 2, y + ch2 / 2);
          }
        }
        ctx.fillStyle = tema.tinta2; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(op.filas[f], area.x - 6, area.y + (f + 0.5) * ch2, izq - 12);
      }
      ctx.fillStyle = tema.tinta2;
      for (let c = 0; c < C; c++) {
        const x = area.x + (c + 0.5) * cw, y = area.y + area.h + 6;
        if (girar) {
          ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4);
          ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(op.columnas[c], 0, 0); ctx.restore();
        } else { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(op.columnas[c], x, y); }
      }
      celdas = { area, cw, ch: ch2, F, C };
      return {
        leer(px, py) {
          const c = Math.floor((px - area.x) / cw), f = Math.floor((py - area.y) / ch2);
          if (c < 0 || f < 0 || c >= C || f >= F) return null;
          return { cab: `${op.filas[f]} · ${op.columnas[c]}`, filas: [{ color: colorCalor(tema, tDe(valores[f * C + c]), div), nombre: op.nombreValor ?? 'Valor', valor: formatear(valores[f * C + c], op.formato) }] };
        },
        pulsar(px, py) {
          const c = Math.floor((px - area.x) / cw), f = Math.floor((py - area.y) / ch2);
          return c >= 0 && f >= 0 && c < C && f < F ? { fila: f, columna: c, valor: valores[f * C + c] } : null;
        },
      };
    },
    tabla() {
      const filas = (op.filas ?? []).map((nombre, f) => [nombre, ...(op.columnas ?? []).map((_, c) => formatear(valores[f * nC() + c], op.formato))]);
      return { cabeceras: ['', ...(op.columnas ?? [])], filas };
    },
  });
  return {
    ...simple,
    poner(d) { valores = d?.valores ?? []; if (d?.filas) op.filas = d.filas; if (d?.columnas) op.columnas = d.columnas; simple.pedirDibujo(); },
    celdas: () => celdas,
  };
}
