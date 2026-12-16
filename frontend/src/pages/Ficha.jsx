import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { BotonPdf, BotonRecibo, Estado, FormAbono, MovItem, Recibo, useDatos } from '../components/comunes.jsx';
import { cop, dias, fecha, whatsapp } from '../util.js';

export default function Ficha() {
  const { id } = useParams();
  const { toast } = useApp();
  const { datos: c, error, recargar } = useDatos(() => api.cliente(id), [id]);
  const [ed, setEd] = useState(null);
  useEffect(() => { if (c) setEd({ nombre: c.nombre, celular: c.celular, moto: c.moto }); }, [c]);

  if (!c) return <Estado error={error} />;

  const guardar = async (e) => {
    e.preventDefault();
    try { await api.editarCliente(c.id, ed); toast('Datos actualizados'); recargar(); } catch (err) { toast(err.message); }
  };

  return (
    <>
      <Recibo />
      <Link className="link" to="/clientes">← Clientes</Link>
      <h1>{c.nombre}</h1>
      <p className="sub">{c.codigo} · {c.moto || 'Sin moto'} · Cliente desde {fecha(c.creado)}</p>
      <div className="cards">
        <div className={'card' + (c.deuda > 0 ? ' red' : '')}>
          <div className="k">Debe</div><div className="v">{cop(c.deuda)}</div>
          <div className="s">{c.deuda > 0 ? `Desde ${fecha(c.debe_desde)} (${dias(c.debe_desde)} días)` : 'Al día'}</div>
        </div>
        <div className="card"><div className="k">Total comprado</div><div className="v">{cop(c.total)}</div><div className="s">{c.compras} compras</div></div>
        <div className="card"><div className="k">Utilidad que te deja</div><div className="v">{cop(c.utilidad)}</div></div>
        <div className="card"><div className="k">Última compra</div><div className="v v2">{c.ultima_compra ? fecha(c.ultima_compra) : 'Sin compras'}</div></div>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        {c.celular && <a className="btn wa" href={whatsapp(c.celular)} target="_blank" rel="noreferrer">WhatsApp {c.celular}</a>}
        {c.deuda > 0 && <FormAbono cliente={c} alGuardar={recargar} />}
      </div>
      {ed && (
        <details className="panel">
          <summary>Editar datos del cliente</summary>
          <form className="fgrid" onSubmit={guardar} style={{ marginTop: 10 }}>
            <label>Nombre<input required value={ed.nombre} onChange={(e) => setEd({ ...ed, nombre: e.target.value })} /></label>
            <label>Celular<input inputMode="tel" value={ed.celular} onChange={(e) => setEd({ ...ed, celular: e.target.value })} /></label>
            <label>Moto<input value={ed.moto} onChange={(e) => setEd({ ...ed, moto: e.target.value })} /></label>
            <button className="btn">Guardar</button>
          </form>
        </details>
      )}
      <h2>Historial</h2>
      <div className="panel list">
        {c.historial.length === 0 && <p className="empty">Todavía no ha comprado.</p>}
        {c.historial.map((m) => <MovItem key={m.id} m={{ ...m, cliente: c.nombre }} acciones={m.anulado ? null : <>{c.celular && <BotonRecibo id={m.id} />}<BotonPdf id={m.id} /></>} />)}
      </div>
    </>
  );
}
