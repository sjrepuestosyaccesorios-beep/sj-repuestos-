import PDFDocument from 'pdfkit';
import { ZONA } from './db.js';
import { cop } from './recibo.js';

// PDFs del sistema: el reporte (hoja carta) y el recibo (tirilla de 80 mm).
const VERDE = '#3f8f22';
const VERDE_CLARO = '#7ed957';
const OSCURO = '#16181b';
const GRIS = '#6b7178';
const LINEA = '#dfe3e6';
const ROJO = '#d6453d';

const fechaCorta = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const etiquetaPeriodo = (p) => (p.length === 7 ? `${MESES[+p.slice(5, 7) - 1]} ${p.slice(0, 4)}` : `${p.slice(8, 10)} ${MESES[+p.slice(5, 7) - 1]}`);

/** Escribe el documento en la respuesta HTTP como descarga. */
function enviar(doc, res, nombre) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  doc.pipe(res);
  doc.end();
}

function logo(doc, x, y, t = 30) {
  doc.roundedRect(x, y, t, t, t * 0.28).fill(VERDE_CLARO);
  doc.fillColor(OSCURO).font('Helvetica-Bold').fontSize(t * 0.42).text('SJ', x, y + t * 0.3, { width: t, align: 'center' });
}

// ---------- Reporte ----------

