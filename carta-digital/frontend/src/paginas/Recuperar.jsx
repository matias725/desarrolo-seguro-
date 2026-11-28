import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAccion, useAvisos } from '../contexto.jsx';
import { datosDe } from '../utilidades.js';

export default function Recuperar() {
  const avisar = useAvisos();
  const navegar = useNavigate();
  const [ejecutar, ocupado] = useAccion();
  const [paso2, setPaso2] = useState(false);
  const [token, setToken] = useState('');

  useEffect(() => {
    // El enlace del correo trae el código después de "#": no viaja al servidor
    // (no queda en logs ni en Referer). Se quita de la barra de direcciones.
    const m = /token=([A-Za-z0-9_-]{43})/.exec(window.location.hash);
    if (m) {
      setToken(m[1]);
      setPaso2(true);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  return (
    <section className="contenedor bloque">
      <div className="tarjeta tarjeta--angosta">
        <h1 className="titulo-pagina">Recuperar contraseña</h1>
        {!paso2 ? (
          <>
            <p>Escribe el correo de tu cuenta. Te enviaremos un enlace para crear una contraseña nueva (vence en 15 minutos y sirve una sola vez).</p>
            <form className="formulario" onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const { email } = datosDe(form);
              ejecutar(async () => {
                const r = await api('POST', '/auth/password/olvide', { email });
                form.reset();
                avisar(r.datos.mensaje);
                setPaso2(true);
              });
            }}>
              <label>Correo<input type="email" name="email" required maxLength={255} autoComplete="email" autoFocus /></label>
              <button type="submit" className="btn" disabled={ocupado}>Enviar enlace</button>
            </form>
            <p className="enlaces"><button type="button" className="enlace" onClick={() => setPaso2(true)}>Ya tengo el código del correo</button></p>
          </>
        ) : (
          <>
            <p>Crea tu nueva contraseña. Al guardarla se cerrarán todas tus sesiones abiertas.</p>
            <form className="formulario" autoComplete="off" onSubmit={(e) => {
              e.preventDefault();
              const d = datosDe(e.currentTarget);
              ejecutar(async () => {
                if (d.passwordNueva !== d.repetir) throw new Error('Las contraseñas no coinciden');
                const r = await api('POST', '/auth/password/restablecer', { token: d.token, passwordNueva: d.passwordNueva, ...(d.codigo2fa && { codigo2fa: d.codigo2fa }) });
                avisar(r.datos.mensaje);
                navegar('/ingresar');
              });
            }}>
              <label>Código del correo
                <input type="text" name="token" required pattern="[A-Za-z0-9_\-]{43}" maxLength={43} spellCheck="false" value={token} onChange={(e) => setToken(e.target.value.trim())} />
              </label>
              <label>Nueva contraseña
                <input type="password" name="passwordNueva" required minLength={10} maxLength={128} autoComplete="new-password" autoFocus={Boolean(token)} />
                <small className="ayuda">Mínimo 10 caracteres, con letras y números.</small>
              </label>
              <label>Repite la contraseña<input type="password" name="repetir" required minLength={10} maxLength={128} autoComplete="new-password" /></label>
              <label>Código de tu app <small className="ayuda">(solo si tienes verificación en dos pasos)</small>
                <input className="input-codigo" type="text" name="codigo2fa" inputMode="numeric" maxLength={9} placeholder="123456" autoComplete="one-time-code" />
              </label>
              <button type="submit" className="btn" disabled={ocupado}>Guardar contraseña</button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
