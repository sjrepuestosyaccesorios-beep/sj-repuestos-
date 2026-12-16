import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { q } from '../lib/db.js';
import { firmar, requiereSesion } from '../lib/auth.js';
import { ErrorHttp, validar } from '../lib/http.js';

const r = Router();

r.post('/login', async (req, res) => {
  const { usuario, clave } = validar(z.object({ usuario: z.string().trim().min(1), clave: z.string().min(1) }), req.body);
  const { rows } = await q('SELECT * FROM usuarios WHERE lower(usuario) = lower($1)', [usuario]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(clave, u.clave_hash))) throw new ErrorHttp(401, 'Usuario o clave incorrectos');
  res.json({ token: firmar(u), usuario: { id: u.id, usuario: u.usuario, nombre: u.nombre } });
});

r.get('/yo', requiereSesion, async (req, res) => {
  const { rows } = await q('SELECT id, usuario, nombre FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!rows[0]) throw new ErrorHttp(401, 'Usuario no encontrado');
  res.json({ usuario: rows[0] });
});

r.post('/cambiar-clave', requiereSesion, async (req, res) => {
  const { actual, nueva } = validar(z.object({ actual: z.string().min(1), nueva: z.string().min(6, 'mínimo 6 caracteres') }), req.body);
  const { rows } = await q('SELECT * FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!rows[0] || !(await bcrypt.compare(actual, rows[0].clave_hash))) throw new ErrorHttp(400, 'La clave actual no coincide');
  await q('UPDATE usuarios SET clave_hash = $1 WHERE id = $2', [await bcrypt.hash(nueva, 10), req.usuario.id]);
  res.json({ ok: true });
});

export default r;