export function pdfReporte(r, res) {
  const doc = new PDFDocument({ size: 'LETTER', margin: 44, bufferPages: true, info: { Title: `SJ Repuestos - Reporte ${r.desde} a ${r.hasta}` } });
  const X = doc.page.margins.left;
  const W = doc.page.width - X * 2;
  const generado = new Date().toLocaleString('es-CO', { timeZone: ZONA, dateStyle: 'medium', timeStyle: 'short' });

  // Encabezado
  logo(doc, X, 40);
  doc.fillColor(OSCURO).font('Helvetica-Bold').fontSize(18).text('SJ Repuestos', X + 42, 42);
  doc.font('Helvetica').fontSize(10).fillColor(GRIS).text(`Reporte del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}`, X + 42, 63);
  doc.text(`Generado: ${generado}`, X, 50, { width: W, align: 'right' });
  doc.moveTo(X, 84).lineTo(X + W, 84).strokeColor(LINEA).lineWidth(1).stroke();

  // Tarjetas de resumen
  const t = r.totales;
  const tarjetas = [
    ['Ventas', cop(t.ventas), `${t.num_ventas} ventas`],
    ['Utilidad bruta', cop(t.utilidad_bruta), t.ventas ? `${Math.round((t.utilidad_bruta / t.ventas) * 100)}% de margen` : ''],
    ['Gastos', cop(t.gastos), ''],
    ['Resultado', cop(t.resultado), 'utilidad + otros ingresos - gastos'],
    ['Abonos recibidos', cop(t.abonos), ''],
    ['Por cobrar (hoy)', cop(r.por_cobrar), `${r.clientes_con_deuda} clientes`],
  ];
  const cw = (W - 20) / 3;
  tarjetas.forEach(([k, v, s], i) => {
    const x = X + (i % 3) * (cw + 10);
    const y = 98 + Math.floor(i / 3) * 66;
    doc.roundedRect(x, y, cw, 56, 8).fillAndStroke('#f6f8f5', LINEA);
    doc.fillColor(GRIS).font('Helvetica').fontSize(9).text(k, x + 10, y + 8);
    const rojo = (k === 'Resultado' && t.resultado < 0) || k === 'Gastos';
    doc.fillColor(rojo ? ROJO : OSCURO).font('Helvetica-Bold').fontSize(15).text(v, x + 10, y + 21, { width: cw - 20 });
    if (s) doc.fillColor(GRIS).font('Helvetica').fontSize(8).text(s, x + 10, y + 40, { width: cw - 20 });
  });

  // Gráfica de barras: ventas y gastos por periodo
  let y = 240;
  titulo(doc, `Ventas y gastos por ${r.agrupado_por}`, X, y);
  y += 22;
  const alto = 130;
  const max = Math.max(1, ...r.serie.map((s) => Math.max(s.ventas, s.gastos)));
  const n = r.serie.length;
  const slot = W / n;
  const bw = Math.max(1.5, Math.min(16, slot * 0.36));
  for (let i = 0; i <= 4; i++) {
    const yy = y + alto - (alto * i) / 4;
    doc.moveTo(X, yy).lineTo(X + W, yy).strokeColor(i ? '#eef0ee' : LINEA).lineWidth(0.6).stroke();
  }
  r.serie.forEach((s, i) => {
    const cx = X + slot * i + slot / 2;
    const hv = (s.ventas / max) * alto;
    const hg = (s.gastos / max) * alto;
    if (hv) doc.rect(cx - bw - 0.5, y + alto - hv, bw, hv).fill(VERDE);
    if (hg) doc.rect(cx + 0.5, y + alto - hg, bw, hg).fill(ROJO);
    const cada = Math.ceil(n / 12);
    if (i % cada === 0) doc.fillColor(GRIS).font('Helvetica').fontSize(7).text(etiquetaPeriodo(s.periodo), cx - 25, y + alto + 4, { width: 50, align: 'center' });
  });
  doc.fillColor(GRIS).fontSize(7).text(`máx. ${cop(max)}`, X, y - 10, { width: W, align: 'right' });
  doc.rect(X, y + alto + 18, 8, 8).fill(VERDE);
  doc.fillColor(OSCURO).fontSize(8).text('Ventas', X + 12, y + alto + 18);
  doc.rect(X + 60, y + alto + 18, 8, 8).fill(ROJO);
  doc.fillColor(OSCURO).text('Gastos', X + 72, y + alto + 18);
  doc.y = y + alto + 40;

  // Tablas
  const filas = r.serie.filter((s) => r.agrupado_por === 'mes' || s.ventas || s.gastos || s.otros_ingresos);
  tabla(doc, `Detalle por ${r.agrupado_por}`, [
    ['Periodo', 1.3], ['Ventas', 1, 'r'], ['Costo', 1, 'r'], ['Utilidad bruta', 1.1, 'r'], ['Gastos', 1, 'r'], ['Resultado', 1, 'r'],
  ], filas.map((s) => [etiquetaPeriodo(s.periodo), cop(s.ventas), cop(s.costo), cop(s.utilidad_bruta), cop(s.gastos), cop(s.resultado)]),
  ['Total', cop(t.ventas), cop(t.costo), cop(t.utilidad_bruta), cop(t.gastos), cop(t.resultado)]);

  tabla(doc, 'Gastos por categoría', [['Categoría', 2], ['Veces', 0.6, 'r'], ['Total', 1, 'r'], ['%', 0.6, 'r']],
    r.gastos_por_categoria.map((c) => [c.categoria, c.veces, cop(c.total), t.gastos ? Math.round((c.total / t.gastos) * 100) + '%' : '']));

  tabla(doc, 'Ventas por forma de pago', [['Pago', 2], ['Ventas', 0.6, 'r'], ['Total', 1, 'r']],
    r.ventas_por_pago.map((p) => [p.pago, p.ventas, cop(p.total)]));

  tabla(doc, 'Top 5 clientes', [['Cliente', 2], ['Código', 0.8], ['Compras', 0.7, 'r'], ['Total', 1, 'r']],
    r.top_clientes.map((c) => [c.nombre, c.codigo, c.compras, cop(c.total)]));

  tabla(doc, 'Top 5 productos', [['Producto', 2.4], ['Unidades', 0.8, 'r'], ['Total', 1, 'r'], ['Utilidad', 1, 'r']],
    r.top_productos.map((p) => [p.producto, p.unidades, cop(p.total), cop(p.utilidad)]));

  // Pie de página en cada hoja
  const paginas = doc.bufferedPageRange();
  for (let i = 0; i < paginas.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // si no, escribir abajo crea una hoja nueva
    doc.fillColor(GRIS).font('Helvetica').fontSize(8)
      .text(`SJ Repuestos · página ${i + 1} de ${paginas.count}`, X, doc.page.height - 30, { width: W, align: 'center', lineBreak: false });
  }
  enviar(doc, res, `SJ_Repuestos_reporte_${r.desde}_a_${r.hasta}.pdf`);
}

function titulo(doc, texto, x, y) {
  doc.fillColor(OSCURO).font('Helvetica-Bold').fontSize(12).text(texto, x, y);
}

