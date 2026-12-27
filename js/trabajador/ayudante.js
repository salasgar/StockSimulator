// Segundo worker: hace un contrafactual y se cierra.
import { contrafactual } from './contrafactual.js';
import { transferibles } from './consultas.js';

self.onmessage = async ({ data }) => {
  try {
    const resultado = await contrafactual({ ...data, alProgreso: (...p) => self.postMessage({ progreso: p }) });
    self.postMessage({ resultado }, [...transferibles(resultado)]);
  } catch (e) { self.postMessage({ error: e.message }); }
};
