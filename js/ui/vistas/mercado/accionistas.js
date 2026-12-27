// De quién es una empresa: el reparto de sus acciones en el tiempo, lo que ha cambiado este mes y los mayores accionistas.
import { h, boton } from '../../controles.js';
import { crearGrafica } from '../../graficas/graficas.js';
import { porcentaje, puntos } from '../../formato.js';
import { F, tabla } from './comun.js';

const RESTO = [
  { id: 'fondos', nombre: 'Fondos de inversión', de: ['fondo-indice', 'fondo-equi'], color: '--tinta-2' },
  { id: 'creador', nombre: 'Creador de mercado', de: ['creador'], color: '--tinta-apagada' },
  { id: 'instituciones', nombre: 'Banco, banco central y economía real', de: ['banco', 'central', 'real'], color: '--gr-eje' },
];

/** Los grupos que se pintan: las familias de estrategias que juegan y las instituciones. */
function grupos(info) {
  const porFamilia = new Map();
  for (const e of info.estrategias) {
    if (!porFamilia.has(e.familia)) porFamilia.set(e.familia, []);
    porFamilia.get(e.familia).push(e.etiqueta);
  }
  return [...[...porFamilia].map(([f, de]) => ({ id: f, nombre: info.familias[f]?.nombre ?? info.familias[f] ?? f, de, color: `--fam-${f}` })), ...RESTO];
}

/** ficha se pasa a `ponerFicha`; la serie llega sola. Devuelve { nodos, ponerSerie(r), ponerFicha(f) }. */
export function accionariado(ctx, cliente, id) {
  const G = grupos(cliente.info);
  const caja = h('div', { class: 'vm-graficas' });
  const grafica = ctx.g(crearGrafica(caja, {
    titulo: '¿De quién es la empresa?', alto: 260, grupo: 'reparto',
    descripcion: 'Reparto de las acciones a fin de cada mes entre los tipos de inversor (cada color es una familia de estrategias; los grises son instituciones). Suman el 100 %.',
    paneles: [{ id: 'parte', formato: 'porcentaje', apilado: '100' }],
    series: G.map((g) => ({ id: g.id, panel: 'parte', nombre: g.nombre, tipo: 'apilada', color: g.color })),
  }));
  const cambios = h('div'), mayores = h('div');

  return {
    grafica: caja, cambios, mayores,
    consulta: { serie: 'accionariado', claves: [`parte:*:${id}`], puntos: 3000, reduce: 'ultimo' },
    ponerSerie(r) {
      const series = {};
      for (const g of G) {
        const s = new Float32Array(r.x.length);
        for (const quien of g.de) {
          const y = r.y[`parte:${quien}:${id}`];
          if (y) for (let k = 0; k < s.length; k++) s[k] += y[k] || 0;
        }
        series[g.id] = s;
      }
      grafica.poner({ x: r.x, series });
      const n = r.x.length;
      if (n < 2) { cambios.replaceChildren(h('p', { class: 'explica' }, 'Hacen falta dos meses para saber quién ha comprado y quién ha vendido.')); return; }
      const filas = G.map((g) => ({ nombre: g.nombre, antes: series[g.id][n - 2], ahora: series[g.id][n - 1] }))
        .filter((f) => f.antes > 0.0005 || f.ahora > 0.0005).sort((a, b) => (b.ahora - b.antes) - (a.ahora - a.antes));
      cambios.replaceChildren(tabla(['Grupo', 'Hace un mes', 'Ahora', 'Cambio'], filas.map((f) => {
        const d = f.ahora - f.antes;
        const hay = Math.abs(d) >= 0.0005;
        return [f.nombre, porcentaje(f.antes), porcentaje(f.ahora),
          h('span', { class: !hay ? '' : d > 0 ? 'sube' : 'baja' }, hay ? `${d > 0 ? 'compra' : 'vende'} ${puntos(d, { signo: true })}` : 'igual')];
      })));
    },
    ponerFicha(f) {
      const nombreE = Object.fromEntries(cliente.info.estrategias.map((e) => [e.etiqueta, e.nombre]));
      const hayInversor = cliente.vistas.some((v) => v.id === 'inversor');
      mayores.replaceChildren(tabla(['Accionista', 'Estrategia', 'Acciones', 'Parte'], (f.accionistas ?? []).map((a) => [
        a.inversor !== undefined && hayInversor ? boton(a.nombre, () => cliente.ir('inversor', { i: a.inversor }), { class: 'enlace' }) : a.nombre,
        a.estrategia ? nombreE[a.estrategia] ?? a.estrategia : 'Institución',
        F.acc(a.acciones), porcentaje(a.parte),
      ])));
    },
  };
}
