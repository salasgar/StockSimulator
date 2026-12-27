// Vista «Experimentos»: lo que se preguntó, cómo se midió y lo que salió, con todas las semillas a la vista.
import { h, boton, seleccion } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { porcentaje } from '../formato.js';
import { PARAMETROS } from '../../motor/motor.js';
import { explica, seccion, tablaSimple } from './crashes/comun.js';
import { medidasDe, filasDe, diferenciasDe, semillasDe, avisosDe, buscarEnIndice, estrategiasDeBrazo } from './experimentos/analisis.js';
import { medida, escribir, porGrupos, nombreEstrategia, cambiosEnPalabras } from './experimentos/medidas.js';
import { pintarMarkdown } from './experimentos/markdown.js';

let sesion = null;
const cuantasSemillas = (x) => (Array.isArray(x) ? x.length : typeof x === 'string' ? x.split(',').reduce((n, t) => { const [a, b] = t.split('-').map(Number); return n + (b >= a ? b - a + 1 : 1); }, 0) : x ?? '?');
const pedir = async (ruta) => { const r = await fetch(ruta); if (!r.ok) return null; try { return await r.json(); } catch { return null; } };
const pedirTexto = async (ruta) => { const r = await fetch(ruta); return r.ok ? r.text() : null; };
const MUCHOS = 6;   // con más variantes que estas, la gráfica compara de dos en dos y las tablas largas van en una caja
const enCaja = (tabla, n) => { if (n > 12) { tabla.classList.add('cr-alta'); tabla.tabIndex = 0; } return tabla; };

