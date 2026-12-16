import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Cuenta, Estado, MovItem, Recibo, useDatos } from '../components/comunes.jsx';
import { cop, dias } from '../util.js';

export default function Inicio() {
  const { usuario } = useApp();
  const { datos: r, error, recargar } = useDatos(api.resumen);
  if (!r) return <Estado error={error} />;
  if (!r.hay_movimientos) return <Bienvenida alGuardar={recargar} />;

  const hoy = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <Recibo />
      <h1>Hola, {usuario.nombre}</h1>
      <p className="sub">{hoy} · Hoy: {r.hoy.num_ventas} ventas por {cop(r.hoy.ventas)}</p>
      <div className="cards">
        <div className="card hero">
          <div className="k">Saldo estimado del fondo</div>
          <div className="v"><Cuenta valor={r.fondo} formato={cop} /></div>
          <div className="s">Capital + utilidad bruta + otros ingresos − gastos. No es lo mismo que el efectivo en caja.</div>
        </div>
        <Tarjeta k="Ventas del mes" v={cop(r.mes.ventas)} s={`${r.mes.num_ventas} ventas`} />
        <Tarjeta k="Utilidad bruta del mes" v={cop(r.mes.utilidad_bruta)} s="Ventas menos costo" />
        <Tarjeta k="Gastos del mes" v={cop(r.mes.gastos)} s="Arriendo, servicios, etc." />
        <Tarjeta k="Por cobrar" v={cop(r.por_cobrar)} s={`${r.clientes_con_deuda} clientes con deuda`} rojo />
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <Link className="btn big" to="/venta" style={{ flex: 1 }}>+ Nueva venta</Link>
        <Link className="btn big ghost" to="/gasto" style={{ flex: 1 }}>+ Gasto / ingreso</Link>
      </div>
      {r.cobrar_primero.length > 0 && (
        <>
          <h2>Cobrar primero</h2>
          <div className="panel list">
            {r.cobrar_primero.map((c) => (
              <Link key={c.id} className="item click" to={`/clientes/${c.id}`}>
                <span className="t">{c.nombre}</span>
                <span className="a neg">{cop(c.deuda)}</span>
                <span className="d"><span className="badge b-amb">{dias(c.debe_desde)} días sin pagar</span></span>
              </Link>
            ))}
          </div>
        </>
      )}
      <h2>Últimos movimientos</h2>
      <div className="panel list">{r.ultimos.map((m) => <MovItem key={m.id} m={m} />)}</div>
    </>
  );
}

const Tarjeta = ({ k, v, s, rojo }) => (
  <div className={'card' + (rojo ? ' red' : '')}><div className="k">{k}</div><div className="v">{v}</div><div className="s">{s}</div></div>
);

function Bienvenida({ alGuardar }) {
  const { toast } = useApp();
  const nav = useNavigate();
  const [monto, setMonto] = useState('');
  const guardar = async (e) => {
    e.preventDefault();
    try {
      await api.crearMovimiento({ tipo: 'capital', descripcion: 'Capital inicial', monto: Number(monto) });
      toast('Capital inicial guardado');
      alGuardar();
    } catch (err) { toast(err.message); }
  };
  return (
    <>
      <h1>Bienvenido a tu sistema</h1>
      <p className="sub">Está vacío y listo para empezar. Dos pasos y ya puedes registrar ventas.</p>
      <div className="panel">
        <h2 className="m0">1. Capital inicial</h2>
        <p className="sub">Lo que tienes invertido en el negocio hoy. Cuenta para el saldo del fondo, no como venta.</p>
        <form className="fgrid" onSubmit={guardar}>
          <label>Monto ($)<input type="number" min="1" step="any" required placeholder="Ej: 10000000" value={monto} onChange={(e) => setMonto(e.target.value)} /></label>
          <button className="btn">Guardar capital</button>
        </form>
      </div>
      <div className="panel">
        <h2 className="m0">2. Tus clientes</h2>
        <p className="sub">Agrégalos desde Clientes cuando quieras.</p>
        <button className="btn ghost" onClick={() => nav('/clientes')}>Ir a Clientes</button>
      </div>
    </>
  );
}
