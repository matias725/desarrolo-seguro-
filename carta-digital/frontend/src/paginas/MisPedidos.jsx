import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Cargando, Chip } from '../componentes/Comunes.jsx';
import { ESTADOS, fecha, moneda } from '../utilidades.js';
import { SeguirPedido } from './Inicio.jsx';

export default function MisPedidos() {
  const [pedidos, setPedidos] = useState(null);
  useEffect(() => { api('GET', '/mis-pedidos?porPagina=50').then((r) => setPedidos(r.datos)).catch(() => setPedidos([])); }, []);

  return (
    <section className="contenedor bloque">
      <div className="tarjeta__cabecera">
        <h1 className="titulo-pagina">Mis pedidos</h1>
        <SeguirPedido />
      </div>
      {!pedidos ? <Cargando /> : pedidos.length === 0 ? (
        <p className="vacio">Todavía no has hecho pedidos con tu cuenta. Elige un <Link to="/">restaurante</Link>, arma tu pedido y confírmalo desde "Mi pedido".</p>
      ) : (
        <ul className="lista-filas">
          {pedidos.map((p) => (
            <li className="fila" key={p.codigo}>
              <div>
                <Link className="fila__titulo" to={`/pedidos/${p.codigo}`}><span className="codigo">{p.codigo}</span> · {p.restaurante}</Link>
                <div className="fila__meta">{fecha(p.creado)} · {p.productos} producto(s){p.mesa ? ` · mesa ${p.mesa}` : ''}</div>
              </div>
              <div className="fila__lado">
                <Chip tipo={p.estado}>{ESTADOS[p.estado]}</Chip>
                <strong>{moneda(p.total)}</strong>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