export default {
  id: 'experimentos', nombre: 'Experimentos', orden: 9,
  icono: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
  estilos: 'css/vistas-crashes.css',
  montar(cont, cliente) {
    const s = sesion = { grafs: [], vivo: true };
    const cuerpo = h('div', { class: 'cr-bloque' }), detalle = h('div', { class: 'cr-bloque' });
    cont.append(h('div', {}, h('h2', {}, 'Experimentos'), explica('Cada experimento hace una pregunta y la prueba en muchos mundos inventados. A cada mundo se le llama «semilla» (el número del sorteo que lo crea). Se compara la bolsa normal con variantes en las que se cambia una cosa, siempre en los mismos mundos: así, la diferencia se debe al cambio y no a la suerte.')), cuerpo, detalle);
    (async () => {
      const indice = await pedir('experimentos/indice.json');
      if (!s.vivo) return;
      if (!indice || !indice.length) { cuerpo.append(seccion('', explica('Todavía no hay experimentos publicados. Cuando se terminen, aparecerán aquí con su pregunta y sus resultados.'))); return; }
      let elegido = buscarEnIndice(indice, cliente.params.e) || indice[0];
      cuerpo.append(seccion('Elige uno', seleccion('Experimento', indice.map((x) => ({ valor: x.id, nombre: x.titulo || x.id })), elegido.id, (v) => { elegido = buscarEnIndice(indice, v); cliente.fijar({ e: v }); abrir(elegido); })));
      abrir(elegido);
    })();

    let abierto = null;
    async function abrir(f) {
      abierto = f;
      s.grafs.forEach((g) => g.destruir()); s.grafs = []; detalle.replaceChildren(explica('Cargando…'));
      const [ficha, res, texto] = await Promise.all([pedir(`experimentos/${f.carpeta}/experimento.json`), f.resultados === false ? null : pedir(`experimentos/${f.carpeta}/resultados.json`),
        f.resultados === false ? null : pedirTexto(`experimentos/${f.carpeta}/descripcion.md`)]);
      if (!s.vivo || abierto !== f) return;
      detalle.replaceChildren();
      if (!ficha) { detalle.append(explica('No se ha podido leer la ficha de este experimento.')); return; }
      detalle.append(seccion(ficha.titulo || ficha.id, h('p', {}, h('strong', {}, 'Pregunta: '), ficha.pregunta || '—'), ficha.hipotesis ? h('p', {}, h('strong', {}, 'Lo que se esperaba: '), ficha.hipotesis) : null,
        explica(`${cuantasSemillas(res?.semillas ?? ficha.semillas)} semillas; en cada una se miden ${ficha.anios ?? '?'} años, después de ${ficha.calentamiento ?? 'unos'} de rodaje que no cuentan.`)));
      if (texto) detalle.append(h('section', { class: 'tarjeta cr-seccion cr-texto' }, pintarMarkdown(texto, h)));
      const comunes = cambiosEnPalabras(ficha.base, PARAMETROS), control = res?.control ?? (ficha.brazos || [])[0]?.id, semilla = res?.semillas?.[0] ?? (parseInt(ficha.semillas, 10) || 1);
      detalle.append(seccion('Qué se compara', explica('Cada variante son los mismos mundos con algún cambio en las reglas. «Cargar» la abre en el simulador, con la primera semilla del experimento.'),
        comunes.length ? explica(`En todas, además: ${comunes.join('; ')}.`) : null,
        enCaja(tablaSimple(['Variante', 'Qué reglas cambia', ''], (ficha.brazos || []).map((b) => [h('strong', {}, b.nombre || b.id), `${cambiosEnPalabras(b.cambios, PARAMETROS).join('; ') || (b.poblacion ? 'quién empieza' : 'nada')}${b.id === control ? ' (es la de comparación)' : ''}`,
          boton('Cargar', () => cliente.simular({ exp: f.id, brazo: b.id, semilla }), { title: `Abre en el simulador esta variante con la semilla ${semilla}` })]), { apilada: true }), (ficha.brazos || []).length)));
      for (const a of avisosDe(res, (k) => medida(k, cliente.info.estrategias).nombre)) detalle.append(h('p', { class: 'cr-rotulo', role: 'note' }, a));
      if (res) resultados(ficha, res);
    }

    function resultados(ficha, res) {
      const claves = medidasDe(res);
      if (!claves.length) { detalle.append(seccion('Resultados', explica('El fichero de resultados no trae medidas.'))); return; }
      const caja = h('div', { class: 'cr-bloque' }), estrategias = cliente.info.estrategias, primera = claves.includes(res.principal) ? res.principal : claves[0];
      const pintar = (k) => {
        s.grafs.forEach((g) => g.destruir()); s.grafs = []; caja.replaceChildren();
        const filas = filasDe(res, k), dif = diferenciasDe(res, k), sem = semillasDe(res, k), m = medida(k, estrategias), nombre = (id) => filas.find((f) => f.id === id)?.nombre ?? id;
        if (m.ayuda) caja.append(explica(m.ayuda));
        caja.append(enCaja(tablaSimple(['Variante', 'Semillas', 'Media', 'Mediana', 'Intervalo del 95 % de la media'], filas.map((f) => [f.nombre, String(f.n ?? '—'), escribir(m, f.media), escribir(m, f.mediana), `${escribir(m, f.bajo, { corto: true })} a ${escribir(m, f.alto, { corto: true })}`]), { apilada: true }), filas.length));
        if (sem) {
          const zona = h('div'), control = sem.filas.find((f) => f.id === res.control) ?? sem.filas[0], otras = sem.filas.filter((f) => f !== control);
          const dibujar = (series) => {
            s.grafs.forEach((g) => g.destruir()); s.grafs = [];
            const g = crearGrafica(zona, { titulo: `${m.nombre}, semilla a semilla`, descripcion: 'De izquierda a derecha, los mundos (semillas), que son los mismos en todas las variantes. Si las líneas suben y bajan juntas, pesa más el mundo que toque que el cambio; si una va casi siempre por encima de otra, el cambio importa.',
              ejeX: 'numero', formatoX: (v) => (Number.isInteger(v) ? `n.º ${res.semillas?.[v - 1] ?? v}` : ''), alto: 240, paneles: [{ id: 'm', formato: (v) => escribir(m, v, { corto: true }) }], series: series.map((f) => ({ id: f.id, panel: 'm', tipo: 'linea', nombre: f.nombre })) });
            s.grafs.push(g); g.poner({ x: sem.x, series: Object.fromEntries(series.map((f) => [f.id, f.valores])) });
          };
          const muchos = sem.filas.length > MUCHOS;
          if (muchos) caja.append(h('div', { class: 'fila-botones' }, h('span', {}, `Comparar «${control.nombre}» con`), seleccion('Variante que se compara', otras.map((f) => ({ valor: f.id, nombre: f.nombre })), otras[0].id, (id) => dibujar([control, otras.find((f) => f.id === id)]))));
          caja.append(zona); dibujar(muchos ? [control, otras[0]] : sem.filas);
        }
        if (dif.length) caja.append(h('h4', {}, `Diferencia con «${nombre(dif[0].contra)}», semilla a semilla`),
          enCaja(tablaSimple(['Variante', 'Semillas', 'Diferencia media', 'Intervalo del 95 %', 'Qué se puede decir'], dif.map((d) => [nombre(d.brazo), String(d.n ?? '—'), escribir(m, d.media, { dif: true }), `${escribir(m, d.bajo, { dif: true, corto: true })} a ${escribir(m, d.alto, { dif: true, corto: true })}`, d.veredicto]), { apilada: true }), dif.length),
          explica('«No se distingue de la suerte» no quiere decir que no haya efecto: quiere decir que con estas semillas no se puede asegurar. Y si se miran muchas medidas y variantes, alguna saldrá clara por casualidad: la que cuenta es la que se eligió antes de empezar.'));
      };
      const elegir = h('select', { class: 'campo', 'aria-label': 'Medida', onchange: (e) => pintar(e.target.value) }, porGrupos(claves, estrategias).map((g) => h('optgroup', { label: g.grupo },
        g.medidas.map((m) => h('option', { value: m.clave, selected: m.clave === primera }, m.nombre)))));
      detalle.append(seccion('Resultados', h('div', { class: 'fila-botones' }, h('span', {}, 'Qué se mide'), elegir),
        primera === res.principal ? explica(`La medida principal, elegida antes de empezar, es «${medida(primera, estrategias).nombre}».`) : null, caja));
      pintar(primera);
      const con = res.brazos.filter((b) => estrategiasDeBrazo(b).length);
      if (con.length) detalle.append(porEstrategias(con, estrategias));
    }

    /** Cómo le fue a cada estrategia, variante a variante. */
    function porEstrategias(brazos, estrategias) {
      const zona = h('div'), m = medida('estrategias.x.ventaja');
      const pintar = (id) => {
        const filas = estrategiasDeBrazo(brazos.find((b) => b.id === id));
        zona.replaceChildren(enCaja(tablaSimple(['Estrategia', 'Frente al índice, al año', 'Intervalo del 95 %', 'Parte del dinero al acabar', 'Qué se puede decir'],
          filas.map((f) => [nombreEstrategia(f.etiqueta, estrategias), escribir(m, f.ventaja, { dif: true }), `${escribir(m, f.bajo, { dif: true })} a ${escribir(m, f.alto, { dif: true })}`, porcentaje(f.cuota), f.veredicto]), { apilada: true }), filas.length));
      };
      pintar(brazos[0].id);
      return seccion('Cómo le fue a cada estrategia', explica('Lo que ganó de más (+) o de menos (−) al año que tener toda la bolsa junta, de media entre las semillas. «Puede ser suerte»: con estas semillas no se distingue de empatar, teniendo en cuenta que se comparan muchas a la vez.'),
        brazos.length > 1 ? seleccion('Variante', brazos.map((b) => ({ valor: b.id, nombre: b.nombre || b.id })), brazos[0].id, pintar) : null, zona);
    }
  },
  desmontar() { if (sesion) { sesion.vivo = false; sesion.grafs.forEach((g) => g.destruir()); } sesion = null; },
};
