// La ficha de un experimento (experimentos/<carpeta>/experimento.json), buscada por su id o por su carpeta.
export async function fichaExperimento(raiz, id) {
  const pedir = async (ruta) => { const r = await fetch(new URL(ruta, raiz)); if (!r.ok) throw new Error(`no está ${ruta}`); return r.json(); };
  const e = (await pedir('experimentos/indice.json')).find((x) => x.id === id || x.carpeta === id || x.carpeta.startsWith(id + '-'));
  if (!e) throw new Error(`no existe el experimento «${id}»`);
  return pedir(`experimentos/${e.carpeta}/experimento.json`);
}
