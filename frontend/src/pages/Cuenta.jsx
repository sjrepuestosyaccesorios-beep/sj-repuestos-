import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';

// Qué tan segura es la clave nueva (solo es una guía visual)
function fuerza(c) {
  let p = 0;
  if (c.length >= 6) p++;
  if (c.length >= 10) p++;
  if (/[A-Z]/.test(c) && /[a-z]/.test(c)) p++;
  if (/\d/.test(c)) p++;
  if (/[^A-Za-z0-9]/.test(c)) p++;
  return [
    ['Muy débil', '#ff6159'], ['Débil', '#ff6159'], ['Regular', '#ffbf5c'], ['Buena', '#ffbf5c'], ['Fuerte', '#7ed957'], ['Muy fuerte', '#7ed957'],
  ][p].concat(p);
}

export default function Cuenta() {
  const { toast, usuario } = useApp();
  const [f, setF] = useState({ actual: '', nueva: '', repetir: '' });
  const [ver, setVer] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setError(''); };
  const [texto, color, puntos] = fuerza(f.nueva);

  const guardar = async (e) => {
    e.preventDefault();
    if (f.nueva.length < 6) return setError('La clave nueva debe tener mínimo 6 caracteres.');
    if (f.nueva !== f.repetir) return setError('Las dos claves nuevas no coinciden.');
    if (f.nueva === f.actual) return setError('La clave nueva debe ser distinta a la actual.');
    setOcupado(true);
    try {
      await api.cambiarClave(f.actual, f.nueva);
      setF({ actual: '', nueva: '', repetir: '' });
      toast('Clave cambiada. Úsala la próxima vez que entres.');
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  const tipo = ver ? 'text' : 'password';
  return (
    <>
      <h1>Mi cuenta</h1>
      <p className="sub">Usuario <b>{usuario.usuario}</b> · {usuario.nombre}</p>
      <div className="panel">
        <h2 className="m0">Cambiar contraseña</h2>
        <p className="sub">Te recomendamos cambiar la clave inicial (admin123) por una tuya.</p>
        <form className="cuenta-form" onSubmit={guardar}>
          <label>Clave actual<input type={tipo} value={f.actual} onChange={cambiar('actual')} autoComplete="current-password" required /></label>
          <label>Clave nueva<input type={tipo} value={f.nueva} onChange={cambiar('nueva')} autoComplete="new-password" minLength={6} required /></label>
          {f.nueva && (
            <div aria-live="polite">
              <div className="medidor"><i style={{ width: `${Math.max(8, (puntos / 5) * 100)}%`, background: color }} /></div>
              <small style={{ color }}>{texto}</small>
            </div>
          )}
          <label>Repite la clave nueva<input type={tipo} value={f.repetir} onChange={cambiar('repetir')} autoComplete="new-password" required /></label>
          <label className="row" style={{ fontWeight: 500 }}>
            <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} style={{ minHeight: 0, width: 18, height: 18 }} /> Mostrar claves
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Cambiar contraseña'}</button>
        </form>
      </div>
    </>
  );
}
