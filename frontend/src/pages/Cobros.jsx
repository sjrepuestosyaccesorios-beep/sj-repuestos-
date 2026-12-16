import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Estado, FormAbono, Recibo, useDatos } from '../components/comunes.jsx';
import { cop, dias, fecha, whatsapp } from '../util.js';

export default function Cobros() {
  const { datos, error, recargar } = useDatos(api.cobros);
  if (!datos) return <Estado error={error} />;
  const total = datos.reduce((a, c) => a + c.deuda, 0);
  return (
    <>
      <Recibo />
      <h1>Cobros pendientes</h1>
      <p className="sub">{datos.length} clientes te deben {cop(total)}. Los de más de 15 días salen en naranja.</p>
      {datos.length === 0 && <p className="empty">Nadie te debe. Todo al día.</p>}
      {datos.map((c) => {
        const n = dias(c.debe_desde);
        const texto = `Hola ${c.nombre.split(' ')[0]}, te recuerdo el saldo pendiente en SJ Repuestos por ${cop(c.deuda)}. ¡Gracias!`;
        return (
          <div className="panel" key={c.id}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <Link className="nombre" to={`/clientes/${c.id}`}>{c.nombre}</Link><br />
                <span className={'badge ' + (n > 15 ? 'b-amb' : 'b-gr')}>Desde {fecha(c.debe_desde)} · {n} días</span>
              </div>
              <b className="neg grande">{cop(c.deuda)}</b>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              {c.celular && <a className="btn wa" href={whatsapp(c.celular, texto)} target="_blank" rel="noreferrer">Cobrar por WhatsApp</a>}
              <FormAbono cliente={c} alGuardar={recargar} />
            </div>
          </div>
        );
      })}
    </>
  );
}
