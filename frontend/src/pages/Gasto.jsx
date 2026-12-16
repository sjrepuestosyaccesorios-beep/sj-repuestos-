import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../App.jsx';

const TIPOS = [['gasto', 'Gasto'], ['ingreso', 'Otro ingreso'], ['capital', 'Aporte de capital']];
const CATEGORIAS = ['Inventario', 'Arriendo', 'Servicios', 'Transporte', 'Nómina', 'Otros'];
const AYUDA = { gasto: 'Ej: compra a proveedor', ingreso: 'Ej: venta de chatarra', capital: 'Ej: aporte de socio' };

export default function Gasto() {
  const { toast } = useApp();
  const nav = useNavigate();
  const [tipo, setTipo] = useState('gasto');
  const [d, setD] = useState({ descripcion: '', categoria: CATEGORIAS[0], monto: '' });
  const [ocupado, setOcupado] = useState(false);
  const cambia = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    try {
      await api.crearMovimiento({ tipo, descripcion: d.descripcion, categoria: tipo === 'gasto' ? d.categoria : '', monto: Number(d.monto) });
      toast(`${TIPOS.find((t) => t[0] === tipo)[1]} guardado`);
      nav('/');
    } catch (err) { toast(err.message); setOcupado(false); }
  };

  return (
    <>
      <h1>Gasto, ingreso o capital</h1>
      <p className="sub">Para todo lo que no es una venta.</p>
      <form className="fgrid" onSubmit={guardar}>
        <div className="full seg">
          {TIPOS.map(([k, t]) => <button type="button" key={k} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{t}</button>)}
        </div>
        <label className="full">Descripción<input required placeholder={AYUDA[tipo]} value={d.descripcion} onChange={cambia('descripcion')} /></label>
        {tipo === 'gasto' && (
          <label>Categoría<select value={d.categoria} onChange={cambia('categoria')}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></label>
        )}
        <label>Monto ($)<input type="number" min="1" step="any" required value={d.monto} onChange={cambia('monto')} /></label>
        <button className="btn big full" disabled={ocupado}>Guardar</button>
      </form>
    </>
  );
}
