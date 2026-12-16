import { Router } from 'express';
import { z } from 'zod';
import { q } from '../lib/db.js';
import { deudas } from '../lib/cuentas.js';
import { ErrorHttp, validar } from '../lib/http.js';
import { datosRecibo, textoRecibo } from '../lib/recibo.js';

const r = Router();
const pesos = z.coerce.number().int('sin decimales').min(0, 'no puede ser negativo');

const venta = z.object({
  tipo: z.literal('venta'),
  descripcion: z.string().trim().min(1, 'escribe el producto').max(200),
  cantidad: z.coerce.number().int().min(1, 'mínimo 1'),
  precio: pesos,
  costo: pesos.default(0),
  cliente_id: z.coerce.number().int().positive().nullable().optional(),
  pago: z.enum(['Pagado', 'Fiado', 'Abono']),
  pagado_inicial: pesos.default(0),
});
const abono = z.object({
  tipo: z.literal('abono'),
  cliente_id: z.coerce.number().int().positive(),
  monto: pesos.min(1, 'el abono debe ser mayor a 0'),
});
const otro = z.object({
  tipo: z.enum(['gasto', 'ingreso', 'capital']),
  descripcion: z.string().trim().min(1, 'escribe una descripción').max(200),
  categoria: z.string().trim().max(60).default(''),
  monto: pesos.min(1, 'el monto debe ser mayor a 0'),
});
const esquema = z.discriminatedUnion('tipo', [venta, abono, otro]);

// Historial con filtros: ?tipo=venta|fiado|abono|gasto|otros &q=texto &limite=200
r.get('/', async (req, res) => {
  const cond = [];
  const p = [];
  const tipo = String(req.query.tipo || 'todos');
  if (tipo === 'fiado') cond.push(`m.tipo = 'venta' AND m.pago <> 'Pagado'`);
  else if (tipo === 'otros') cond.push(`m.tipo IN ('ingreso','capital')`);
  else if (['venta', 'abono', 'gasto'].includes(tipo)) { p.push(tipo); cond.push(`m.tipo = $${p.length}`); }
  if (req.query.q) { p.push(`%${req.query.q}%`); cond.push(`(m.descripcion ILIKE $${p.length} OR c.nombre ILIKE $${p.length})`); }
  p.push(Math.min(Number(req.query.limite) || 200, 1000));
  const { rows } = await q(
    `SELECT m.*, c.nombre AS cliente, c.celular FROM movimientos m LEFT JOIN clientes c ON c.id = m.cliente_id
     ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY m.fecha DESC, m.id DESC LIMIT $${p.length}`, p);
  res.json(rows);
});

// Registrar venta, abono, gasto, otro ingreso o aporte de capital. La fecha la pone la base de datos.
r.post('/', async (req, res) => {
  const d = validar(esquema, req.body);
  let fila;
  if (d.tipo === 'venta') {
    if (d.pago !== 'Pagado' && !d.cliente_id) throw new ErrorHttp(400, 'Para fiar o recibir abono elige un cliente');
    const monto = d.cantidad * d.precio;
    const inicial = d.pago === 'Abono' ? Math.min(d.pagado_inicial, monto) : 0;
    ({ rows: [fila] } = await q(
      `INSERT INTO movimientos (tipo, descripcion, cantidad, precio, costo, monto, cliente_id, pago, pagado_inicial, usuario_id)
       VALUES ('venta',$1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [d.descripcion, d.cantidad, d.precio, d.costo, monto, d.cliente_id || null, d.pago, inicial, req.usuario.id]));
  } else if (d.tipo === 'abono') {
    const debe = (await deudas(d.cliente_id)).get(d.cliente_id)?.deuda || 0;
    if (debe <= 0) throw new ErrorHttp(400, 'Este cliente no tiene deuda');
    ({ rows: [fila] } = await q(
      `INSERT INTO movimientos (tipo, descripcion, monto, cliente_id, usuario_id) VALUES ('abono','Abono',$1,$2,$3) RETURNING *`,
      [Math.min(d.monto, debe), d.cliente_id, req.usuario.id]));
  } else {
    ({ rows: [fila] } = await q(
      `INSERT INTO movimientos (tipo, descripcion, categoria, monto, usuario_id) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [d.tipo, d.descripcion, d.categoria, d.monto, req.usuario.id]));
  }
  res.status(201).json(fila);
});

// Anular o restaurar (nunca se borra: queda el registro)
r.patch('/:id/anular', async (req, res) => {
  const { anulado } = validar(z.object({ anulado: z.boolean() }), req.body);
  const { rows } = await q('UPDATE movimientos SET anulado = $1 WHERE id = $2 RETURNING *', [anulado, Number(req.params.id)]);
  if (!rows[0]) throw new ErrorHttp(404, 'Movimiento no encontrado');
  res.json(rows[0]);
});

// Texto del recibo para mandar por WhatsApp (solo ventas o abonos con cliente)
r.get('/:id/recibo', async (req, res) => {
  const m = await datosRecibo(req.params.id);
  if (!m.cliente) throw new ErrorHttp(404, 'Esta venta no tiene cliente');
  res.json({ texto: textoRecibo(m), celular: m.celular });
});

export default r;
