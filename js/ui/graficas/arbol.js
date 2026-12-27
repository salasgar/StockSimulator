// Árbol genealógico de dinastías: cada inversor es una línea horizontal desde que nace hasta que muere (o hasta hoy),
// con grosor según su patrimonio y color de su familia de estrategias; cada hija cuelga de su madre en la fecha en
// que nació. Las ramas extinguidas enteras se pliegan en su primera línea, con «+n».
//   const g = crearArbol(cont, { titulo, plegar: true, alPulsar(nodo) });
//   g.poner({ nodos: [{ id, padre, nace, muere /* null si vive */, patrimonio, familia?, color?, nombre? }], hoy })
import { crearSimple } from './simple.js';
import { marcasTiempo, formatear } from './escalas.js';
import { fecha } from '../formato.js';
import { FUENTE, conAlfa } from './lienzo.js';

/**
 * Disposición del árbol (pura). Devuelve { filas, items: [{ nodo, fila, filaPadre, plegados }] } en preorden: cada
 * madre y, debajo, sus hijas por orden de nacimiento.
 */
export function disponerArbol(nodos, { plegar = true } = {}) {
  const porId = new Map(nodos.map(n => [n.id, n]));
  const hijas = new Map();
  const raices = [];
  for (const n of nodos) {
    if (n.padre !== undefined && n.padre !== null && porId.has(n.padre)) {
      if (!hijas.has(n.padre)) hijas.set(n.padre, []);
      hijas.get(n.padre).push(n);
    } else raices.push(n);
  }
  for (const l of hijas.values()) l.sort((a, b) => a.nace - b.nace || a.id - b.id);
  raices.sort((a, b) => a.nace - b.nace || a.id - b.id);
  // ¿Queda alguien vivo en cada rama? (iterativo: puede haber miles de generaciones)
  const vivo = new Map(), tam = new Map();
  const orden = [];
  const pila = [...raices];
  while (pila.length) { const n = pila.pop(); orden.push(n); for (const h of hijas.get(n.id) ?? []) pila.push(h); }
  for (let i = orden.length - 1; i >= 0; i--) {
    const n = orden[i];
    let v = n.muere === null || n.muere === undefined, t = 1;
    for (const h of hijas.get(n.id) ?? []) { v ||= vivo.get(h.id); t += tam.get(h.id); }
    vivo.set(n.id, v); tam.set(n.id, t);
  }
  const items = [];
  const pila2 = raices.slice().reverse().map(n => [n, -1]);
  while (pila2.length) {
    const [n, filaPadre] = pila2.pop();
    const fila = items.length;
    const pleg = plegar && !vivo.get(n.id) && (hijas.get(n.id)?.length ?? 0) > 0;
    items.push({ nodo: n, fila, filaPadre, plegados: pleg ? tam.get(n.id) - 1 : 0, vivo: vivo.get(n.id) });
    if (pleg) continue;
    const hs = hijas.get(n.id) ?? [];
    for (let k = hs.length - 1; k >= 0; k--) pila2.push([hs[k], fila]);
  }
  return { filas: items.length, items };
}

