// Tablas del sistema. Va en un archivo .js (no .sql) para que Vercel lo incluya en la función.
// Todo usa IF NOT EXISTS: se puede ejecutar muchas veces sin dañar los datos.
export const SCHEMA = `
-- Esquema de la base de datos de SJ Repuestos (PostgreSQL)
-- Se ejecuta al iniciar la API; es seguro correrlo varias veces.

CREATE TABLE IF NOT EXISTS usuarios (
  id          SERIAL PRIMARY KEY,
  usuario     TEXT NOT NULL UNIQUE,
  clave_hash  TEXT NOT NULL,
  nombre      TEXT NOT NULL,
  creado      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS clientes_codigo_seq;

CREATE TABLE IF NOT EXISTS clientes (
  id        SERIAL PRIMARY KEY,
  codigo    TEXT NOT NULL UNIQUE DEFAULT ('CL-' || lpad(nextval('clientes_codigo_seq')::text, 3, '0')),
  nombre    TEXT NOT NULL,
  celular   TEXT NOT NULL DEFAULT '',
  moto      TEXT NOT NULL DEFAULT '',
  creado    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS clientes_nombre_unico ON clientes (lower(nombre));

CREATE TABLE IF NOT EXISTS movimientos (
  id              SERIAL PRIMARY KEY,
  fecha           TIMESTAMPTZ NOT NULL DEFAULT now(),
  tipo            TEXT NOT NULL CHECK (tipo IN ('venta','abono','gasto','ingreso','capital')),
  descripcion     TEXT NOT NULL DEFAULT '',
  categoria       TEXT NOT NULL DEFAULT '',
  cantidad        INTEGER,
  precio          NUMERIC(14,0),
  costo           NUMERIC(14,0),
  monto           NUMERIC(14,0) NOT NULL CHECK (monto >= 0),
  cliente_id      INTEGER REFERENCES clientes(id),
  pago            TEXT CHECK (pago IN ('Pagado','Fiado','Abono')),
  pagado_inicial  NUMERIC(14,0) NOT NULL DEFAULT 0,
  anulado         BOOLEAN NOT NULL DEFAULT false,
  usuario_id      INTEGER REFERENCES usuarios(id),
  CONSTRAINT venta_completa CHECK (tipo <> 'venta' OR (cantidad > 0 AND precio >= 0 AND costo >= 0 AND pago IS NOT NULL)),
  CONSTRAINT fiado_con_cliente CHECK (tipo <> 'venta' OR pago = 'Pagado' OR cliente_id IS NOT NULL),
  CONSTRAINT abono_con_cliente CHECK (tipo <> 'abono' OR cliente_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS movimientos_fecha_idx ON movimientos (fecha);
CREATE INDEX IF NOT EXISTS movimientos_cliente_idx ON movimientos (cliente_id);
`;
