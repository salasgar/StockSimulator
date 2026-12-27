// Vista «Realismo»: los 17 hechos estilizados de esta simulación, uno a uno contra la bolsa real.
import { h, boton } from '../controles.js';
import { crearGrafica, crearHistograma } from '../graficas/graficas.js';
import { hechosEstilizados } from '../../motor/analisis/hechos.js';
import { rentabilidades, absolutos, autocorrelacion } from '../../motor/analisis/estadistica.js';
import { numero, porcentaje } from '../formato.js';
import { explica, seccion, tablaSimple, primerDia, alAvanzar } from './crashes/comun.js';
import { estadoHecho, resumenHechos, textoRango, etiquetasDe, valoresDe, darFormato, SIGNIFICADO, ETIQUETAS, DE_FUERA, inercia } from './crashes/realismo-calculos.js';

let sesion = null;

export default {
  id: 'realismo', nombre: 'Realismo', orden: 8,
  icono: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',
  estilos: 'css/vistas-crashes.css',
  montar(cont, cliente) {
    const s = sesion = { grafs: [], vivo: true };
    const rodaje = cliente.info.parametros['evolucion.rodaje'] ?? 0;
    const cuerpo = h('div', { class: 'cr-bloque' }); let referencia = null, ocho = null, plazos = null;
    const leer = (ruta) => fetch(ruta).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([leer('datos/referencia-real.json'), leer('datos/realismo.json'), leer('datos/inercia.json')]).then(([a, b, c]) => { referencia = a; ocho = b?.punto ?? null; plazos = c; if (s.e && s.vivo) pintar(s.e); });
    cont.append(h('div', {}, h('h2', {}, '¿Se parece a una bolsa de verdad?'),
      explica('Diecisiete cosas que se cumplen en casi todas las bolsas reales, medidas en esta simulación. No todas valen lo mismo: unas se usaron para ajustar el simulador, otras vienen puestas desde fuera y solo unas pocas son una prueba de verdad. Cada una lleva su etiqueta.')),
    cuerpo,
    h('p', { class: 'cr-rotulo', role: 'note' }, h('strong', {}, 'Ojo. '), 'Una sola simulación no basta: el azar mueve estas cifras, y por eso al lado va lo que sale en ocho. Algunos hechos también los cumple una bolsa de puro azar (se dice al abrir cada uno). Y la bolsa real tampoco los cumple en todos los periodos.'));

    const pintar = (e) => {
      s.e = e; s.grafs.forEach((g) => g.destruir()); s.grafs = []; cuerpo.replaceChildren();
      if (e.dias < 504) { cuerpo.append(explica('Hace falta al menos un par de años simulados fuera del rodaje para medir esto. Dale a «reproducir» y vuelve.')); return; }
      const { hechos } = hechosEstilizados(e), r = resumenHechos(hechos), fuentes = referencia?.fuentes || {};
      const nota = (n) => referencia?.hechos?.find((x) => x.n === n);
      const chip = (id) => h('span', { class: `etiqueta cr-et cr-et-${id}` }, ETIQUETAS[id].nombre);
      const cuales = (id) => hechos.filter((x) => etiquetasDe(x).includes(id)).map((x) => x.n).join(', ');
      cuerpo.append(seccion('Resumen',
        h('dl', { class: 'cifras cr-resumen' },
          h('div', {}, h('dt', {}, 'De calibración'), h('dd', {}, `${r.cumplenCalibran} de ${r.calibran} se cumplen`), h('dd', { class: 'cr-ayuda' }, 'Se ajustó el simulador para que salieran')),
          h('div', {}, h('dt', {}, 'De comprobación'), h('dd', {}, `${r.cumplenComprueban} de ${r.comprueban} se cumplen`), h('dd', { class: 'cr-ayuda' }, 'No se usaron para ajustar: son la prueba'))),
        h('div', { class: 'fila-botones' }, boton('Volver a medir', () => repetir.ya()))));
      const suya = inercia(e.global), pct = (v) => (Number.isFinite(v) ? porcentaje(v, { decimales: 1 }) : '—'), dos = (v) => (Number.isFinite(v) ? numero(v, 2) : '—');
      const filaPlazo = (k, nombre, f) => [nombre, f(suya[k]), f(plazos?.simulador.mediana[k]), plazos ? `${f(plazos.real.ventanas.mediana[k])} (de ${f(plazos.real.ventanas.minimo[k])} a ${f(plazos.real.ventanas.maximo[k])})` : '—'];
      cuerpo.append(seccion('Uno más, que se cumple a medias: la inercia',
        explica('No está entre los 17, pero sí se usó para ajustar el simulador. En una bolsa real, que un mes suba no dice casi nada del siguiente. Aquí dice un poco más: en seis de las ocho simulaciones queda dentro de lo admitido (de −0,10 a 0,15), y en dos se pasa. Cuando hay inercia, las subidas y las bajadas se encadenan durante semanas: ayuda a quien sigue la tendencia, perjudica a quien compra lo que cae y puede alargar las caídas.'),
        tablaSimple(['Cuánto se mueve el índice en un año, medido…', 'Esta simulación', 'Ocho simulaciones (mediana)', 'La bolsa de EE. UU. desde 1927'], [
          filaPlazo('volDia', 'de un día a otro', pct), filaPlazo('volMes', 'de un mes a otro', pct), filaPlazo('volTrimestre', 'de un trimestre a otro', pct), filaPlazo('volAnio', 'de un año a otro', pct),
          filaPlazo('acfMes', 'Cuánto se parece un mes al anterior (0 = nada, 1 = del todo)', dos)], { apilada: true })));
      cuerpo.append(seccion('Cómo leer las etiquetas', h('dl', { class: 'cr-leyenda' }, Object.keys(ETIQUETAS).map((id) => h('div', {}, h('dt', {}, chip(id)), h('dd', {}, ETIQUETAS[id].que, ` Hechos ${cuales(id)}.`)))),
        explica('Las noticias de fuera son de dos tipos: las que cambian lo que se le pide a la bolsa a cambio del riesgo, y las rachas (épocas en que las noticias son más grandes). Las inventa el programa al azar; ningún inversor las causa. La columna «Sin noticias de fuera» dice qué sale al apagarlas.')));
      const lista = (l) => h('ul', { class: 'cr-valores' }, l.map((v) => h('li', {}, v)));
      cuerpo.append(seccion('Los 17 hechos', tablaSimple(['', 'Hecho', 'Esta simulación', 'Ocho simulaciones (mediana)', 'Sin noticias de fuera (mediana)', 'Rango admitido', 'La bolsa real'], hechos.map((x) => {
        const est = estadoHecho(x), ref = nota(x.n), fuera = DE_FUERA[x.n], o = ocho && [...ocho.hechos, ...(ocho.comprobacion || [])].find((q) => q.n === x.n);
        return [h('span', { class: `cr-sem cr-sem-${est.clase}`, title: est.texto }, est.simbolo, h('span', { class: 'cr-sr' }, ` ${est.texto}`)),
          h('div', { class: 'cr-hecho' }, h('strong', {}, `${x.n}. ${x.nombre}`), h('span', { class: 'cr-ets' }, etiquetasDe(x).map(chip)),
            h('p', {}, SIGNIFICADO[x.id] || x.medida),
            h('details', {}, h('summary', {}, 'Más detalles'),
              fuera?.texto ? h('p', {}, fuera.texto) : null,
              h('p', { class: 'cr-ayuda' }, `Mide: ${x.medida}. ${{ alta: 'Una sola simulación ya da una idea bastante buena de esta cifra.', media: 'De una simulación a otra, esta cifra cambia algo.', baja: 'De una simulación a otra, esta cifra cambia mucho.' }[x.fiabilidad] ?? ''}`),
              ref ? h('p', { class: 'cr-ayuda' }, 'La bolsa real: ', `${ref.periodo ? `${ref.periodo}. ` : ''}${ref.rango ? `${ref.rango}. ` : ''}${ref.nota || ''}`, (ref.fuentes || []).map((f) => fuentes[f] ? [' ', h('a', { href: fuentes[f].enlace, rel: 'noopener', target: '_blank' }, fuentes[f].nombre.split(',')[0])] : null), ref.contrastado === false ? ' (sin contrastar)' : '') : null,
              x.azar ? h('p', { class: 'cr-ayuda' }, 'Cumplirlo dice poco: a menudo lo cumple también una bolsa de puro azar.') : null)),
          lista(valoresDe(x, [x.valor, ...(x.tambien || []).map((t) => t.valor)])), o ? darFormato(x.unidad, o.valor) : '—', fuera ? lista(valoresDe(x, fuera.sin)) : '—',
          textoRango(x.unidad, x.aceptable), textoRango(x.unidad, x.real)];
      }), { apilada: true })));

      const rent = rentabilidades(e.global), g1 = crearHistograma(h('div'), { titulo: 'Rentabilidades diarias del índice', nombreX: 'Rentabilidad de un día', formato: 'porcentaje', cubos: 60, curva: true, logY: true, nombreY: 'Días',
        descripcion: 'La línea es la campana de Gauss con la misma media y desviación. Si las colas la superan, hay más días extremos de los que daría el azar sencillo (como en la bolsa real).' });
      s.grafs.push(g1); g1.poner({ valores: Array.from(rent) });
      const caja1 = h('div'); caja1.append(g1.raiz);
      const lag = 60, x = Float64Array.from({ length: lag }, (_, k) => k + 1), a1 = new Float64Array(lag), a2 = new Float64Array(lag), abs = absolutos(rent);
      for (let k = 0; k < lag; k++) { a1[k] = autocorrelacion(rent, k + 1); a2[k] = autocorrelacion(abs, k + 1); }
      const g2 = crearGrafica(h('div'), { titulo: 'Cuánto se parece un día a los de después', ejeX: 'numero', formatoX: (v) => `${v} días`, alto: 220, botones: true,
        descripcion: 'Rentabilidad (sin memoria: cerca de 0) y tamaño de la rentabilidad (los días movidos vienen juntos: positivo y que baja despacio).',
        paneles: [{ id: 'a', formato: 'numero', titulo: 'Correlación consigo misma' }],
        series: [{ id: 'r', panel: 'a', tipo: 'linea', nombre: 'Rentabilidad' }, { id: 'abs', panel: 'a', tipo: 'linea', nombre: 'Tamaño de la rentabilidad' }] });
      s.grafs.push(g2); g2.poner({ x, series: { r: a1, abs: a2 } });
      const caja2 = h('div'); caja2.append(g2.raiz);
      cuerpo.append(seccion('Cómo se reparten los días', caja1), seccion('Memoria del mercado', caja2));
    };
    const repetir = alAvanzar(cliente, async (vigente) => {
      const dia = cliente.estado?.dia ?? 0, e = await cliente.lista('entrada', { desde: primerDia(dia, rodaje), empresas: true });
      if (vigente() && e) pintar(e);
    }, 1260);
  },
  desmontar() { if (sesion) { sesion.vivo = false; sesion.grafs.forEach((g) => g.destruir()); } sesion = null; },
};
