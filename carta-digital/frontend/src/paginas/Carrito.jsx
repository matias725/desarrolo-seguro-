import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAccion, useSesion } from '../contexto.jsx';
import { BotonPeligro, Cargando } from '../componentes/Comunes.jsx';
import { datosDe, moneda } from '../utilidades.js';
import NoEncontrada from './NoEncontrada.jsx';

export default function Carrito() {
  const { id } = useParams();
  const { usuario } = useSesion();
  const navegar = useNavigate();
  const [ejecutar, ocupado] = useAccion();
  const [resto, setResto] = useState(null);
  const [carrito, setCarrito] = useState(null);
  const [noExiste, setNoExiste] = useState(false);

  const cargar = useCallback(async () => {
    const [r, c] = await Promise.all([api('GET', `/restaurantes/${encodeURIComponent(id)}`), api('GET', `/restaurantes/${encodeURIComponent(id)}/carrito`)]);
    setResto(r.datos);
    setCarrito(c.datos);
    document.title = `Tu pedido — ${r.datos.nombre}`;
  }, [id]);
  useEffect(() => { cargar().catch(() => setNoExiste(true)); }, [cargar]);

  const cambiar = (itemId, cantidad) => ejecutar(async () => {
    setCarrito((await api('PATCH', `/restaurantes/${id}/carrito/${itemId}`, { cantidad: Math.max(0, cantidad) })).datos);
  });

  if (noExiste) return <NoEncontrada />;
  if (!carrito) return <Cargando />;

  return (
    <section className="contenedor bloque">
      <Link className="volver" to={`/restaurantes/${id}`}>← Volver a la carta de {resto.nombre}</Link>
      <h1 className="titulo-pagina">Tu pedido</h1>
      {carrito.lineas.length === 0 ? (
        <p className="vacio">Tu pedido está vacío. <Link to={`/restaurantes/${id}`}>Ver la carta</Link></p>
      ) : (
        <>
          <table className="tabla-pedido">
            <thead><tr><th>Producto</th><th>Cantidad</th><th className="num">Precio</th><th className="num">Subtotal</th></tr></thead>
            <tbody>
              {carrito.lineas.map((l) => (
                <tr key={l.itemId}>
                  <td>{l.nombre}</td>
                  <td>
                    <span className="cantidad">
                      <button type="button" className="cantidad__btn" aria-label={`Uno menos de ${l.nombre}`} disabled={ocupado} onClick={() => cambiar(l.itemId, l.cantidad - 1)}>−</button>
                      <span className="cantidad__valor">{l.cantidad}</span>
                      <button type="button" className="cantidad__btn" aria-label={`Uno más de ${l.nombre}`} disabled={ocupado || l.cantidad >= carrito.limites.maxPorProducto} onClick={() => cambiar(l.itemId, l.cantidad + 1)}>+</button>
                    </span>
                  </td>
                  <td className="num">{moneda(l.precio)}</td>
                  <td className="num">{moneda(l.subtotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th colSpan={3}>Total</th><th className="num">{moneda(carrito.total)}</th></tr></tfoot>
          </table>
          <p>
            <BotonPeligro className="btn--chico" onClick={() => ejecutar(async () => setCarrito((await api('DELETE', `/restaurantes/${id}/carrito`)).datos))}>
              Vaciar pedido
            </BotonPeligro>
          </p>

          <form className="tarjeta confirmar" autoComplete="off" onSubmit={(e) => {
            e.preventDefault();
            const d = datosDe(e.currentTarget);
            ejecutar(async () => {
              const r = await api('POST', `/restaurantes/${id}/pedidos`, { ...(d.mesa && { mesa: d.mesa }), ...(d.nota && { nota: d.nota }) });
              navegar(`/pedidos/${encodeURIComponent(r.datos.codigo)}`);
            });
          }}>
            <h2 className="titulo-tarjeta">Confirmar pedido</h2>
            <div className="confirmar__campos">
              <label>Mesa <small className="ayuda">(opcional)</small>
                <input type="text" name="mesa" maxLength={10} pattern="[A-Za-z0-9_\-]{1,10}" placeholder="Ej: 12" />
              </label>
              <label>Nota para la cocina <small className="ayuda">(opcional)</small>
                <textarea name="nota" rows={2} maxLength={300} placeholder="Ej: sin cebolla, bebida bien helada" />
              </label>
            </div>
            <p className="confirmar__total">Total a pagar: <strong>{moneda(carrito.total)}</strong></p>
            <button type="submit" className="btn" disabled={ocupado}>Enviar pedido a la cocina</button>
            <p className="nota">
              Te daremos un código para seguir tu pedido en tiempo real.{' '}
              {!usuario && <><Link to={`/ingresar?volver=/restaurantes/${id}/carrito`}>Inicia sesión</Link> para guardarlo en tu historial.</>}
            </p>
          </form>
        </>
      )}
    </section>
  );
}
