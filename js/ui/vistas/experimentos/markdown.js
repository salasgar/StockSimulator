// Lo justo de Markdown para enseñar descripcion.md: títulos, párrafos, listas, tablas, negrita, cursiva, código y enlaces. Nada de HTML: lo que no entiende sale como texto.

/** Trozos de una línea: [{ tipo: 'texto'|'negrita'|'cursiva'|'codigo'|'enlace', texto, ruta? }]. Solo enlaces http(s). */
export function trozos(linea) {
  const r = [], re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])[*_]([^*_]+)[*_](?![\w*])/g;
  let i = 0;
  for (const m of linea.matchAll(re)) {
    if (m.index > i) r.push({ tipo: 'texto', texto: linea.slice(i, m.index) });
    if (m[1]) r.push({ tipo: 'negrita', texto: m[1] });
    else if (m[2]) r.push({ tipo: 'codigo', texto: m[2] });
    else if (m[3]) r.push(/^https?:\/\//.test(m[4]) ? { tipo: 'enlace', texto: m[3], ruta: m[4] } : { tipo: 'texto', texto: m[3] });
    else r.push({ tipo: 'cursiva', texto: m[5] });
    i = m.index + m[0].length;
  }
  if (i < linea.length) r.push({ tipo: 'texto', texto: linea.slice(i) });
  return r;
}

/** Bloques: { tipo: 'titulo', nivel, texto } | { tipo: 'parrafo', texto } | { tipo: 'lista', orden, puntos } | { tipo: 'tabla', cabeza, filas }. */
export function bloques(md) {
  const r = [], celdas = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  let abierto = null;
  for (const linea of String(md).replace(/\r/g, '').split('\n')) {
    const l = linea.trim(), titulo = /^(#{1,6})\s+(.*)$/.exec(l), punto = /^(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(l);
    if (!l || /^(-{3,}|\*{3,})$/.test(l)) abierto = null;
    else if (titulo) { r.push({ tipo: 'titulo', nivel: titulo[1].length, texto: titulo[2] }); abierto = null; }
    else if (l.startsWith('|')) {
      if (abierto?.tipo !== 'tabla') r.push(abierto = { tipo: 'tabla', cabeza: celdas(l), filas: [] });
      else if (!/^\|[\s:|-]+$/.test(l)) abierto.filas.push(celdas(l));
    } else if (punto) {
      const orden = punto[2] !== undefined;
      if (abierto?.tipo !== 'lista' || abierto.orden !== orden) r.push(abierto = { tipo: 'lista', orden, puntos: [] });
      abierto.puntos.push(punto[3]);
    } else if (abierto?.tipo === 'lista') abierto.puntos[abierto.puntos.length - 1] += ` ${l}`;
    else if (abierto?.tipo === 'parrafo') abierto.texto += ` ${l}`;
    else r.push(abierto = { tipo: 'parrafo', texto: l });
  }
  return r;
}

/** Los nodos de un texto en Markdown. h: la de controles.js. Los títulos bajan al nivel 4 o 5: dentro de una tarjeta. */
export function pintarMarkdown(md, h) {
  const en = (t) => trozos(t).map((x) => ({ texto: x.texto, negrita: h('strong', {}, x.texto), cursiva: h('em', {}, x.texto), codigo: h('code', {}, x.texto),
    enlace: x.tipo === 'enlace' ? h('a', { href: x.ruta, rel: 'noopener', target: '_blank' }, x.texto) : null }[x.tipo]));
  return bloques(md).map((b) => b.tipo === 'titulo' ? h(b.nivel <= 2 ? 'h4' : 'h5', {}, en(b.texto)) : b.tipo === 'parrafo' ? h('p', {}, en(b.texto))
    : b.tipo === 'lista' ? h(b.orden ? 'ol' : 'ul', {}, b.puntos.map((p) => h('li', {}, en(p))))
      : h('div', { class: 'desplazable' }, h('table', { class: 'tabla cr-apilada' }, h('thead', {}, h('tr', {}, b.cabeza.map((c) => h('th', { scope: 'col' }, en(c))))),
        h('tbody', {}, b.filas.map((f) => h('tr', {}, f.map((c, k) => h('td', { 'data-columna': trozos(b.cabeza[k] || '').map((x) => x.texto).join('') || null }, h('span', {}, en(c))))))))));
}
