import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './componentes/Layout.jsx';
import { Cargando } from './componentes/Comunes.jsx';
import { useSesion } from './contexto.jsx';
import Inicio from './paginas/Inicio.jsx';
import Restaurante from './paginas/Restaurante.jsx';
import Carrito from './paginas/Carrito.jsx';
import Pedido from './paginas/Pedido.jsx';
import MisPedidos from './paginas/MisPedidos.jsx';
import Ingresar from './paginas/Ingresar.jsx';
import Registro from './paginas/Registro.jsx';
import Recuperar from './paginas/Recuperar.jsx';
import Cuenta from './paginas/Cuenta.jsx';
import NoEncontrada from './paginas/NoEncontrada.jsx';

// El panel de admin se descarga solo si alguien entra a /admin.
const Admin = lazy(() => import('./paginas/admin/Admin.jsx'));

// Páginas que requieren sesión: si no la hay, a /ingresar y luego de vuelta.
// (La protección real está en la API: esto es solo navegación.)
function Privada({ children }) {
  const { usuario } = useSesion();
  const loc = useLocation();
  if (usuario === undefined) return <Cargando />;
  if (!usuario) return <Navigate to={`/ingresar?volver=${encodeURIComponent(loc.pathname)}`} replace />;
  return children;
}

const TITULOS = { '/': 'Carta Digital', '/ingresar': 'Iniciar sesión', '/registro': 'Crear una cuenta', '/recuperar': 'Recuperar contraseña', '/cuenta': 'Mi cuenta', '/mis-pedidos': 'Mis pedidos', '/admin': 'Panel de administración' };

export default function App() {
  const loc = useLocation();
  useEffect(() => {
    if (TITULOS[loc.pathname]) document.title = TITULOS[loc.pathname];
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  return (
    <Layout>
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/restaurantes/:id" element={<Restaurante />} />
          <Route path="/restaurantes/:id/carrito" element={<Carrito />} />
          <Route path="/pedidos/:codigo" element={<Pedido />} />
          <Route path="/ingresar" element={<Ingresar />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/mis-pedidos" element={<Privada><MisPedidos /></Privada>} />
          <Route path="/cuenta" element={<Privada><Cuenta /></Privada>} />
          <Route path="/admin" element={<Privada><Admin /></Privada>} />
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
