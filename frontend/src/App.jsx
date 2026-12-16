import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, sesion } from './api.js';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import Venta from './pages/Venta.jsx';
import Gasto from './pages/Gasto.jsx';
import Clientes from './pages/Clientes.jsx';
import Ficha from './pages/Ficha.jsx';
import Cobros from './pages/Cobros.jsx';
import Movimientos from './pages/Movimientos.jsx';
// Reportes carga las gráficas (recharts) solo cuando se abre esa pantalla
const Reportes = lazy(() => import('./pages/Reportes.jsx'));
import Cuenta from './pages/Cuenta.jsx';

// Contexto compartido: mensajes cortos (toast) y el último recibo para enviar
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const MENU = [
  ['/', 'Inicio'],
  ['/venta', 'Nueva venta'],
  ['/gasto', 'Gasto / ingreso'],
  ['/clientes', 'Clientes'],
  ['/cobros', 'Cobros'],
  ['/movimientos', 'Movimientos'],
  ['/reportes', 'Reportes'],
];

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(!!sesion.token());
  const [msg, setMsg] = useState('');
  const [recibo, setRecibo] = useState(null);
  const t = useRef();

  const toast = useCallback((texto) => {
    setMsg(texto);
    clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(''), 2800);
  }, []);

  useEffect(() => {
    if (sesion.token()) api.yo().then((r) => setUsuario(r.usuario)).catch(() => {}).finally(() => setCargando(false));
    const salir = () => setUsuario(null);
    window.addEventListener('sesion-cerrada', salir);
    return () => window.removeEventListener('sesion-cerrada', salir);
  }, []);

  if (cargando) return <p className="centro">Cargando…</p>;
  if (!usuario) return <Login alEntrar={setUsuario} />;

  const salir = () => { sesion.cerrar(); setUsuario(null); };

  return (
    <Ctx.Provider value={{ toast, recibo, setRecibo, usuario }}>
      <header>
        <div className="top">
          <div className="brand"><span className="logo">SJ</span>SJ Repuestos<small>Sistema de ventas</small></div>
          <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
            <NavLink to="/cuenta" className="usuario" title="Mi cuenta"><span className="ini">{(usuario.nombre || usuario.usuario)[0].toUpperCase()}</span><span className="nom">{usuario.nombre || usuario.usuario}</span></NavLink>
            <button className="salir" onClick={salir}>Salir</button>
          </div>
        </div>
        <nav>
          {MENU.map(([ruta, texto]) => (
            <NavLink key={ruta} to={ruta} end={ruta === '/'} onClick={() => window.scrollTo(0, 0)}>{texto}</NavLink>
          ))}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/venta" element={<Venta />} />
          <Route path="/gasto" element={<Gasto />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/clientes/:id" element={<Ficha />} />
          <Route path="/cobros" element={<Cobros />} />
          <Route path="/movimientos" element={<Movimientos />} />
          <Route path="/reportes" element={<Suspense fallback={<p className="empty">Cargando…</p>}><Reportes /></Suspense>} />
          <Route path="/cuenta" element={<Cuenta />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <div className={'toast' + (msg ? ' on' : '')} role="status" aria-live="polite">{msg}</div>
    </Ctx.Provider>
  );
}
