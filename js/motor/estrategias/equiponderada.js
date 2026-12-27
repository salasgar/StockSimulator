import { vaciar } from './comunes.js';

export default {
  id: 'equiponderada', nombre: 'Equiponderada', familia: 'indexada',
  descripcion: 'Compra todas las empresas, la misma cantidad de dinero en cada una, grande o pequeña. Lo hace a través de un fondo que reparte así.',
  representa: 'La regla «1 dividido entre N». DeMiguel y otros mostraron en 2009 que repartir a partes iguales es muy difícil de superar con métodos complicados.',
  genes: [],
  periodo: [21, 252], matizable: false, apalanca: false,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_EQUI] = 1;
  },

  explicar(ctx, yo, a) {
    return a === ctx.FONDO_EQUI ? 'Este fondo pone el mismo dinero en cada empresa de la bolsa.' : 'No compra empresas sueltas: ya las tiene, a partes iguales, dentro del fondo.';
  },
};
