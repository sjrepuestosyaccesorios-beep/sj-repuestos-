import { z } from 'zod';
import { q, ZONA } from './db.js';
import { clientesConEstado, totales } from './cuentas.js';
import { validar } from './http.js';

// Todo lo que muestra la pantalla de Reportes, para un rango de fechas.
// Lo usan la API (JSON), el Excel y el PDF, así los tres dicen lo mismo.

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'fecha con formato AAAA-MM-DD');
export const hoyLocal = () => new Date().toLocaleDateString('sv-SE', { timeZone: ZONA });
const sumarDias = (d, n) => {
  const f = new Date(d + 'T12:00:00Z');
  f.setUTCDate(f.getUTCDate() + n);
  return f.toISOString().slice(0, 10);
};

/** Lee ?desde=&hasta= (ambos incluidos). Por defecto: los últimos 6 meses hasta hoy. */
export function leerRango(query) {
  const hoy = hoyLocal();
  const porDefecto = `${sumarDias(hoy.slice(0, 8) + '01', -150).slice(0, 8)}01`;
  const { desde, hasta } = validar(
    z.object({ desde: dia.default(porDefecto), hasta: dia.default(hoy) }).refine((r) => r.desde <= r.hasta, 'La fecha inicial va antes que la final'),
    { desde: query.desde || undefined, hasta: query.hasta || undefined },
  );
  const dias = Math.round((new Date(hasta) - new Date(desde)) / 864e5) + 1;
  return { desde, hasta, hastaExclusivo: sumarDias(hasta, 1), agrupar: dias <= 62 ? 'day' : 'month' };
}

export async function datosReporte({ desde, hasta, hastaExclusivo, agrupar }) {
  const rango = [desde, hastaExclusivo];
  const dentro = `NOT x.anulado AND x.fecha >= $1::date AND x.fecha < $2::date`;
  const [t, { rows: serie }, { rows: categorias }, { rows: pagos }, { rows: topClientes }, { rows: topProductos }, clientes] = await Promise.all([
    totales(desde, hastaExclusivo),
    q(`WITH p AS (SELECT generate_series(date_trunc($3, $1::date::timestamptz), date_trunc($3, ($2::date - 1)::timestamptz), ('1 ' || $3)::interval) AS ini)
       SELECT to_char(p.ini, CASE WHEN $3 = 'day' THEN 'YYYY-MM-DD' ELSE 'YYYY-MM' END) AS periodo,
         coalesce(sum(x.monto) FILTER (WHERE x.tipo='venta'),0) AS ventas,
         coalesce(sum(x.cantidad*x.costo) FILTER (WHERE x.tipo='venta'),0) AS costo,
         coalesce(sum(x.monto) FILTER (WHERE x.tipo='gasto'),0) AS gastos,
         coalesce(sum(x.monto) FILTER (WHERE x.tipo='ingreso'),0) AS otros_ingresos,
         count(x.id) FILTER (WHERE x.tipo='venta')::int AS num_ventas
       FROM p LEFT JOIN movimientos x ON ${dentro} AND date_trunc($3, x.fecha) = p.ini
       GROUP BY p.ini ORDER BY p.ini`, [...rango, agrupar]),
    q(`SELECT coalesce(nullif(x.categoria,''),'Sin categoría') AS categoria, sum(x.monto) AS total, count(*)::int AS veces
       FROM movimientos x WHERE ${dentro} AND x.tipo='gasto' GROUP BY 1 ORDER BY total DESC`, rango),
    q(`SELECT x.pago, sum(x.monto) AS total, count(*)::int AS ventas
       FROM movimientos x WHERE ${dentro} AND x.tipo='venta' GROUP BY 1 ORDER BY total DESC`, rango),
    q(`SELECT c.id, c.nombre, c.codigo, count(*)::int AS compras, sum(x.monto) AS total
       FROM movimientos x JOIN clientes c ON c.id = x.cliente_id WHERE ${dentro} AND x.tipo='venta'
       GROUP BY c.id ORDER BY total DESC LIMIT 5`, rango),
    q(`SELECT x.descripcion AS producto, sum(x.cantidad)::int AS unidades, sum(x.monto) AS total, sum(x.monto - x.cantidad*x.costo) AS utilidad
       FROM movimientos x WHERE ${dentro} AND x.tipo='venta' GROUP BY x.descripcion ORDER BY unidades DESC, total DESC LIMIT 5`, rango),
    clientesConEstado(),
  ]);
  const deudores = clientes.filter((c) => c.deuda > 0);
  return {
    desde,
    hasta,
    agrupado_por: agrupar === 'day' ? 'dia' : 'mes',
    totales: { ...t, resultado: t.utilidad_bruta + t.otros_ingresos - t.gastos },
    por_cobrar: deudores.reduce((a, c) => a + c.deuda, 0),
    clientes_con_deuda: deudores.length,
    serie: serie.map((s) => ({ ...s, utilidad_bruta: s.ventas - s.costo, resultado: s.ventas - s.costo + s.otros_ingresos - s.gastos })),
    gastos_por_categoria: categorias,
    ventas_por_pago: pagos,
    top_clientes: topClientes,
    top_productos: topProductos,
  };
}
