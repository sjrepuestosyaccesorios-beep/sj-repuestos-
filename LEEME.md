# SJ Repuestos - Sistema de ventas

## Archivos
- `sistema.html`: código del sistema real. Funciona guardando datos solo cuando se abre desde Claude:
  https://claude.ai/artifact/4upFiBydvSWp91n855Qg3m
- `demo.html`: demo con datos de ejemplo. Se abre con doble clic en cualquier navegador; los datos se borran al recargar.

## Cómo guarda los datos el sistema
- `clientes/<CL-###>`: un documento por cliente (cod, nom, cel, moto, reg).
- `movs/<AAAA-MM>`: un documento por mes con `items` = { id: movimiento }.
- Tipos de movimiento: venta, abono, gasto, ingreso, capital.
- Venta: cant, precio, costo, cli, pago (Pagado / Fiado / Abono), ini (lo que pagó en la venta).
- Deuda del cliente = ventas fiadas o con abono menos lo pagado, menos los abonos (se aplican a la deuda más vieja primero).
- Saldo del fondo = capital + utilidad bruta + otros ingresos - gastos.
