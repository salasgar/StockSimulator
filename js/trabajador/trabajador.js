// Entrada del worker: new Worker(new URL('js/trabajador/trabajador.js', document.baseURI), { type: 'module' }). Todo lo demás está en simulador.js.
import { crearSimulador } from './simulador.js';

// MessageChannel y no setTimeout(0), que los navegadores frenan a 4 ms
const canal = new MessageChannel(), cola = [];
canal.port1.onmessage = () => cola.shift()();
const programar = (fn, ms) => { if (ms > 0) setTimeout(fn, ms); else { cola.push(fn); canal.port2.postMessage(0); } };

/** Los contrafactuales van en otro worker, para que la simulación no se pare. */
function lanzarContrafactual(op, alProgreso) {
  const w = new Worker(new URL('./ayudante.js', import.meta.url), { type: 'module' });
  let rechazar;
  const promesa = new Promise((bien, mal) => {
    rechazar = mal;
    w.onmessage = ({ data }) => { if (data.progreso) alProgreso(...data.progreso); else { w.terminate(); if (data.error) mal(new Error(data.error)); else bien(data.resultado); } };
    w.onerror = (e) => { w.terminate(); mal(new Error(e.message || 'no se ha podido abrir el segundo worker')); };
  });
  w.postMessage(op, [op.buffer]);
  return { promesa, cancelar() { w.terminate(); rechazar(new Error('cancelado')); } };
}

const s = crearSimulador({ enviar: (msg, t = []) => self.postMessage(msg, t), programar, lanzarContrafactual });
self.onmessage = ({ data }) => s.recibir(data);