/** Tabla simple con salto de página. cols: [titulo, peso, 'r' si va a la derecha] */
function tabla(doc, nombre, cols, filas, total) {
  const X = doc.page.margins.left;
  const W = doc.page.width - X * 2;
  const fin = () => doc.page.height - 50;
  const suma = cols.reduce((a, c) => a + c[1], 0);
  const anchos = cols.map((c) => (c[1] / suma) * W);
  const fila = (vals, y, { negrita = false, fondo = null } = {}) => {
    if (fondo) doc.rect(X, y - 4, W, 18).fill(fondo);
    let x = X;
    vals.forEach((v, i) => {
      doc.fillColor(negrita ? OSCURO : '#2b2f33').font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(9)
        .text(String(v), x + 4, y, { width: anchos[i] - 8, align: cols[i][2] === 'r' ? 'right' : 'left', lineBreak: false, ellipsis: true });
      x += anchos[i];
    });
  };
  let y = doc.y + 14;
  if (y + 60 > fin()) { doc.addPage(); y = doc.page.margins.top; }
  titulo(doc, nombre, X, y);
  y += 20;
  const encabezado = () => { fila(cols.map((c) => c[0]), y, { negrita: true, fondo: '#eef6ea' }); y += 18; };
  encabezado();
  if (!filas.length) {
    doc.fillColor(GRIS).font('Helvetica').fontSize(9).text('Sin datos en este rango.', X + 4, y);
    y += 16;
  }
  filas.forEach((f, i) => {
    if (y + 18 > fin()) { doc.addPage(); y = doc.page.margins.top; encabezado(); }
    fila(f, y, { fondo: i % 2 ? '#fafbfa' : null });
    y += 18;
  });
  if (total && filas.length) {
    doc.moveTo(X, y - 3).lineTo(X + W, y - 3).strokeColor(LINEA).stroke();
    fila(total, y + 1, { negrita: true });
    y += 20;
  }
  doc.y = y;
}

// ---------- Recibo (tirilla 80 mm) ----------

export function pdfRecibo(m, res) {
  const ancho = 227; // 80 mm
  const alto = 215 + (m.cliente ? 62 : 0) + (m.tipo === 'venta' ? 42 + (m.cantidad > 1 ? 10 : 0) + 11 * Math.floor(String(m.descripcion).length / 24) : 0);
  const doc = new PDFDocument({ size: [ancho, alto], margin: 14, info: { Title: `Recibo ${m.id} - SJ Repuestos` } });
  const X = 14;
  const W = ancho - 28;
  let y = 14;
  logo(doc, ancho / 2 - 15, y);
  y += 36;
  doc.fillColor(OSCURO).font('Helvetica-Bold').fontSize(13).text('SJ Repuestos', X, y, { width: W, align: 'center' });
  y += 17;
  doc.font('Helvetica').fontSize(8).fillColor(GRIS).text(`Recibo N.° ${String(m.id).padStart(5, '0')}  ·  ${m.fecha_texto}`, X, y, { width: W, align: 'center' });
  y += 16;
  const raya = () => { doc.moveTo(X, y).lineTo(X + W, y).dash(2, { space: 2 }).strokeColor('#b9bec3').stroke().undash(); y += 8; };
  const par = (k, v, { negrita = false, tam = 9 } = {}) => {
    doc.fillColor(OSCURO).font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(tam);
    const h = doc.heightOfString(k, { width: W * 0.58 });
    doc.text(k, X, y, { width: W * 0.58 });
    doc.text(v, X + W * 0.58, y, { width: W * 0.42, align: 'right' });
    y += Math.max(h, tam + 3) + 3;
  };
  raya();
  if (m.cliente) { par('Cliente', m.cliente); par('Código', m.codigo); raya(); }
  if (m.tipo === 'venta') {
    par(`${m.cantidad} x ${m.descripcion}`, cop(m.monto));
    if (m.cantidad > 1) { doc.fillColor(GRIS).fontSize(8).text(`${cop(m.precio)} c/u`, X, y - 2); y += 10; }
    raya();
    par('TOTAL', cop(m.monto), { negrita: true, tam: 12 });
    par(`Pagó (${m.pago.toLowerCase()})`, cop(m.pagado));
  } else {
    par('ABONO RECIBIDO', cop(m.monto), { negrita: true, tam: 12 });
  }
  if (m.cliente) par(m.saldo > 0 ? 'Saldo pendiente a hoy' : 'Estado', m.saldo > 0 ? cop(m.saldo) : 'A paz y salvo', { negrita: m.saldo > 0 });
  raya();
  doc.fillColor(GRIS).font('Helvetica').fontSize(9).text(m.tipo === 'venta' ? '¡Gracias por tu compra!' : '¡Gracias por tu pago!', X, y + 2, { width: W, align: 'center' });
  enviar(doc, res, `Recibo_SJ_${String(m.id).padStart(5, '0')}.pdf`);
}
