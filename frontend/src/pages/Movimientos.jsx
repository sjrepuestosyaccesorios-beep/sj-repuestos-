import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { BotonPdf, BotonRecibo, Estado, MovItem, useDatos } from '../components/comunes.jsx';

const FILTROS = [['todos', 'Todos'], ['venta', 'Ventas'], ['fiado', 'Fiados'], ['abono', 'Abonos'], ['gasto', 'Gastos'], ['otros', 'Capital / otros']];

export default function Movimientos() {
  const { toast } = useApp();
  const [tipo, setTipo] = useState('todos');
  const [q, setQ] = useState('');
  const { datos, error, recargar } = useDatos(() => api.movimientos(tipo, q), [tipo, q]);

  const anular = async (m) => {
    try {
      await api.anular(m.id, !m.anulado);
      toast(m.anulado ? 'Movimiento restaurado' : 'Movimiento anulado');
      recargar();
    } catch (err) { toast(err.message); }
  };

  return (
    <>
      <h1>Movimientos</h1>
      <p className="sub">Si te equivocaste, anula el registro: queda tachado y deja de contar.</p>
      <div className="seg">
        {FILTROS.map(([k, t]) => <button type="button" key={k} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{t}</button>)}
      </div>
      <input className="w100" style={{ marginTop: 8 }} placeholder="Buscar producto o cliente" aria-label="Buscar movimiento" value={q} onChange={(e) => setQ(e.target.value)} />
      {!datos ? <Estado error={error} /> : (
        <div className="panel list">
          {datos.length === 0 && <p className="empty">Nada con ese filtro.</p>}
          {datos.map((m) => (
            <MovItem key={m.id} m={m} acciones={<>
              {' · '}<button className="link" onClick={() => anular(m)}>{m.anulado ? 'Restaurar' : 'Anular'}</button>
              {!m.anulado && m.cliente_id && m.celular && ['venta', 'abono'].includes(m.tipo) && <BotonRecibo id={m.id} />}
              {!m.anulado && ['venta', 'abono'].includes(m.tipo) && <BotonPdf id={m.id} />}
            </>} />
          ))}
        </div>
      )}
    </>
  );
}
