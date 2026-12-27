// Mapa de mercado (treemap): un rectángulo por empresa con área proporcional a su capitalización, agrupados por
// sector; color por variación (baja ← gris → sube), con el texto «+3,2 %» para que no dependa solo del color.
//   const g = crearMapaMercado(cont, { titulo, limite: 0.05 /* variación que satura el color */, alPulsar(item) });
//   g.poner({ items: [{ id, nombre, grupo, valor, cambio }], grupos?: { id: nombre } })   // cambio en tanto por uno
import { crearSimple } from './simple.js';
import { formatear } from './escalas.js';
import { FUENTE, mezclar, tintaSobre } from './lienzo.js';

/** Peor proporción de una fila del algoritmo «squarified» (Bruls, Huizing y van Wijk, 2000). */
function peor(fila, lado) {
  let s = 0, mx = -Infinity, mn = Infinity;
  for (const a of fila) { s += a; if (a > mx) mx = a; if (a < mn) mn = a; }
  const s2 = s * s, l2 = lado * lado;
  return Math.max((l2 * mx) / s2, s2 / (l2 * mn));
}

/**
 * Reparte `valores` (positivos) en el rectángulo { x, y, w, h } con rectángulos lo más cuadrados posible.
 * Devuelve un rectángulo por valor, en el mismo orden. Pura: se prueba en Node.
 */
export function cuadricular(valores, rect) {
  const out = valores.map(() => ({ x: rect.x, y: rect.y, w: 0, h: 0 }));
  const total = valores.reduce((a, v) => a + (v > 0 ? v : 0), 0);
  if (!(total > 0) || rect.w <= 0 || rect.h <= 0) return out;
  const orden = valores.map((v, i) => i).filter(i => valores[i] > 0).sort((a, b) => valores[b] - valores[a]);
  const escala = (rect.w * rect.h) / total;
  let { x, y, w, h } = rect;
  let k = 0;
  while (k < orden.length) {
    const lado = Math.min(w, h);
    const fila = [orden[k]];
    const areas = [valores[orden[k]] * escala];
    k++;
    while (k < orden.length) {
      const a = valores[orden[k]] * escala;
      if (peor([...areas, a], lado) > peor(areas, lado)) break;
      areas.push(a); fila.push(orden[k]); k++;
    }
    const suma = areas.reduce((p, a) => p + a, 0);
    if (w >= h) {   // columna a la izquierda
      const cw = suma / h;
      let yy = y;
      fila.forEach((i, j) => { const hh = areas[j] / cw; out[i] = { x, y: yy, w: cw, h: hh }; yy += hh; });
      x += cw; w -= cw;
    } else {        // fila arriba
      const ch = suma / w;
      let xx = x;
      fila.forEach((i, j) => { const ww = areas[j] / ch; out[i] = { x: xx, y, w: ww, h: ch }; xx += ww; });
      y += ch; h -= ch;
    }
  }
  return out;
}

export function crearMapaMercado(contenedor, op = {}) {
  let d = { items: [] };
  let cajas = [];

  const simple = crearSimple(contenedor, {
    ...op,
    clase: 'gr-mapa',
    dibujar(ctx, w, h, tema) {
      const items = d.items.filter(it => it.valor > 0);
      if (!items.length) return null;
      const limite = op.limite ?? 0.05;
      const colorDe = c => (c === c
        ? mezclar(tema.neutro, c < 0 ? tema.baja : tema.sube, 0.15 + 0.85 * Math.min(1, Math.abs(c) / limite))
        : tema.rejilla);
      // Primero los grupos (sectores), luego las empresas dentro de cada uno.
      const porGrupo = new Map();
      for (const it of items) { const g = it.grupo ?? ''; if (!porGrupo.has(g)) porGrupo.set(g, []); porGrupo.get(g).push(it); }
      const gids = [...porGrupo.keys()];
      const rg = cuadricular(gids.map(g => porGrupo.get(g).reduce((a, it) => a + it.valor, 0)), { x: 0, y: 0, w, h });
      cajas = [];
      ctx.font = `11px ${FUENTE}`;
      gids.forEach((g, gi) => {
        const r = rg[gi];
        const nombreG = d.grupos?.[g] ?? g;
        const cab = nombreG && r.h > 40 && r.w > 50 ? 15 : 0;
        const dentro = { x: r.x + 1, y: r.y + 1 + cab, w: r.w - 2, h: r.h - 2 - cab };
        const lista = porGrupo.get(g);
        const rs = cuadricular(lista.map(it => it.valor), dentro);
        if (cab) {
          ctx.fillStyle = tema.tinta2; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = `600 11px ${FUENTE}`;
          ctx.fillText(nombreG, r.x + 4, r.y + 2, r.w - 8);
        }
        lista.forEach((it, i) => {
          const c = rs[i];
          if (c.w < 1 || c.h < 1) return;
          const col = colorDe(it.cambio);
          ctx.fillStyle = col;
          ctx.fillRect(c.x + 1, c.y + 1, Math.max(0.5, c.w - 2), Math.max(0.5, c.h - 2));   // 2 px de separación
          cajas.push({ ...c, it, col });
          const t1 = it.nombre ?? it.id, t2 = formatear(it.cambio, 'variacion');
          ctx.font = `600 12px ${FUENTE}`;
          if (c.w > ctx.measureText(t1).width + 8 && c.h > 32) {
            ctx.fillStyle = tintaSobre(col); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(t1, c.x + c.w / 2, c.y + c.h / 2 - 7);
            ctx.font = `11px ${FUENTE}`;
            ctx.fillText(t2, c.x + c.w / 2, c.y + c.h / 2 + 8);
          } else if (c.w > ctx.measureText(t1).width + 6 && c.h > 16) {
            ctx.fillStyle = tintaSobre(col); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(t1, c.x + c.w / 2, c.y + c.h / 2);
          }
        });
      });
      const buscar = (px, py) => cajas.find(c => px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h);
      return {
        leer(px, py) {
          const c = buscar(px, py);
          if (!c) return null;
          const filas = [{ color: c.col, nombre: 'Variación', valor: formatear(c.it.cambio, 'variacion') },
            { nombre: op.nombreValor ?? 'Capitalización', valor: formatear(c.it.valor, op.formato ?? 'dinero') }];
          if (c.it.grupo !== undefined) filas.push({ nombre: 'Sector', valor: d.grupos?.[c.it.grupo] ?? String(c.it.grupo) });
          return { cab: c.it.nombre ?? c.it.id, filas };
        },
        pulsar(px, py) { return buscar(px, py)?.it ?? null; },
      };
    },
    tabla() {
      return {
        cabeceras: ['Empresa', 'Sector', op.nombreValor ?? 'Capitalización', 'Variación'],
        filas: [...d.items].sort((a, b) => b.valor - a.valor).map(it => [it.nombre ?? it.id, d.grupos?.[it.grupo] ?? String(it.grupo ?? ''),
          formatear(it.valor, op.formato ?? 'dinero'), formatear(it.cambio, 'variacion')]),
      };
    },
  });
  simple.leyenda([{ id: 'baja', nombre: 'Baja', color: 'var(--baja)', forma: 'cuadro' }, { id: 'sube', nombre: 'Sube', color: 'var(--sube)', forma: 'cuadro' }]);
  return { ...simple, poner(nuevos) { d = nuevos ?? { items: [] }; simple.pedirDibujo(); } };
}
