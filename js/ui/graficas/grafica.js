// crearGrafica: gráfica de series temporales con varios paneles alineados que comparten eje X (sesiones), cursor y zoom.
// Contrato en js/ui/graficas/LEEME.md. Dos lienzos: «base» (datos, se redibuja al cambiar datos, rango o tamaño) y
// «capa» (cursor, se redibuja al mover el ratón sin tocar los 50 000 puntos de la base).
import { fecha, fechaCorta, numero } from '../formato.js';
import {
  escalaLineal, escalaLog, proyeccionY, formatear, marcasTiempo, marcasNumero, tramoVisible,
  buscarDesde, indiceCercano,
} from './escalas.js';
import {
  FUENTE, el, crearFigura, boton, pintarLeyenda, mostrarRotulo, construirTabla, componerPng, descargar,
  nombreFichero, prepararLienzo, leerTema, programarDibujo, conAlfa,
} from './lienzo.js';
import { TRAZOS } from './trazos.js';
import { conectarManos } from './manos.js';

const grupos = new Map();   // nombre → Set de gráficas que comparten cursor y zoom
const ARRIBA = 8, ABAJO = 24, HUECO = 12;
const NOMBRE_FRANJA = { crash: 'Crash', burbuja: 'Burbuja', recesion: 'Recesión' };

/** Color de una serie como texto CSS: «--x» → «var(--x)»; sin color, el hueco k de la paleta (fijo por serie). */
function colorCss(c, k) {
  if (!c) return `var(--serie-${(k % 8) + 1})`;
  return c.startsWith('--') ? `var(${c})` : c;
}

