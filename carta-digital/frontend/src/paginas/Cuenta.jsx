import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAccion, useAvisos, useSesion } from '../contexto.jsx';
import { Boton, Chip } from '../componentes/Comunes.jsx';
import { datosDe, fecha, navegadorLegible } from '../utilidades.js';

function CambiarPassword({ alCambiar }) {
  const avisar = useAvisos();
  const [ejecutar, ocupado] = useAccion();
  return (
    <article className="tarjeta">
      <h2 className="titulo-tarjeta">Cambiar contraseña</h2>
      <form className="formulario" autoComplete="off" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const d = datosDe(form);
        ejecutar(async () => {
          if (d.passwordNueva !== d.repetir) throw new Error('Las contraseñas no coinciden');
          const r = await api('PATCH', '/auth/yo/password', { passwordActual: d.passwordActual, passwordNueva: d.passwordNueva });
          form.reset();
          avisar(r.datos.sesionesCerradas ? `Contraseña actualizada. Se cerraron ${r.datos.sesionesCerradas} sesión(es) en otros dispositivos.` : 'Contraseña actualizada.');
          alCambiar();
        });
      }}>
        <label>Contraseña actual<input type="password" name="passwordActual" required maxLength={128} autoComplete="current-password" /></label>
        <label>Nueva contraseña
          <input type="password" name="passwordNueva" required minLength={10} maxLength={128} autoComplete="new-password" />
          <small className="ayuda">Mínimo 10 caracteres, con letras y números. Se cerrarán tus sesiones en otros dispositivos.</small>
        </label>
        <label>Repite la nueva contraseña<input type="password" name="repetir" required minLength={10} maxLength={128} autoComplete="new-password" /></label>
        <button type="submit" className="btn" disabled={ocupado}>Guardar contraseña</button>
      </form>
    </article>
  );
}

function CodigosRespaldo({ codigos, alTerminar }) {
  const avisar = useAvisos();
  return (
    <div className="respaldo">
      <h3>Tus códigos de respaldo</h3>
      <p className="nota"><strong>Guárdalos ahora</strong> (cópialos o imprímelos): no se volverán a mostrar. Cada uno sirve una sola vez si pierdes el teléfono.</p>
      <ul className="lista-respaldo">{codigos.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
      <button type="button" className="btn btn--fantasma btn--chico" onClick={async () => {
        try { await navigator.clipboard.writeText(codigos.join('\n')); avisar('Códigos copiados'); } catch { avisar('No se pudo copiar: anótalos a mano', true); }
      }}>Copiar códigos</button>{' '}
      <button type="button" className="btn btn--chico" onClick={alTerminar}>Ya los guardé</button>
    </div>
  );
}

function DosPasos({ usuario, recargar }) {
  const avisar = useAvisos();
  const [ejecutar, ocupado] = useAccion();
  const [config, setConfig] = useState(null); // { qr, secreto }
  const [respaldo, setRespaldo] = useState(null);
  const esAdmin = usuario.rol === 'admin';

  if (respaldo) {
    return (
      <article className="tarjeta" id="dos-pasos">
        <h2 className="titulo-tarjeta">Verificación en dos pasos</h2>
        <CodigosRespaldo codigos={respaldo} alTerminar={() => { setRespaldo(null); recargar(); }} />
      </article>
    );
  }

  return (
    <article className="tarjeta" id="dos-pasos">
      <h2 className="titulo-tarjeta">Verificación en dos pasos</h2>
      {usuario.dosPasos ? (
        <>
          <p className="estado estado--ok">● Activa</p>
          <p className="nota">Cada vez que inicies sesión te pediremos el código de 6 dígitos de tu app.</p>
          <form className="formulario formulario--fila" autoComplete="off" onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const { codigo } = datosDe(form);
            ejecutar(async () => {
              const r = await api('POST', '/auth/2fa/respaldo', { codigo });
              form.reset();
              avisar('Códigos nuevos generados: los anteriores ya no sirven');
              setRespaldo(r.datos.codigosRespaldo);
            });
          }}>
            <label>Código de tu app<input className="input-codigo" type="text" name="codigo" required inputMode="numeric" maxLength={9} placeholder="123456" autoComplete="one-time-code" /></label>
            <button type="submit" className="btn btn--fantasma" disabled={ocupado}>Nuevos códigos de respaldo</button>
          </form>
          {esAdmin ? (
            <p className="nota">Como administrador, la verificación en dos pasos es obligatoria y no se puede desactivar.</p>
          ) : (
            <details className="plegable">
              <summary>Desactivar la verificación en dos pasos</summary>
              <form className="formulario" autoComplete="off" onSubmit={(e) => {
                e.preventDefault();
                const d = datosDe(e.currentTarget);
                ejecutar(async () => {
                  await api('POST', '/auth/2fa/desactivar', { codigo: d.codigo, password: d.password });
                  avisar('Verificación en dos pasos desactivada');
                  recargar();
                });
              }}>
                <label>Contraseña<input type="password" name="password" required maxLength={128} autoComplete="current-password" /></label>
                <label>Código de tu app<input className="input-codigo" type="text" name="codigo" required inputMode="numeric" maxLength={9} placeholder="123456" autoComplete="one-time-code" /></label>
                <button type="submit" className="btn btn--peligro" disabled={ocupado}>Desactivar</button>
              </form>
            </details>
          )}
        </>
      ) : (
        <>
          <p className="estado estado--alerta">● Desactivada</p>
          <p className="nota">
            {esAdmin ? <><strong>Obligatoria para administradores:</strong> actívala para poder usar el panel de admin.</> : 'Protege tu cuenta: aunque alguien sepa tu contraseña, no podrá entrar sin tu teléfono.'}
          </p>
          {!config ? (
            <button type="button" className="btn" disabled={ocupado} onClick={() => ejecutar(async () => setConfig((await api('POST', '/auth/2fa/configurar')).datos))}>
              Activar verificación en dos pasos
            </button>
          ) : (
            <>
              <ol className="pasos">
                <li>Instala Google Authenticator, Microsoft Authenticator o Authy en tu teléfono.</li>
                <li>Escanea este código QR con la app:</li>
              </ol>
              {/* El QR es una imagen data:image/png generada por el servidor */}
              <img className="qr" src={config.qr} alt="Código QR para tu app de autenticación" width="240" height="240" />
              <p className="nota">¿No puedes escanear? Escribe esta clave en la app: <code className="secreto">{config.secreto.replace(/(.{4})/g, '$1 ').trim()}</code></p>
              <form className="formulario" autoComplete="off" onSubmit={(e) => {
                e.preventDefault();
                const d = datosDe(e.currentTarget);
                ejecutar(async () => {
                  const r = await api('POST', '/auth/2fa/activar', { codigo: d.codigo, password: d.password });
                  avisar('¡Verificación en dos pasos activada!');
                  setConfig(null);
                  setRespaldo(r.datos.codigosRespaldo);
                });
              }}>
                <label>Código de 6 dígitos que muestra la app<input className="input-codigo" type="text" name="codigo" required inputMode="numeric" pattern="\d{6}" maxLength={6} placeholder="123456" autoComplete="one-time-code" autoFocus /></label>
                <label>Tu contraseña<input type="password" name="password" required maxLength={128} autoComplete="current-password" /></label>
                <button type="submit" className="btn" disabled={ocupado}>Confirmar y activar</button>
              </form>
            </>
          )}
        </>
      )}
    </article>
  );
}

