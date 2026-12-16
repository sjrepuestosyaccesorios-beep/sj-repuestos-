import { Router } from 'express';
import ExcelJS from 'exceljs';
import { q, ZONA } from '../lib/db.js';
import { clientesConEstado, pagadoEnVenta } from '../lib/cuentas.js';
import { datosReporte, hoyLocal, leerRango } from '../lib/reporte.js';
import { datosRecibo } from '../lib/recibo.js';
import { etiquetaPeriodo, pdfRecibo, pdfReporte } from '../lib/pdf.js';

// Descargas: Excel (.xlsx) de movimientos, clientes y reporte; PDF del reporte y de cada recibo.
const r = Router();

const TIPOS = { venta: 'Venta', abono: 'Abono', gasto: 'Gasto', ingreso: 'Otro ingreso', capital: 'Capital' };
const PESOS = '"$"#,##0;[Red]-"$"#,##0';
// Excel no maneja zonas horarias: pasamos la fecha a la hora de Colombia "tal cual".
const local = (d) => (d ? new Date(new Date(d).toLocaleString('sv-SE', { timeZone: ZONA }).replace(' ', 'T') + 'Z') : null);

/** Hoja con encabezado verde, filtros, primera fila fija y formato de pesos/fechas por columna. */
function hoja(libro, nombre, columnas, filas) {
  const h = libro.addWorksheet(nombre, { views: [{ state: 'frozen', ySplit: 1 }] });
  h.columns = columnas.map(([header, key, width, tipo]) => ({
    header, key, width,
    style: tipo === 'pesos' ? { numFmt: PESOS } : tipo === 'fecha' ? { numFmt: 'dd/mm/yyyy hh:mm' } : tipo === 'dia' ? { numFmt: 'dd/mm/yyyy' } : {},
  }));
  h.addRows(filas);
  const enc = h.getRow(1);
  enc.font = { bold: true, color: { argb: 'FF0E1A08' } };
  enc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7ED957' } };
  enc.height = 20;
  enc.alignment = { vertical: 'middle' };
  if (filas.length) h.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas.length } };
  return h;
}

async function enviarLibro(res, libro, nombre) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  await libro.xlsx.write(res);
  res.end();
}

const nuevoLibro = () => {
  const l = new ExcelJS.Workbook();
  l.creator = 'SJ Repuestos';
  l.created = new Date();
  return l;
};

const COLS_MOV = [
  ['Fecha', 'fecha', 17, 'fecha'], ['Tipo', 'tipo', 12], ['Descripción', 'descripcion', 34], ['Categoría', 'categoria', 16],
  ['Cantidad', 'cantidad', 10], ['Precio c/u', 'precio', 13, 'pesos'], ['Costo c/u', 'costo', 13, 'pesos'], ['Total', 'monto', 14, 'pesos'],
  ['Utilidad', 'utilidad', 13, 'pesos'], ['Cliente', 'cliente', 24], ['Pago', 'pago', 10], ['Pagó en la venta', 'pagado', 15, 'pesos'], ['Anulado', 'anulado', 9],
];

async function filasMovimientos(desde = null, hastaExclusivo = null) {
  const cond = [];
  const p = [];
  if (desde) { p.push(desde); cond.push(`m.fecha >= $${p.length}::date`); }
  if (hastaExclusivo) { p.push(hastaExclusivo); cond.push(`m.fecha < $${p.length}::date`); }
  const { rows } = await q(
    `SELECT m.*, c.nombre AS cliente FROM movimientos m LEFT JOIN clientes c ON c.id = m.cliente_id
     ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY m.fecha, m.id`, p);
  return rows.map((m) => {
    const v = m.tipo === 'venta';
    return {
      fecha: local(m.fecha), tipo: TIPOS[m.tipo], descripcion: m.descripcion, categoria: m.categoria || '',
      cantidad: v ? m.cantidad : null, precio: v ? m.precio : null, costo: v ? m.costo : null, monto: m.monto,
      utilidad: v ? m.monto - m.cantidad * m.costo : null, cliente: m.cliente || '', pago: v ? m.pago : '',
      pagado: v ? pagadoEnVenta(m) : null, anulado: m.anulado ? 'Sí' : '',
    };
  });
}

