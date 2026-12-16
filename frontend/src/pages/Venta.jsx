import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { useDatos } from '../components/comunes.jsx';
import { cop } from '../util.js';

const VACIO = { descripcion: '', cantidad: 1, precio: '', costo: '', cliente_id: '', pago: 'Pagado', pagado_inicial: '' };

export default function Venta() {
  const { toast, setRecibo } = useApp();
  const nav = useNavigate();
  const { datos: productos } = useDatos(api.productos);
  const { datos: clientes } = useDatos(api.clientes);
  const [v, setV] = useState(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const cambia = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));

  const elegirProducto = (e) => {
    const nombre = e.target.value;
    const p = productos?.find((x) => x.nombre.toLowerCase() === nombre.trim().toLowerCase());
    setV((x) => ({ ...x, descripcion: nombre, ...(p ? { precio: p.precio, costo: p.costo } : {}) }));
  };

  const total = Number(v.cantidad) * Number(v.precio || 0);
  const utilidad = Number(v.cantidad) * (Number(v.precio || 0) - Number(v.costo || 0));
  const faltaCliente = v.pago !== 'Pagado' && !v.cliente_id;

  const guardar = async (e) => {
    e.preventDefault();
    if (faltaCliente) return toast('Elige un cliente para fiar');
    setOcupado(true);
    try {
      const m = await api.crearMovimiento({
        tipo: 'venta', descripcion: v.descripcion, cantidad: Number(v.cantidad), precio: Number(v.precio), costo: Number(v.costo || 0),
        cliente_id: v.cliente_id ? Number(v.cliente_id) : null, pago: v.pago, pagado_inicial: Number(v.pagado_inicial || 0),
      });
      toast(`Venta guardada: ${cop(m.monto)}`);
      setRecibo(m.cliente_id ? { id: m.id, ruta: '/' } : null);
      nav('/');
    } catch (err) { toast(err.message); setOcupado(false); }
  };

  return (
    <>
      <h1>Nueva venta</h1>
      <p className="sub">La fecha y la hora se ponen solas al guardar.</p>
      <form className="fgrid" onSubmit={guardar}>
        <label className="full">Producto
          <input list="productos" required placeholder="Escribe o elige" autoComplete="off" value={v.descripcion} onChange={elegirProducto} />
          <datalist id="productos">{productos?.map((p) => <option key={p.nombre} value={p.nombre} />)}</datalist>
        </label>
        <label>Cantidad<input type="number" min="1" required value={v.cantidad} onChange={cambia('cantidad')} /></label>
        <label>Precio de venta (c/u)<input type="number" min="0" step="any" required value={v.precio} onChange={cambia('precio')} /></label>
        <label>Costo (c/u)<input type="number" min="0" step="any" value={v.costo} onChange={cambia('costo')} /></label>
        <label>Cliente
          <select value={v.cliente_id} onChange={cambia('cliente_id')}>
            <option value="">Cliente de mostrador</option>
            {clientes?.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <div className="full">
          <span className="lbl">Pago</span>
          <div className="seg">
            {['Pagado', 'Fiado', 'Abono'].map((p) => (
              <button type="button" key={p} aria-pressed={v.pago === p} onClick={() => setV((x) => ({ ...x, pago: p }))}>{p === 'Abono' ? 'Abono parcial' : p}</button>
            ))}
          </div>
        </div>
        {v.pago === 'Abono' && (
          <label className="full">¿Cuánto pagó ahora?<input type="number" min="0" step="any" value={v.pagado_inicial} onChange={cambia('pagado_inicial')} /></label>
        )}
        <div className="total full">
          <div><span>Total</span><br /><b>{cop(total)}</b></div>
          <div style={{ textAlign: 'right' }}><span>Utilidad</span><br /><b className="b2">{cop(utilidad)}</b></div>
        </div>
        {faltaCliente && <p className="warnline full">Para fiar o recibir abono elige un cliente.</p>}
        <button className="btn big full" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar venta'}</button>
      </form>
    </>
  );
}
