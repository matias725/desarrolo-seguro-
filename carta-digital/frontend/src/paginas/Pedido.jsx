import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAvisos } from '../contexto.jsx';
import { BotonPeligro, Cargando } from '../componentes/Comunes.jsx';
import { CODIGO_PEDIDO, ESTADOS, fecha, moneda } from '../utilidades.js';
import NoEncontrada from './NoEncontrada.jsx';

const PASOS = ['pendiente', 'preparando', 'listo', 'entregado'];
const NOMBRES = { pendiente: 'Recibido', preparando: 'En preparación', listo: 'Listo', entregado: 'Entregado' };

export default function Pedido() {
  const codigo = String(useParams().codigo || '').toUpperCase();
  const avisar = useAvisos();
  const [p, setP] = useState(null);
  const [noExiste, setNoExiste] = useState(!CODIGO_PEDIDO.test(codigo));
  const estadoPrevio = useRef(null);

  const cargar = useCallback(async () => {
    const r = await api('GET', `/pedidos/${codigo}`);
    if (estadoPrevio.current && estadoPrevio.current !== r.datos.estado) avisar(`Tu pedido ahora está: ${ESTADOS[r.datos.estado]}`);
    estadoPrevio.current = r.datos.estado;
    setP(r.datos);
  }, [codigo, avisar]);

  useEffect(() => {
    if (noExiste) return undefined;
    document.title = `Pedido ${codigo}`;
    cargar().catch(() => setNoExiste(true));
    // Se actualiza solo cada 10 s mientras el pedido siga abierto y la pestaña esté visible.
    const t = setInterval(() => {
      if (!document.hidden && !['entregado', 'cancelado'].includes(estadoPrevio.current)) cargar().catch(() => {});
    }, 10000);
    return () => clearInterval(t);
  }, [codigo, cargar, noExiste]);

  if (noExiste) return <NoEncontrada />;
  if (!p) return <Cargando />;
  const indice = PASOS.indexOf(p.estado);

  return (
    <section className="contenedor bloque">
      <Link className="volver" to={`/restaurantes/${p.restauranteId}`}>← Volver a la carta de {p.restaurante}</Link>
      <h1 className="titulo-pagina">Pedido <span className="codigo">{p.codigo}</span></h1>
      <p className="nota">Guarda este código: con él puedes ver tu pedido desde cualquier dispositivo. Esta página se actualiza sola.</p>

      {p.estado === 'cancelado' ? (
        <p className="estado-grande estado-grande--cancelado">Este pedido fue cancelado.</p>
      ) : (
        <ol className="linea-tiempo" aria-label="Estado del pedido">
          {PASOS.map((paso, i) => (
            <li key={paso} className={`linea-tiempo__paso ${i < indice ? 'hecho' : ''} ${i === indice ? 'actual' : ''}`} aria-current={i === indice ? 'step' : undefined}>
              <span className="linea-tiempo__punto">{i < indice ? '✓' : i + 1}</span>
              <span>{NOMBRES[paso]}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="grilla-pedido">
        <table className="tabla-pedido">
          <thead><tr><th>Producto</th><th>Cant.</th><th className="num">Precio</th><th className="num">Subtotal</th></tr></thead>
          <tbody>
            {p.items.map((i) => (
              <tr key={i.nombre}><td>{i.nombre}</td><td>{i.cantidad}</td><td className="num">{moneda(i.precioUnitario)}</td><td className="num">{moneda(i.subtotal)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><th colSpan={3}>Total</th><th className="num">{moneda(p.total)}</th></tr></tfoot>
        </table>
        <aside className="tarjeta">
          <dl className="datos">
            <dt>Restaurante</dt><dd>{p.restaurante}</dd>
            <dt>Hecho el</dt><dd>{fecha(p.creado)}</dd>
            <dt>Última actualización</dt><dd>{fecha(p.actualizado || p.creado)}</dd>
            {p.mesa && <><dt>Mesa</dt><dd>{p.mesa}</dd></>}
            {p.nota && <><dt>Nota</dt><dd className="texto-libre">{p.nota}</dd></>}
          </dl>
          {p.puedeCancelar && (
            <>
              <BotonPeligro className="btn--chico" onClick={async () => {
                try {
                  setP((await api('POST', `/pedidos/${p.codigo}/cancelar`)).datos);
                  avisar('Pedido cancelado');
                } catch (e) { avisar(e.message, true); }
              }}>Cancelar pedido</BotonPeligro>
              <p className="nota">Puedes cancelarlo mientras la cocina no lo empiece a preparar.</p>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
