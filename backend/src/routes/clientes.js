import { Router } from 'express';
import { z } from 'zod';
import { q } from '../lib/db.js';
import { clientesConEstado } from '../lib/cuentas.js';
import { ErrorHttp, validar } from '../lib/http.js';

const r = Router();

const esquema = z.object({
  nombre: z.string().trim().min(1, 'escribe el nombre').max(120),
  celular: z.string().trim().max(20).default('').transform((s) => s.replace(/\D/g, '')),
  moto: z.string().trim().max(80).default(''),
});

const duplicado = (e) => {
  if (e.code === '23505') throw new ErrorHttp(409, 'Ya existe un cliente con ese nombre');
  throw e;
};

// Lista con estado de cuenta. ?q= filtra por nombre, código, moto o celular.
r.get('/', async (req, res) => {
  const filtro = String(req.query.q || '').toLowerCase().trim();
  let lista = await clientesConEstado();
  if (filtro) lista = lista.filter((c) => `${c.nombre} ${c.codigo} ${c.moto} ${c.celular}`.toLowerCase().includes(filtro));
  res.json(lista);
});

// Ficha del cliente con su historial de compras y abonos
r.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [c] = await clientesConEstado(id);
  if (!c) throw new ErrorHttp(404, 'Cliente no encontrado');
  const { rows: historial } = await q(
    `SELECT * FROM movimientos WHERE cliente_id = $1 AND tipo IN ('venta','abono') ORDER BY fecha DESC, id DESC`, [id]);
  res.json({ ...c, historial });
});

r.post('/', async (req, res) => {
  const d = validar(esquema, req.body);
  // Se revisa antes de insertar para no gastar un código CL-### en un intento fallido
  const { rowCount } = await q('SELECT 1 FROM clientes WHERE lower(nombre) = lower($1)', [d.nombre]);
  if (rowCount) throw new ErrorHttp(409, 'Ya existe un cliente con ese nombre');
  const { rows } = await q('INSERT INTO clientes (nombre, celular, moto) VALUES ($1,$2,$3) RETURNING *', [d.nombre, d.celular, d.moto]).catch(duplicado);
  res.status(201).json(rows[0]);
});

r.put('/:id', async (req, res) => {
  const d = validar(esquema, req.body);
  const { rows } = await q('UPDATE clientes SET nombre=$1, celular=$2, moto=$3 WHERE id=$4 RETURNING *', [d.nombre, d.celular, d.moto, Number(req.params.id)]).catch(duplicado);
  if (!rows[0]) throw new ErrorHttp(404, 'Cliente no encontrado');
  res.json(rows[0]);
});

export default r;
