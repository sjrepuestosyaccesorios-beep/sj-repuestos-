import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool, q, ZONA } from './db.js';
import { SCHEMA } from './schema.js';

/** Crea las tablas si no existen y el usuario administrador inicial. */
export async function migrar() {
  await q(SCHEMA);
  // La zona horaria define qué es "hoy" y "este mes". Se guarda en la base de datos
  // (no en la conexión) porque el pool de Neon no acepta parámetros de conexión.
  try {
    await q(`DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone = %L', current_database(), '${ZONA}'); END $$`);
  } catch (e) {
    console.warn('No se pudo fijar la zona horaria de la base de datos:', e.message);
  }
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
