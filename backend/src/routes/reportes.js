import { Router } from 'express';
import { q } from '../lib/db.js';
import { clientesConEstado, totales } from '../lib/cuentas.js';
import { datosReporte, leerRango } from '../lib/reporte.js';

const r = Router();

// Tablero de inicio
r.get('/resumen', async (_req, res) => {
  const { rows: [b] } = await q(`SELECT date_trunc('month', now()) AS mes, date_trunc('day', now()) AS hoy`);
  const [todo, mes, hoy, clientes, { rows: ultimos }] = await Promise.all([
    totales(),
    totales(b.mes),
    totales(b.hoy),
    clientesConEstado(),
    q(`SELECT m.*, c.nombre AS cliente FROM movimientos m LEFT JOIN clientes c ON c.id = m.cliente_id
       WHERE NOT m.anulado ORDER BY m.fecha DESC, m.id DESC LIMIT 6`),
  ]);
  const deudores = clientes.filter((c) => c.deuda > 0);
  res.json({
    fondo: todo.capital + todo.utilidad_bruta + todo.otros_ingresos - todo.gastos,
    capital: todo.capital,
    por_cobrar: deudores.reduce((a, c) => a + c.deuda, 0),
    clientes_con_deuda: deudores.length,
    mes,
    hoy,
    cobrar_primero: deudores.filter((c) => Date.now() - new Date(c.debe_desde) > 15 * 864e5).sort((a, b) => new Date(a.debe_desde) - new Date(b.debe_desde)),
    ultimos,
    hay_movimientos: todo.capital + todo.ventas + todo.gastos + todo.otros_ingresos > 0,
  });
});

// Clientes que deben, el más viejo primero
r.get('/cobros', async (_req, res) => {
  const lista = (await clientesConEstado()).filter((c) => c.deuda > 0).sort((a, b) => new Date(a.debe_desde) - new Date(b.debe_desde));
  res.json(lista);
});

// Reporte de un rango de fechas: ?desde=AAAA-MM-DD&hasta=AAAA-MM-DD
r.get('/reportes', async (req, res) => {
  res.json(await datosReporte(leerRango(req.query)));
});

// Productos vendidos antes, con el último precio y costo (para autocompletar la venta)
r.get('/productos', async (_req, res) => {
  const { rows } = await q(
    `SELECT DISTINCT ON (lower(descripcion)) descripcion AS nombre, precio, costo FROM movimientos
     WHERE tipo='venta' AND NOT anulado ORDER BY lower(descripcion), fecha DESC`);
  res.json(rows);
});

export default r;
