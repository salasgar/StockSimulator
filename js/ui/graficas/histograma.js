// Histograma con la curva normal de la misma media y desviación encima: deja ver las colas gordas de las
// rentabilidades (lo que en la bolsa real se ve siempre). Con `logY`, el eje vertical es logarítmico y las colas se leen mejor.
//   const g = crearHistograma(cont, { titulo, nombreX, formato: 'porcentaje', cubos: 40, curva: true, logY: false });
//   g.poner({ valores, min?, max? })
import { crearSimple, dibujarEjes, anchoEtiquetas } from './simple.js';
import { escalaLineal, escalaLog, contarHistograma, formatear } from './escalas.js';
import { conAlfa } from './lienzo.js';

export function crearHistograma(contenedor, op = {}) {
  let d = { valores: [] };
  let h0 = null;

  const simple = crearSimple(contenedor, {
    ...op,
    clase: 'gr-histograma',
    dibujar(ctx, w, h, tema) {
      h0 = contarHistograma(d.valores, op.cubos ?? 40, d.min, d.max);
      const { bordes, cuentas, n, media, desv } = h0;
      if (!n) return null;
      const ancho = bordes[1] - bordes[0];
      const normal = x => (n * ancho / (desv * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - media) / desv) ** 2);
      let hi = Math.max(...cuentas);
      if (op.curva !== false && desv > 0) hi = Math.max(hi, normal(media));
      const objY = Math.max(2, Math.floor(h / 50));
      const escY0 = op.logY ? escalaLog(0.5, hi, objY) : escalaLineal(0, hi, objY, { cero: true });
      const escY = op.logY ? escY0 : { ...escY0, marcas: escY0.marcas.filter(Number.isInteger) };   // son recuentos: solo enteros
      const e0 = escalaLineal(bordes[0], bordes[bordes.length - 1], Math.max(2, Math.floor(w / 90)));
      // El eje se ciñe a los cubos: sin aire a los lados, que aquí sería espacio vacío.
      const escX = { ...e0, min: bordes[0], max: bordes[bordes.length - 1],
        marcas: e0.marcas.filter(m => m >= bordes[0] - 1e-12 && m <= bordes[bordes.length - 1] + 1e-12) };
      const nombreY = op.nombreY ?? 'Frecuencia';
      const izq = 14 + (nombreY ? 18 : 0) + anchoEtiquetas(ctx, escY, 'numero');
      const area = { x: izq, y: 10, w: w - izq - 14, h: h - 10 - 26 - (op.nombreX ? 18 : 0) };
      const { aX, aY } = dibujarEjes(ctx, tema, area, escX, escY,
        { formatoX: op.formato, formatoY: op.logY ? 'numero' : (v) => formatear(v, 'numero', 1), nombreX: op.nombreX, nombreY });
      const color = tema.resolver(op.color ?? '--serie-1');
      const base = area.y + area.h;
      ctx.fillStyle = color;
      for (let i = 0; i < cuentas.length; i++) {
        if (!cuentas[i]) continue;
        const x0 = aX(bordes[i]), x1 = aX(bordes[i + 1]), y = aY(cuentas[i]);
        if (!(y === y)) continue;
        const gap = x1 - x0 > 4 ? 1 : 0;   // separación del color del fondo entre barras
        ctx.beginPath();
        ctx.roundRect(x0 + gap, Math.min(y, base), Math.max(0.5, x1 - x0 - 2 * gap), Math.max(0.5, base - y), x1 - x0 >= 8 ? [3, 3, 0, 0] : 0);
        ctx.fill();
      }
      if (op.curva !== false && desv > 0) {
        ctx.save();
        ctx.strokeStyle = tema.tinta; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        ctx.beginPath();
        let abierto = false;
        for (let k = 0; k <= 200; k++) {
          const x = bordes[0] + (k / 200) * (bordes[bordes.length - 1] - bordes[0]);
          const y = aY(normal(x));
          if (!(y === y) || y > base) { abierto = false; continue; }
          if (abierto) ctx.lineTo(aX(x), y); else { ctx.moveTo(aX(x), y); abierto = true; }
        }
        ctx.stroke();
        ctx.restore();
      }
      if (op.marca !== undefined) {
        const x = aX(op.marca);
        ctx.fillStyle = conAlfa(tema.tinta, 0.6); ctx.fillRect(Math.round(x), area.y, 1, area.h);
      }
      return {
        leer(px) {
          const i = Math.floor(((px - area.x) / area.w) * cuentas.length);
          if (i < 0 || i >= cuentas.length) return null;
          const filas = [{ color, nombre: op.nombreY ?? 'Casos', valor: `${formatear(cuentas[i])} (${formatear(cuentas[i] / n, 'porcentaje')})` }];
          if (op.curva !== false && desv > 0) filas.push({ nombre: 'Según la campana', valor: formatear(normal((bordes[i] + bordes[i + 1]) / 2), 'numero') });
          return { cab: `De ${formatear(bordes[i], op.formato)} a ${formatear(bordes[i + 1], op.formato)}`, filas };
        },
      };
    },
    tabla() {
      const t = h0 ?? contarHistograma(d.valores, op.cubos ?? 40, d.min, d.max);
      return {
        cabeceras: ['Desde', 'Hasta', op.nombreY ?? 'Casos'],
        filas: [...t.cuentas].map((c, i) => [formatear(t.bordes[i], op.formato), formatear(t.bordes[i + 1], op.formato), formatear(c)]),
      };
    },
  });
  if (op.curva !== false) simple.leyenda([
    { id: 'datos', nombre: op.nombreDatos ?? 'Simulación', color: op.color ? `var(${op.color})` : 'var(--serie-1)', forma: 'cuadro' },
    { id: 'normal', nombre: op.nombreCurva ?? 'Campana de Gauss con la misma media y desviación', color: 'var(--tinta)', forma: 'discontinua' },
  ]);
  return {
    ...simple,
    poner(nuevos) { d = nuevos ?? { valores: [] }; h0 = null; simple.pedirDibujo(); },
    resumen: () => h0 && { n: h0.n, media: h0.media, desv: h0.desv },
  };
}
