import { useState } from 'react';
import { api, sesion } from '../api.js';

export default function Login({ alEntrar }) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const entrar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    setError('');
    try {
      const r = await api.login(usuario, clave);
      sesion.guardar(r.token);
      alEntrar(r.usuario);
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="login">
      <form className="panel" onSubmit={entrar}>
        <div className="logo">SJ</div>
        <h1>SJ Repuestos</h1>
        <p className="sub">Entra para registrar ventas y ver tus cuentas.</p>
        <label>Usuario<input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" required autoFocus /></label>
        <label>Clave<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn big" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}
