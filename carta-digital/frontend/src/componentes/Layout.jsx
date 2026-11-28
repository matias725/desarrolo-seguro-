import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAvisos, useSesion } from '../contexto.jsx';

export default function Layout({ children }) {
  const { usuario, salir } = useSesion();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const clase = ({ isActive }) => `menu__link ${isActive ? 'menu__link--activo' : ''}`;

  async function cerrarSesion() {
    await salir();
    avisar('Sesión cerrada');
    navegar('/');
  }

  return (
    <>
      <header className="barra">
        <div className="contenedor barra__fila">
          <Link className="marca" to="/">
            <img src="/img/logo.png" alt="" width="36" height="36" />
            <span>Carta Digital</span>
          </Link>
          {usuario ? (
            <nav className="menu" aria-label="Tu cuenta">
              <span className="sesion__hola">Hola, <strong>{usuario.nombre}</strong></span>
              <NavLink className={clase} to="/mis-pedidos">Mis pedidos</NavLink>
              <NavLink className={clase} to="/cuenta">Mi cuenta</NavLink>
              {usuario.rol === 'admin' && <NavLink className={({ isActive }) => `${clase({ isActive })} menu__link--admin`} to="/admin">Admin</NavLink>}
              <button type="button" className="btn btn--fantasma btn--chico" onClick={cerrarSesion}>Cerrar sesión</button>
            </nav>
          ) : usuario === null ? (
            <nav className="menu">
              <Link className="menu__link" to="/registro">Crear cuenta</Link>
              <Link className="btn btn--fantasma" to="/ingresar">Iniciar sesión</Link>
            </nav>
          ) : null}
        </div>
      </header>
      <main>{children}</main>
      <footer className="pie">
        <div className="contenedor">
          <p>Carta Digital · Proyecto de Programación Segura · INACAP · Interfaz en React</p>
        </div>
      </footer>
    </>
  );
}
