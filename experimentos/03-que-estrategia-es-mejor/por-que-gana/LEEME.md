# De dónde sale la ventaja de comprar y mantener

Los programas y las tablas del apartado «Por qué gana comprar y mantener» de [descripcion.md](../descripcion.md). Se escribieron después de ver los resultados, para
buscar una explicación. Hacen falta Node y Python con `numpy`.

```
node volcar.mjs <carpeta> 201 202 …            # repite esas simulaciones y guarda lo crudo de cada día (unos 250 MB por semilla)
python3 uno.py <carpeta>/s201 <carpeta>/s202 … # y lo mismo con los demás .py: cada uno explica en su primera línea qué calcula
node variantes.mjs <fichero.jsonl> sin-recompras '{"empresas.recompras":false}' 201 202 …   # la ventaja de cada estrategia con una regla cambiada
python3 juntar.py <fichero.jsonl>              # la compara con la variante normal, que tiene que estar hecha en laboratorio/salidas/
```

| Fichero | Qué dice |
|---|---|
| `uno.py` | El índice y lo que gana cada estrategia, rehechos desde los precios. No se guarda su tabla: solo confirma que las cuentas salen igual |
| `papel.py`, `gastos.py`, `reales.py`, `deriva.py` | Carteras de papel: por sorteo, con gastos, la que tenía de verdad y una copia de la bolsa que no se toca |
| `reparto.py`, `estilo.py`, `rasgos.py`, `recompran.py` | Lo que rinden las empresas baratas y las caras, y cuánto de la ventaja se debe a ellas |
| `emisiones.py`, `cartera.py`, `aporte.py` | El índice sin ampliaciones ni recompras; si la ventaja sale de lo que se tiene o de lo que se opera; por empresas y sectores |
| `fondo.py` | Por qué el fondo índice va por detrás del índice |

En `tablas/`, lo que salió con las veinte semillas (201 a 220); las variantes sin ampliaciones, con diez, y las carteras de papel sin recompras, con ocho.
