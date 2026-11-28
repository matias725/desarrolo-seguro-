import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { useSesion } from '../../contexto.jsx';
import NoEncontrada from '../NoEncontrada.jsx';
import Resumen from './Resumen.jsx';
import Pedidos from './Pedidos.jsx';
import Catalogo from './Catalogo.jsx';
import { Comentarios, Usuarios, Alertas, Auditoria } from './Gestion.jsx';

const PESTANAS = [
  ['resumen', 'Resumen'], ['pedidos', 'Pedidos'], ['catalogo', 'Restaurantes y carta'], ['comentarios', 'Comentarios'],
  ['usuarios', 'Usuarios'], ['alertas', 'Alertas'], ['auditoria', 'Auditoría'],
];
const VISTAS = { resumen: Resumen, pedidos: Pedidos, catalogo: Catalogo, comentarios: Comentarios, usuarios: Usuarios, alertas: Alertas, auditoria: Auditoria };

function useContadores() {
  const [c, setC] = useState({});
  useEffect(() => {
    const cargar = () => Promise.all([api('GET', '/admin/pedidos?estado=pendiente&porPagina=1'), api('GET', '/admin/alertas?revisada=false&porPagina=1')])
      .then(([p, a]) => setC({ pedidos: p.paginacion.total, alertas: a.paginacion.total })).catch(() => {});
    cargar();
    const t = setInterval(() => !document.hidden && cargar(), 30000);
    return () => clearInterval(t);
  }, []);
  return c;
}

export default function Admin() {
  const { usuario, salir } = useSesion();
  const loc = useLocation();
  const navegar = useNavigate();
  const actual = VISTAS[loc.hash.slice(1)] ? loc.hash.slice(1) : 'resumen';

  // La API vuelve a comprobar rol y 2FA en cada petición; esto solo decide qué mostrar.
  if (usuario.rol !== 'admin') return <NoEncontrada />;
  if (!usuario.dosPasos || !usuario.sesionCon2fa) {
    return (
      <section className="contenedor bloque">
        <h1 className="titulo-pagina">Panel de administración</h1>
        <div className="tarjeta tarjeta--angosta">
          {!usuario.dosPasos ? (
            <>
              <p className="aviso-inline aviso-inline--alerta">Para usar el panel, los administradores deben activar la verificación en dos pasos.</p>
              <p>Es obligatoria porque una cuenta de administrador puede cambiar precios, ver pedidos y gestionar usuarios: con 2FA, aunque alguien robe tu contraseña no podrá entrar sin tu teléfono.</p>
              <button type="button" className="btn" onClick={() => navegar('/cuenta')}>Activarla ahora</button>
            </>
          ) : (
            <>
              <p className="aviso-inline aviso-inline--alerta">Esta sesión se inició sin el código de verificación.</p>
              <p>Cierra sesión y vuelve a entrar: después de tu contraseña te pediremos el código de 6 dígitos de tu app.</p>
              <button type="button" className="btn" onClick={async () => { await salir(); navegar('/ingresar?volver=/admin'); }}>Cerrar sesión y volver a entrar</button>
            </>
          )}
        </div>
      </section>
    );
  }

  return <Panel actual={actual} navegar={navegar} />;
}

// Solo se monta cuando el usuario puede usar el panel (no dispara peticiones antes).
function Panel({ actual, navegar }) {
  const contadores = useContadores();
  const Vista = VISTAS[actual];
  return (
    <section className="contenedor bloque">
      <h1 className="titulo-pagina">Panel de administración</h1>
      <div className="admin-tabs" role="tablist">
        {PESTANAS.map(([id, nombre]) => (
          <button key={id} type="button" role="tab" className="admin-tab" aria-selected={id === actual} onClick={() => navegar(`/admin#${id}`, { replace: true })}>
            {nombre}
            {id === 'pedidos' && contadores.pedidos > 0 && <span className="chip">{contadores.pedidos}</span>}
            {id === 'alertas' && contadores.alertas > 0 && <span className="chip chip--alta">{contadores.alertas}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-live="polite"><Vista /></div>
    </section>
  );
}
