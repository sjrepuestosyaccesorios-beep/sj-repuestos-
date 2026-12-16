// Cliente de la API. El token de sesión se guarda en el navegador.
const BASE = import.meta.env.VITE_API_URL || '/api';
const CLAVE_TOKEN = 'sj_token';

export const sesion = {
  token: () => localStorage.getItem(CLAVE_TOKEN),
  guardar: (t) => localStorage.setItem(CLAVE_TOKEN, t),
  cerrar: () => localStorage.removeItem(CLAVE_TOKEN),
};

async function pedir(ruta, { metodo = 'GET', datos } = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: {
      ...(datos ? { 'Content-Type': 'application/json' } : {}),
      ...(sesion.token() ? { Authorization: `Bearer ${sesion.token()}` } : {}),
    },
    body: datos ? JSON.stringify(datos) : undefined,
  });
  if (r.status === 401 && ruta !== '/auth/login') {
    sesion.cerrar();
    window.dispatchEvent(new Event('sesion-cerrada'));
  }
  const cuerpo = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.blob();
  if (!r.ok) throw new Error(cuerpo?.error || 'Error de conexión con el servidor');
  return cuerpo;
}

export const api = {
  login: (usuario, clave) => pedir('/auth/login', { metodo: 'POST', datos: { usuario, clave } }),
  yo: () => pedir('/auth/yo'),
  resumen: () => pedir('/resumen'),
  cobros: () => pedir('/cobros'),
  reportes: (desde, hasta) => pedir(`/reportes?desde=${desde}&hasta=${hasta}`),
  cambiarClave: (actual, nueva) => pedir('/auth/cambiar-clave', { metodo: 'POST', datos: { actual, nueva } }),
  productos: () => pedir('/productos'),
  clientes: (q = '') => pedir(`/clientes?q=${encodeURIComponent(q)}`),
  cliente: (id) => pedir(`/clientes/${id}`),
  crearCliente: (d) => pedir('/clientes', { metodo: 'POST', datos: d }),
  editarCliente: (id, d) => pedir(`/clientes/${id}`, { metodo: 'PUT', datos: d }),
  movimientos: (tipo = 'todos', q = '') => pedir(`/movimientos?tipo=${tipo}&q=${encodeURIComponent(q)}`),
  crearMovimiento: (d) => pedir('/movimientos', { metodo: 'POST', datos: d }),
  anular: (id, anulado) => pedir(`/movimientos/${id}/anular`, { metodo: 'PATCH', datos: { anulado } }),
  recibo: (id) => pedir(`/movimientos/${id}/recibo`),
  // Descarga un archivo de la API (Excel o PDF) con el nombre que manda el servidor
  descargar: async (ruta) => {
    const r = await fetch(BASE + ruta, { headers: { Authorization: `Bearer ${sesion.token()}` } });
    if (r.status === 401) { sesion.cerrar(); window.dispatchEvent(new Event('sesion-cerrada')); }
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'No se pudo descargar el archivo');
    const nombre = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '')?.[1] || 'SJ_Repuestos';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await r.blob());
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return nombre;
  },
};