export function crearArbol(contenedor, op = {}) {
  let d = { nodos: [], hoy: 0 };
  let disp = null;

  const simple = crearSimple(contenedor, {
    ...op,
    clase: 'gr-arbol',
    dibujar(ctx, w, h, tema) {
      if (!d.nodos.length) return null;
      disp = disponerArbol(d.nodos, { plegar: op.plegar !== false });
      const hoy = d.hoy ?? Math.max(...d.nodos.map(n => n.muere ?? n.nace));
      const t0 = Math.min(...d.nodos.map(n => n.nace));
      const area = { x: 12, y: 8, w: w - 24, h: h - 8 - 24 };
      const fh = area.h / Math.max(1, disp.filas);
      const aX = x => area.x + ((x - t0) / Math.max(1, hoy - t0)) * area.w;
      const aY = f => area.y + (f + 0.5) * fh;
      const maxP = Math.max(1, ...d.nodos.map(n => Math.abs(n.patrimonio ?? 0)));
      const grosor = n => Math.max(1, Math.min(Math.max(1, fh - 1), 1 + 7 * Math.sqrt(Math.max(0, n.patrimonio ?? 0) / maxP)));
      // Eje de tiempo.
      ctx.font = `11px ${FUENTE}`; ctx.fillStyle = tema.apagada; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const m of marcasTiempo(t0, hoy, Math.max(2, Math.floor(area.w / 90)))) {
        const x = Math.round(aX(m.x)) + 0.5;
        ctx.strokeStyle = tema.rejilla; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, area.y); ctx.lineTo(x, area.y + area.h); ctx.stroke();
        const tw = ctx.measureText(m.texto).width;
        ctx.fillText(m.texto, Math.max(tw / 2 + 2, Math.min(w - tw / 2 - 2, x)), area.y + area.h + 6);
      }
      // Conectores madre → hija.
      ctx.strokeStyle = tema.eje; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const it of disp.items) {
        if (it.filaPadre < 0) continue;
        const x = Math.round(aX(it.nodo.nace)) + 0.5;
        ctx.moveTo(x, aY(it.filaPadre)); ctx.lineTo(x, aY(it.fila));
      }
      ctx.stroke();
      // Vidas.
      ctx.lineCap = 'round';
      for (const it of disp.items) {
        const n = it.nodo, y = aY(it.fila);
        const col = tema.resolver(n.color ?? (n.familia ? `--fam-${n.familia}` : '--serie-1'));
        ctx.strokeStyle = it.plegados ? conAlfa(col, 0.35) : col;
        ctx.lineWidth = it.plegados ? 1 : grosor(n);
        ctx.beginPath(); ctx.moveTo(aX(n.nace), y); ctx.lineTo(Math.max(aX(n.nace) + 1, aX(n.muere ?? hoy)), y); ctx.stroke();
        if (it.plegados && fh >= 9) {
          ctx.fillStyle = tema.apagada; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `10px ${FUENTE}`;
          ctx.fillText(`+${it.plegados}`, aX(n.muere ?? hoy) + 4, y);
        }
      }
      const buscar = (px, py) => {
        const f = Math.floor((py - area.y) / fh);
        const it = disp.items[f];
        if (!it) return null;
        const n = it.nodo;
        return px >= aX(n.nace) - 4 && px <= aX(n.muere ?? hoy) + 30 ? it : null;
      };
      return {
        leer(px, py) {
          const it = buscar(px, py);
          if (!it) return null;
          const n = it.nodo;
          const filas = [
            { nombre: 'Nació', valor: fecha(n.nace) },
            { nombre: n.muere === null || n.muere === undefined ? 'Vive' : 'Murió', valor: n.muere === null || n.muere === undefined ? '' : fecha(n.muere) },
            { nombre: 'Patrimonio', valor: formatear(n.patrimonio, op.formato ?? 'dinero') },
          ];
          if (it.plegados) filas.push({ nombre: 'Descendencia extinguida', valor: String(it.plegados) });
          return { cab: n.nombre ?? `Inversor ${n.id}`, filas };
        },
        pulsar(px, py) { return buscar(px, py)?.nodo ?? null; },
      };
    },
    tabla() {
      const items = disp?.items ?? disponerArbol(d.nodos, { plegar: op.plegar !== false }).items;
      return {
        cabeceras: ['Inversor', 'Madre', 'Nació', 'Murió', 'Patrimonio'],
        filas: items.map(it => [it.nodo.nombre ?? String(it.nodo.id), it.nodo.padre ?? '', fecha(it.nodo.nace),
          it.nodo.muere === null || it.nodo.muere === undefined ? 'vive' : fecha(it.nodo.muere), formatear(it.nodo.patrimonio, op.formato ?? 'dinero')]),
      };
    },
  });
  return { ...simple, poner(nuevos) { d = nuevos ?? { nodos: [] }; simple.pedirDibujo(); } };
}
