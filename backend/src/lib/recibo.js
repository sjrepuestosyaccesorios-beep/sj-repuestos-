import { q, ZONA } from './db.js';
import { deudas, pagadoEnVenta } from './cuentas.js';
import { ErrorHttp } from './http.js';

// Datos del recibo de una venta o abono. Los usan el texto de WhatsApp y el PDF.
export async function datosRecibo(id) {
  const { rows } = await q(
    `SELECT m.*, c.nombre AS cliente, c.codigo, c.celular FROM movimientos m
     LEFT JOIN clientes c ON c.id = m.cliente_id WHERE m.id = $1`, [Number(id)]);
  const m = rows[0];
  if (!m || !['venta', 'abono'].includes(m.tipo)) throw new ErrorHttp(404, 'No hay recibo para este movimiento');
  const saldo = m.cliente_id ? (await deudas(m.cliente_id)).get(m.cliente_id)?.deuda || 0 : 0;
  return {
    ...m,
    pagado: m.tipo === 'venta' ? pagadoEnVenta(m) : m.monto,
    saldo,
    fecha_texto: new Date(m.fecha).toLocaleString('es-CO', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' }),
  };
}

export const cop = (n) => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n || 0)).toLocaleString('es-CO');

export function textoRecibo(m) {
  const L = ['*SJ Repuestos* - Recibo', `Fecha: ${m.fecha_texto}`];
  if (m.cliente) L.push(`Cliente: ${m.cliente} (${m.codigo})`);
  if (m.tipo === 'venta') L.push(`${m.cantidad > 1 ? m.cantidad + ' x ' : ''}${m.descripcion}: ${cop(m.monto)}`, `*Total: ${cop(m.monto)}*`, `Pagó: ${cop(m.pagado)}`);
  else L.push(`*Abono recibido: ${cop(m.monto)}*`);
  if (m.cliente) L.push(m.saldo > 0 ? `Saldo pendiente a hoy: ${cop(m.saldo)}` : 'Quedas a paz y salvo.');
  L.push(m.tipo === 'venta' ? '¡Gracias por tu compra!' : '¡Gracias por tu pago!');
  return L.join('\n');
}
