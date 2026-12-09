import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAvisos } from '../contexto.jsx';
import { Cargando } from '../componentes/Comunes.jsx';
import { CODIGO_PEDIDO } from '../utilidades.js';

export function SeguirPedido({ className = '' }) {
  const navegar = useNavigate();
  const avisar = useAvisos();
  return (
    <form className={`formulario formulario--fila seguir ${className}`} role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const codigo = new FormData(e.currentTarget).get('codigo').trim().toUpperCase();
        if (!CODIGO_PEDIDO.test(codigo)) return avisar('El código tiene 8 letras y números (ej: K7P2QX9M)', true);
        navegar(`/pedidos/${codigo}`);
      }}>
      <label>¿Ya hiciste un pedido? Síguelo con tu código
        <input type="text" name="codigo" required maxLength={8} pattern="[A-Za-z2-9]{8}" placeholder="K7P2QX9M" className="input-codigo" spellCheck="false" />
      </label>
      <button type="submit" className="btn btn--fantasma">Ver pedido</button>
    </form>
  );
}

export default function Inicio() {
  const [restaurantes, setRestaurantes] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      api('GET', `/restaurantes?porPagina=50${q ? `&q=${encodeURIComponent(q)}` : ''}`)
        .then((r) => setRestaurantes(r.datos))
        .catch((e) => setError(e.message));
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <section className="portada">
        <div className="contenedor">
          <h1>Elige tu restaurante penkaaaaaaaaaaaaaaaaaaaaaa</h1>
          <p>Revisa la carta, arma tu pedido y deja tu comentario.</p>
          <SeguirPedido />
        </div>
      </section>
      <section className="contenedor">
        <div className="filtros">
          <label>Buscar por nombre o comuna
            <input type="search" value={q} maxLength={100} placeholder="ej: La Serena" onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {error && <p className="aviso-inline aviso-inline--error">{error}</p>}
        {!restaurantes ? <Cargando /> : restaurantes.length === 0 ? (
          <p className="vacio">No encontramos restaurantes{q ? ` para "${q}"` : ''}.</p>
        ) : (
          <ul className="grilla-restaurantes">
            {restaurantes.map((r) => (
              <li key={r.id}>
                <Link className="tarjeta-resto" to={`/restaurantes/${r.id}`}>
                  <img src={r.imagen} alt="" width="72" height="72" loading="lazy" />
                  <span><strong>{r.nombre}</strong><small>{r.comuna}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