export function crearGrafica(contenedor, opciones = {}) {
  let cfg = { paneles: [{ id: 'principal', alto: 1 }], series: [], marcas: [], franjas: [], ...opciones };
  const fig = crearFigura(contenedor, { titulo: cfg.titulo, descripcion: cfg.descripcion, alto: cfg.alto, clase: 'gr-tiempo' });
  const base = el('canvas', 'gr-base'), capa = el('canvas', 'gr-capa');
  fig.zona.prepend(base, capa);

  let datos = { x: [] }, S = [], ext = [0, 1], rango = null, seguirFinal = true;
  let cursor = null;            // { x, py, panel, propio } o null
  let disp = null;              // disposición del último dibujo
  let tPedir = 0, tablaVisible = false;
  const ocultas = new Set();

  // ---------------------------------------------------------------- datos
  function normalizar() {
    const tema = leerTema(fig.zona);
    S = cfg.series.map((sc, k) => {
      const d = datos.series?.[sc.id] ?? datos[sc.id];
      const css = colorCss(sc.color, k);
      const s = { ...sc, panel: sc.panel ?? cfg.paneles[0].id, css, color: tema.resolver(css),
        oculta: ocultas.has(sc.id), x: datos.x ?? [] };
      if (d && (Array.isArray(d) || ArrayBuffer.isView(d))) s.y = d;
      else if (d) Object.assign(s, d, { x: d.x ?? datos.x ?? [] });
      s.vacia = !d;
      return s;
    });
    // Apiladas: acumular por panel en el orden de la lista (las ocultas no suman).
    for (const p of cfg.paneles) {
      const capas = S.filter(s => s.panel === p.id && s.tipo === 'apilada' && !s.vacia && !s.oculta);
      if (!capas.length) continue;
      const n = capas[0].x.length;
      const acum = new Float64Array(n);
      const total = new Float64Array(n);
      if (p.apilado === '100') for (const s of capas) for (let i = 0; i < n; i++) total[i] += s.y[i] > 0 ? s.y[i] : 0;
      for (const s of capas) {
        s.y0 = new Float64Array(n); s.y1 = new Float64Array(n);
        for (let i = 0; i < n; i++) {
          const v = s.y[i] > 0 ? s.y[i] : 0;
          const f = p.apilado === '100' ? (total[i] > 0 ? 1 / total[i] : NaN) : 1;
          s.y0[i] = acum[i] * f; acum[i] += v; s.y1[i] = acum[i] * f;
        }
      }
    }
    let lo = Infinity, hi = -Infinity;
    // Las columnas van centradas en su punto: medio paso más a cada lado para que la primera y la última quepan enteras.
    for (const s of S) if (s.x.length) { const m = s.barras ? pasoX(s) / 2 : 0; lo = Math.min(lo, s.x[0] - m); hi = Math.max(hi, s.x[s.x.length - 1] + m); }
    ext = lo <= hi ? [lo, hi === lo ? lo + 1 : hi] : [0, 1];
  }

  function xsReferencia() {
    if (datos.x?.length) return datos.x;
    const s = S.find(s => !s.oculta && s.x.length);
    return s ? s.x : [];
  }

  /** Paso típico entre puntos (en unidades de x). */
  function pasoX(s) {
    const n = s.x.length;
    return n > 1 ? (s.x[n - 1] - s.x[0]) / (n - 1) : 1;
  }

  function vista() {
    const [d, h] = rango ?? ext;
    return { desde: d, hasta: h };
  }

  // ---------------------------------------------------------------- rango y grupo
  function ponerRango(d, h, origen) {
    const pasoMin = Math.max(...S.filter(s => s.x.length).map(pasoX), 1);
    const minSpan = Math.min(ext[1] - ext[0], pasoMin * 8);
    let span = Math.max(minSpan, Math.min(h - d, ext[1] - ext[0]));
    d = Math.max(ext[0], Math.min(d, ext[1] - span));
    h = d + span;
    const todo = d <= ext[0] && h >= ext[1];
    rango = todo ? null : [d, h];
    seguirFinal = h >= ext[1] - 1e-9;
    yo.pedirDibujo();
    if (origen !== 'grupo' && cfg.grupo) for (const g of grupos.get(cfg.grupo) ?? []) if (g !== interno) g.rangoDesdeGrupo(d, h);
    if (cfg.alPedir) { clearTimeout(tPedir); tPedir = setTimeout(() => cfg.alPedir(d, h, Math.round(disp?.area.w ?? 600)), 150); }
  }

  function ponerCursor(c, origen) {
    cursor = c;
    dibujarCapa();
    if (origen !== 'grupo' && cfg.grupo) for (const g of grupos.get(cfg.grupo) ?? []) if (g !== interno) g.cursorDesdeGrupo(c ? c.x : null);
  }

  // ---------------------------------------------------------------- escalas por panel
  function escalaPanel(p, v, alto) {
    const tipoEsc = p.escala ?? 'lineal';
    const serie = S.filter(s => s.panel === p.id && !s.oculta && !s.vacia);
    let lo = Infinity, hi = -Infinity, cero = !!p.cero;
    const bases = new Map();
    const tvDe = s => {
      if (tipoEsc !== 'porcentaje') return x => x;
      const b = bases.get(s.id);
      return b > 0 ? x => x / b - 1 : () => NaN;
    };
    for (const s of serie) {
      const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
      if (i1 < i0) continue;
      if (tipoEsc === 'porcentaje') {
        const ref = s.c ?? s.y ?? s.inf;
        let i = Math.max(0, buscarDesde(s.x, v.desde));
        while (i <= i1 && !(ref[i] > 0)) i++;
        bases.set(s.id, ref[i]);
      }
      const tv = tvDe(s);
      const campos = s.tipo === 'velas' ? [s.min, s.max] : s.tipo === 'banda' ? [s.inf, s.sup] : s.tipo === 'apilada' ? [s.y0, s.y1] : [s.y];
      const log = tipoEsc === 'log';
      for (const arr of campos) {
        if (!arr) continue;
        for (let i = i0; i <= i1; i++) {
          const val = tv(arr[i]);
          if (!(val === val) || val === Infinity || val === -Infinity || (log && val <= 0)) continue;
          if (val < lo) lo = val;
          if (val > hi) hi = val;
        }
      }
      if (s.tipo === 'barras' || s.tipo === 'area' || s.tipo === 'apilada') cero = true;
    }
    const objetivo = Math.max(2, Math.floor(alto / 42));
    const vacio = !(lo <= hi);
    if (vacio) { lo = 0; hi = 1; }
    let esc;
    if (p.apilado === '100') esc = escalaLineal(0, 1, objetivo);
    else if (tipoEsc === 'log' && !vacio) esc = escalaLog(lo, hi, objetivo);
    else esc = escalaLineal(p.min ?? lo, p.max ?? hi, objetivo, { cero: cero && tipoEsc !== 'porcentaje' });
    const formato = tipoEsc === 'porcentaje' ? 'variacion' : p.apilado === '100' ? 'porcentaje' : p.formato ?? 'numero';
    return { esc, formato, tvDe, vacio, bases };
  }

  // ---------------------------------------------------------------- dibujo de la base
  function dibujar() {
    const W = fig.zona.clientWidth, H = fig.zona.clientHeight;
    if (W < 40 || H < 40) return;
    const tema = leerTema(fig.zona);
    for (const s of S) s.color = tema.resolver(s.css);   // el tema pudo cambiar
    const { ctx } = prepararLienzo(base, W, H);
    ctx.fillStyle = tema.fondo; ctx.fillRect(0, 0, W, H);
    const v = vista();
    const paneles = cfg.paneles;
    const sumaAlto = paneles.reduce((a, p) => a + (p.alto ?? 1), 0);
    const util = H - ARRIBA - ABAJO - HUECO * (paneles.length - 1);
    let y = ARRIBA;
    ctx.font = `11px ${FUENTE}`;
    const P = paneles.map(p => {
      const h = Math.max(30, (util * (p.alto ?? 1)) / sumaAlto);
      const e = escalaPanel(p, v, h);
      const lado = p.eje ?? (S.some(s => s.panel === p.id && s.eje === 'der') ? 'der' : 'izq');
      const textos = e.esc.marcas.map(m => formatear(m, e.formato, e.esc.paso));
      const ancho = Math.max(0, ...textos.map(t => ctx.measureText(t).width));
      const r = { p, y, h, ...e, lado, textos, ancho };
      y += h + HUECO;
      return r;
    });
    const rotuladas = S.filter(s => s.rotular && !s.oculta && !s.vacia && (s.tipo === 'linea' || s.tipo === 'area'));
    const anchoRot = rotuladas.length ? Math.min(120, 14 + Math.max(...rotuladas.map(s => ctx.measureText(s.nombre).width))) : 0;
    const izq = 10 + Math.max(0, ...P.filter(r => r.lado === 'izq').map(r => r.ancho + 8));
    const der = 10 + Math.max(anchoRot, ...P.filter(r => r.lado === 'der').map(r => r.ancho + 8));
    const area = { x: izq, w: Math.max(20, W - izq - der) };
    const aX = x => area.x + ((x - v.desde) / (v.hasta - v.desde)) * area.w;
    const V = { ...v, area, aX, anchoPunto: s => (pasoX(s) * area.w) / (v.hasta - v.desde) };
    const y0 = P[0].y, y1 = P[P.length - 1].y + P[P.length - 1].h;

    // Franjas (crash, burbuja, recesión) por detrás de todo.
    ctx.save();
    ctx.beginPath(); ctx.rect(area.x, y0, area.w, y1 - y0); ctx.clip();
    for (const f of cfg.franjas ?? []) {
      if (f.hasta < v.desde || f.desde > v.hasta) continue;
      const xa = aX(f.desde), xb = aX(f.hasta);
      ctx.fillStyle = tema.franja[f.clase] ?? tema.franja.otra;
      ctx.fillRect(xa, y0, Math.max(1, xb - xa), y1 - y0);
      const t = f.texto ?? NOMBRE_FRANJA[f.clase];
      // El rótulo va arriba, a la derecha del nombre del primer panel si lo tiene (para no pisarlo).
      const libre = P[0].p.titulo ? area.x + (ctx.font = `600 11px ${FUENTE}`, ctx.measureText(P[0].p.titulo).width) + 16 : area.x;
      ctx.font = `11px ${FUENTE}`;
      const tx = Math.max(xa + 4, libre);
      if (t && xb - tx > ctx.measureText(t).width + 4) {
        ctx.fillStyle = tema.tinta2; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
        ctx.fillText(t, tx, y0 + 3);
      }
    }
    ctx.restore();

    // Rejilla vertical tenue en las marcas mayores del eje X.
    const marcasX = cfg.ejeX === 'numero'
      ? marcasNumero(v.desde, v.hasta, Math.max(2, Math.floor(area.w / 90)), cfg.formatoX)
      : marcasTiempo(v.desde, v.hasta, Math.max(2, Math.floor(area.w / 80)));
    ctx.strokeStyle = tema.rejilla; ctx.lineWidth = 1;
    for (const m of marcasX) {
      const px = Math.round(aX(m.x)) + 0.5;
      ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.stroke();
    }

    for (const r of P) {
      const { aPx } = proyeccionY(r.esc, r.y, r.h);
      r.aPx = aPx;
      // Rejilla horizontal y etiquetas.
      ctx.font = `11px ${FUENTE}`; ctx.textBaseline = 'middle';
      ctx.textAlign = r.lado === 'izq' ? 'right' : 'left';
      r.esc.marcas.forEach((m, i) => {
        const py = Math.round(aPx(m)) + 0.5;
        if (py < r.y - 1 || py > r.y + r.h + 1) return;
        ctx.strokeStyle = m === 0 && r.esc.min < 0 ? tema.eje : tema.rejilla;
        ctx.beginPath(); ctx.moveTo(area.x, py); ctx.lineTo(area.x + area.w, py); ctx.stroke();
        ctx.fillStyle = tema.apagada;
        ctx.fillText(r.textos[i], r.lado === 'izq' ? area.x - 6 : area.x + area.w + 6, py);
      });
      // Series, recortadas al panel.
      ctx.save();
      ctx.beginPath(); ctx.rect(area.x, r.y, area.w, r.h); ctx.clip();
      const baseY = Math.min(r.y + r.h, Math.max(r.y, r.esc.log ? r.y + r.h : aPx(0)));
      for (const s of S) {
        if (s.panel !== r.p.id || s.oculta || s.vacia) continue;
        TRAZOS[s.tipo ?? 'linea']?.(ctx, s, V, aPx, r.tvDe(s), tema, baseY);
      }
      ctx.restore();
      if (r.vacio) {
        ctx.fillStyle = tema.apagada; ctx.textAlign = 'center'; ctx.font = `12px ${FUENTE}`;
        ctx.fillText('Sin datos todavía', area.x + area.w / 2, r.y + r.h / 2);
      }
      // Nombre del panel, arriba a la izquierda, sobre una pastilla del fondo.
      const nombre = r.p.titulo;
      if (nombre) {
        ctx.font = `600 11px ${FUENTE}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        const w = ctx.measureText(nombre).width;
        ctx.fillStyle = conAlfa(tema.fondo, 0.85); ctx.fillRect(area.x + 2, r.y + 1, w + 8, 15);
        ctx.fillStyle = tema.tinta2; ctx.fillText(nombre, area.x + 6, r.y + 3);
      }
    }

    // Línea de base del eje X y sus etiquetas.
    ctx.strokeStyle = tema.eje;
    ctx.beginPath(); ctx.moveTo(area.x, Math.round(y1) + 0.5); ctx.lineTo(area.x + area.w, Math.round(y1) + 0.5); ctx.stroke();
    ctx.fillStyle = tema.apagada; ctx.font = `11px ${FUENTE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    let ultimoFin = -Infinity;
    for (const m of marcasX) {
      const px = aX(m.x), w = ctx.measureText(m.texto).width;
      if (px - w / 2 < ultimoFin + 6 || px < area.x - 2 || px > area.x + area.w + 2) continue;
      ctx.font = `${m.mayor ? '600 ' : ''}11px ${FUENTE}`;
      ctx.fillText(m.texto, Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, px)), y1 + 6);
      ultimoFin = px + w / 2;
    }

    // Marcas de sucesos: línea discontinua y un icono arriba.
    for (const mk of cfg.marcas ?? []) {
      if (mk.dia < v.desde || mk.dia > v.hasta) continue;
      const px = Math.round(aX(mk.dia)) + 0.5;
      ctx.save();
      ctx.strokeStyle = mk.color ? tema.resolver(mk.color) : tema.apagada; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.stroke();
      ctx.restore();
      if (mk.icono) {
        ctx.font = `11px ${FUENTE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = tema.fondo; ctx.beginPath(); ctx.arc(px, y0 + 8, 8, 0, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = tema.eje; ctx.stroke();
        ctx.fillStyle = tema.tinta; ctx.fillText(mk.icono, px, y0 + 8.5);
      }
    }

    // Rótulos directos al final de las líneas que lo piden (si chocan, manda la leyenda).
    let ocupados = [];
    for (const s of rotuladas) {
      const r = P.find(q => q.p.id === s.panel);
      const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
      let i = Math.min(i1, buscarDesde(s.x, v.hasta + 1e-9) - 1);
      while (i >= i0 && !(s.y[i] === s.y[i])) i--;
      if (i < i0) continue;
      const py = r.aPx(r.tvDe(s)(s.y[i]));
      if (!(py >= r.y && py <= r.y + r.h) || ocupados.some(o => Math.abs(o - py) < 13)) continue;
      ocupados.push(py);
      ctx.fillStyle = s.color; ctx.fillRect(area.x + area.w + 4, py - 1, 6, 2);
      ctx.fillStyle = tema.tinta2; ctx.font = `11px ${FUENTE}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(s.nombre, area.x + area.w + 13, py);
    }

    disp = { W, H, area, aX, P, V, y0, y1, tema };
    dibujarCapa();
  }

  // ---------------------------------------------------------------- capa del cursor y rótulo
  function valorEn(s, x) {
    const i = indiceCercano(s.x, x);
    if (i < 0 || Math.abs(s.x[i] - x) > pasoX(s) * 0.75 + 1e-9) return null;
    return i;
  }

  function dibujarCapa() {
    if (!disp) return;
    const { W, H, area, aX, P, y0, y1, tema } = disp;
    const { ctx } = prepararLienzo(capa, W, H);
    if (!cursor) { fig.rotulo.hidden = true; return; }
    const xs = xsReferencia();
    const i = indiceCercano(xs, cursor.x);
    const x = i >= 0 ? xs[i] : cursor.x;
    const px = Math.round(aX(x)) + 0.5;
    if (px < area.x - 1 || px > area.x + area.w + 1) { fig.rotulo.hidden = true; return; }
    ctx.strokeStyle = tema.cursor; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.stroke();
    const filas = [];
    for (const r of P) {
      const tv0 = r.tvDe;
      for (const s of S) {
        if (s.panel !== r.p.id || s.oculta || s.vacia) continue;
        const k = valorEn(s, x);
        if (k === null) continue;
        const tv = tv0(s);
        let texto;
        const f = val => formatear(val, r.p.formato ?? 'numero');
        if (s.tipo === 'velas') texto = `A ${f(s.a[k])} · Máx ${f(s.max[k])} · Mín ${f(s.min[k])} · C ${f(s.c[k])}`;
        else if (s.tipo === 'banda') texto = `${f(s.inf[k])} – ${f(s.sup[k])}` + (s.y ? ` (mediana ${f(s.y[k])})` : '');
        else if (s.tipo === 'apilada' && r.p.apilado === '100') texto = `${f(s.y[k])} · ${formatear(s.y1[k] - s.y0[k], 'porcentaje')}`;
        else texto = f(s.y[k]);
        if (r.p.escala === 'porcentaje' && s.tipo !== 'apilada') {
          const val = tv((s.tipo === 'velas' ? s.c : s.y ?? s.inf)[k]);
          if (val === val) texto += ` (${formatear(val, 'variacion')})`;
        }
        filas.push({ color: s.tipo === 'velas' ? (s.c[k] >= s.a[k] ? tema.sube : tema.baja) : s.color, nombre: s.nombre, valor: texto });
        // Punto sobre la línea.
        const val = s.tipo === 'apilada' ? s.y1[k] : s.tipo === 'velas' ? tv(s.c[k]) : s.tipo === 'banda' ? (s.y ? tv(s.y[k]) : NaN) : tv(s.y[k]);
        const py = r.aPx(val);
        if ((s.tipo === 'linea' || s.tipo === 'area' || s.tipo === 'apilada') && py >= r.y && py <= r.y + r.h) {
          ctx.fillStyle = tema.fondo; ctx.beginPath(); ctx.arc(aX(s.x[k]), py, 6, 0, 2 * Math.PI); ctx.fill();
          ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(aX(s.x[k]), py, 4, 0, 2 * Math.PI); ctx.fill();
        }
      }
    }
    for (const mk of cfg.marcas ?? []) {
      if (Math.abs(aX(mk.dia) - px) <= 4) filas.push({ nombre: `${mk.icono ? mk.icono + ' ' : ''}${mk.texto ?? mk.tipo ?? ''}`, valor: '' });
    }
    for (const f of cfg.franjas ?? []) if (x >= f.desde && x <= f.hasta) filas.push({ nombre: f.texto ?? NOMBRE_FRANJA[f.clase] ?? f.clase, valor: '' });
    // Línea horizontal y valor del eje en el panel del puntero.
    const r = cursor.propio ? P.find(q => cursor.py >= q.y && cursor.py <= q.y + q.h) : null;
    if (r) {
      const py = Math.round(cursor.py) + 0.5;
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(area.x, py); ctx.lineTo(area.x + area.w, py); ctx.stroke();
      ctx.setLineDash([]);
      const valor = proyeccionY(r.esc, r.y, r.h).dePx(cursor.py);
      const t = formatear(valor, r.formato);
      ctx.font = `11px ${FUENTE}`;
      const w = ctx.measureText(t).width + 8;
      const bx = r.lado === 'izq' ? area.x - w - 1 : area.x + area.w + 1;
      ctx.fillStyle = tema.tinta; ctx.fillRect(bx, py - 8, w, 16);
      ctx.fillStyle = tema.fondo; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, bx + 4, py);
    }
    // Fecha bajo el eje.
    const tx = cfg.ejeX === 'numero' ? formatear(x, cfg.formatoX ?? 'numero') : (cfg.formatoX ?? fechaCorta)(x);
    ctx.font = `11px ${FUENTE}`;
    const w = ctx.measureText(tx).width + 10;
    const bx = Math.max(0, Math.min(W - w, px - w / 2));
    ctx.fillStyle = tema.tinta; ctx.fillRect(bx, y1 + 3, w, 17);
    ctx.fillStyle = tema.fondo; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(tx, bx + 5, y1 + 6);

    const cab = cfg.ejeX === 'numero' ? tx : fecha(x);
    if (cursor.propio) mostrarRotulo(fig.rotulo, fig.zona, px, cursor.py, cab, filas);
    else fig.rotulo.hidden = true;
    if (cursor.teclado) fig.vivo.textContent = `${cab}. ${filas.map(f => `${f.nombre} ${f.valor}`).join('. ')}`;
    yo.ultimoCursor = { x, i, serieCercana: S.find(s => !s.oculta && !s.vacia && s.panel === (r?.p.id ?? P[0].p.id))?.id };
  }

  // ---------------------------------------------------------------- leyenda, botones y tabla
  function pintarCabecera() {
    pintarLeyenda(fig.leyenda, S.filter(s => s.leyenda !== false).map(s => ({
      id: s.id, nombre: s.nombre ?? s.id, color: s.tipo === 'velas' ? 'var(--sube)' : s.css, oculta: s.oculta,
      forma: s.tipo === 'linea' || s.tipo === 'area' ? 'linea' : 'cuadro',
    })), id => { ocultas.has(id) ? ocultas.delete(id) : ocultas.add(id); normalizar(); pintarCabecera(); yo.pedirDibujo(); });
  }

  function tabla() {
    const v = vista();
    const xs = xsReferencia();
    const [i0, i1] = tramoVisible(xs, v.desde, v.hasta);
    const vis = S.filter(s => !s.oculta && !s.vacia);
    const cab = [cfg.ejeX === 'numero' ? 'x' : 'Fecha'];
    for (const s of vis) {
      if (s.tipo === 'velas') cab.push(`${s.nombre}: apertura`, 'máximo', 'mínimo', 'cierre');
      else if (s.tipo === 'banda') cab.push(`${s.nombre}: inferior`, 'superior');
      else cab.push(s.nombre ?? s.id);
    }
    const filas = [];
    for (let i = Math.max(0, i0); i <= i1; i++) {
      const x = xs[i];
      if (x < v.desde || x > v.hasta) continue;
      const fila = [cfg.ejeX === 'numero' ? numero(x) : fechaCorta(x)];
      for (const s of vis) {
        const k = valorEn(s, x);
        const f = val => (k === null ? '' : formatear(val, cfg.paneles.find(p => p.id === s.panel)?.formato ?? 'numero'));
        if (s.tipo === 'velas') fila.push(f(s.a?.[k]), f(s.max?.[k]), f(s.min?.[k]), f(s.c?.[k]));
        else if (s.tipo === 'banda') fila.push(f(s.inf?.[k]), f(s.sup?.[k]));
        else fila.push(f(s.y?.[k]));
      }
      filas.push(fila);
    }
    return construirTabla(cfg.titulo ?? 'Datos', cab, filas);
  }

  function mostrarTabla(si = !tablaVisible) {
    tablaVisible = si;
    fig.tablaCaja.hidden = !si;
    fig.tablaCaja.replaceChildren(...(si ? [tabla()] : []));
    if (bTabla) bTabla.setAttribute('aria-pressed', String(si));
  }

  let bTabla = null;
  if (cfg.botones !== false) {
    boton(fig.botones, 'Todo', 'Ver todo el periodo (doble clic o tecla 0)', () => ponerRango(ext[0], ext[1]));
    boton(fig.botones, 'PNG', 'Descargar la gráfica como imagen', () => api.descargarPng());
    bTabla = boton(fig.botones, 'Tabla', 'Ver los datos como tabla', () => mostrarTabla());
    bTabla.setAttribute('aria-pressed', 'false');
  }

  // ---------------------------------------------------------------- montaje
  const yo = programarDibujo(fig.zona, () => {
    const t0 = performance.now();
    dibujar();
    api.msDibujo = performance.now() - t0;
    if (tablaVisible) mostrarTabla(true);
  });
  const interno = {
    rangoDesdeGrupo(d, h) { ponerRango(d, h, 'grupo'); },
    cursorDesdeGrupo(x) { cursor = x === null ? null : { x, py: 0, propio: false }; dibujarCapa(); },
  };
  if (cfg.grupo) { if (!grupos.has(cfg.grupo)) grupos.set(cfg.grupo, new Set()); grupos.get(cfg.grupo).add(interno); }

  const api = {
    raiz: fig.raiz,
    msDibujo: 0,   // lo que tardó el último dibujo de la base (para medir)
    /** Datos: { x: sesiones, series: { id: valores | { x?, y?, a?, max?, min?, c?, inf?, sup? } } }. */
    poner(d) {
      const ancho = rango ? rango[1] - rango[0] : null;
      datos = d ?? { x: [] };
      normalizar();
      pintarCabecera();
      if (rango && seguirFinal) rango = [ext[1] - ancho, ext[1]];
      if (rango) ponerRango(rango[0], rango[1], 'datos'); else yo.pedirDibujo();
    },
    rango(d, h) { if (d === undefined) return [...(rango ?? ext)]; ponerRango(d, h); },
    todo() { ponerRango(ext[0], ext[1]); },
    opciones(cambios) { cfg = { ...cfg, ...cambios }; normalizar(); pintarCabecera(); yo.pedirDibujo(); },
    /** Cambia la escala de un panel: 'lineal' | 'log' | 'porcentaje'. */
    escala(panel, escala) { cfg.paneles = cfg.paneles.map(p => (p.id === panel ? { ...p, escala } : p)); yo.pedirDibujo(); },
    cursor(x) { ponerCursor(x === null ? null : { x, py: 0, propio: false }); },
    png() { return componerPng(cfg.titulo, [base], S.filter(s => !s.oculta && s.leyenda !== false).map(s => ({ nombre: s.nombre, color: s.color }))); },
    async descargarPng(nombre) { descargar(await api.png(), nombre ?? nombreFichero(cfg.titulo)); },
    tabla, mostrarTabla,
    redibujar() { yo.pedirDibujo(); },
    destruir() {
      yo.destruir(); quitarManos(); clearTimeout(tPedir);
      grupos.get(cfg.grupo)?.delete(interno);
      fig.raiz.remove();
    },
  };

  const quitarManos = conectarManos(fig.zona, {
    disp: () => disp, vista, ext: () => ext, ponerRango, ponerCursor, cursor: () => cursor,
    pulsar: () => { if (cfg.alPulsar && yo.ultimoCursor) cfg.alPulsar(yo.ultimoCursor.x, yo.ultimoCursor.serieCercana); },
    xs: xsReferencia,
  });

  normalizar();
  pintarCabecera();
  return api;
}
