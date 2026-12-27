// Fotos del mundo entero para volver a simular desde ellas: una al año, y las de cada trimestre del último año y medio, para que siempre haya una de
// unos 6 meses antes de un crash (esa se queda). Al pasar del tope se aclaran las anuales antiguas.
import { serializar, restaurar } from '../motor/motor.js';

const TRIM = 63, ANIO = 252, RECIENTES = 6;

export function crearInstantaneas(tope = 40) {
  const fotos = [];          // { dia, clase: 'inicio' | 'trimestre' | 'anual' | 'crash', buffer | gz, bytes }
  let salto = 1, cola = Promise.resolve();

  const poner = (m, clase) => {
    const buffer = serializar(m), f = { dia: m.dia, clase, buffer, gz: null, bytes: buffer.byteLength };
    fotos.push(f);
    return f;
  };
  /** En segundo plano: 3,9 MB se quedan en bastante menos. Solo las que se van a guardar mucho tiempo. */
  const encoger = (f) => {
    if (typeof CompressionStream === 'undefined' || f.gz || f.encogiendo) return;
    f.encogiendo = true;
    cola = cola.then(async () => { if (fotos.includes(f)) { f.gz = await comprimir(f.buffer); f.buffer = null; f.bytes = f.gz.byteLength; } }).catch(() => { f.encogiendo = false; });
  };
  const aclarar = () => {
    const viejas = fotos.filter((f) => f.clase === 'trimestre').slice(0, -RECIENTES);
    for (const f of viejas) fotos.splice(fotos.indexOf(f), 1);
    while (fotos.length > tope) {
      const anuales = fotos.filter((f) => f.clase === 'anual'), crashes = fotos.filter((f) => f.clase === 'crash');
      if (anuales.length > 4 || (crashes.length <= 8 && anuales.length > 1)) {
        salto *= 2;
        for (const f of anuales) if ((f.dia / ANIO) % salto !== 0) fotos.splice(fotos.indexOf(f), 1);
      } else if (crashes.length) fotos.splice(fotos.indexOf(crashes[0]), 1);
      else break;
    }
  };

  return {
    fotos,
    /** Llamar entre un día y el siguiente (m.dia = el que va a empezar). */
    mirar(m) {
      if (!fotos.length) { encoger(poner(m, 'inicio')); return; }
      if (m.dia % TRIM !== 0 || fotos[fotos.length - 1].dia === m.dia) return;
      const anual = m.dia % ANIO === 0 && (m.dia / ANIO) % salto === 0, f = poner(m, anual ? 'anual' : 'trimestre');
      if (anual) encoger(f);
      aclarar();
    },
    /** Conserva la foto más cercana a 126 sesiones antes del máximo previo a un crash. */
    conservar(pico) {
      const f = this.antesDe(Math.max(0, pico - 126 + 32));
      if (f && f.clase === 'trimestre') { f.clase = 'crash'; encoger(f); }
      return f ? f.dia : -1;
    },
    /** La última foto con dia ≤ d, o null. */
    antesDe(d) { let r = null; for (const f of fotos) if (f.dia <= d && (!r || f.dia > r.dia)) r = f; return r; },
    async bufferDe(f) { return f.buffer ? f.buffer.slice(0) : descomprimir(f.gz); },
    async mundoDe(f) { return restaurar(await this.bufferDe(f)); },
    lista: () => fotos.map(({ dia, clase, bytes }) => ({ dia, clase, bytes })),
    /** Se cumple cuando ha terminado de comprimir. */
    reposo: () => cola,
  };
}

const pasar = async (datos, flujo) => new Response(new Blob([datos]).stream().pipeThrough(flujo)).arrayBuffer();
export const comprimir = (b) => pasar(b, new CompressionStream('gzip'));
export const descomprimir = (b) => pasar(b, new DecompressionStream('gzip'));
export const estaComprimido = (b) => { const v = new Uint8Array(b, 0, 2); return v[0] === 0x1f && v[1] === 0x8b; };
