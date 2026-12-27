// Genealogía: una fila por cada inversor que ha existido, con el id como número de fila. Solo crece: nada se borra ni se reescribe,
// salvo la muerte (muere, causa), que se apunta una vez. Vive en m.evol.gen y se guarda con el mundo.
export const PARAMETROS = [];

/** Causas de ruina. El código es la posición; 0 = sigue vivo. Las mismas que usa el registro. */
export const CAUSAS = ['', 'gastos', 'descubierto', 'margen', 'quiebra', 'otra'];
/** Cómo llegó: 0 siembra, 1 bipartición, 2 bipartición con cambio de estrategia, 3 rescate, 4 goteo, 5 oleada. */
export const ORIGEN = Object.freeze({ SIEMBRA: 0, NACIMIENTO: 1, MUTANTE: 2, RESCATE: 3, GOTEO: 4, OLEADA: 5 });

const COLUMNAS = { padre: Int32Array, linaje: Int32Array, estr: Uint8Array, nace: Int32Array, muere: Int32Array, causa: Uint8Array, origen: Uint8Array };

export function crearGenealogia(m, cap = 1024) {
  const g = { n: 0 };
  for (const [c, T] of Object.entries(COLUMNAS)) g[c] = new T(cap);
  m.evol.gen = g;
}

function crecer(g, n) {
  let cap = g.padre.length;
  if (n <= cap) return;
  while (cap < n) cap *= 2;
  for (const [c, T] of Object.entries(COLUMNAS)) { const v = new T(cap); v.set(g[c]); g[c] = v; }
}

/** Apunta al inversor de la casilla i, recién dado de alta. Su id es su fila. */
export function apuntarNacimiento(m, i, origen) {
  const g = m.evol.gen, id = m.idInv[i];
  crecer(g, id + 1);
  for (let k = g.n; k < id; k++) { g.padre[k] = -1; g.linaje[k] = -1; g.muere[k] = -1; g.nace[k] = -1; }   // ids que no llegaron a nacer
  g.padre[id] = m.padre[i]; g.linaje[id] = m.linaje[i]; g.estr[id] = m.estr[i]; g.nace[id] = m.nace[i];
  g.muere[id] = -1; g.causa[id] = 0; g.origen[id] = origen;
  if (id >= g.n) g.n = id + 1;
}

/** Apunta la muerte del inversor de la casilla i (antes de darlo de baja). */
export function apuntarMuerte(m, i, causa) {
  const g = m.evol.gen, id = m.idInv[i];
  g.muere[id] = m.dia;
  g.causa[id] = Math.max(1, CAUSAS.indexOf(causa));
}

/** Copia de la tabla, por columnas y sin huecos de más: { n, padre, linaje, estr, nace, muere, causa, origen }. */
export function genealogia(m) {
  const g = m.evol.gen, r = { n: g.n };
  for (const c of Object.keys(COLUMNAS)) r[c] = g[c].slice(0, g.n);
  return r;
}
