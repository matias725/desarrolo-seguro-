import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAccion, useAvisos, useSesion } from '../contexto.jsx';
import { Cargando, Estrellas } from '../componentes/Comunes.jsx';
import { fecha, moneda } from '../utilidades.js';
import { formatoComentario } from '../formato.js';
import NoEncontrada from './NoEncontrada.jsx';

function Plato({ item, grande, onAgregar }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <article className={`plato ${grande ? 'plato--destacado' : ''}`}>
      <img className="plato__foto" src={item.imagen} alt={item.nombre} loading="lazy" width={grande ? 320 : 96} height={grande ? 200 : 96} />
      <div className="plato__cuerpo">
        <div className="plato__titulo">
          <h4>{item.nombre}</h4>
          <span className="precio">{moneda(item.precio)}</span>
        </div>
        {item.descripcion && <p className="plato__desc">{item.descripcion}</p>}
        {item.observaciones && <p className="plato__obs">{item.observaciones}</p>}
        <div className="plato__pie">
          <span className="plato__meta">
            <Estrellas n={item.puntuacion} />
            {item.tiempo && <span className="tiempo">⏱ {item.tiempo}</span>}
          </span>
          <button type="button" className="btn btn--chico" disabled={ocupado}
            onClick={async () => { setOcupado(true); try { await onAgregar(item); } finally { setOcupado(false); } }}>
            Agregar
          </button>
        </div>
      </div>
    </article>
  );
}

