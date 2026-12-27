// Vista «Experimentos»: lo que se preguntó, cómo se midió y lo que salió, con todas las semillas a la vista.
import { h, boton, seleccion } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { numero } from '../formato.js';
import { explica, seccion, tablaSimple } from './crashes/comun.js';
import { medidasDe, filasDe, diferenciasDe, semillasDe, avisosDe, buscarEnIndice } from './experimentos/analisis.js';

let sesion = null;
const pedir = async (ruta) => { const r = await fetch(ruta); if (!r.ok) return null; try { return await r.json(); } catch { return null; } };
const cifra = (v) => (Number.isFinite(v) ? numero(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 2 : 3) : '—');

export default {
  id: 'experimentos', nombre: 'Experimentos', orden: 9,
  icono: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
  estilos: 'css/vistas-crashes.css',
  montar(cont, cliente) {
    const s = sesion = { grafs: [], vivo: true };
    const cuerpo = h('div', { class: 'cr-bloque' }), detalle = h('div', { class: 'cr-bloque' });
    cont.append(h('div', {}, h('h2', {}, 'Experimentos'), explica('Cada experimento hace una pregunta, la repite con muchas semillas (muchos mundos distintos) y cuenta lo que pasa. Aquí se ven todos los mundos, no solo el promedio.')), cuerpo, detalle);
    (async () => {
      const indice = await pedir('experimentos/indice.json');
      if (!s.vivo) return;
      if (!indice || !indice.length) { cuerpo.append(seccion('', explica('Todavía no hay experimentos publicados. Cuando se terminen, aparecerán aquí con su pregunta y sus resultados.'))); return; }
      let elegido = buscarEnIndice(indice, cliente.params.e) || indice[0];
      cuerpo.append(seccion('Elige uno', seleccion('Experimento', indice.map((x) => ({ valor: x.id, nombre: `${x.id}: ${x.titulo}` })), elegido.id, (v) => { elegido = buscarEnIndice(indice, v); cliente.fijar({ e: v }); abrir(elegido); })));
      abrir(elegido);
    })();

    async function abrir(f) {
      s.grafs.forEach((g) => g.destruir()); s.grafs = []; detalle.replaceChildren(explica('Cargando…'));
      const [ficha, res] = await Promise.all([pedir(`experimentos/${f.carpeta}/experimento.json`), f.resultados === false ? null : pedir(`experimentos/${f.carpeta}/resultados.json`)]);
      if (!s.vivo) return;
      detalle.replaceChildren();
      if (!ficha) { detalle.append(explica('No se ha podido leer la ficha de este experimento.')); return; }
      detalle.append(seccion(ficha.titulo || ficha.id, h('p', {}, h('strong', {}, 'Pregunta: '), ficha.pregunta || '—'), ficha.hipotesis ? h('p', {}, h('strong', {}, 'Lo que se esperaba: '), ficha.hipotesis) : null,
        explica(`${ficha.semillas?.length ?? ficha.semillas ?? '?'} semillas, ${ficha.anios ?? '?'} años de medida tras ${ficha.calentamiento ?? 'unos'} de calentamiento.`)));
      detalle.append(seccion('Los brazos', explica('Cada brazo es el mismo mundo con un cambio. El primero es el de comparación.'),
        tablaSimple(['Brazo', 'Qué cambia', ''], (ficha.brazos || []).map((b, i) => [h('strong', {}, b.nombre || b.id), Object.keys(b.cambios || {}).length ? Object.entries(b.cambios).map(([k, v]) => `${k} = ${v}`).join(', ') : 'nada (comparación)',
          boton('Cargar en el simulador', () => cliente.simular({ exp: f.id, brazo: b.id, semilla: 1 }), { title: 'Abre una simulación nueva con este brazo y la semilla 1' })]))));
      for (const a of avisosDe(res)) detalle.append(h('p', { class: 'cr-rotulo', role: 'note' }, a));
      if (res) resultados(ficha, res);
    }

    function resultados(ficha, res) {
      const claves = medidasDe(res);
      if (!claves.length) { detalle.append(seccion('Resultados', explica('El fichero de resultados no trae medidas.'))); return; }
      const caja = h('div', { class: 'cr-bloque' });
      const pintar = (k) => {
        s.grafs.forEach((g) => g.destruir()); s.grafs = []; caja.replaceChildren();
        const filas = filasDe(res, k), dif = diferenciasDe(res, k), sem = semillasDe(res, k);
        caja.append(tablaSimple(['Brazo', 'Semillas', 'Media', 'Mediana', 'Intervalo del 95 % de la media'], filas.map((f) => [f.nombre, f.n ?? '—', cifra(f.media), cifra(f.mediana), `${cifra(f.bajo)} a ${cifra(f.alto)}`])));
        if (sem) {
          const g = crearGrafica(h('div'), { titulo: 'Cada semilla, cada brazo', descripcion: 'Un punto por semilla; en cada brazo, las mismas semillas. Si las líneas van juntas, el cambio no importa tanto como el azar de cada mundo.',
            ejeX: 'numero', formatoX: (v) => (Number.isInteger(v) ? `semilla ${v}` : ''), alto: 220, paneles: [{ id: 'm', formato: 'numero', titulo: k }], series: sem.filas.map((f) => ({ id: f.id, panel: 'm', tipo: 'linea', nombre: f.nombre })) });
          s.grafs.push(g); g.poner({ x: sem.x, series: Object.fromEntries(sem.filas.map((f) => [f.id, f.valores])) });
          const c = h('div'); c.append(g.raiz); caja.append(c);
        }
        if (dif.length) caja.append(h('h4', {}, 'Diferencia con el brazo de comparación, semilla a semilla'),
          tablaSimple(['Brazo', 'Semillas', 'Diferencia media', 'Intervalo del 95 %', 'Qué se puede decir'], dif.map((d) => [d.brazo, d.n ?? '—', cifra(d.media), `${cifra(d.bajo)} a ${cifra(d.alto)}`, d.veredicto])),
          explica('«No se distingue de la suerte» no quiere decir que no haya efecto: quiere decir que con estas semillas no se puede asegurar. Un resultado así también es resultado.'));
      };
      detalle.append(seccion('Resultados', seleccion('Medida', claves.map((k) => ({ valor: k, nombre: k })), res.principal || claves[0], pintar), caja));
      pintar(res.principal && claves.includes(res.principal) ? res.principal : claves[0]);
    }
  },
  desmontar() { if (sesion) { sesion.vivo = false; sesion.grafs.forEach((g) => g.destruir()); } sesion = null; },
};
