import express from 'express';
import cors from 'cors';
import { migrar } from './lib/migrate.js';
import { requiereSesion } from './lib/auth.js';
import auth from './routes/auth.js';
import clientes from './routes/clientes.js';
import movimientos from './routes/movimientos.js';
import reportes from './routes/reportes.js';
import exportar from './routes/exportar.js';

const app = express();
app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim().replace(/\/$/, '')),
  exposedHeaders: ['Content-Disposition'], // para que el frontend lea el nombre de los archivos descargados
}));
app.use(express.json({ limit: '1mb' }));

app.get('/', (_req, res) => res.json({ api: 'SJ Repuestos', ok: true, salud: '/api/salud' }));
app.get('/api/salud', (_req, res) => res.json({ ok: true }));

// Crea las tablas antes de atender la primera petición (en Vercel no hay un "arranque" fijo).
let preparada = null;
const prepararBase = () => (preparada ??= migrarConReintentos().catch((e) => { preparada = null; throw e; }));
app.use(async (_req, _res, next) => { await prepararBase(); next(); });

app.use('/api/auth', auth);
app.use('/api/clientes', requiereSesion, clientes);
app.use('/api/movimientos', requiereSesion, movimientos);
app.use('/api/exportar', requiereSesion, exportar);
app.use('/api', requiereSesion, reportes);

app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
// Express 5 pasa aquí los errores de las rutas async
app.use((err, _req, res, _next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// Reintenta la conexión mientras la base de datos arranca (útil en Docker)
async function migrarConReintentos(intentos = process.env.VERCEL ? 2 : 15) {
  for (let intento = 1; ; intento++) {
    try {
      return await migrar();
    } catch (e) {
      if (intento >= intentos) throw e;
      console.log(`Esperando la base de datos (${intento})...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

// En Vercel la app se exporta y Vercel la convierte en una función.
// En tu PC o en Docker se queda escuchando en un puerto.
export default app;

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT) || 4000;
  await prepararBase();
  app.listen(PORT, () => console.log(`API de SJ Repuestos en http://localhost:${PORT}`));
}
