// Minigráfica (sparkline) para tablas: una línea de 1,5 px sin ejes, con el último punto marcado. Se dibuja al momento
// (sin observadores), porque en una tabla de 60 empresas hay 60. Color por defecto: «sube» si acaba por encima del
// principio y «baja» si no; el texto de la fila ya dice la variación.
//   const lienzo = minigrafica(valores, { ancho: 80, alto: 22, color?, etiqueta? })
import { prepararLienzo, leerTema } from './lienzo.js';
import { extremos } from './escalas.js';

export function minigrafica(valores, { ancho = 80, alto = 22, color, etiqueta, lienzo } = {}) {
  const c = lienzo ?? document.createElement('canvas');
  c.className = 'gr-mini';
  c.style.width = ancho + 'px';
  c.style.height = alto + 'px';
  c.setAttribute('role', 'img');
  if (etiqueta) c.setAttribute('aria-label', etiqueta);
  const pintar = () => {
    const tema = leerTema(c.isConnected ? c : document.documentElement);
    const { ctx } = prepararLienzo(c, ancho, alto);
    const n = valores?.length ?? 0;
    const e = n ? extremos(valores, 0, n - 1) : null;
    if (!e) return;
    let i0 = 0; while (i0 < n && !(valores[i0] === valores[i0])) i0++;
    let i1 = n - 1; while (i1 > i0 && !(valores[i1] === valores[i1])) i1--;
    const col = tema.resolver(color ?? (valores[i1] >= valores[i0] ? '--sube' : '--baja'));
    const [lo, hi] = e[1] > e[0] ? e : [e[0] - 1, e[0] + 1];
    const aX = i => 2 + (i / Math.max(1, n - 1)) * (ancho - 6);
    const aY = v => 2 + (1 - (v - lo) / (hi - lo)) * (alto - 4);
    const paso = Math.max(1, Math.floor(n / (ancho * 2)));
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    let abierto = false;
    for (let i = 0; i < n; i += paso) {
      const v = valores[i];
      if (!(v === v)) { abierto = false; continue; }
      if (abierto) ctx.lineTo(aX(i), aY(v)); else { ctx.moveTo(aX(i), aY(v)); abierto = true; }
    }
    ctx.lineTo(aX(i1), aY(valores[i1]));
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(aX(i1), aY(valores[i1]), 2, 0, 2 * Math.PI); ctx.fill();
  };
  // Si aún no está en el documento, se pinta en cuanto entre (las variables CSS hacen falta para el color).
  if (c.isConnected) pintar(); else requestAnimationFrame(pintar);
  c.repintar = pintar;
  return c;
}