// Todos los movimientos (o un rango con ?desde=&hasta=)
r.get('/movimientos.xlsx', async (req, res) => {
  const rango = req.query.desde || req.query.hasta ? leerRango(req.query) : null;
  const libro = nuevoLibro();
  hoja(libro, 'Movimientos', COLS_MOV, await filasMovimientos(rango?.desde, rango?.hastaExclusivo));
  await enviarLibro(res, libro, rango ? `SJ_Repuestos_movimientos_${rango.desde}_a_${rango.hasta}.xlsx` : `SJ_Repuestos_movimientos_${hoyLocal()}.xlsx`);
});

r.get('/clientes.xlsx', async (_req, res) => {
  const libro = nuevoLibro();
  hoja(libro, 'Clientes', [
    ['Código', 'codigo', 9], ['Cliente', 'nombre', 26], ['Celular', 'celular', 14], ['Moto', 'moto', 18], ['Registro', 'creado', 12, 'dia'],
    ['Compras', 'compras', 9], ['Total comprado', 'total', 15, 'pesos'], ['Utilidad', 'utilidad', 13, 'pesos'], ['Debe', 'deuda', 13, 'pesos'],
    ['Debe desde', 'debe_desde', 12, 'dia'], ['Última compra', 'ultima_compra', 13, 'dia'], ['Estado', 'estado', 9],
  ], (await clientesConEstado()).map((c) => ({ ...c, creado: local(c.creado), debe_desde: local(c.debe_desde), ultima_compra: local(c.ultima_compra) })));
  await enviarLibro(res, libro, `SJ_Repuestos_clientes_${hoyLocal()}.xlsx`);
});

// Reporte completo del rango: varias hojas
r.get('/reporte.xlsx', async (req, res) => {
  const rango = leerRango(req.query);
  const d = await datosReporte(rango);
  const t = d.totales;
  const libro = nuevoLibro();
  const res1 = hoja(libro, 'Resumen', [['Concepto', 'k', 26], ['Valor', 'v', 18, 'pesos']], [
    { k: 'Ventas', v: t.ventas }, { k: 'Costo de lo vendido', v: t.costo }, { k: 'Utilidad bruta', v: t.utilidad_bruta },
    { k: 'Otros ingresos', v: t.otros_ingresos }, { k: 'Gastos', v: t.gastos }, { k: 'Resultado', v: t.resultado },
    { k: 'Abonos recibidos', v: t.abonos }, { k: 'Capital aportado', v: t.capital }, { k: 'Por cobrar (a hoy)', v: d.por_cobrar },
  ]);
  res1.addRow([]);
  res1.addRow({ k: 'Número de ventas', v: t.num_ventas }).getCell('v').numFmt = '0';
  res1.addRow({ k: 'Desde', v: d.desde });
  res1.addRow({ k: 'Hasta', v: d.hasta });
  res1.getRow(7).font = { bold: true };
  hoja(libro, `Por ${d.agrupado_por}`, [
    ['Periodo', 'periodo', 14], ['Ventas', 'ventas', 14, 'pesos'], ['Costo', 'costo', 14, 'pesos'], ['Utilidad bruta', 'utilidad_bruta', 15, 'pesos'],
    ['Otros ingresos', 'otros_ingresos', 15, 'pesos'], ['Gastos', 'gastos', 14, 'pesos'], ['Resultado', 'resultado', 14, 'pesos'], ['N.° ventas', 'num_ventas', 10],
  ], d.serie.map((s) => ({ ...s, periodo: etiquetaPeriodo(s.periodo) })));
  hoja(libro, 'Gastos por categoría', [['Categoría', 'categoria', 26], ['Veces', 'veces', 8], ['Total', 'total', 15, 'pesos']], d.gastos_por_categoria);
  hoja(libro, 'Top clientes', [['Código', 'codigo', 9], ['Cliente', 'nombre', 26], ['Compras', 'compras', 9], ['Total', 'total', 15, 'pesos']], d.top_clientes);
  hoja(libro, 'Top productos', [['Producto', 'producto', 34], ['Unidades', 'unidades', 10], ['Total', 'total', 15, 'pesos'], ['Utilidad', 'utilidad', 15, 'pesos']], d.top_productos);
  hoja(libro, 'Movimientos', COLS_MOV, await filasMovimientos(rango.desde, rango.hastaExclusivo));
  await enviarLibro(res, libro, `SJ_Repuestos_reporte_${d.desde}_a_${d.hasta}.xlsx`);
});

r.get('/reporte.pdf', async (req, res) => {
  pdfReporte(await datosReporte(leerRango(req.query)), res);
});

r.get('/recibo/:id.pdf', async (req, res) => {
  pdfRecibo(await datosRecibo(req.params.id), res);
});

export default r;
