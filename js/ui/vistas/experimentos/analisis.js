// Cuentas puras de la vista de experimentos: leen experimento.json y resultados.json (formato 1 del laboratorio).

/** Medidas de un resultados.json con su nombre: la principal primero, luego las que traen `valores` por semilla, luego el resto. */
export function medidasDe(res) {
  const b = res?.brazos?.[0]?.medidas || {}, claves = Object.keys(b);
  const con = claves.filter((k) => Array.isArray(b[k]?.valores)), resto = claves.filter((k) => !con.includes(k));
  const orden = [...new Set([res.principal, ...con, ...resto].filter((k) => k && b[k]))];
  return orden;
}

/** Una fila por brazo para una medida: { id, nombre, n, media, mediana, bajo, alto, valores }. */
export function filasDe(res, clave) {
  return (res?.brazos || []).map((b) => ({ id: b.id, nombre: b.nombre || b.id, n: b.n, ...(b.medidas?.[clave] || {}) })).filter((f) => Number.isFinite(f.media));
}

/** Diferencia de cada brazo con el de control, emparejada por semilla. `veredicto`: lo que se puede decir sin pasarse. */
export function diferenciasDe(res, clave) {
  return (res?.diferencias || []).map((d) => {
    const m = d.medidas?.[clave];
    if (!m || !Number.isFinite(m.media)) return null;
    const claro = Number.isFinite(m.bajo) && Number.isFinite(m.alto) && (m.bajo > 0 || m.alto < 0);
    const veredicto = !Number.isFinite(m.bajo) ? 'sin intervalo'
      : claro ? (m.media > 0 ? 'sube con claridad' : 'baja con claridad') : 'no se distingue de la suerte con estas semillas';
    return { brazo: d.brazo, contra: d.contra, n: d.n ?? m.n, media: m.media, bajo: m.bajo, alto: m.alto, p: m.p, claro, veredicto };
  }).filter(Boolean);
}

/** Series para dibujar «cada punto es una semilla»: { x (1…n), series: {id: valores} }; null si no hay valores. */
export function semillasDe(res, clave) {
  const filas = filasDe(res, clave).filter((f) => Array.isArray(f.valores) && f.valores.length);
  if (!filas.length) return null;
  const n = Math.max(...filas.map((f) => f.valores.length));
  return { x: Float64Array.from({ length: n }, (_, k) => k + 1), filas: filas.map((f) => ({ id: f.id, nombre: f.nombre, valores: Float64Array.from({ length: n }, (_, k) => f.valores[k] ?? NaN) })) };
}

/** Avisos que el lector debe ver antes de fiarse del resultado. */
export function avisosDe(res) {
  const a = [];
  if (!res) return ['Este experimento todavía no tiene resultados: solo se puede leer su planteamiento.'];
  if (res.codigoDistinto) a.push('Los resultados se calcularon con una versión anterior del motor: pueden no coincidir con lo que sale ahora.');
  if (res.faltan && (Array.isArray(res.faltan) ? res.faltan.length : res.faltan)) a.push('Faltan simulaciones por terminar: las cifras usan solo las que hay.');
  if (res.recortado) a.push('El fichero se recortó por tamaño: algunas medidas secundarias no están.');
  if (res.desconocidas?.length) a.push(`Medidas pedidas que el motor no conoce: ${res.desconocidas.join(', ')}.`);
  return a;
}

/** Busca la ficha en el índice por id, carpeta o prefijo. */
export function buscarEnIndice(indice, id) {
  if (!Array.isArray(indice) || !id) return null;
  return indice.find((x) => x.id === id || x.carpeta === id || (x.carpeta || '').startsWith(`${id}-`)) || null;
}
