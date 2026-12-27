// Demostración de todas las gráficas con datos inventados (demo-graficas.html). No la usa la aplicación.
import {
  crearGrafica, crearDispersion, crearCalor, crearMapaMercado, crearHistograma, crearArbol, minigrafica,
} from './graficas.js';
import { SECTORES, FAMILIAS } from '../../motor/contratos.js';
import { porcentaje, euros } from '../formato.js';

// ---------------------------------------------------------------- azar reproducible
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const azar = mulberry32(20261227);
const normal = () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());
const student = nu => { let c = 0; for (let i = 0; i < nu; i++) { const z = normal(); c += z * z; } return normal() / Math.sqrt(c / nu); };

const ANIO = 252, ANIOS = 40, N = ANIO * ANIOS;
const x = Float64Array.from({ length: N }, (_, i) => i);

// Índice: volatilidad que se agrupa (GARCH), colas gordas, una burbuja y dos crashes.
const indice = new Float64Array(N), volumen = new Float64Array(N), per = new Float64Array(N), tipo = new Float64Array(N);
const rent = new Float64Array(N);
{
  let p = 1000, s2 = 0.0001, t = 0.03, pe = 15;
  for (let i = 0; i < N; i++) {
    const anio = i / ANIO;
    let mu = 0.07 / ANIO;
    if (anio > 19 && anio < 23.5) mu = 0.30 / ANIO;                // burbuja
    if (anio >= 23.5 && anio < 23.5 + 50 / ANIO) mu = -0.011;      // su crash
    if (anio >= 11 && anio < 11 + 30 / ANIO) mu = -0.012;          // otro crash
    const r = mu + Math.sqrt(s2) * student(5) * 0.8;
    s2 = 0.000002 + 0.09 * r * r + 0.9 * s2;
    p *= Math.exp(r);
    rent[i] = Math.exp(r) - 1;
    indice[i] = p;
    volumen[i] = 1e6 * (0.6 + Math.abs(r) * 60 + azar() * 0.4);
    pe = Math.max(6, pe * Math.exp(r * 0.9) * (1 - 0.0004) + 0.006);
    per[i] = pe;
    if (i % 21 === 0) t = Math.max(0, Math.min(0.1, t + (anio > 19 && anio < 23 ? 0.0015 : 0) + normal() * 0.0012 + (0.03 - t) * 0.02));
    tipo[i] = t;
  }
}
const media = (ys, k) => { const o = new Float64Array(ys.length).fill(NaN); let s = 0; for (let i = 0; i < ys.length; i++) { s += ys[i]; if (i >= k) s -= ys[i - k]; if (i >= k - 1) o[i] = s / k; } return o; };

const franjas = [
  { desde: 11 * ANIO, hasta: 11 * ANIO + 30, clase: 'crash' },
  { desde: 19 * ANIO, hasta: 23.5 * ANIO, clase: 'burbuja' },
  { desde: 23.5 * ANIO, hasta: 23.5 * ANIO + 50, clase: 'crash' },
  { desde: 30 * ANIO, hasta: 31.2 * ANIO, clase: 'recesion' },
];
const marcas = [
  { dia: 5 * ANIO + 40, tipo: 'opv', icono: '+', texto: 'OPV de Hidrovia' },
  { dia: 12 * ANIO + 100, tipo: 'quiebra', icono: '×', texto: 'Quiebra de Textiles Brea' },
  { dia: 22 * ANIO + 10, tipo: 'tipos', icono: '↑', texto: 'El banco central sube el tipo 0,5 puntos' },
  { dia: 24 * ANIO, tipo: 'tipos', icono: '↓', texto: 'El banco central baja el tipo 1 punto' },
];