function Comentarios({ restauranteId }) {
  const { usuario } = useSesion();
  const avisar = useAvisos();
  const [ejecutar, ocupado] = useAccion();
  const [lista, setLista] = useState(null);
  const cargar = useCallback(() => api('GET', `/restaurantes/${restauranteId}/comentarios?porPagina=30`).then((r) => setLista(r.datos)), [restauranteId]);
  useEffect(() => { cargar().catch(() => setLista([])); }, [cargar]);

  return (
    <section className="contenedor bloque" id="comentarios">
      <h2 className="titulo-seccion">Comentarios</h2>
      {usuario ? (
        <form className="form-comentario" onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const comentario = new FormData(form).get('comentario').trim();
          ejecutar(async () => {
            await api('POST', `/restaurantes/${restauranteId}/comentarios`, { comentario });
            form.reset();
            avisar('Comentario publicado');
            await cargar();
          });
        }}>
          <label htmlFor="comentario">Comentando como <strong>{usuario.nombre}</strong></label>
          <textarea id="comentario" name="comentario" rows={4} required minLength={2} maxLength={1000} placeholder="¿Qué te pareció?" />
          <p className="nota">Puedes usar **texto** para negrita.</p>
          <button type="submit" className="btn" disabled={ocupado}>Publicar comentario</button>
        </form>
      ) : (
        <p className="nota"><Link to={`/ingresar?volver=/restaurantes/${restauranteId}`}>Inicia sesión</Link> para dejar un comentario.</p>
      )}
      {!lista ? <Cargando /> : lista.length === 0 ? <p className="vacio">Todavía no hay comentarios. ¡Sé el primero!</p> : (
        <ul className="comentarios">
          {lista.map((c) => (
            <li className="comentario" key={c.id}>
              <div className="comentario__cabecera">
                <strong>{c.usuario}</strong>
                <time dateTime={c.creado}>{fecha(c.creado)}</time>
              </div>
              {/* formatoComentario devuelve elementos de React: el texto se escapa (anti XSS) */}
              <p className="comentario__texto">{formatoComentario(c.comentario)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Restaurante() {
  const { id } = useParams();
  const avisar = useAvisos();
  const [datos, setDatos] = useState(null);
  const [noExiste, setNoExiste] = useState(false);
  const [pestana, setPestana] = useState(0);
  const [enCarrito, setEnCarrito] = useState(0);

  useEffect(() => {
    setDatos(null);
    Promise.all([
      api('GET', `/restaurantes/${encodeURIComponent(id)}`),
      api('GET', `/restaurantes/${encodeURIComponent(id)}/carta`),
      api('GET', `/restaurantes/${encodeURIComponent(id)}/destacados`),
      api('GET', `/restaurantes/${encodeURIComponent(id)}/carrito`),
    ]).then(([r, c, d, k]) => {
      setDatos({ resto: r.datos, cartas: c.datos, destacados: d.datos });
      setEnCarrito(k.datos.cantidad);
      document.title = `${r.datos.nombre} · Carta Digital`;
    }).catch((e) => (e.status === 404 || e.status === 400 ? setNoExiste(true) : avisar(e.message, true)));
  }, [id, avisar]);

  async function agregar(item) {
    try {
      const r = await api('POST', `/restaurantes/${id}/carrito`, { itemId: item.id, cantidad: 1 });
      setEnCarrito(r.datos.cantidad);
      avisar(`${item.nombre} agregado a tu pedido`);
    } catch (e) {
      avisar(e.message, true);
    }
  }

  function teclado(e, i) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = datos.cartas.length;
    const sig = (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
    setPestana(sig);
    document.getElementById(`tab-${datos.cartas[sig].id}`)?.focus();
  }

  if (noExiste) return <NoEncontrada />;
  if (!datos) return <Cargando />;
  const { resto, cartas, destacados } = datos;
  const carta = cartas[pestana];

  return (
    <>
      <section className="resto">
        <div className="contenedor resto__fila">
          <img className="resto__logo" src={resto.imagen} alt={`Logo de ${resto.nombre}`} width="112" height="112" />
          <div className="resto__datos">
            <h1>{resto.nombre}</h1>
            <p>📍 {resto.direccion.calle} #{resto.direccion.numero}, {resto.direccion.comuna}</p>
            <p>
              {resto.fono && <span>📞 {resto.fono}</span>}
              {resto.email && <span>✉️ {resto.email}</span>}
            </p>
          </div>
          <Link className="btn btn--carrito" to={`/restaurantes/${resto.id}/carrito`}>
            🛒 Mi pedido <span className="contador">{enCarrito}</span>
          </Link>
        </div>
      </section>

      {destacados.length > 0 && (
        <section className="contenedor bloque">
          <h2 className="titulo-seccion">Destacados</h2>
          <div className="carrusel">
            {destacados.map((item) => <Plato key={item.id} item={item} grande onAgregar={agregar} />)}
          </div>
        </section>
      )}

      <section className="contenedor bloque">
        <h2 className="titulo-seccion">Nuestra carta</h2>
        {cartas.length === 0 ? <p className="vacio">Este restaurante aún no publica su carta.</p> : (
          <>
            <div className="pestanas" role="tablist">
              {cartas.map((c, i) => (
                <button key={c.id} type="button" role="tab" id={`tab-${c.id}`} aria-controls={`panel-${c.id}`}
                  aria-selected={i === pestana} tabIndex={i === pestana ? 0 : -1} className="pestana"
                  onClick={() => setPestana(i)} onKeyDown={(e) => teclado(e, i)}>
                  {c.nombre}
                </button>
              ))}
            </div>
            <div className="panel" role="tabpanel" id={`panel-${carta.id}`} aria-labelledby={`tab-${carta.id}`}>
              {carta.categorias.length === 0 && <p className="vacio">No hay información para mostrar.</p>}
              {carta.categorias.map((cat) => (
                <div key={cat.id}>
                  <h3 className="categoria">{cat.nombre}</h3>
                  {cat.items.length === 0 ? <p className="vacio">Pronto agregaremos productos aquí.</p> : (
                    <div className="lista-platos">
                      {cat.items.map((item) => <Plato key={item.id} item={item} onAgregar={agregar} />)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <Comentarios restauranteId={resto.id} />
    </>
  );
}
