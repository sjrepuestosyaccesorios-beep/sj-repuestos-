import { useState } from 'react';
import {
  Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Estado, useDatos } from '../components/comunes.jsx';
import { cop, MESES } from '../util.js';

// Fechas en formato AAAA-MM-DD con la hora local del navegador
const iso = (d) => d.toLocaleDateString('sv-SE');
const hoy = () => new Date();
const RANGOS = {
  mes: ['Este mes', () => [iso(new Date(hoy().getFullYear(), hoy().getMonth(), 1)), iso(hoy())]],
  pasado: ['Mes pasado', () => [iso(new Date(hoy().getFullYear(), hoy().getMonth() - 1, 1)), iso(new Date(hoy().getFullYear(), hoy().getMonth(), 0))]],
  m3: ['3 meses', () => [iso(new Date(hoy().getFullYear(), hoy().getMonth() - 2, 1)), iso(hoy())]],
  m6: ['6 meses', () => [iso(new Date(hoy().getFullYear(), hoy().getMonth() - 5, 1)), iso(hoy())]],
  anio: ['Este año', () => [iso(new Date(hoy().getFullYear(), 0, 1)), iso(hoy())]],
};

const COLORES = ['#7ed957', '#ffbf5c', '#5cc8ff', '#ff6159', '#c792ea', '#9aa1a9', '#4fd1b5', '#f78fb3'];
const PAGO_COLOR = { Pagado: '#7ed957', Fiado: '#ff6159', Abono: '#ffbf5c' };
const corto = (n) => { const a = Math.abs(n), s = n < 0 ? '-' : ''; return a >= 1e6 ? `${s}$${(a / 1e6).toFixed(a % 1e6 ? 1 : 0)}M` : a >= 1e3 ? `${s}$${Math.round(a / 1e3)}k` : `${s}$${a}`; };
const etiqueta = (p) => (p.length === 7 ? `${MESES[+p.slice(5, 7) - 1]} ${p.slice(2, 4)}` : `${+p.slice(8, 10)} ${MESES[+p.slice(5, 7) - 1]}`);
const fechaLarga = (d) => new Date(d + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Reportes() {
  const { toast } = useApp();
  const [rango, setRango] = useState('m6');
  const [fechas, setFechas] = useState(RANGOS.m6[1]);
  const [desde, hasta] = fechas;
  const { datos: r, error } = useDatos(() => api.reportes(desde, hasta), [desde, hasta]);
  const [bajando, setBajando] = useState('');

  const elegir = (k) => { setRango(k); setFechas(RANGOS[k][1]()); };
  const cambiarFecha = (i, v) => {
    if (!v) return;
    setRango('otro');
    setFechas((f) => (i === 0 ? [v, f[1] < v ? v : f[1]] : [f[0] > v ? v : f[0], v]));
  };
  const descargar = async (ruta, cual) => {
    setBajando(cual);
    try { toast(`Descargado: ${await api.descargar(ruta)}`); } catch (e) { toast(e.message); } finally { setBajando(''); }
  };
  const q = `desde=${desde}&hasta=${hasta}`;

  return (
    <>
      <h1>Reportes</h1>
      <p className="sub">Del {fechaLarga(desde)} al {fechaLarga(hasta)}</p>

      <div className="panel filtros">
        <div className="seg">
          {Object.entries(RANGOS).map(([k, [texto]]) => (
            <button type="button" key={k} aria-pressed={rango === k} onClick={() => elegir(k)}>{texto}</button>
          ))}
        </div>
        <div className="row">
          <label>Desde<input type="date" value={desde} max={hasta} onChange={(e) => cambiarFecha(0, e.target.value)} /></label>
          <label>Hasta<input type="date" value={hasta} onChange={(e) => cambiarFecha(1, e.target.value)} /></label>
        </div>
      </div>

      {!r ? <Estado error={error} /> : <Contenido r={r} />}

      <div className="panel">
        <h2 className="m0">Descargar</h2>
        <p className="sub">El reporte usa las fechas que elegiste arriba. Los listados completos traen todo el histórico.</p>
        <div className="descargas">
          <button className="btn" disabled={!!bajando} onClick={() => descargar(`/exportar/reporte.pdf?${q}`, 'pdf')}>{bajando === 'pdf' ? 'Generando…' : 'Reporte en PDF'}</button>
          <button className="btn" disabled={!!bajando} onClick={() => descargar(`/exportar/reporte.xlsx?${q}`, 'xlsx')}>{bajando === 'xlsx' ? 'Generando…' : 'Reporte en Excel'}</button>
          <button className="btn ghost" disabled={!!bajando} onClick={() => descargar('/exportar/movimientos.xlsx', 'mov')}>Todos los movimientos (Excel)</button>
          <button className="btn ghost" disabled={!!bajando} onClick={() => descargar('/exportar/clientes.xlsx', 'cli')}>Clientes (Excel)</button>
        </div>
      </div>
    </>
  );
}

function Contenido({ r }) {
  const t = r.totales;
  const serie = r.serie.map((s) => ({ ...s, nombre: etiqueta(s.periodo) }));
  const margen = t.ventas ? Math.round((t.utilidad_bruta / t.ventas) * 100) : 0;
  const maxC = Math.max(1, ...r.top_clientes.map((c) => c.total));
  const maxP = Math.max(1, ...r.top_productos.map((p) => p.unidades));

  return (
    <>
      <div className="cards" style={{ marginTop: 10 }}>
        <div className="card"><div className="k">Ventas</div><div className="v">{cop(t.ventas)}</div><div className="s">{t.num_ventas} ventas</div></div>
        <div className="card"><div className="k">Utilidad bruta</div><div className="v pos">{cop(t.utilidad_bruta)}</div><div className="s">{margen}% de margen</div></div>
        <div className="card red"><div className="k">Gastos</div><div className="v">{cop(t.gastos)}</div><div className="s">{r.gastos_por_categoria.length} categorías</div></div>
        <div className={'card' + (t.resultado < 0 ? ' red' : '')}><div className="k">Resultado</div><div className="v">{cop(t.resultado)}</div><div className="s">utilidad + otros ingresos − gastos</div></div>
      </div>

      <div className="panel">
        <h2 className="m0">Ventas, gastos y resultado por {r.agrupado_por}</h2>
        <div className="grafica">
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={serie} margin={{ top: 14, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#2d3136" vertical={false} />
              <XAxis dataKey="nombre" tick={{ fill: '#9aa1a9', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#2d3136' }} minTickGap={12} />
              <YAxis tickFormatter={corto} tick={{ fill: '#9aa1a9', fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
              <Tooltip content={<Globo />} cursor={{ fill: 'rgba(255,255,255,.05)' }} />
              <Legend wrapperStyle={{ fontSize: 13 }} iconType="circle" itemSorter={null} />
              <Bar dataKey="ventas" name="Ventas" fill="#7ed957" radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={700} />
              <Bar dataKey="gastos" name="Gastos" fill="#ff6159" radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={700} />
              <Line dataKey="resultado" name="Resultado" stroke="#ffbf5c" strokeWidth={2.5} dot={serie.length <= 31 ? { r: 3, fill: '#ffbf5c' } : false} type="monotone" animationDuration={900} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <h2 className="m0">Gastos por categoría</h2>
          <Dona datos={r.gastos_por_categoria.map((c, i) => ({ nombre: c.categoria, valor: c.total, color: COLORES[i % COLORES.length] }))} total={t.gastos} vacio="Sin gastos en estas fechas." />
        </div>
        <div className="panel">
          <h2 className="m0">Ventas por forma de pago</h2>
          <Dona datos={r.ventas_por_pago.map((p) => ({ nombre: p.pago, valor: p.total, color: PAGO_COLOR[p.pago] }))} total={t.ventas} vacio="Sin ventas en estas fechas." />
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <h2 className="m0">Mejores clientes</h2>
          {r.top_clientes.length === 0 && <p className="empty">Sin ventas a clientes en estas fechas.</p>}
          {r.top_clientes.map((c) => <Barra key={c.id} nombre={c.nombre} ancho={c.total / maxC} valor={cop(c.total)} />)}
        </div>
        <div className="panel">
          <h2 className="m0">Productos más vendidos</h2>
          {r.top_productos.length === 0 && <p className="empty">Sin ventas en estas fechas.</p>}
          {r.top_productos.map((p) => <Barra key={p.producto} nombre={p.producto} ancho={p.unidades / maxP} valor={`${p.unidades} u.`} />)}
        </div>
      </div>
    </>
  );
}

function Globo({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="globo">
      <b>{label}</b>
      {payload.map((p) => <div key={p.dataKey}><i style={{ background: p.color }} />{p.name}: <b>{cop(p.value)}</b></div>)}
    </div>
  );
}

function Dona({ datos, total, vacio }) {
  if (!datos.length) return <p className="empty">{vacio}</p>;
  return (
    <div className="dona">
      <div className="dona-g">
        <ResponsiveContainer width="100%" height={170}>
          <PieChart>
            <Pie data={datos} dataKey="valor" nameKey="nombre" innerRadius={50} outerRadius={78} paddingAngle={datos.length > 1 ? 2 : 0} stroke="none" animationDuration={800}>
              {datos.map((d) => <Cell key={d.nombre} fill={d.color} />)}
            </Pie>
            <Tooltip content={({ active, payload }) => active && payload?.length ? <div className="globo"><b>{payload[0].name}</b><div>{cop(payload[0].value)}</div></div> : null} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="leyenda">
        {datos.map((d) => (
          <li key={d.nombre}><i style={{ background: d.color }} /><span>{d.nombre}</span><b>{cop(d.valor)}</b><small>{total ? Math.round((d.valor / total) * 100) : 0}%</small></li>
        ))}
      </ul>
    </div>
  );
}

const Barra = ({ nombre, ancho, valor }) => (
  <div className="hb"><span title={nombre}>{nombre}</span><i style={{ width: `${Math.max(2, ancho * 100)}%` }} /><b>{valor}</b></div>
);