const gIndice = crearGrafica(document.getElementById('g-indice'), {
  titulo: 'Índice global del mercado', alto: 460, grupo: 'tiempo',
  descripcion: 'Con sus medias de 50 y 200 sesiones; debajo, volumen, PER del mercado y tipo de interés oficial.',
  paneles: [
    { id: 'precio', alto: 3, escala: 'log', titulo: 'Puntos' },
    { id: 'volumen', alto: 1, formato: 'compacto', titulo: 'Volumen (títulos)' },
    { id: 'per', alto: 1, formato: 'numero', titulo: 'PER' },
    { id: 'tipo', alto: 1, formato: 'porcentaje', titulo: 'Tipo oficial' },
  ],
  series: [
    { id: 'indice', panel: 'precio', tipo: 'linea', nombre: 'Índice', color: '--serie-1', rotular: true },
    { id: 'mm50', panel: 'precio', tipo: 'linea', nombre: 'Media 50', color: '--serie-2', grosor: 1.5, rotular: true },
    { id: 'mm200', panel: 'precio', tipo: 'linea', nombre: 'Media 200', color: '--serie-7', grosor: 1.5, rotular: true },
    { id: 'volumen', panel: 'volumen', tipo: 'barras', nombre: 'Volumen', color: '--tinta-apagada', leyenda: false },
    { id: 'per', panel: 'per', tipo: 'linea', nombre: 'PER', color: '--serie-3', leyenda: false },
    { id: 'tipo', panel: 'tipo', tipo: 'area', nombre: 'Tipo oficial', color: '--serie-8', leyenda: false },
  ],
  franjas, marcas,
  alPulsar: (dia, serie) => { window.ultimoPulsado = { dia, serie }; },
});
gIndice.poner({ x, series: { indice, mm50: media(indice, 50), mm200: media(indice, 200), volumen, per, tipo } });

for (const b of document.querySelectorAll('#mandos-indice button')) {
  b.addEventListener('click', () => {
    gIndice.escala('precio', b.dataset.escala);
    for (const o of document.querySelectorAll('#mandos-indice button')) o.setAttribute('aria-pressed', String(o === b));
  });
}

// Velas semanales de una empresa, hechas con sus cierres diarios.
const empresa = new Float64Array(N);
{ let p = 2400; for (let i = 0; i < N; i++) { p *= Math.exp((rent[i] * 1.3) + normal() * 0.012); empresa[i] = Math.round(p); } }
const semanas = { x: [], a: [], max: [], min: [], c: [] }, volSem = [];
for (let i = 0; i < N; i += 5) {
  const tramo = empresa.subarray(i, Math.min(N, i + 5));
  semanas.x.push(i); semanas.a.push(i ? empresa[i - 1] : tramo[0]);
  semanas.max.push(Math.max(...tramo)); semanas.min.push(Math.min(...tramo)); semanas.c.push(tramo[tramo.length - 1]);
  volSem.push(volumen.subarray(i, i + 5).reduce((a, v) => a + v, 0) * 0.02);
}
const gVelas = crearGrafica(document.getElementById('g-velas'), {
  titulo: 'Hidrovia (HID) · velas semanales', alto: 380, grupo: 'tiempo',
  descripcion: 'Vela hueca: la semana cerró por encima de su apertura; rellena: por debajo.',
  paneles: [{ id: 'precio', alto: 3, escala: 'lineal', formato: 'dinero', eje: 'der' }, { id: 'vol', alto: 1, formato: 'compacto', eje: 'der', titulo: 'Volumen semanal' }],
  series: [
    { id: 'velas', panel: 'precio', tipo: 'velas', nombre: 'Hidrovia' },
    { id: 'vol', panel: 'vol', tipo: 'barras', nombre: 'Volumen', color: '--tinta-apagada', leyenda: false },
  ],
  marcas: marcas.slice(0, 1),
});
gVelas.poner({ series: { velas: semanas, vol: { x: semanas.x, y: volSem } } });
gVelas.rango(30 * ANIO, 32 * ANIO);

