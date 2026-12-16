import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Estado, useDatos } from '../components/comunes.jsx';
import { cop } from '../util.js';

export default function Clientes() {
  const { toast } = useApp();
  const [q, setQ] = useState('');
  const { datos, error, recargar } = useDatos(() => api.clientes(q), [q]);
  const [n, setN] = useState({ nombre: '', celular: '', moto: '' });

  const agregar = async (e) => {
    e.preventDefault();
    try {
      const c = await api.crearCliente(n);
      toast(`Cliente ${c.nombre} agregado como ${c.codigo}`);
      setN({ nombre: '', celular: '', moto: '' });
      recargar();
    } catch (err) { toast(err.message); }
  };

  return (
    <>
      <h1>Clientes</h1>
      <p className="sub">{datos ? `${datos.length} clientes. Toca uno para ver su ficha.` : ''}</p>
      <input className="w100" placeholder="Buscar por nombre, código, moto o celular" aria-label="Buscar cliente" value={q} onChange={(e) => setQ(e.target.value)} />
      {!datos ? <Estado error={error} /> : (
        <div className="panel list">
          {datos.length === 0 && <p className="empty">{q ? 'No hay clientes con ese nombre.' : 'Todavía no tienes clientes.'}</p>}
          {datos.map((c) => (
            <Link key={c.id} className="item click" to={`/clientes/${c.id}`}>
              <span className="t">{c.nombre} <span className="badge b-gr">{c.codigo}</span></span>
              <span className="a">{c.deuda > 0 ? <span className="badge b-red">Debe {cop(c.deuda)}</span> : <span className="badge b-ok">Al día</span>}</span>
              <span className="d">{c.moto || 'Sin moto'} · {c.compras} compras · {cop(c.total)}</span>
            </Link>
          ))}
        </div>
      )}
      <h2>Agregar cliente</h2>
      <form className="panel fgrid" onSubmit={agregar}>
        <label>Nombre<input required value={n.nombre} onChange={(e) => setN({ ...n, nombre: e.target.value })} /></label>
        <label>Celular<input inputMode="tel" value={n.celular} onChange={(e) => setN({ ...n, celular: e.target.value })} /></label>
        <label>Moto<input value={n.moto} onChange={(e) => setN({ ...n, moto: e.target.value })} /></label>
        <button className="btn">Agregar</button>
      </form>
    </>
  );
}
