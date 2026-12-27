// Dispersión: puntos (x, y) coloreados por grupo (familia, estrategia…) o por un valor continuo (rampa de un tono).
//   const g = crearDispersion(cont, { titulo, ejeX: { nombre, escala: 'lineal'|'log', formato }, ejeY: {…},
//     grupos: [{ id, nombre, color? }], alPulsar(punto) });
//   g.poner({ x, y, grupo?, valor?, tam?, etiqueta? })   // arrays de la misma longitud; grupo = índice en `grupos`
// Con más de 3 grupos, los colores no bastan para todos los daltónicos: por eso hay leyenda pulsable (se pueden
// aislar grupos), anillo del color del fondo en cada punto y tabla.
import { crearSimple, dibujarEjes, anchoEtiquetas } from './simple.js';
import { escalaLineal, escalaLog, formatear } from './escalas.js';
import { mezclar } from './lienzo.js';

export function crearDispersion(contenedor, op = {}) {
  let d = { x: [], y: [] };
  const ocultos = new Set();
  const grupos = op.grupos ?? [];
  const colorG = (g, k) => g?.color ? (g.color.startsWith('--') ? `var(${g.color})` : g.color) : `var(--serie-${(k % 8) + 1})`;
  let puntos = [];   // [{ px, py, i }] del último dibujo

  const simple = crearSimple(contenedor, {
    ...op,
    clase: 'gr-dispersion',
    dibujar(ctx, w, h, tema) {
      const ex = op.ejeX ?? {}, ey = op.ejeY ?? {};
      const n = Math.min(d.x.length, d.y.length);
      const vis = i => !(d.grupo && ocultos.has(d.grupo[i]));
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = d.x[i], y = d.y[i];
        if (!(x === x && y === y) || (ex.escala === 'log' && x <= 0) || (ey.escala === 'log' && y <= 0)) continue;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        if (d.valor) { v0 = Math.min(v0, d.valor[i]); v1 = Math.max(v1, d.valor[i]); }
      }
      if (!(x0 <= x1)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
      const objY = Math.max(2, Math.floor(h / 50)), objX = Math.max(2, Math.floor(w / 90));
      const escY = ey.escala === 'log' ? escalaLog(y0, y1, objY) : escalaLineal(ey.min ?? y0, ey.max ?? y1, objY, { cero: ey.cero });
      const escX = ex.escala === 'log' ? escalaLog(x0, x1, objX) : escalaLineal(ex.min ?? x0, ex.max ?? x1, objX, { cero: ex.cero });
      const izq = 14 + (ey.nombre ? 16 : 0) + anchoEtiquetas(ctx, escY, ey.formato);
      const area = { x: izq, y: 10, w: w - izq - 14, h: h - 10 - 26 - (ex.nombre ? 18 : 0) };
      const { aX, aY } = dibujarEjes(ctx, tema, area, escX, escY,
        { formatoX: ex.formato, formatoY: ey.formato, nombreX: ex.nombre, nombreY: ey.nombre });
      const colores = grupos.map((g, k) => tema.resolver(colorG(g, k)));
      const claro = tema.neutro, oscuro = tema.frio;
      puntos = [];
      ctx.save();
      ctx.beginPath(); ctx.rect(area.x - 6, area.y - 6, area.w + 12, area.h + 12); ctx.clip();
      for (let i = 0; i < n; i++) {
        if (!vis(i)) continue;
        const px = aX(d.x[i]), py = aY(d.y[i]);
        if (!(px === px && py === py)) continue;
        const r = d.tam ? Math.max(3, Math.min(14, d.tam[i])) : n > 1500 ? 3 : 4;
        ctx.fillStyle = tema.fondo;
        ctx.beginPath(); ctx.arc(px, py, r + 1.5, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = d.valor ? mezclar(claro, oscuro, v1 > v0 ? 0.15 + 0.85 * (d.valor[i] - v0) / (v1 - v0) : 1)
          : colores[d.grupo ? d.grupo[i] : 0] ?? tema.serie[0];
        ctx.beginPath(); ctx.arc(px, py, r, 0, 2 * Math.PI); ctx.fill();
        puntos.push({ px, py, i });
      }
      ctx.restore();
      return {
        leer(px, py) {
          let mejor = null, dm = 144;
          for (const p of puntos) { const dd = (p.px - px) ** 2 + (p.py - py) ** 2; if (dd < dm) { dm = dd; mejor = p; } }
          if (!mejor) return null;
          const i = mejor.i, g = d.grupo ? grupos[d.grupo[i]] : null;
          const filas = [
            { nombre: ex.nombre ?? 'x', valor: formatear(d.x[i], ex.formato) },
            { nombre: ey.nombre ?? 'y', valor: formatear(d.y[i], ey.formato) },
          ];
          if (d.valor) filas.push({ nombre: op.nombreValor ?? 'valor', valor: formatear(d.valor[i], op.formatoValor) });
          if (g) filas.unshift({ color: colores[d.grupo[i]], nombre: g.nombre, valor: '' });
          return { cab: d.etiqueta?.[i] ?? null, filas };
        },
        pulsar(px, py) {
          const l = puntos.find(p => (p.px - px) ** 2 + (p.py - py) ** 2 < 144);
          return l ? { indice: l.i, x: d.x[l.i], y: d.y[l.i], etiqueta: d.etiqueta?.[l.i] } : null;
        },
      };
    },
    tabla() {
      const ex = op.ejeX ?? {}, ey = op.ejeY ?? {};
      const cab = [op.nombrePunto ?? 'Punto', ex.nombre ?? 'x', ey.nombre ?? 'y'];
      if (d.grupo) cab.splice(1, 0, 'Grupo');
      const filas = [];
      for (let i = 0; i < d.x.length; i++) {
        const f = [d.etiqueta?.[i] ?? String(i + 1), formatear(d.x[i], ex.formato), formatear(d.y[i], ey.formato)];
        if (d.grupo) f.splice(1, 0, grupos[d.grupo[i]]?.nombre ?? '');
        filas.push(f);
      }
      return { cabeceras: cab, filas };
    },
  });

  function pintarLeyenda() {
    simple.leyenda(grupos.map((g, k) => ({ id: k, nombre: g.nombre, color: colorG(g, k), forma: 'punto', oculta: ocultos.has(k) })),
      k => { ocultos.has(k) ? ocultos.delete(k) : ocultos.add(k); pintarLeyenda(); simple.pedirDibujo(); });
  }
  pintarLeyenda();
  return { ...simple, poner(nuevos) { d = nuevos ?? { x: [], y: [] }; simple.pedirDibujo(); } };
}
