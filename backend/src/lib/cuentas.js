import { q } from './db.js';

// Lógica de negocio: deudas por cliente, estadísticas y totales.

export const pagadoEnVenta = (m) =>
  m.pago === 'Pagado' ? Number(m.monto) : m.pago === 'Abono' ? Number(m.pagado_inicial) : 0;

/**
 * Deuda de cada cliente. Los abonos se aplican primero a la venta fiada más vieja,
 * así "desde" es la fecha de la venta más antigua que sigue sin pagar.
 * Devuelve Map(cliente_id -> { deuda, desde }).
 */
export async function deudas(clienteId = null) {
  const params = clienteId ? [clienteId] : [];
  const { rows } = await q(
    `SELECT id, fecha, tipo, monto, pago, pagado_inicial, cliente_id FROM movimientos
     WHERE NOT anulado AND cliente_id IS NOT NULL
       AND (tipo = 'abono' OR (tipo = 'venta' AND pago <> 'Pagado'))
       ${clienteId ? 'AND cliente_id = $1' : ''}
     ORDER BY fecha, id`,
    params,
  );
  const porCliente = new Map();
  for (const m of rows) {
    if (!porCliente.has(m.cliente_id)) porCliente.set(m.cliente_id, { fiados: [], abonos: 0 });
    const c = porCliente.get(m.cliente_id);
    if (m.tipo === 'abono') c.abonos += m.monto;
    else c.fiados.push({ fecha: m.fecha, resta: m.monto - pagadoEnVenta(m) });
  }
  const out = new Map();
  for (const [id, c] of porCliente) {
    let ab = c.abonos;
    for (const f of c.fiados) {
      const usado = Math.min(ab, f.resta);
      f.resta -= usado;
      ab -= usado;
    }
    const pendientes = c.fiados.filter((f) => f.resta > 0);
    out.set(id, { deuda: pendientes.reduce((a, f) => a + f.resta, 0), desde: pendientes[0]?.fecha ?? null });
  }
  return out;
}

/** Clientes con compras, total, utilidad, última compra, deuda y estado. */
export async function clientesConEstado(clienteId = null) {
  const params = clienteId ? [clienteId] : [];
  const [{ rows: clientes }, { rows: st }, de] = await Promise.all([
    q(`SELECT * FROM clientes ${clienteId ? 'WHERE id = $1' : ''} ORDER BY codigo`, params),
    q(`SELECT cliente_id, count(*)::int AS compras, coalesce(sum(monto),0) AS total,
              coalesce(sum(monto - cantidad * costo),0) AS utilidad, max(fecha) AS ultima
       FROM movimientos WHERE tipo = 'venta' AND NOT anulado AND cliente_id IS NOT NULL
       GROUP BY cliente_id`),
    deudas(clienteId),
  ]);
  const stats = new Map(st.map((r) => [r.cliente_id, r]));
  return clientes.map((c) => {
    const s = stats.get(c.id) || { compras: 0, total: 0, utilidad: 0, ultima: null };
    const d = de.get(c.id) || { deuda: 0, desde: null };
    return {
      ...c,
      compras: s.compras,
      total: s.total,
      utilidad: s.utilidad,
      ultima_compra: s.ultima,
      deuda: d.deuda,
      debe_desde: d.desde,
      estado: d.deuda > 0 ? 'Debe' : 'Al día',
    };
  });
}

/** Totales de un rango de fechas [desde, hasta). Sin rango = todo el histórico. */
export async function totales(desde = null, hasta = null) {
  const cond = ['NOT anulado'];
  const p = [];
  if (desde) { p.push(desde); cond.push(`fecha >= $${p.length}`); }
  if (hasta) { p.push(hasta); cond.push(`fecha < $${p.length}`); }
  const { rows } = await q(
    `SELECT
       coalesce(sum(monto) FILTER (WHERE tipo='venta'),0) AS ventas,
       coalesce(sum(cantidad*costo) FILTER (WHERE tipo='venta'),0) AS costo,
       count(*) FILTER (WHERE tipo='venta')::int AS num_ventas,
       coalesce(sum(monto) FILTER (WHERE tipo='gasto'),0) AS gastos,
       coalesce(sum(monto) FILTER (WHERE tipo='ingreso'),0) AS otros_ingresos,
       coalesce(sum(monto) FILTER (WHERE tipo='capital'),0) AS capital,
       coalesce(sum(monto) FILTER (WHERE tipo='abono'),0) AS abonos
     FROM movimientos WHERE ${cond.join(' AND ')}`,
    p,
  );
  const t = rows[0];
  return { ...t, utilidad_bruta: t.ventas - t.costo };
}