// Índices sectoriales en % desde el inicio visible.
const sectores = {};
const serieSector = SECTORES.map((s, k) => ({ id: s.id, nombre: s.nombre, tipo: 'linea', color: `--serie-${k + 1}` }));
const mensual = Float64Array.from({ length: N / 21 }, (_, i) => i * 21);
SECTORES.forEach(s => {
  const y = new Float64Array(mensual.length); let p = 100;
  for (let i = 0; i < y.length; i++) { const r0 = indice[i * 21] / (indice[Math.max(0, i * 21 - 21)] || 1); p *= 1 + (r0 - 1) * s.beta + normal() * 0.02 + (s.r0 - 0.1) / 12; y[i] = p; }
  sectores[s.id] = y;
});
crearGrafica(document.getElementById('g-sectores'), {
  titulo: 'Índices sectoriales', alto: 340, descripcion: 'Variación desde el principio del tramo visible.',
  paneles: [{ id: 'p', escala: 'porcentaje' }], series: serieSector,
}).poner({ x: mensual, series: sectores });

// Patrimonio por familia: apilada y 100 %.
const fams = Object.keys(FAMILIAS);
const patr = {};
fams.forEach((f, k) => { const y = new Float64Array(mensual.length); let v = 1e9 * (1 + k * 0.2); for (let i = 0; i < y.length; i++) { v *= Math.exp(normal() * 0.05 + (k - 3.5) * 0.001 + 0.004); y[i] = v; } patr[f] = y; });
const gApilada = crearGrafica(document.getElementById('g-apilada'), {
  titulo: 'Patrimonio por familia de estrategias', alto: 300,
  paneles: [{ id: 'p', formato: 'dinero' }],
  series: fams.map(f => ({ id: f, nombre: FAMILIAS[f], tipo: 'apilada', color: `--fam-${f}` })),
});
gApilada.poner({ x: mensual, series: patr });
for (const b of document.querySelectorAll('#mandos-apilada button')) {
  b.addEventListener('click', () => {
    gApilada.opciones({ paneles: [{ id: 'p', formato: 'dinero', apilado: b.dataset.modo }] });
    for (const o of document.querySelectorAll('#mandos-apilada button')) o.setAttribute('aria-pressed', String(o === b));
  });
}

// Banda: un gen, mediana y percentiles 10-90.
const med = new Float64Array(mensual.length), inf = new Float64Array(mensual.length), sup = new Float64Array(mensual.length);
{ let m = 0.5, a = 0.25; for (let i = 0; i < med.length; i++) { m = Math.min(0.9, Math.max(0.1, m + normal() * 0.01)); a = Math.max(0.05, a * (1 - 0.004) + Math.abs(normal()) * 0.002); med[i] = m; inf[i] = Math.max(0, m - a); sup[i] = Math.min(1, m + a * 0.8); } }
crearGrafica(document.getElementById('g-banda'), {
  titulo: 'Gen «nervio» de la estrategia Valor', alto: 260, descripcion: 'Mediana y franja entre los percentiles 10 y 90.',
  paneles: [{ id: 'p', formato: 'numero', min: 0, max: 1 }],
  series: [{ id: 'nervio', tipo: 'banda', nombre: 'Nervio', color: '--fam-valor' }],
}).poner({ series: { nervio: { x: mensual, y: med, inf, sup } } });

// Barras con signo: rentabilidad de cada año.
const anual = { x: [], y: [] };
for (let a = 0; a < ANIOS; a++) { anual.x.push(a * ANIO + ANIO / 2); anual.y.push(indice[Math.min(N - 1, (a + 1) * ANIO - 1)] / (a ? indice[a * ANIO - 1] : 1000) - 1); }
crearGrafica(document.getElementById('g-anual'), {
  titulo: 'Rentabilidad del índice cada año', alto: 260,
  paneles: [{ id: 'p', formato: 'variacion' }],
  series: [{ id: 'r', tipo: 'barras', nombre: 'Rentabilidad', signo: true }],
}).poner({ series: { r: anual } });

// Mapa de mercado.
const items = [];
for (let k = 0; k < 40; k++) {
  const s = SECTORES[k % 8];
  items.push({ id: `E${k}`, nombre: ['HID', 'TBR', 'NUV', 'SOL', 'MAR', 'ACE', 'VIA', 'LUX', 'ORO', 'PAN'][k % 10] + (k >= 10 ? Math.floor(k / 10) : ''),
    grupo: s.id, valor: Math.round(1e11 * Math.exp(normal() * 1.1)), cambio: normal() * 0.022 * s.beta });
}
crearMapaMercado(document.getElementById('g-mapa'), { titulo: 'Mapa del mercado · variación del día', alto: 380, limite: 0.04,
  descripcion: 'Cada rectángulo es una empresa; su tamaño, la capitalización.' })
  .poner({ items, grupos: Object.fromEntries(SECTORES.map(s => [s.id, s.nombre])) });

