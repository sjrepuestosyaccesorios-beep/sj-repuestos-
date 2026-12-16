export const cop = (n) => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n || 0)).toLocaleString('es-CO');
export const fecha = (d) => (d ? new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const fechaHora = (d) => (d ? `${fecha(d)} ${new Date(d).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}` : '');
export const dias = (d) => Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(new Date(d).setHours(0, 0, 0, 0))) / 864e5);
export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const nombreMes = (ym) => MESES[Number(ym.slice(5, 7)) - 1];
export const whatsapp = (celular, texto = '') => `https://wa.me/57${celular}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;
export const pagadoEnVenta = (m) => (m.pago === 'Pagado' ? m.monto : m.pago === 'Abono' ? m.pagado_inicial : 0);
