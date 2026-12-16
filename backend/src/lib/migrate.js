import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool, q } from './db.js';

/** Crea las tablas si no existen y el usuario administrador inicial. */
export async function migrar() {
  const sql = await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8');
  await q(sql);
  const { rows } = await q('SELECT count(*)::int AS n FROM usuarios');
  if (rows[0].n === 0) {
    const usuario = process.env.ADMIN_USUARIO || 'admin';
    const clave = process.env.ADMIN_CLAVE || 'admin123';
    const nombre = process.env.ADMIN_NOMBRE || 'Administrador';
    await q('INSERT INTO usuarios (usuario, clave_hash, nombre) VALUES ($1, $2, $3)', [usuario, await bcrypt.hash(clave, 10), nombre]);
    console.log(`Usuario inicial creado: ${usuario}`);
  }
}

// "npm run migrate" lo ejecuta directamente
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrar()
    .then(() => { console.log('Base de datos lista'); return pool.end(); })
    .catch((e) => { console.error(e); process.exit(1); });
}
