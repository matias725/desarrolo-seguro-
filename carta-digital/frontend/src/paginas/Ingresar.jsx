import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAccion, useAvisos, useSesion } from '../contexto.jsx';
import { datosDe } from '../utilidades.js';

// Solo rutas internas ("/algo"): evita redirecciones abiertas a otros sitios.
export function rutaSegura(v) {
  return typeof v === 'string' && /^\/(?![/\\])[\w\-/]*$/.test(v) ? v : '/';
}

export default function Ingresar() {
  const [params] = useSearchParams();
  const volver = rutaSegura(params.get('volver'));
  const { usuario, recargar } = useSesion();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const [ejecutar, ocupado] = useAccion();
  const [paso2, setPaso2] = useState(false);

  if (usuario) return <Navigate to={volver} replace />;

  async function terminar(r) {
    await recargar();
    avisar(r.datos.aviso || `Bienvenido/a, ${r.datos.usuario.nombre}`);
    navegar(volver, { replace: true });
  }

  return (
    <section className="contenedor bloque">
      <div className="tarjeta tarjeta--angosta">
        {!paso2 ? (
          <>
            <h1 className="titulo-pagina">Iniciar sesión</h1>
            <form className="formulario" autoComplete="on" onSubmit={(e) => {
              e.preventDefault();
              const d = datosDe(e.currentTarget);
              ejecutar(async () => {
                const r = await api('POST', '/auth/login', { email: d.email, password: d.password });
                if (r.datos.requiere2fa) setPaso2(true);
                else await terminar(r);
              });
            }}>
              <label>Correo<input type="email" name="email" required maxLength={255} autoComplete="username" autoFocus /></label>
              <label>Contraseña<input type="password" name="password" required maxLength={128} autoComplete="current-password" /></label>
              <button type="submit" className="btn" disabled={ocupado}>Ingresar</button>
            </form>
            <p className="nota">Si tienes la verificación en dos pasos activa, te pediremos el código de tu app en el siguiente paso.</p>
            <p className="enlaces"><Link to="/recuperar">¿Olvidaste tu contraseña?</Link><Link to="/registro">Crear una cuenta</Link></p>
          </>
        ) : (
          <>
            <h1 className="titulo-pagina">Verificación en dos pasos</h1>
            <p>Abre tu app de autenticación (Google Authenticator, Microsoft Authenticator o Authy) y escribe el código de 6 dígitos de <strong>Carta Digital</strong>.</p>
            <form className="formulario" autoComplete="off" onSubmit={(e) => {
              e.preventDefault();
              const codigo = datosDe(e.currentTarget).codigo.replace(/\s+/g, '');
              ejecutar(async () => {
                try {
                  await terminar(await api('POST', '/auth/2fa/verificar', { codigo }));
                } catch (err) {
                  if (err.status === 400 || /vuelve a iniciar/.test(err.message)) setPaso2(false);
                  throw err;
                }
              });
            }}>
              <label>Código
                <input className="input-codigo" type="text" name="codigo" required inputMode="numeric" autoComplete="one-time-code"
                  pattern="\d{6}|[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}" maxLength={9} placeholder="123456" autoFocus />
              </label>
              <button type="submit" className="btn" disabled={ocupado}>Verificar</button>
            </form>
            <p className="nota">¿Perdiste el teléfono? Escribe uno de tus códigos de respaldo (XXXX-XXXX). El paso vence en 5 minutos.</p>
          </>
        )}
      </div>
    </section>
  );
}
