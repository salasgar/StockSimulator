// Preferencias de la página (tema, velocidad…) que se recuerdan en este navegador, y el tema.

const CLAVE = 'bolsa:';

export function leer(clave, porDefecto = null) {
  try { const t = localStorage.getItem(CLAVE + clave); return t === null ? porDefecto : JSON.parse(t); } catch { return porDefecto; }
}
export function anotar(clave, valor) {
  try { localStorage.setItem(CLAVE + clave, JSON.stringify(valor)); } catch { /* modo privado o sin sitio: no pasa nada */ }
}

export const TEMAS = ['sistema', 'claro', 'oscuro'];
/** Pone el tema (sin argumento, el recordado) y devuelve cuál ha quedado. */
export function ponerTema(tema = leer('tema', 'sistema')) {
  if (!TEMAS.includes(tema)) tema = 'sistema';
  if (tema === 'sistema') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = tema;
  anotar('tema', tema);
  return tema;
}

export const estrecha = () => window.matchMedia('(max-width: 700px)').matches;
