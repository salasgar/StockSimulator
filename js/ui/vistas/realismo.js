// Vista «Realismo»: los 17 hechos estilizados de esta simulación, uno a uno contra la bolsa real.
import { h, boton } from '../controles.js';
import { crearGrafica, crearHistograma } from '../graficas/graficas.js';
import { numero, porcentaje } from '../formato.js';
import { hechosEstilizados } from '../../motor/analisis/hechos.js';
import { rentabilidades, absolutos, autocorrelacion } from '../../motor/analisis/estadistica.js';
import { explica, seccion, tablaSimple, primerDia, alAvanzar } from './crashes/comun.js';
import { darFormato, estadoHecho, resumenHechos, textoRango, SIGNIFICADO } from './crashes/realismo-calculos.js';

let sesion = null;

export default {
  id: 'realismo', nombre: 'Realismo', orden: 8,
  icono: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',
  estilos: 'css/vistas-crashes.css',
  montar(cont, cliente) {
    const s = sesion = { grafs: [], vivo: true };
    const rodaje = cliente.info.parametros['evolucion.rodaje'] ?? 0;
    const cuerpo = h('div', { class: 'cr-bloque' }); let referencia = null;
    fetch('datos/referencia-real.json').then((r) => (r.ok ? r.json() : null)).then((d) => { referencia = d; if (s.e && s.vivo) pintar(s.e); }).catch(() => {});
    cont.append(h('div', {}, h('h2', {}, '¿Se parece a una bolsa de verdad?'),
      explica('Diecisiete cosas que se cumplen en casi todas las bolsas reales, medidas en esta simulación. Un «no se cumple» no es un fallo escondido: es lo que sale, y se publica.')),
    cuerpo,
    h('p', { class: 'cr-rotulo', role: 'note' }, h('strong', {}, 'Ojo. '), 'Una sola simulación no basta: el azar mueve estas cifras. Los hechos marcados con «cumplirlo dice poco» también los cumple una bolsa de puro azar. Y la bolsa real tampoco los cumple en todos los periodos.'));

    const pintar = (e) => {
      s.e = e; s.grafs.forEach((g) => g.destruir()); s.grafs = []; cuerpo.replaceChildren();
      if (e.dias < 504) { cuerpo.append(explica('Hace falta al menos un par de años simulados fuera del rodaje para medir esto. Dale a «reproducir» y vuelve.')); return; }
      const { hechos } = hechosEstilizados(e), r = resumenHechos(hechos), fuentes = referencia?.fuentes || {};
      const nota = (n) => referencia?.hechos?.find((x) => x.n === n);
      cuerpo.append(seccion('Resumen', explica(`De los ${r.medidos} hechos que se pueden medir con estos datos, se cumplen ${r.cumplen}. De los ${r.calibran} que sirvieron para ajustar el simulador, se cumplen ${r.cumplenCalibran}; los demás son una comprobación independiente.`),
        boton('Volver a medir', () => repetir.ya())));
      cuerpo.append(seccion('Los 17 hechos', tablaSimple(['', 'Hecho', 'Esta simulación', 'Rango admitido', 'La bolsa real', 'Es…'], hechos.map((x) => {
        const est = estadoHecho(x), ref = nota(x.n);
        return [h('span', { class: `cr-sem cr-sem-${est.clase}`, title: est.texto }, est.simbolo, h('span', { class: 'cr-sr' }, ` ${est.texto}`)),
          h('details', { class: 'cr-hecho' }, h('summary', {}, h('strong', {}, `${x.n}. ${x.nombre}`)),
            h('p', {}, SIGNIFICADO[x.id] || x.medida), h('p', { class: 'cr-ayuda' }, `Mide: ${x.medida}.`),
            ref ? h('p', { class: 'cr-ayuda' }, `${ref.periodo ? `${ref.periodo}. ` : ''}${ref.rango ? `${ref.rango}. ` : ''}${ref.nota || ''}`, (ref.fuentes || []).map((f) => fuentes[f] ? [' ', h('a', { href: fuentes[f].enlace, rel: 'noopener', target: '_blank' }, fuentes[f].nombre.split(',')[0])] : null), ref.contrastado === false ? ' (sin contrastar)' : '') : null,
            x.azar ? h('p', { class: 'cr-ayuda' }, 'Cumplirlo dice poco: lo cumple también una bolsa de puro azar.') : null),
          h('span', {}, darFormato(x.unidad, x.valor), ...(x.tambien || []).map((t) => h('span', { class: 'cr-ayuda' }, ` · ${darFormato(x.unidad, t.valor)}`))),
          textoRango(x.unidad, x.aceptable), textoRango(x.unidad, x.real), `${x.calibra ? 'Calibrado' : 'Comprobación'}${x.fiabilidad ? ` · dato real ${x.fiabilidad}` : ''}`];
      }))));

      const rent = rentabilidades(e.global), g1 = crearHistograma(h('div'), { titulo: 'Rentabilidades diarias del índice', nombreX: 'Rentabilidad de un día', formato: 'porcentaje', cubos: 60, curva: true, logY: true,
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
