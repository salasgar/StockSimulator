// Vista «Estrategias»: quién tiene el dinero, cómo le va a cada una y cuánto de eso puede ser suerte.
import { h, boton, seleccion, segmentado } from '../controles.js';
import { numero, porcentaje, anio, SESIONES_ANIO } from '../formato.js';
import { crearGrafica, crearCalor, crearDispersion } from '../graficas/graficas.js';
import { estrategiasDe, FAMILIA_NOMBRE, FAMILIA_QUE_ES, punto, explica, seccion, campo, avisoSuerte, alDia } from './inversores/comun.js';
import { primerDia, tabla, vidaDeArruinados, movil, rentaDiaria, regimenes, cuotaYRentabilidad } from './inversores/calculos.js';
import { crearClasificacion } from './inversores/clasificacion.js';

let graficas = [];

export default {
  id: 'estrategias', nombre: 'Estrategias', orden: 3,
  icono: 'M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7',
  estilos: 'css/vistas-inversores.css',

  montar(cont, cliente) {
    const est = estrategiasDe(cliente.info), familias = Object.keys(FAMILIA_NOMBRE).filter((f) => Object.values(est).some((e) => e.familia === f));
    let medida = cliente.params.medida || 'patrimonio', modo = cliente.params.modo || 'total', dentro = familias.includes(cliente.params.familia) ? cliente.params.familia : '';
    const fija = (nuevos) => cliente.fijar(nuevos);

    cont.append(h('div', {}, h('h2', {}, '¿Qué estrategia va ganando?'),
      explica('Cada inversor sigue una estrategia: una regla fija para decidir qué comprar y vender. Las parecidas se agrupan en familias. Quien se arruina desaparece; a quien le va muy bien se divide en dos.')),
    avisoSuerte(cliente));

    // ---- reparto del dinero o de los inversores
    const zonaReparto = h('div', {});
    let reparto = null, subReparto = null;
    function pintarReparto() {
      reparto?.destruir(); subReparto?.parar();
      const claves = dentro ? Object.keys(est).filter((k) => est[k].familia === dentro) : familias;
      const series = claves.map((k) => ({
        id: `${medida}:${k}`, panel: 'p', tipo: 'apilada', nombre: dentro ? est[k].nombre : FAMILIA_NOMBRE[k], color: dentro ? est[k].color : `--fam-${k}`,
      }));
      const formato = modo === '100' ? 'porcentaje' : medida === 'patrimonio' ? 'euros' : 'numero';
      reparto = crearGrafica(zonaReparto, {
        titulo: medida === 'patrimonio' ? 'Cuánto dinero tiene cada una' : 'Cuántos inversores la siguen',
        descripcion: medida === 'patrimonio' ? (modo === '100' ? 'Parte del dinero de todos los inversores (%).' : 'Suma de lo que tienen sus inversores, descontadas sus deudas (euros).')
          : (modo === '100' ? 'Parte de los inversores vivos (%).' : 'Número de inversores vivos.'),
        paneles: [{ id: 'p', formato, cero: true, ...(modo === '100' ? { apilado: '100' } : {}) }], series, alto: 320,
      });
      const q = { serie: dentro ? 'estrategias' : 'familias', claves: claves.map((k) => `${medida}:${k}`), puntos: 500, reduce: 'ultimo' };
      const g = reparto;
      subReparto = cliente.suscribir(q, ([d]) => { if (g === reparto) g.poner({ x: d.x, series: d.y }); }, { cadaMs: 1000 });
    }
    cont.append(seccion('Reparto',
      h('div', { class: 'fila-botones' },
        segmentado('Qué se mide', [{ valor: 'patrimonio', nombre: 'Dinero' }, { valor: 'inversores', nombre: 'Inversores' }], medida, (v) => { medida = v; fija({ medida: v }); pintarReparto(); }),
        segmentado('Escala', [{ valor: 'total', nombre: 'Cantidades' }, { valor: '100', nombre: 'En % del total' }], modo, (v) => { modo = v; fija({ modo: v }); pintarReparto(); }),
        campo('Ver', seleccion('Ver por familias o dentro de una', [{ valor: '', nombre: 'Todas las familias' }, ...familias.map((f) => ({ valor: f, nombre: `Familia ${FAMILIA_NOMBRE[f]}` }))],
          dentro, (v) => { dentro = v; fija({ familia: v }); pintarReparto(); pintarMovil(); }))),
      zonaReparto,
      h('details', {}, h('summary', {}, 'Qué hace cada familia'),
        h('ul', { class: 'vi-lista' }, familias.map((f) => h('li', {}, punto(f), h('strong', {}, FAMILIA_NOMBRE[f]), ': ', FAMILIA_QUE_ES[f], '.'))))));
    pintarReparto();

    // ---- clasificación
    const clasificacion = crearClasificacion(est);
    cont.append(seccion('Clasificación', clasificacion.raiz));

    // ---- rentabilidad móvil, momentos y cuota
    const zonaMovil = h('div', {}), zonaCalor = h('div', {}), zonaNube = h('div', {});
    const nota = () => explica('Todavía no hay datos suficientes: avanza la simulación.');
    cont.append(
      seccion('Rentabilidad de los cinco años anteriores',
        explica('En cada fecha, cuánto ganó al año quien hubiera seguido la estrategia los cinco años anteriores (en % al año). Elige arriba una familia para ver sus estrategias; la línea del mono y la del índice (toda la bolsa junta, con dividendos) sirven de referencia.'), zonaMovil),
      seccion('Según lo que pasaba en la bolsa',
        explica('Puntos porcentuales al año que cada estrategia sacó de más (azul) o de menos (rojo) al índice en cada tipo de momento. Burbuja: la bolsa muy cara respecto a lo que valen las empresas. Caída fuerte: bajada del 20 % o más. Recuperación: hasta dos años después del suelo. Con pocos años de un tipo, la cifra es casi todo suerte.'), zonaCalor),
      seccion('¿Se estropea una estrategia al ponerse de moda?',
        explica('Cada punto es una estrategia en un año: a la derecha, cuanto más dinero la seguía al empezar el año; arriba, cuanto más le sacó al índice ese año. Si los puntos bajaran hacia la derecha, ponerse de moda la perjudicaría. Pulsa en la leyenda para aislar familias.'), zonaNube));

    const movilG = [null], calorG = [null];
    const nube = crearDispersion(zonaNube, {
      titulo: 'Parte del dinero y rentabilidad de ese año', alto: 340,
      ejeX: { nombre: 'Parte del dinero al empezar el año', formato: 'porcentaje' }, ejeY: { nombre: 'Frente al índice ese año', formato: 'variacion' },
      grupos: familias.map((f) => ({ id: f, nombre: FAMILIA_NOMBRE[f], color: `--fam-${f}` })),
    });
    let entrada = null;

    function pintarMovil() {
      movilG[0]?.destruir(); movilG[0] = null; zonaMovil.replaceChildren();
      const e = entrada;
      if (!e || e.dias < 5 * SESIONES_ANIO + 42) { zonaMovil.append(explica('Hacen falta más de cinco años medidos: avanza la simulación.')); return; }
      const porEt = new Map(e.estrategias.map((s) => [s.etiqueta, s]));
      let lista;
      if (dentro) lista = Object.keys(est).filter((k) => est[k].familia === dentro && porEt.has(k)).map((k) => ({ nombre: est[k].nombre, color: est[k].color, r: porEt.get(k).rentNeta }));
      else {
        // Una familia junta: la media de sus estrategias, pesando cada una por su dinero del día anterior.
        lista = familias.map((f) => {
          const suyas = e.estrategias.filter((s) => s.familia === f), r = new Float64Array(e.dias);
          for (let t = 1; t < e.dias; t++) {
            let w = 0, x = 0;
            for (const s of suyas) { w += s.patrimonio[t - 1]; x += s.patrimonio[t - 1] * s.rentNeta[t]; }
            r[t] = w > 0 ? x / w : 0;
          }
          return { nombre: FAMILIA_NOMBRE[f], color: `--fam-${f}`, r };
        });
      }
      if (porEt.has('mono') && dentro && dentro !== 'azar') lista.push({ nombre: 'El mono (azar)', color: '--tinta-apagada', r: porEt.get('mono').rentNeta, discontinua: true });
      lista.push({ nombre: 'Índice', color: '--tinta', r: rentaDiaria(e.total), discontinua: true });
      const m = movil(lista.map((s) => s.r));
      movilG[0] = crearGrafica(zonaMovil, {
        titulo: 'Rentabilidad anual de los últimos 5 años', alto: 300, paneles: [{ id: 'p', formato: 'porcentaje' }],
        series: lista.map((s, k) => ({ id: `s${k}`, panel: 'p', nombre: s.nombre, color: s.color, grosor: 1.5, discontinua: !!s.discontinua })),
      });
      movilG[0].poner({ x: m.x.map((t) => t + e.desde), series: Object.fromEntries(m.y.map((y, k) => [`s${k}`, y])) });
    }

    function pintarCalorYNube() {
      calorG[0]?.destruir(); calorG[0] = null; zonaCalor.replaceChildren();
      const e = entrada, r = e && e.dias > SESIONES_ANIO ? regimenes(e) : null;
      if (!r || !r.columnas.length) zonaCalor.append(nota());
      else {
        const columnas = r.columnas.map((c) => `${c.nombre} (${numero(c.anios, c.anios < 10 ? 1 : 0)} años)`), filas = r.filas.map((f) => est[f.etiqueta]?.nombre ?? f.etiqueta);
        calorG[0] = crearCalor(zonaCalor, { titulo: 'Frente al índice, en puntos al año', alto: 60 + 20 * filas.length, filas, columnas, formato: (v) => numero(v * 100, 1, { signo: true }) });
        calorG[0].poner({ valores: r.filas.flatMap((f) => f.valores), filas, columnas });
      }
      const p = e ? cuotaYRentabilidad(e) : [];
      nube.poner({
        x: p.map((q) => q.cuota), y: p.map((q) => q.ventaja), grupo: p.map((q) => familias.indexOf(q.familia)),
        etiqueta: p.map((q) => `${est[q.etiqueta]?.nombre ?? q.etiqueta}, ${anio(e.desde + q.dia)}`),
      });
    }

    alDia(cliente, async (sigue) => {
      const dia = cliente.estado?.dia ?? 0, desde = primerDia(dia, cliente.info.parametros['evolucion.rodaje'] ?? 0);
      const [e, g] = await Promise.all([cliente.lista('entrada', { desde, empresas: false }), cliente.lista('genealogia')]);
      if (!sigue()) return;
      entrada = e.dias > 1 ? e : null;
      clasificacion.poner(entrada && e.dias >= 63 ? tabla(e) : null, entrada, vidaDeArruinados(g));
      pintarMovil();
      pintarCalorYNube();
    }, 6000);

    graficas = [() => { reparto?.destruir(); movilG[0]?.destruir(); calorG[0]?.destruir(); nube.destruir(); }];
  },
  desmontar() { for (const f of graficas) f(); graficas = []; },
};
