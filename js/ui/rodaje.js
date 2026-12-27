// Los primeros años de la bolsa (el rodaje) se simulan sin enseñarlos: la barra de espera y el aviso de que no se ven.
import { SESIONES_ANIO } from './formato.js';
import { h, boton } from './controles.js';

const texto = (dias) => { const n = Math.round(dias / SESIONES_ANIO); return n === 1 ? 'primer año' : `${n} primeros años`; };

/** Simula `dias` a toda velocidad con una barra en `principal`. alObjetivo({ desde, hasta } | null) alimenta la barra de la cabecera. */
export async function rodar(cliente, principal, dias, alObjetivo) {
  if (!dias) return;
  const barra = h('progress', { max: 1, value: 0, 'aria-label': 'Avance del rodaje', id: 'rodaje-barra' });
  principal.replaceChildren(h('section', { class: 'tarjeta', id: 'rodaje-aviso', role: 'status' }, h('h2', {}, 'Preparando la bolsa'),
    h('p', {}, `Los ${texto(dias)} de una bolsa recién inventada son una agitación de arranque que no se parece a ninguna bolsa de verdad. Se simulan ahora, sin enseñarlos; lo que verás empieza después.`), barra));
  alObjetivo({ desde: 0, hasta: dias });
  const quitar = cliente.al('estado', (e) => { barra.value = Math.min(1, e.dia / dias); });
  try { await cliente.paso(dias); } finally { quitar(); alObjetivo(null); principal.replaceChildren(); }
}

export function avisoRodaje(principal, dias, alEnsenar) {
  document.getElementById('banda-rodaje')?.remove();
  if (!dias) return;
  const n = Math.round(dias / SESIONES_ANIO);
  principal.before(h('div', { class: 'banda', id: 'banda-rodaje' }, `Los ${texto(dias)} fueron de rodaje y no se enseñan: la bolsa que ves empieza en el año ${n + 1}. `,
    boton('Enseñarlos', alEnsenar), ' ', boton('Cerrar', () => document.getElementById('banda-rodaje')?.remove(), { class: 'boton boton-suave' })));
}

/** Al ocultar la pestaña la simulación se pausa (en el móvil, además, se guarda en el navegador) y al volver sigue donde iba. */
export function alOcultarPausar(cliente, { rodando, objetivo, ponerObjetivo, reanudar, guardar }) {
  let pausada = false;
  document.addEventListener('visibilitychange', () => {
    if (!cliente.info || rodando()) return;
    if (document.hidden) {
      pausada = !!cliente.estado?.enMarcha;
      const hasta = objetivo()?.hasta;
      cliente.pausa().then(() => {
        ponerObjetivo(hasta ? { desde: cliente.estado.dia, hasta } : null);
        if (window.matchMedia('(max-width: 700px)').matches && cliente.estado.dia > 0) return guardar();
      }).catch(() => {});
    } else if (pausada) { pausada = false; reanudar(objetivo()?.hasta); }
  });
}
