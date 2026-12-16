import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { cop, fechaHora, whatsapp } from '../util.js';

/** Carga datos de la API y expone { datos, error, recargar }. */
export function useDatos(fn, deps = []) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [n, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    setError('');
    fn().then((d) => vivo && setDatos(d)).catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { datos, error, recargar: () => setN((x) => x + 1) };
}

export function Estado({ error }) {
  return <p className="empty">{error ? `No se pudo cargar: ${error}` : 'Cargando…'}</p>;
}

/** Una fila de movimiento (venta, abono, gasto, ingreso o capital). */
export function MovItem({ m, acciones }) {
  let t, d, a, cls = 'pos';
  const cli = m.cliente || 'Cliente de mostrador';
  if (m.tipo === 'venta') {
    t = (m.cantidad > 1 ? m.cantidad + ' × ' : '') + m.descripcion;
    d = `${fechaHora(m.fecha)} · ${cli} · ${m.pago === 'Abono' ? 'Abonó ' + cop(m.pagado_inicial) : m.pago}`;
    a = cop(m.monto);
  } else if (m.tipo === 'abono') {
    t = `Abono de ${m.cliente}`; d = fechaHora(m.fecha); a = cop(m.monto);
  } else if (m.tipo === 'gasto') {
    t = m.descripcion; d = `${fechaHora(m.fecha)} · Gasto${m.categoria ? ' · ' + m.categoria : ''}`; a = '-' + cop(m.monto); cls = 'neg';
  } else {
    t = m.descripcion; d = `${fechaHora(m.fecha)} · ${m.tipo === 'capital' ? 'Aporte de capital' : 'Otro ingreso'}`; a = cop(m.monto);
  }
  return (
    <div className={'item' + (m.anulado ? ' anul' : '')}>
      <span className="t">{t}</span>
      <span className={'a ' + cls}>{a}</span>
      <span className="d">{d}{acciones}</span>
    </div>
  );
}

/** Tarjeta con el recibo del último movimiento guardado y el botón de WhatsApp. */
export function Recibo() {
  const { recibo, setRecibo } = useApp();
  const { pathname } = useLocation();
  const [r, setR] = useState(null);
  // El recibo solo se muestra en la pantalla donde se guardó el movimiento
  const visible = recibo && recibo.ruta === pathname;
  useEffect(() => {
    setR(null);
    if (visible) api.recibo(recibo.id).then(setR).catch(() => setRecibo(null));
  }, [visible, recibo, setRecibo]);
  if (!visible || !r) return null;
  return (
    <div className="panel recibo">
      <b>Guardado. Recibo para el cliente:</b>
      <pre className="rec">{r.texto.replace(/\*/g, '')}</pre>
      <div className="row">
        {r.celular
          ? <a className="btn wa" href={whatsapp(r.celular, r.texto)} target="_blank" rel="noreferrer">Enviar recibo por WhatsApp</a>
          : <span className="warnline">Este cliente no tiene celular guardado.</span>}
        <BotonPdf id={recibo.id} grande />
        <button className="btn ghost" onClick={() => setRecibo(null)}>Cerrar</button>
      </div>
    </div>
  );
}

/** Botón que abre WhatsApp con el recibo de un movimiento anterior. */
export function BotonRecibo({ id }) {
  const { toast } = useApp();
  const abrir = async () => {
    const ventana = window.open('', '_blank');
    try {
      const r = await api.recibo(id);
      if (!r.celular) { ventana?.close(); toast('Este cliente no tiene celular guardado'); return; }
      if (ventana) ventana.location = whatsapp(r.celular, r.texto); else window.location = whatsapp(r.celular, r.texto);
    } catch (e) { ventana?.close(); toast(e.message); }
  };
  return <> · <button className="link ok" onClick={abrir}>Recibo</button></>;
}

/** Descarga el recibo en PDF (tirilla de 80 mm, sirve para imprimir o mandar como archivo). */
export function BotonPdf({ id, grande = false }) {
  const { toast } = useApp();
  const [ocupado, setOcupado] = useState(false);
  const bajar = async () => {
    setOcupado(true);
    try { await api.descargar(`/exportar/recibo/${id}.pdf`); toast('Recibo descargado'); } catch (e) { toast(e.message); } finally { setOcupado(false); }
  };
  if (grande) return <button className="btn ghost" onClick={bajar} disabled={ocupado}>{ocupado ? 'Generando…' : 'Descargar PDF'}</button>;
  return <> · <button className="link" onClick={bajar} disabled={ocupado}>PDF</button></>;
}

/** Formulario corto para registrar un abono de un cliente. */
export function FormAbono({ cliente, alGuardar }) {
  const { toast, setRecibo } = useApp();
  const { pathname } = useLocation();
  const [monto, setMonto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const enviar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    try {
      const m = await api.crearMovimiento({ tipo: 'abono', cliente_id: cliente.id, monto: Number(monto) });
      toast(`Abono de ${cop(m.monto)} registrado`);
      setMonto('');
      setRecibo({ id: m.id, ruta: pathname });
      window.scrollTo(0, 0);
      alGuardar?.();
    } catch (err) { toast(err.message); } finally { setOcupado(false); }
  };
  return (
    <form className="row" onSubmit={enviar}>
      <input type="number" min="1" step="any" required placeholder="Monto del abono" aria-label="Monto del abono" value={monto} onChange={(e) => setMonto(e.target.value)} style={{ width: 170 }} />
      <button className="btn" disabled={ocupado}>Registrar abono</button>
    </form>
  );
}

/** Número que cuenta hacia arriba al aparecer (se apaga si el usuario pide menos movimiento). */
export function Cuenta({ valor, formato }) {
  const [v, setV] = useState(valor);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(valor); return; }
    let id;
    const t0 = performance.now();
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / 1100);
      setV(Math.round((valor * (1 - Math.pow(1 - k, 3))) / 1000) * 1000);
      if (k < 1) id = requestAnimationFrame(paso); else setV(valor);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [valor]);
  return formato(v);
}