// Dispersión: rentabilidad frente a cuota, por familia.
const dsp = { x: [], y: [], grupo: [], etiqueta: [] };
for (let i = 0; i < 240; i++) { const g = i % 8; const c = Math.abs(normal()) * 0.06 + 0.01; dsp.x.push(c); dsp.y.push(0.06 - c * (g === 4 ? 0.8 : 0.2) + normal() * 0.025); dsp.grupo.push(g); dsp.etiqueta.push(`Estrategia ${i % 25 + 1}, año ${Math.floor(i / 8) + 1}`); }
crearDispersion(document.getElementById('g-dispersion'), {
  titulo: '¿Se estropea una estrategia al ponerse de moda?', alto: 340,
  ejeX: { nombre: 'Cuota del patrimonio total', formato: 'porcentaje', cero: true },
  ejeY: { nombre: 'Rentabilidad del año siguiente', formato: 'variacion' },
  grupos: fams.map(f => ({ id: f, nombre: FAMILIAS[f], color: `--fam-${f}` })),
}).poner(dsp);

// Dispersión gen × gen coloreada por patrimonio.
const gen = { x: [], y: [], valor: [] };
for (let i = 0; i < 700; i++) { const a = azar(), b = azar(); gen.x.push(a); gen.y.push(Math.min(1, Math.max(0, b * 0.6 + a * 0.3 + normal() * 0.08))); gen.valor.push(Math.exp(2 * a - b + normal() * 0.4) * 1e8); }
crearDispersion(document.getElementById('g-genes'), {
  titulo: 'Nervio frente a sensibilidad al tipo', alto: 340, nombreValor: 'Patrimonio', formatoValor: 'dinero',
  ejeX: { nombre: 'Nervio', formato: 'numero', min: 0, max: 1 }, ejeY: { nombre: 'Sensibilidad al tipo', formato: 'numero', min: 0, max: 1 },
  descripcion: 'Más oscuro, más patrimonio.',
}).poner(gen);

// Mapa de calor: rentabilidad según el régimen.
const regs = ['Alcista', 'Burbuja', 'Crash', 'Recuperación'];
crearCalor(document.getElementById('g-calor'), {
  titulo: 'Rentabilidad anual según el régimen del mercado', alto: 340, formato: 'variacion',
  filas: fams.map(f => FAMILIAS[f]), columnas: regs, invertir: false,
}).poner({ valores: fams.flatMap(() => regs.map((r, j) => [0.12, 0.3, -0.35, 0.2][j] + normal() * 0.08)) });

// Histograma de rentabilidades diarias.
const gHist = crearHistograma(document.getElementById('g-histograma'), {
  titulo: 'Rentabilidades diarias del índice', alto: 300, nombreX: 'Rentabilidad del día', formato: 'variacion', cubos: 61,
});
gHist.poner({ valores: rent, min: -0.06, max: 0.06 });
for (const b of document.querySelectorAll('#mandos-hist button')) {
  b.addEventListener('click', () => {
    gHist.raiz.remove();
    const g2 = crearHistograma(document.getElementById('g-histograma'), {
      titulo: 'Rentabilidades diarias del índice', alto: 300, nombreX: 'Rentabilidad del día', formato: 'variacion', cubos: 61, logY: b.dataset.log === 'si',
    });
    g2.poner({ valores: rent, min: -0.06, max: 0.06 });
    gHist.raiz = g2.raiz;
    for (const o of document.querySelectorAll('#mandos-hist button')) o.setAttribute('aria-pressed', String(o === b));
  });
}

