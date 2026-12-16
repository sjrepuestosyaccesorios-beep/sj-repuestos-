import pg from 'pg';

// NUMERIC llega como texto por defecto; lo convertimos a número (montos en pesos, sin decimales).
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

// La zona horaria del negocio define qué es "hoy" y "este mes" en los reportes.
export const ZONA = process.env.ZONA_HORARIA || 'America/Bogota';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // En Vercel cada función abre pocas conexiones; Neon pone el pool grande del otro lado.
  max: process.env.VERCEL ? 3 : 10,
  connectionTimeoutMillis: 10000,
});
// La zona horaria (America/Bogota) la fija la migración en la base de datos: ver migrate.js

export const q = (text, params) => pool.query(text, params);
