// Interacción de crearGrafica: rueda o pellizco = zoom; arrastrar = desplazar; doble clic o doble toque = todo;
// teclado: ← → mueven el cursor (con Mayús, de 10 en 10), ↑ ↓ o + − acercan y alejan, Re Pág / Av Pág desplazan,
// Inicio / Fin van a los extremos, 0 = todo, Intro = pulsar, Esc = quitar el cursor.
// `g` trae: disp(), vista(), ext(), ponerRango(d, h), ponerCursor(c), cursor(), pulsar(), xs().
import { indiceCercano } from './escalas.js';

export function conectarManos(zona, g) {
  const punteros = new Map();   // pointerId → { x, y }
  let arrastre = null;          // { x0, d0, h0, movido, tipo }
  let pellizco = null;          // { dist0, d0, h0, xCentro }
  let ultimoToque = 0;

  const local = e => { const r = zona.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const xDePx = px => {
    const d = g.disp(), v = g.vista();
    if (!d) return v.desde;
    return v.desde + ((px - d.area.x) / d.area.w) * (v.hasta - v.desde);
  };
  const dentro = p => { const d = g.disp(); return d && p.x >= d.area.x && p.x <= d.area.x + d.area.w && p.y >= d.y0 && p.y <= d.y1; };

  function zoom(factor, xAncla) {
    const v = g.vista();
    const span = (v.hasta - v.desde) * factor;
    const f = (xAncla - v.desde) / (v.hasta - v.desde);
    g.ponerRango(xAncla - f * span, xAncla + (1 - f) * span);
  }
  function desplazar(fraccion) {
    const v = g.vista(), d = (v.hasta - v.desde) * fraccion;
    g.ponerRango(v.desde + d, v.hasta + d);
  }
  function cursorEn(p, extra = {}) {
    if (!dentro(p)) { g.ponerCursor(null); return; }
    g.ponerCursor({ x: xDePx(p.x), py: p.y, propio: true, ...extra });
  }

  const alBajar = e => {
    const p = local(e);
    punteros.set(e.pointerId, p);
    zona.setPointerCapture?.(e.pointerId);
    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const v = g.vista();
      pellizco = { dist0: Math.hypot(a.x - b.x, a.y - b.y) || 1, d0: v.desde, h0: v.hasta, xCentro: xDePx((a.x + b.x) / 2) };
      arrastre = null;
      return;
    }
    const v = g.vista();
    arrastre = { x0: p.x, y0: p.y, d0: v.desde, h0: v.hasta, movido: false, tipo: e.pointerType };
  };

  const alMover = e => {
    const p = local(e);
    if (punteros.has(e.pointerId)) punteros.set(e.pointerId, p);
    if (pellizco && punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const factor = pellizco.dist0 / (Math.hypot(a.x - b.x, a.y - b.y) || 1);
      const span = (pellizco.h0 - pellizco.d0) * factor;
      const f = (pellizco.xCentro - pellizco.d0) / (pellizco.h0 - pellizco.d0);
      g.ponerRango(pellizco.xCentro - f * span, pellizco.xCentro + (1 - f) * span);
      return;
    }
    if (arrastre && punteros.has(e.pointerId)) {
      const dx = p.x - arrastre.x0;
      if (!arrastre.movido && Math.abs(dx) > 4) arrastre.movido = true;
      if (arrastre.movido) {
        const d = g.disp();
        const desp = (-dx / (d?.area.w || 1)) * (arrastre.h0 - arrastre.d0);
        g.ponerRango(arrastre.d0 + desp, arrastre.h0 + desp);
        if (e.pointerType === 'mouse') cursorEn(p);
        return;
      }
    }
    if (e.pointerType === 'mouse') cursorEn(p);
  };

  const alSubir = e => {
    const p = local(e);
    punteros.delete(e.pointerId);
    if (punteros.size < 2) pellizco = null;
    if (arrastre && !arrastre.movido) {
      // Toque o clic sin arrastrar: fija el cursor y avisa.
      cursorEn(p);
      const ahora = e.timeStamp;
      if (e.pointerType !== 'mouse' && ahora - ultimoToque < 320) { const x = g.ext(); g.ponerRango(x[0], x[1]); ultimoToque = 0; }
      else { ultimoToque = ahora; if (dentro(p)) g.pulsar(); }
    }
    arrastre = null;
  };

  const alSalir = e => { if (e.pointerType === 'mouse' && !arrastre) g.ponerCursor(null); };

  const alRueda = e => {
    const d = g.disp();
    if (!d) return;
    e.preventDefault();
    const p = local(e);
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { desplazar(e.deltaX / d.area.w); return; }
    const k = e.ctrlKey ? 0.01 : 0.0015;   // pellizco del panel táctil = rueda con ctrl
    zoom(Math.exp(e.deltaY * k), xDePx(Math.max(d.area.x, Math.min(d.area.x + d.area.w, p.x))));
  };

  const alDobleClic = () => { const x = g.ext(); g.ponerRango(x[0], x[1]); };

  const alTecla = e => {
    const xs = g.xs();
    if (!xs.length) return;
    const v = g.vista();
    const c = g.cursor();
    const centro = c ? c.x : (v.desde + v.hasta) / 2;
    let hecho = true;
    const moverCursor = paso => {
      let i = c ? indiceCercano(xs, c.x) + paso : indiceCercano(xs, v.hasta);
      i = Math.max(0, Math.min(xs.length - 1, i));
      const x = xs[i];
      if (x < v.desde || x > v.hasta) { const span = v.hasta - v.desde; g.ponerRango(x - span / 2, x + span / 2); }
      const d = g.disp();
      g.ponerCursor({ x, py: d ? d.P[0].y + d.P[0].h / 2 : 0, propio: true, teclado: true });
    };
    switch (e.key) {
      case 'ArrowRight': moverCursor(e.shiftKey ? 10 : 1); break;
      case 'ArrowLeft': moverCursor(e.shiftKey ? -10 : -1); break;
      case 'ArrowUp': case '+': zoom(0.8, centro); break;
      case 'ArrowDown': case '-': zoom(1.25, centro); break;
      case 'PageUp': desplazar(-0.5); break;
      case 'PageDown': desplazar(0.5); break;
      case 'Home': { const s = v.hasta - v.desde; g.ponerRango(g.ext()[0], g.ext()[0] + s); break; }
      case 'End': { const s = v.hasta - v.desde; g.ponerRango(g.ext()[1] - s, g.ext()[1]); break; }
      case '0': alDobleClic(); break;
      case 'Enter': if (c) g.pulsar(); break;
      case 'Escape': g.ponerCursor(null); break;
      default: hecho = false;
    }
    if (hecho) e.preventDefault();
  };

  zona.addEventListener('pointerdown', alBajar);
  zona.addEventListener('pointermove', alMover);
  zona.addEventListener('pointerup', alSubir);
  zona.addEventListener('pointercancel', alSubir);
  zona.addEventListener('pointerleave', alSalir);
  zona.addEventListener('wheel', alRueda, { passive: false });
  zona.addEventListener('dblclick', alDobleClic);
  zona.addEventListener('keydown', alTecla);
  zona.addEventListener('blur', () => { const c = g.cursor(); if (c?.teclado) g.ponerCursor(null); });

  return () => {
    zona.removeEventListener('pointerdown', alBajar);
    zona.removeEventListener('pointermove', alMover);
    zona.removeEventListener('pointerup', alSubir);
    zona.removeEventListener('pointercancel', alSubir);
    zona.removeEventListener('pointerleave', alSalir);
    zona.removeEventListener('wheel', alRueda);
    zona.removeEventListener('dblclick', alDobleClic);
    zona.removeEventListener('keydown', alTecla);
  };
}