// Árbol genealógico.
const nodos = [];
{
  let id = 0;
  const vivos = [];
  for (let k = 0; k < 10; k++) { const n = { id: id++, padre: null, nace: 0, muere: null, patrimonio: 1e8, familia: fams[k % 8] }; nodos.push(n); vivos.push(n); }
  for (let m = 1; m < ANIOS * 12; m++) {
    for (const n of vivos.slice()) {
      if (n.muere !== null) continue;
      n.patrimonio *= Math.exp(normal() * 0.08 + 0.005);
      if (azar() < 0.004 || n.patrimonio < 2e7) { n.muere = m * 21; vivos.splice(vivos.indexOf(n), 1); continue; }
      if (n.patrimonio > 3e8 && vivos.length < 60) {
        n.patrimonio /= 2;
        const h = { id: id++, padre: n.id, nace: m * 21, muere: null, patrimonio: n.patrimonio, familia: n.familia };
        nodos.push(h); vivos.push(h);
      }
    }
  }
}
crearArbol(document.getElementById('g-arbol'), { titulo: 'Dinastías de inversores', alto: 420,
  descripcion: 'Cada línea, una vida; grosor según el patrimonio. Las ramas extinguidas, plegadas.' })
  .poner({ nodos, hoy: N });

// Minigráficas en una tabla.
const tbody = document.querySelector('#t-mini tbody');
for (const it of items.slice(0, 6)) {
  const serie = Float64Array.from({ length: ANIO }, (_, i) => 20 + 30 * Math.exp(Math.sin(i / 30 + (it.valor % 7)) * 0.08 + it.cambio * i * 0.04));
  const tr = document.createElement('tr');
  const v = serie[serie.length - 1] / serie[0] - 1;
  tr.innerHTML = `<td>${it.nombre}</td><td class="cifra">${euros(serie[ANIO - 1])}</td><td></td><td class="cifra ${v >= 0 ? 'sube' : 'baja'}">${porcentaje(v, { signo: true })}</td>`;
  tr.children[2].append(minigrafica(serie, { etiqueta: `${it.nombre} en el último año` }));
  tbody.append(tr);
}

// 50 000 puntos para medir.
const N50 = 50400;
const x50 = Float64Array.from({ length: N50 }, (_, i) => i), y50 = new Float64Array(N50);
{ let p = 100; for (let i = 0; i < N50; i++) { p *= Math.exp(0.0003 + normal() * 0.01); y50[i] = p; } }
const g50 = crearGrafica(document.getElementById('g-rendimiento'), {
  titulo: '50 400 sesiones (200 años) en una serie', alto: 280, paneles: [{ id: 'p', escala: 'log' }],
  series: [{ id: 's', tipo: 'linea', nombre: 'Precio' }],
});
g50.poner({ x: x50, series: { s: y50 } });

/** Mide cuánto tarda cada dibujo (ms) al acercar, alejar y desplazar 60 veces la serie de 50 000 puntos. */
async function medirRendimiento() {
  const t = [];
  g50.raiz.scrollIntoView({ block: 'center' });   // fuera de la vista no se dibuja (a propósito)
  const fotograma = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  for (let k = 0; k < 60; k++) {
    if (k < 40) { const f = k < 20 ? k / 20 : (40 - k) / 20; const span = N50 * (1 - 0.97 * f); g50.rango(N50 - span, N50); }
    else { const span = N50 / 4, d = ((k - 40) / 20) * (N50 - span); g50.rango(d, d + span); }
    await fotograma();
    t.push(g50.msDibujo);
  }
  t.sort((a, b) => a - b);
  return { dibujos: t.length, mediana: t[t.length >> 1], p90: t[Math.floor(t.length * 0.9)], max: t[t.length - 1] };
}

// Tema.
const bTema = document.getElementById('tema');
const temaActual = () => document.documentElement.dataset.tema ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
const rotularTema = () => { bTema.textContent = temaActual() === 'oscuro' ? 'Cambiar a claro' : 'Cambiar a oscuro'; };
bTema.addEventListener('click', () => { document.documentElement.dataset.tema = temaActual() === 'oscuro' ? 'claro' : 'oscuro'; rotularTema(); });
rotularTema();

window.demo = { gIndice, gVelas, gApilada, g50, medirRendimiento, listo: true };
