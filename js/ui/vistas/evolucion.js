// Vista «Evolución»: cómo cambian los genes (los mandos de cada estrategia), quién nace, quién muere y las dinastías.
import { h, seleccion } from '../controles.js';
import { numero, anio, SESIONES_ANIO } from '../formato.js';
import { crearGrafica, crearHistograma, crearDispersion, crearArbol } from '../graficas/graficas.js';
import { estrategiasDe, explica, seccion, campo, alDia, formatoGen, valorGen, FAMILIA_NOMBRE } from './inversores/comun.js';
import { nacimientosYMuertes, dinastias, posicion } from './inversores/calculos.js';

let limpiar = [];
const CAUSA = { gastos: 'No llegaba para los gastos', descubierto: 'Números rojos demasiado tiempo', margen: 'Deuda por invertir a crédito', quiebra: 'Quiebra de una empresa', otra: 'Otra causa', '': 'Otra causa' };

export default {
  id: 'evolucion', nombre: 'Evolución', orden: 4,
  icono: 'M12 3v6M12 9l-6 6v6M12 9l6 6v6M9 21H3M21 21h-6',
  estilos: 'css/vistas-inversores.css',

  montar(cont, cliente) {
    const est = estrategiasDe(cliente.info), claves = Object.keys(est).sort((a, b) => est[a].nombre.localeCompare(est[b].nombre, 'es'));
    let cual = est[cliente.params.de] ? cliente.params.de : est.momentum ? 'momentum' : claves[0];
    let genes = [], gen = cliente.params.gen || null, otro = null, dinastia = null;

    cont.append(h('div', {}, h('h2', {}, 'Selección natural'),
      explica('Cada inversor nace con unos «genes»: los números de su regla (cuánto tiempo mira atrás, cada cuánto revisa la cartera…). Cuando se divide, una de las dos hijas los hereda con pequeños cambios al azar. Los que se arruinan se llevan los suyos. Así, con los años, los genes de cada estrategia pueden ir cambiando.')));

    const selEstr = seleccion('Estrategia', claves.map((k) => ({ valor: k, nombre: `${est[k].nombre} (${FAMILIA_NOMBRE[est[k].familia]})` })), cual, (v) => { cual = v; gen = otro = dinastia = null; cliente.fijar({ de: v, gen: '' }); cargarGenes(); });
    const selGen = h('select', { class: 'campo', 'aria-label': 'Gen', onchange: (e) => { gen = e.target.value; cliente.fijar({ gen }); cambiarGen(); } });
    const queEs = h('p', { class: 'explica' });
    const zonaSerie = h('div', {}), zonaHoy = h('div', { class: 'rejilla-2' }), zonaHisto = h('div', {}), zonaNube = h('div', {});
    const selOtro = h('select', { class: 'campo', 'aria-label': 'Segundo gen', onchange: (e) => { otro = e.target.value; pintarHoy(); } });
    zonaHoy.append(zonaHisto, h('div', { class: 'vi-pila' }, campo('Cruzar con', selOtro), zonaNube));
    cont.append(seccion('Los genes, año tras año',
      h('div', { class: 'fila-botones' }, campo('Estrategia', selEstr), campo('Gen', selGen)), queEs, zonaSerie, zonaHoy));

    let gSerie = null, sub = null, histo = null, nube = null;

    async function cargarGenes() {
      const f = await cliente.ficha('estrategia', cual);
      if (f.etiqueta !== cual) return;
      genes = f.genes.filter((g) => !g.clave.startsWith('testigo'));
      genes.testigo = f.genes.find((g) => g.clave === 'testigo1');
      // Primero los propios de la estrategia (van detrás de los comunes).
      const propio = genes.find((g) => !['colchon', 'periodo', 'banda', 'n', 'prisa', 'nervio', 'sensTipo', 'atencion', 'gregario'].includes(g.clave));
      if (!genes.some((g) => g.clave === gen)) gen = (propio || genes[0]).clave;
      if (!genes.some((g) => g.clave === otro) || otro === gen) otro = (genes.find((g) => g.clave === 'periodo' && gen !== 'periodo') || genes.find((g) => g.clave !== gen)).clave;
      for (const [s, v] of [[selGen, gen], [selOtro, otro]]) s.replaceChildren(...genes.map((g) => h('option', { value: g.clave, selected: g.clave === v }, g.nombre)));
      cambiarGen();
      pintarArbol();
    }

    function cambiarGen() {
      const def = genes.find((g) => g.clave === gen), t = genes.testigo;
      queEs.textContent = `${def.nombre}: ${def.ayuda}. Al nacer los primeros, se repartió entre ${valorGen(gen, def.min)} y ${valorGen(gen, def.max)}.`;
      gSerie?.destruir(); sub?.parar(); zonaSerie.replaceChildren();
      gSerie = crearGrafica(zonaSerie, {
        titulo: `${est[cual].nombre}: ${def.nombre}`, alto: 380,
        descripcion: 'Arriba, el valor del gen: la mitad de los inversores está por debajo de la línea, y 8 de cada 10 dentro de la franja. Abajo, dónde cae la media dentro de lo posible (0 % = mínimo, 100 % = máximo), junto a un gen «testigo» que no sirve para nada y solo cambia por azar: si el gen de verdad no se mueve más que el testigo, el cambio puede ser casualidad.',
        paneles: [{ id: 'gen', alto: 3, titulo: 'Valor del gen', formato: formatoGen(gen) }, ...(t ? [{ id: 'pos', alto: 2, titulo: 'Posición dentro de lo posible', formato: 'porcentaje' }] : [])],
        series: [
          { id: 'banda', panel: 'gen', tipo: 'banda', nombre: '8 de cada 10 (y la mediana)', color: '--serie-1' },
          ...(t ? [{ id: 'real', panel: 'pos', nombre: 'Este gen (media)', color: '--serie-1' }, { id: 'testigo', panel: 'pos', nombre: 'Testigo (no sirve para nada)', color: '--tinta-apagada', discontinua: true }] : []),
        ],
      });
      const g = gSerie;
      const q = { serie: 'genes', claves: ['p10', 'p50', 'p90', 'media'].map((m) => `${m}:${cual}:${gen}`).concat(t ? [`media:${cual}:testigo1`] : []), puntos: 500, reduce: 'ultimo' };
      sub = cliente.suscribir(q, ([d]) => {
        if (g !== gSerie) return;
        const v = (m) => d.y[`${m}:${cual}:${gen}`];
        g.poner({ x: d.x, series: {
          banda: { inf: v('p10'), sup: v('p90'), y: v('p50') },
          ...(t ? { real: Array.from(v('media'), (x) => posicion(x, def)), testigo: Array.from(d.y[`media:${cual}:testigo1`], (x) => posicion(x, t)) } : {}),
        } });
      }, { cadaMs: 1000 });
      pintarHoy();
    }

    async function pintarHoy() {
      if (!genes.length) return;
      const def = genes.find((g) => g.clave === gen), def2 = genes.find((g) => g.clave === otro), pide = `${cual}|${gen}|${otro}`;
      const d = await cliente.lista('genes', { genes: [gen, otro], estrategia: cual });
      if (pide !== `${cual}|${gen}|${otro}`) return;
      histo?.destruir(); nube?.destruir(); zonaHisto.replaceChildren(); zonaNube.replaceChildren();
      if (!d.id.length) { zonaHisto.append(explica('No queda ningún inversor vivo con esta estrategia: se ha extinguido.')); histo = nube = null; return; }
      histo = crearHistograma(zonaHisto, { titulo: `Hoy: cuántos inversores tienen cada valor`, descripcion: `${numero(d.id.length, 0)} inversores vivos. Eje horizontal: ${def.nombre}; vertical: número de inversores.`, alto: 260, nombreX: def.nombre, formato: formatoGen(gen), nombreY: 'Inversores', curva: false });
      histo.poner({ valores: d.valores[gen] });
      nube = crearDispersion(zonaNube, {
        titulo: 'Hoy: dos genes a la vez', descripcion: 'Cada punto es un inversor; cuanto más destaca del fondo, más dinero tiene. Al pasar por encima (o tocarlo) se ve su patrimonio.', alto: 260,
        ejeX: { nombre: def2.nombre, formato: formatoGen(otro) }, ejeY: { nombre: def.nombre, formato: formatoGen(gen) }, nombreValor: 'Patrimonio', formatoValor: 'euros', alPulsar: (p) => cliente.ir('inversor', { i: d.id[p.indice] }),
      });
      nube.poner({ x: d.valores[otro], y: d.valores[gen], valor: d.patrimonio, etiqueta: Array.from(d.id, (i) => `Inversor ${i}`) });
    }

    // ---- nacimientos, muertes y dinastías
    const zonaVidas = h('div', {}), zonaArbol = h('div', {});
    const selDin = h('select', { class: 'campo', 'aria-label': 'Dinastía', onchange: (e) => { dinastia = Number(e.target.value); pintarArbol(true); } });
    cont.append(
      seccion('Quién nace y quién muere', explica('Inversores de todas las estrategias, año a año. Nacen al dividirse uno muy rico; mueren al arruinarse.'), zonaVidas),
      seccion('Dinastías', explica('Una dinastía es un inversor de los primeros y toda su descendencia. Cada línea es una vida, de izquierda (nace) a derecha (muere o sigue hoy); cuanto más gruesa, más dinero llegó a tener. Las ramas en las que ya no queda nadie se pliegan y muestran «+n». Toca una línea para ver ese inversor.'),
        campo('Dinastía', selDin), zonaArbol));

    let gVidas = null, arbol = null, genealogia = null;
    function pintarArbol() {
      if (!genealogia) return;
      const g = genealogia, lista = dinastias(g, cual).slice(0, 12);
      arbol?.destruir(); arbol = null; zonaArbol.replaceChildren();
      if (!lista.length) { selDin.replaceChildren(); zonaArbol.append(explica(`No queda ninguna dinastía viva de «${est[cual].nombre}».`)); return; }
      if (!lista.some((d) => d.linaje === dinastia)) dinastia = lista[0].linaje;
      selDin.replaceChildren(...lista.map((d) => h('option', { value: d.linaje, selected: d.linaje === dinastia }, `La del inversor ${d.linaje}: ${numero(d.vivos, 0)} vivos de ${numero(d.total, 0)}`)));
      const nodos = [];
      for (let k = 0; k < g.id.length; k++) {
        if (g.linaje[k] !== dinastia) continue;
        const e = g.plantel[g.estr[k]];
        nodos.push({ id: g.id[k], padre: g.padre[k] < 0 ? null : g.padre[k], nace: g.nace[k], muere: g.muere[k] < 0 ? null : g.muere[k], patrimonio: g.maximo[k], familia: est[e]?.familia, nombre: `Inversor ${g.id[k]} (${est[e]?.nombre ?? e})` });
      }
      arbol = crearArbol(zonaArbol, { titulo: `Árbol de la dinastía del inversor ${dinastia}`, alto: Math.min(560, 90 + 14 * nodos.length), formato: 'euros', alPulsar: (n) => cliente.ir('inversor', { i: n.id }) });
      arbol.poner({ nodos, hoy: Math.max(0, (cliente.estado?.dia ?? 1) - 1) });
    }

    alDia(cliente, async (sigue) => {
      const g = await cliente.lista('genealogia');
      if (!sigue()) return;
      genealogia = g;
      const v = nacimientosYMuertes(g, cliente.estado?.dia ?? 0), causas = g.causas.map((c, k) => ({ c, k })).filter(({ k }) => v.mueren[k].some((x) => x > 0));
      if (!gVidas || gVidas.n !== causas.length) {
        gVidas?.destruir();
        gVidas = crearGrafica(zonaVidas, {
          titulo: 'Nacimientos y muertes cada año', alto: 320,
          paneles: [{ id: 'nacen', titulo: 'Nacimientos (inversores)', cero: true }, { id: 'mueren', titulo: 'Muertes (inversores), por causa', cero: true }],
          series: [{ id: 'nacen', panel: 'nacen', tipo: 'apilada', barras: true, nombre: 'Nacen', color: '--serie-3', leyenda: false },
            ...causas.map(({ c, k }, i) => ({ id: `c${k}`, panel: 'mueren', tipo: 'apilada', barras: true, nombre: CAUSA[c] ?? c, color: `--serie-${[8, 4, 7, 2, 1, 5][i] ?? 1}` }))],
        });
        gVidas.n = causas.length;
      }
      gVidas.poner({ x: v.x, series: { nacen: v.nacen, ...Object.fromEntries(causas.map(({ k }) => [`c${k}`, v.mueren[k]])) } });
      if (genes.length) { pintarHoy(); pintarArbol(); }
    }, 8000);
    (async () => {
      if (!est[cliente.params.de]) {   // sin estrategia pedida, la que más inversores vivos tiene
        try {
          const r0 = await cliente.consultar({ serie: 'estrategias', claves: claves.map((k) => `inversores:${k}`), puntos: 1, reduce: 'ultimo' });
          const r = Array.isArray(r0) ? r0[0] : r0;
          const vivos = (k) => { const y = r?.y?.[`inversores:${k}`]; return y?.length ? y[y.length - 1] : 0; };
          const mejor = claves.reduce((a, k) => (vivos(k) > vivos(a) ? k : a), cual);
          if (mejor !== cual && vivos(mejor) > 0) { cual = mejor; selEstr.value = mejor; }
        } catch (e) { console.error(e); }
      }
      await cargarGenes();
    })().catch((e) => console.error(e));

    limpiar = [() => { genes = []; cual = null; gSerie?.destruir(); histo?.destruir(); nube?.destruir(); gVidas?.destruir(); arbol?.destruir(); }];
  },
  desmontar() { for (const f of limpiar) f(); limpiar = []; },
};
