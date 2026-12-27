// Genera los índices que un sitio estático no puede averiguar solo (en GitHub Pages no se puede listar una carpeta).
// Uso: node laboratorio/indices.mjs            escribe los índices
//      node laboratorio/indices.mjs --mirar    solo dice cuáles están viejos (sale con 1 si hay alguno)
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const AVISO = '// GENERADO por laboratorio/indices.mjs (npm run indices). No se edita ni se fusiona: se vuelve a generar.\n';
const listar = (d, filtro) => (existsSync(join(RAIZ, d)) ? readdirSync(join(RAIZ, d)).filter(filtro).sort() : []);
const nombreDe = (f) => '_' + f.replace(/\.js$/, '').replace(/[^A-Za-z0-9]/g, '_');

/** INDICE.js de una carpeta de módulos con export default. */
function indiceDeModulos(carpeta, constante, excluir = []) {
  const f = listar(carpeta, (x) => x.endsWith('.js') && x !== 'INDICE.js' && !excluir.includes(x));
  return AVISO + f.map((x) => `import ${nombreDe(x)} from './${x}';\n`).join('')
    + `\nexport const ${constante} = [${f.map(nombreDe).join(', ')}];\n`;
}

/** Todos los ficheros del motor que exportan PARAMETROS. */
function indiceDeParametros() {
  const f = [];
  const recorrer = (d) => {
    for (const x of readdirSync(join(RAIZ, 'js/motor', d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const r = d ? `${d}/${x.name}` : x.name;
      if (x.isDirectory()) { if (!['analisis', 'registro'].includes(r)) recorrer(r); }
      else if (x.name.endsWith('.js') && r !== 'parametros.js' && /^export const PARAMETROS\b/m.test(readFileSync(join(RAIZ, 'js/motor', r), 'utf8'))) f.push(r);
    }
  };
  recorrer('');
  const alias = (x) => nombreDe(x.replace(/\.js$/, ''));
  return AVISO + f.map((x) => `import { PARAMETROS as ${alias(x)} } from './${x}';\n`).join('')
    + `\nexport const LISTAS = [${f.map(alias).join(', ')}];\n`;
}

/** Lista de experimentos: id, título y pregunta de cada experimento.json. */
function indiceDeExperimentos() {
  const lista = listar('experimentos', (x) => existsSync(join(RAIZ, 'experimentos', x, 'experimento.json'))).map((x) => {
    const e = JSON.parse(readFileSync(join(RAIZ, 'experimentos', x, 'experimento.json'), 'utf8'));
    return { carpeta: x, id: e.id, titulo: e.titulo, pregunta: e.pregunta, resultados: existsSync(join(RAIZ, 'experimentos', x, 'resultados.json')) };
  });
  return JSON.stringify(lista, null, 1) + '\n';
}

export function generar() {
  const s = {
    'js/motor/estrategias/INDICE.js': indiceDeModulos('js/motor/estrategias', 'ESTRATEGIAS', ['comunes.js']),
    'js/motor/INDICE_PARAMETROS.js': indiceDeParametros(),
  };
  if (existsSync(join(RAIZ, 'js/motor/registro/canales'))) s['js/motor/registro/INDICE.js'] = indiceDeCanales();
  if (existsSync(join(RAIZ, 'js/ui/vistas'))) s['js/ui/vistas/INDICE.js'] = indiceDeModulos('js/ui/vistas', 'VISTAS');
  if (existsSync(join(RAIZ, 'experimentos'))) s['experimentos/indice.json'] = indiceDeExperimentos();
  return s;
}
function indiceDeCanales() {
  return indiceDeModulos('js/motor/registro/canales', 'CANALES').replaceAll("from './", "from './canales/");
}
/** Índices cuyo contenido no coincide con las carpetas. */
export function viejos() {
  return Object.entries(generar()).filter(([f, t]) => !existsSync(join(RAIZ, f)) || readFileSync(join(RAIZ, f), 'utf8') !== t).map(([f]) => f);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lista = viejos();
  if (process.argv.includes('--mirar')) {
    if (lista.length) { console.log('Índices viejos: ' + lista.join(', ')); process.exit(1); }
    console.log('Índices al día.');
  } else {
    const s = generar();
    for (const f of lista) writeFileSync(join(RAIZ, f), s[f]);
    console.log(lista.length ? 'Escritos: ' + lista.join(', ') : 'Ya estaban al día.');
  }
}