function Sesiones() {
  const avisar = useAvisos();
  const [lista, setLista] = useState(null);
  const cargar = useCallback(() => api('GET', '/auth/sesiones').then((r) => setLista(r.datos)).catch((e) => avisar(e.message, true)), [avisar]);
  useEffect(() => { cargar(); }, [cargar]);
  return (
    <article className="tarjeta tarjeta--ancha">
      <div className="tarjeta__cabecera">
        <h2 className="titulo-tarjeta">Sesiones abiertas</h2>
        <Boton className="btn btn--fantasma btn--chico" onClick={async () => {
          try {
            const r = await api('POST', '/auth/sesiones/cerrar-todas', { incluirActual: false });
            avisar(r.datos.mensaje);
            cargar();
          } catch (e) { avisar(e.message, true); }
        }}>Cerrar las demás sesiones</Boton>
      </div>
      <p className="nota">Dispositivos donde tu cuenta tiene la sesión iniciada. Si no reconoces alguno, ciérralo y cambia tu contraseña.</p>
      {!lista ? <p className="vacio">Cargando…</p> : (
        <ul className="lista-filas">
          {lista.map((s) => (
            <li className="fila" key={s.id}>
              <div>
                <strong>{navegadorLegible(s.navegador)}</strong>
                {s.actual && <Chip tipo="ok">Esta sesión</Chip>}
                <div className="fila__meta">IP {s.ip || '—'} · inició {fecha(s.inicio)}</div>
              </div>
              {!s.actual && (
                <Boton className="btn btn--fantasma btn--chico" onClick={async () => {
                  try { await api('DELETE', `/auth/sesiones/${s.id}`); avisar('Sesión cerrada'); cargar(); } catch (e) { avisar(e.message, true); }
                }}>Cerrar</Boton>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function Cuenta() {
  const { usuario, recargar } = useSesion();
  const [version, setVersion] = useState(0);
  return (
    <section className="contenedor bloque">
      <h1 className="titulo-pagina">Mi cuenta</h1>
      <div className="grilla-cuenta">
        <article className="tarjeta">
          <h2 className="titulo-tarjeta">Mis datos</h2>
          <dl className="datos">
            <dt>Nombre</dt><dd>{usuario.nombre}</dd>
            <dt>Correo</dt><dd>{usuario.email}</dd>
            <dt>Tipo de cuenta</dt><dd>{usuario.rol === 'admin' ? 'Administrador' : 'Cliente'}</dd>
            <dt>Miembro desde</dt><dd>{fecha(usuario.creado)}</dd>
            <dt>Último ingreso</dt><dd>{fecha(usuario.ultimoLogin)}</dd>
          </dl>
        </article>
        <CambiarPassword alCambiar={() => setVersion((v) => v + 1)} />
        <DosPasos usuario={usuario} recargar={recargar} />
        <Sesiones key={version} />
      </div>
    </section>
  );
}
