// PROVISIONAL (tarea 11): el índice global y los tipos, para ver algo. La tarea 14 sustituye este fichero entero.
// Sirve de ejemplo del contrato de vista (js/ui/LEEME.md).
import { crearGrafica } from '../graficas/graficas.js';

let graficas = [];

export default {
  id: 'mercado', nombre: 'Mercado', orden: 1,
  icono: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  montar(cont, cliente) {
    const indice = crearGrafica(cont, {
      titulo: 'Índice de la bolsa', descripcion: 'Cuánto valen juntas todas las empresas cotizadas (empieza en 1000). Debajo, el dinero negociado.',
      paneles: [{ id: 'indice', alto: 3, escala: 'log' }, { id: 'volumen', alto: 1, formato: 'compacto', titulo: 'Volumen (€)' }],
      series: [{ id: 'global', panel: 'indice', nombre: 'Índice' }, { id: 'volumen', panel: 'volumen', tipo: 'barras', nombre: 'Volumen', color: '--tinta-apagada', leyenda: false }],
      grupo: 'mercado',
    });
    const tipos = crearGrafica(cont, {
      titulo: 'Tipo de interés e inflación', alto: 200, paneles: [{ id: 'tipos', formato: 'porcentaje' }],
      series: [{ id: 'tipo', panel: 'tipos', nombre: 'Tipo oficial' }, { id: 'inflacion', panel: 'tipos', nombre: 'Inflación' }],
      grupo: 'mercado',
    });
    graficas = [indice, tipos];
    const puntos = Math.min(2000, Math.max(300, cont.clientWidth * 2));
    cliente.suscribir([{ serie: 'indices', claves: ['global', 'volumen'], puntos, reduce: 'ultimo' }, { serie: 'banca', claves: ['tipo', 'inflacion'], puntos, reduce: 'ultimo' }], ([i, b]) => {
      indice.poner({ x: i.x, series: i.y });
      tipos.poner({ x: b.x, series: b.y });
    });
  },
  desmontar() { for (const g of graficas) g.destruir(); graficas = []; },
};
