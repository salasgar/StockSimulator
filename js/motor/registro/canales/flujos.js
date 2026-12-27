// Quién compra y quién vende, y por qué, a diario: importes ejecutados en euros por grupo × motivo. Se pide como 'ventas:momentum:STOP'.
// Los grupos son las estrategias del plantel y cuatro instituciones. Lo que un inversor compra o reembolsa de un fondo cuenta como suyo; lo que
// el fondo hace después con ese dinero sale en el grupo «fondos», así que sumar los dos es contar dos veces.
import { MOTIVO, MOTIVO_N } from '../../contratos.js';

export const INSTITUCIONES = ['fondos', 'empresas', 'central', 'real'];
export const LADOS = ['compras', 'ventas'];
const MOTIVOS = Object.keys(MOTIVO);

export default {
  id: 'flujos', cada: 'dia', vacio: 0,
  canales: (m) => LADOS.flatMap((l) => m.plantel.concat(INSTITUCIONES).flatMap((g) => MOTIVOS.map((x) => (
    { clave: `${l}:${g}:${x}`, nombre: l === 'compras' ? 'Compras' : 'Ventas', unidad: '€', agrega: 'suma' })))),
  medir(m, fila, hoy) {
    const n = (m.plantel.length + INSTITUCIONES.length) * MOTIVO_N;
    for (let q = 0; q < n; q++) { fila[q] = hoy.compras[q] / 100; fila[n + q] = hoy.ventas[q] / 100; }
  },
};
