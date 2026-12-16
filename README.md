# SJ Repuestos – Sistema de ventas

Sistema para llevar el registro del negocio: ventas (pagadas, fiadas o con abono), gastos, otros ingresos, capital, clientes, cobros y reportes. Tiene login y recibos por WhatsApp.

## Tecnologías

| Parte | Tecnología | Carpeta |
| --- | --- | --- |
| Frontend | React 19 + Vite + React Router + Recharts (gráficas) | `frontend/` |
| Backend (API REST) | Node.js 22 + Express 5 + Zod (validación) + JWT (login) + ExcelJS + PDFKit (descargas) | `backend/` |
| Base de datos | PostgreSQL 16 | `backend/db/schema.sql` |
| Contenedores | Docker Compose + nginx | `docker-compose.yml` |

```
sj repuestos/
├── backend/
│   ├── db/schema.sql         tablas: usuarios, clientes, movimientos
│   └── src/
│       ├── index.js          servidor Express
│       ├── lib/              conexión, login, cálculos de deuda y totales
│       └── routes/           auth, clientes, movimientos, reportes, exportar
├── frontend/
│   └── src/
│       ├── App.jsx           menú, rutas y sesión
│       ├── api.js            llamadas al backend
│       ├── components/       piezas compartidas (recibo, abono, filas)
│       └── pages/            Inicio, Venta, Gasto, Clientes, Ficha, Cobros, Movimientos, Reportes
└── docker-compose.yml
```

## Opción 1: correr todo con Docker (recomendado)

Necesitas Docker Desktop abierto.

```bash
cd "sj repuestos"
docker compose up -d --build
```

Abre http://localhost:8080 y entra con usuario `admin` y clave `admin123`.
Para cambiar el usuario y la clave iniciales, copia `.env.example` como `.env` y edítalo **antes** del primer arranque.

Para apagarlo: `docker compose down` (los datos se conservan en el volumen `datos`).

## Opción 2: modo desarrollo (sin Docker para el código)

1. Base de datos: usa la de Docker (`docker compose up -d db`, queda en el puerto 5544) o crea en tu PostgreSQL local un usuario `sj` con clave `sj_clave` y una base `sj_repuestos` y cambia el puerto en `backend/.env`.
2. Backend:
   ```bash
   cd backend
   copy .env.example .env      (en Mac/Linux: cp .env.example .env)
   npm install
   npm run dev                 API en http://localhost:4000
   ```
3. Frontend (en otra terminal):
   ```bash
   cd frontend
   npm install
   npm run dev                 web en http://localhost:5173
   ```

Las tablas y el usuario inicial se crean solos al arrancar la API.

## Opción 3: publicarlo en internet (Vercel + Neon)

Base de datos en **Neon** (PostgreSQL en la nube) y dos proyectos en **Vercel** desde este mismo repositorio: uno para el backend y otro para el frontend.

1. **Neon:** crea un proyecto (región AWS US East) y copia la *connection string* **pooled** (el host tiene `-pooler`).
2. **Vercel, backend:** *Add New → Project*, importa el repo y pon **Root Directory = `backend`** (Framework: Express). Variables de entorno:
   `DATABASE_URL` (la de Neon), `JWT_SECRET` (texto largo y aleatorio), `ADMIN_USUARIO`, `ADMIN_CLAVE`, `ADMIN_NOMBRE`, `CORS_ORIGIN` (la URL del frontend, se pone después).
   Las tablas y el usuario admin se crean solos en la primera petición.
3. **Vercel, frontend:** otro proyecto con el mismo repo y **Root Directory = `frontend`** (Framework: Vite). Variable: `VITE_API_URL = https://<tu-backend>.vercel.app/api`.
4. Vuelve al backend, pon `CORS_ORIGIN = https://<tu-frontend>.vercel.app` y haz *Redeploy*.

Cada `git push` a `main` vuelve a publicar los dos proyectos.

## API

Todas las rutas, menos `/api/auth/login` y `/api/salud`, piden el encabezado `Authorization: Bearer <token>`.

| Método | Ruta | Para qué |
| --- | --- | --- |
| POST | `/api/auth/login` | Entrar (`usuario`, `clave`) y recibir el token |
| GET | `/api/auth/yo` | Usuario de la sesión |
| POST | `/api/auth/cambiar-clave` | Cambiar la clave (`actual`, `nueva`) |
| GET | `/api/resumen` | Tablero: fondo, mes, hoy, por cobrar, últimos movimientos |
| GET/POST | `/api/clientes` | Listar (`?q=`) o crear clientes (código CL-### automático) |
| GET/PUT | `/api/clientes/:id` | Ficha con historial, o editar |
| GET/POST | `/api/movimientos` | Listar (`?tipo=venta\|fiado\|abono\|gasto\|otros&q=`) o registrar |
| PATCH | `/api/movimientos/:id/anular` | Anular o restaurar (`anulado: true/false`) |
| GET | `/api/movimientos/:id/recibo` | Texto del recibo para WhatsApp |
| GET | `/api/cobros` | Clientes que deben, el más viejo primero |
| GET | `/api/reportes?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Totales, serie por día (≤ 62 días) o por mes, gastos por categoría, ventas por forma de pago, top clientes y productos |
| GET | `/api/productos` | Productos vendidos con su último precio y costo |
| GET | `/api/exportar/reporte.pdf?desde=&hasta=` | Reporte en PDF (pdfkit) |
| GET | `/api/exportar/reporte.xlsx?desde=&hasta=` | Reporte en Excel con varias hojas (exceljs) |
| GET | `/api/exportar/movimientos.xlsx` y `/clientes.xlsx` | Listados completos en Excel |
| GET | `/api/exportar/recibo/:id.pdf` | Recibo de venta o abono en PDF (tirilla 80 mm) |

Ejemplo de venta fiada con abono:

```json
POST /api/movimientos
{ "tipo": "venta", "descripcion": "Kit de arrastre", "cantidad": 1, "precio": 185000, "costo": 140000,
  "cliente_id": 1, "pago": "Abono", "pagado_inicial": 85000 }
```

## Reglas del negocio

- La fecha y la hora de cada movimiento las pone la base de datos al guardar.
- Nada se borra: un movimiento equivocado se **anula** y deja de contar.
- **Deuda de un cliente** = ventas fiadas o con abono, menos lo que pagó en la venta, menos sus abonos. Los abonos se aplican primero a la deuda más vieja.
- **Saldo estimado del fondo** = capital + utilidad bruta (ventas − costo) + otros ingresos − gastos. No es el efectivo en caja.
- Los cálculos de "hoy" y "este mes" usan la hora de Colombia (`ZONA_HORARIA`, por defecto `America/Bogota`).
