// La tabla de la clasificación, ordenable, con la comparación con el mono al lado de cada cifra y su glosario.
import { h } from '../../controles.js';
import { numero, porcentaje, anio } from '../../formato.js';
import { punto, explica } from './comun.js';

const puntos = (v) => `${numero(v * 100, 1, { signo: true })} p.`;

export function crearClasificacion(est) {
  let filas = null, entrada = null, vidas = {}, orden = 'rpt', sentido = -1, elegida = null;
  const cuerpo = h('div', {});

  const nombre = (f) => est[f.etiqueta]?.nombre ?? f.etiqueta;
  const COLUMNAS = [
    { id: 'nombre', titulo: 'Estrategia', valor: nombre, sentido: 1 },
    { id: 'rpt', titulo: 'Gana al año', valor: (f) => f.rpt, texto: (f) => porcentaje(f.rpt, { signo: true }),
      que: 'Lo que crece al año, de media compuesta, el dinero invertido siguiendo la estrategia, ya pagados comisiones y costes. No descuenta la inflación (los precios suben alrededor de un 2 % al año): para saber si una estrategia es buena, mira las dos columnas siguientes.' },
    { id: 'mono', titulo: 'Frente al mono', valor: (f) => (f.frenteMono ? f.frenteMono.media : f.esMono ? 0 : NaN),
      texto: (f) => {
        if (f.esMono) return 'es el mono';
        const m = f.frenteMono;
        if (!m || !Number.isFinite(m.media)) return '—';
        const dudosa = !(Math.abs(m.media) > m.margen);
        return h('span', { class: 'vi-doble' }, h('span', { class: dudosa ? '' : m.media > 0 ? 'sube' : 'baja' }, `${puntos(m.media)}${Number.isFinite(m.margen) ? ` ± ${numero(m.margen * 100, 1)}` : ''}`),
          h('small', {}, dudosa ? 'puede ser suerte' : m.media > 0 ? 'más que el mono' : 'menos que el mono'));
      },
      que: 'Puntos porcentuales al año de más (+) o de menos (−) que elegir al azar. El «±» es lo que la suerte sola podría mover esa cifra con los años medidos: si la diferencia es menor, no significa nada. Es orientativo, y entre tantas estrategias alguna se saldrá del margen por pura casualidad.' },
    { id: 'ventaja', titulo: 'Frente al índice', valor: (f) => f.ventaja, texto: (f) => `${puntos(f.ventaja)}`,
      que: 'Puntos al año de más o de menos que tener toda la bolsa junta (el índice, con dividendos).' },
    { id: 'volatilidad', titulo: 'Vaivén anual', valor: (f) => f.volatilidad, texto: (f) => porcentaje(f.volatilidad), sentido: 1,
      que: 'Volatilidad: cuánto sube y baja en un año normal. Más alto, más sobresaltos.' },
    { id: 'caida', titulo: 'Peor caída', valor: (f) => f.caidaMaxima, texto: (f) => porcentaje(f.caidaMaxima),
      que: 'La mayor bajada desde un máximo hasta el suelo siguiente. Ojo: unas estrategias guardan más dinero en el banco que otras, y las que guardan más caen menos sin que eso quiera decir que elijan mejor.' },
    { id: 'sharpe', titulo: 'Sharpe', valor: (f) => f.sharpe, texto: (f) => `${numero(f.sharpe, 2)}`,
      que: 'Sharpe: lo ganado por encima del interés sin riesgo por cada punto de vaivén. Más alto es mejor; 0 significa que no compensó arriesgar.' },
    { id: 'ruina', titulo: 'Se arruinan', valor: (f) => f.ruinaAnual, texto: (f) => `${porcentaje(f.ruinaAnual)} al año`, sentido: 1,
      que: 'Qué parte de sus inversores desaparece cada año porque no puede pagar sus gastos o sus deudas.' },
    { id: 'crias', titulo: 'Divisiones', valor: (f) => f.nacidos, texto: (f) => `${numero(f.nacidos, 0)} ${f.nacidos === 1 ? 'hija' : 'hijas'}`,
      que: 'Cuántas veces un inversor de la estrategia se hizo tan rico que se dividió en dos.' },
    { id: 'vida', titulo: 'Vida de los arruinados', valor: (f) => vidas[f.etiqueta] ?? NaN, texto: (f) => (vidas[f.etiqueta] === undefined ? 'ninguno' : `${numero(vidas[f.etiqueta], 1)} años`),
      que: 'Cuántos años aguantaron, de media, los que acabaron arruinados.' },
    { id: 'cuota', titulo: 'Parte del dinero', valor: (f) => f.cuotaFinal, texto: (f) => porcentaje(f.cuotaFinal),
      que: 'Qué parte del dinero de todos los inversores tiene hoy la estrategia.' },
    { id: 'n', titulo: 'Quedan', valor: (f) => f.inversoresFinal, texto: (f) => `${numero(f.inversoresFinal, 0)} inv.`, que: 'Inversores vivos hoy con esta estrategia.' },
  ];

  function pintar() {
    if (!filas) { cuerpo.replaceChildren(explica('Todavía no hay datos suficientes (hacen falta al menos tres meses): avanza la simulación.')); return; }
    const col = COLUMNAS.find((c) => c.id === orden), con = (v) => (typeof v === 'string' || v === v ? 0 : 1);
    const lista = filas.slice().sort((a, b) => {
      const x = col.valor(a), y = col.valor(b);
      return con(x) - con(y) || (typeof x === 'string' ? x.localeCompare(y, 'es') : x - y) * sentido || 0;
    });
    const anios = entrada.dias / 252;
    const cabeza = h('tr', {}, COLUMNAS.map((c) => h('th', { scope: 'col', 'aria-sort': c.id === orden ? (sentido < 0 ? 'descending' : 'ascending') : null },
      h('button', { type: 'button', class: 'vi-orden', title: c.que || null, onclick: () => { if (orden === c.id) sentido = -sentido; else { orden = c.id; sentido = c.sentido ?? -1; } pintar(); } },
        c.titulo, c.id === orden ? (sentido < 0 ? ' ▾' : ' ▴') : ''))));
    const tbody = h('tbody', {}, lista.map((f) => h('tr', { class: f.esMono ? 'vi-mono' : null },
      h('th', { scope: 'row' }, h('span', { class: 'vi-quien' }, punto(f.familia), h('button', { type: 'button', class: 'enlace vi-nombre', 'aria-expanded': String(elegida === f.etiqueta), onclick: () => { elegida = elegida === f.etiqueta ? null : f.etiqueta; pintar(); } }, nombre(f), f.inversoresFinal ? null : h('small', { class: 'vi-fin' }, '(extinguida)')))),
      COLUMNAS.slice(1).map((c) => h('td', {}, c.texto(f))))));
    const caja = h('div', { class: 'desplazable vi-clasificacion' }, h('table', { class: 'tabla' }, h('thead', {}, cabeza), tbody));
    const antes = cuerpo.querySelector('.vi-clasificacion');
    const e = elegida && est[elegida];
    cuerpo.replaceChildren(...[
      explica(`Medido desde el ${anio(entrada.desde)} hasta el ${anio(entrada.desde + entrada.dias - 1)} (${numero(anios, 1)} años)${entrada.desde ? '; los primeros años son de rodaje y no cuentan' : ''}. Las ganancias no descuentan la inflación. Pulsa un título para ordenar y un nombre para saber qué hace; si no caben todas las columnas, desliza la tabla hacia un lado. La fila marcada es el mono.`),
      e ? h('div', { class: 'vi-ficha' }, h('p', {}, h('strong', {}, `${e.nombre}. `), e.descripcion), h('p', { class: 'explica' }, e.representa)) : null,
      caja,
      h('details', {}, h('summary', {}, 'Qué significa cada columna'), h('dl', { class: 'vi-glosario' }, COLUMNAS.slice(1).map((c) => [h('dt', {}, c.titulo), h('dd', {}, c.que)])))].filter(Boolean));
    if (antes) { caja.scrollLeft = antes.scrollLeft; caja.scrollTop = antes.scrollTop; }
  }

  pintar();
  return {
    raiz: cuerpo,
    poner(f, e, v) { filas = f; entrada = e; vidas = v; pintar(); },
  };
}
