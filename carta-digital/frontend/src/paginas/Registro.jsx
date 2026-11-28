import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAccion, useAvisos, useSesion } from '../contexto.jsx';
import { datosDe } from '../utilidades.js';

export default function Registro() {
  const { usuario, recargar } = useSesion();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const [ejecutar, ocupado] = useAccion();
  if (usuario) return <Navigate to="/cuenta" replace />;

  return (
    <section className="contenedor bloque">
      <div className="tarjeta tarjeta--angosta">
        <h1 className="titulo-pagina">Crear una cuenta</h1>
        <p className="nota">Con tu cuenta puedes comentar, ver el historial de tus pedidos y proteger tu acceso con verificación en dos pasos.</p>
        <form className="formulario" autoComplete="on" onSubmit={(e) => {
          e.preventDefault();
          const d = datosDe(e.currentTarget);
          ejecutar(async () => {
            if (d.password !== d.repetir) throw new Error('Las contraseñas no coinciden');
            await api('POST', '/auth/registro', { nombre: d.nombre, email: d.email, password: d.password });
            await recargar();
            avisar(`¡Bienvenido/a, ${d.nombre}!`);
            navegar('/');
          });
        }}>
          <label>Nombre<input type="text" name="nombre" required minLength={2} maxLength={100} autoComplete="name" autoFocus /></label>
          <label>Correo<input type="email" name="email" required maxLength={255} autoComplete="email" /></label>
          <label>Contraseña
            <input type="password" name="password" required minLength={10} maxLength={128} autoComplete="new-password" />
            <small className="ayuda">Mínimo 10 caracteres, con letras y números. No uses tu correo.</small>
          </label>
          <label>Repite la contraseña<input type="password" name="repetir" required minLength={10} maxLength={128} autoComplete="new-password" /></label>
          <button type="submit" className="btn" disabled={ocupado}>Crear cuenta</button>
        </form>
        <p className="enlaces"><Link to="/ingresar">Ya tengo cuenta</Link></p>
      </div>
    </section>
  );
}
