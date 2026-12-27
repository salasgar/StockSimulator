// La tabla de empresas: se ordena pulsando las cabeceras, se filtra por texto y sector, y deja elegir hasta 8 para comparar.
import { h, boton, seleccion } from '../../controles.js';
import { minigrafica } from '../../graficas/graficas.js';
import { F, variacion, tarjeta } from './comun.js';

const COLUMNAS = [
  { id: 'simbolo', nombre: 'Empresa', valor: (f) => f.nombre },
  { id: 'sectorNombre', nombre: 'Sector', valor: (f) => f.sectorNombre },
  { id: 'precio', nombre: 'Precio', valor: (f) => f.precio, pinta: (f) => F.precio(f.precio), ayuda: 'Lo que cuesta hoy una acción' },
  { id: 'd1', nombre: 'Día', valor: (f) => f.variacion.d1, pinta: (f) => variacion(f.variacion.d1), ayuda: 'Cambio del precio desde ayer' },
  { id: 'd21', nombre: 'Mes', valor: (f) => f.variacion.d21, pinta: (f) => variacion(f.variacion.d21), ayuda: 'Cambio en el último mes' },
  { id: 'd252', nombre: 'Año', valor: (f) => f.variacion.d252, pinta: (f) => variacion(f.variacion.d252), ayuda: 'Cambio en el último año' },
  { id: 'capitalizacion', nombre: 'Capitalización', valor: (f) => f.capitalizacion, pinta: (f) => F.eur(f.capitalizacion), ayuda: 'Precio de una acción por el número de acciones: lo que vale la empresa entera en bolsa' },
  { id: 'per', nombre: 'PER', valor: (f) => f.per, pinta: (f) => F.veces(f.per), ayuda: 'Precio dividido por el beneficio anual por acción: cuántos años de beneficios cuesta' },
  { id: 'pvc', nombre: 'P/VC', valor: (f) => f.pvc, pinta: (f) => F.veces(f.pvc), ayuda: 'Precio dividido por el valor contable (lo que tiene menos lo que debe)' },
  { id: 'dividendo', nombre: 'Dividendo', valor: (f) => f.dividendo, pinta: (f) => F.pct(f.dividendo), ayuda: 'Dinero repartido al año, como porcentaje del precio' },
  { id: 'volatilidad', nombre: 'Volatilidad', valor: (f) => f.volatilidad, pinta: (f) => F.pct(f.volatilidad), ayuda: 'Cuánto se mueve el precio en un año: cuanto más alta, más sustos' },
];

/** Devuelve { raiz, poner(filas), repintar() }. alAbrir(id), alComparar(ids). */
export function tablaEmpresas(sectores, { alAbrir, alComparar }) {
  let filas = [], orden = 'capitalizacion', sentido = -1, texto = '', sector = '';
  const elegidas = new Set();
  const cuerpo = h('tbody'), aviso = h('p', { class: 'explica', 'aria-live': 'polite' });
  const bComparar = boton('Comparar', () => alComparar([...elegidas]), { disabled: true });
  const cabeceras = COLUMNAS.map((c) => h('th', { scope: 'col', title: c.ayuda }, h('button', { type: 'button', class: 'vm-orden', onclick: () => {
    sentido = orden === c.id ? -sentido : (c.id === 'simbolo' || c.id === 'sectorNombre' ? 1 : -1); orden = c.id; pintar();
  } }, c.nombre)));
  const columnaDe = () => COLUMNAS.find((c) => c.id === orden);

  function pintar() {
    const col = columnaDe(), q = texto.trim().toLowerCase();
    cabeceras.forEach((th, i) => {
      const activo = COLUMNAS[i].id === orden;
      th.setAttribute('aria-sort', activo ? (sentido > 0 ? 'ascending' : 'descending') : 'none');
    });
    const vistas = filas.filter((f) => (!sector || f.sector === sector) && (!q || `${f.nombre} ${f.simbolo}`.toLowerCase().includes(q)))
      .sort((a, b) => {
        const x = col.valor(a), y = col.valor(b);
        if (typeof x === 'string') return sentido * x.localeCompare(y, 'es');
        const nx = x !== x, ny = y !== y;
        return nx || ny ? nx - ny : sentido * (x === y ? 0 : x > y ? 1 : -1);
      });
    cuerpo.replaceChildren(...vistas.map((f) => h('tr', {},
      h('td', { class: 'vm-fija' }, h('div', { class: 'vm-quien' },
        h('input', { type: 'checkbox', checked: elegidas.has(f.id), 'aria-label': `Elegir ${f.nombre} para comparar`, onchange: (e) => {
          if (e.target.checked && elegidas.size >= 8) { e.target.checked = false; aviso.textContent = 'Se pueden comparar 8 como mucho.'; return; }
          if (e.target.checked) elegidas.add(f.id); else elegidas.delete(f.id);
          estado();
        } }),
        h('button', { type: 'button', class: 'vm-empresa', onclick: () => alAbrir(f.id), title: f.nombre }, h('strong', {}, f.simbolo), h('span', {}, f.nombre)))),
      COLUMNAS.slice(1).map((c) => h('td', {}, c.pinta ? c.pinta(f) : c.valor(f))),
      h('td', {}, f.mini ? minigrafica(f.mini, { ancho: 80, alto: 24, etiqueta: `Precio de ${f.nombre} en el último año` }) : '—'))));
  }
  function estado() {
    bComparar.disabled = elegidas.size === 0;
    bComparar.textContent = elegidas.size ? `Comparar ${elegidas.size}` : 'Comparar';
    aviso.textContent = '';
  }

  const filtro = h('input', { class: 'campo', type: 'search', placeholder: 'Buscar empresa', 'aria-label': 'Buscar empresa', oninput: (e) => { texto = e.target.value; pintar(); } });
  const porSector = seleccion('Sector', [{ valor: '', nombre: 'Todos los sectores' }, ...sectores.map((s) => ({ valor: s.id, nombre: s.nombre }))], '', (v) => { sector = v; pintar(); });
  const raiz = tarjeta('Las empresas',
    'Cada fila es una empresa. Pulsa su nombre para ver su ficha, o una cabecera para ordenar. Marca hasta 8 casillas y pulsa «Comparar» para ver sus precios juntos. La última columna es el dibujo del precio en el último año.',
    h('div', { class: 'fila-botones' }, filtro, porSector, bComparar),
    aviso,
    h('div', { class: 'desplazable vm-alta', tabindex: '0' }, h('table', { class: 'tabla vm-empresas' },
      h('thead', {}, h('tr', {}, cabeceras, h('th', { scope: 'col' }, 'Último año'))), cuerpo)),
    h('details', { class: 'vm-glosario' }, h('summary', {}, '¿Qué significan las columnas?'),
      h('dl', {}, COLUMNAS.filter((c) => c.ayuda).map((c) => [h('dt', {}, c.nombre), h('dd', {}, c.ayuda)]))));

  return { raiz, poner(nuevas) { filas = nuevas; pintar(); } };
}
