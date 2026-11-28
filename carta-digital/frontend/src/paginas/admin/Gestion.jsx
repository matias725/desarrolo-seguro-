import { useState } from 'react';
import { api } from '../../api.js';
import { useAvisos } from '../../contexto.jsx';
import { Boton, BotonPeligro, Chip, Paginador, Tabla } from '../../componentes/Comunes.jsx';
import { fecha } from '../../utilidades.js';
import { ErrorPanel, Filtros, Kpi, opcionesRestaurantes, qs, useDatos, useRestaurantes } from './comun.jsx';

// Ejecuta una acción de la API, avisa el resultado y recarga la lista.
function useHacer(recargar) {
  const avisar = useAvisos();
  return async (fn, mensaje) => {
    try {
      const r = await fn();
      if (mensaje) avisar(typeof mensaje === 'function' ? mensaje(r) : mensaje);
      recargar();
    } catch (e) {
      avisar(e.message, true);
    }
  };
}

export function Comentarios() {
  const restaurantes = useRestaurantes();
  const [f, setF] = useState({ restaurante: '', oculto: '', pagina: 1 });
  const [r, recargar, error] = useDatos(`/admin/comentarios${qs({ ...f, porPagina: 20 })}`);
  const hacer = useHacer(recargar);
  return (
    <>
      <Filtros valores={f} alCambiar={setF} campos={[
        { nombre: 'restaurante', etiqueta: 'Restaurante', tipo: 'select', opciones: opcionesRestaurantes(restaurantes) },
        { nombre: 'oculto', etiqueta: 'Mostrar', tipo: 'select', opciones: [['', 'Todos'], ['false', 'Visibles'], ['true', 'Ocultos']] },
      ]} />
      <ErrorPanel error={error} />
      {!r ? <p className="vacio">Cargando…</p> : r.datos.length === 0 ? <p className="vacio">No hay comentarios.</p> : (
        <ul className="comentarios">
          {r.datos.map((c) => (
            <li className="comentario" key={c.id}>
              <div className="comentario__cabecera">
                <span><strong>{c.usuario}</strong> ({c.email}) en {c.restaurante} {c.oculto && <Chip tipo="cancelado">Oculto</Chip>}</span>
                <time dateTime={c.creado}>{fecha(c.creado)}</time>
              </div>
              <p>{c.comentario}</p>
              <div className="acciones espacio-arriba-chico">
                <Boton onClick={() => hacer(() => api('PATCH', `/admin/comentarios/${c.id}`, { oculto: !c.oculto }), c.oculto ? 'Comentario visible' : 'Comentario oculto')}>{c.oculto ? 'Mostrar' : 'Ocultar'}</Boton>
                <BotonPeligro onClick={() => hacer(() => api('DELETE', `/admin/comentarios/${c.id}`), 'Comentario eliminado')}>Eliminar</BotonPeligro>
              </div>
            </li>
          ))}
        </ul>
      )}
      {r && <Paginador pag={r.paginacion} ir={(pagina) => setF({ ...f, pagina })} />}
    </>
  );
}

export function Usuarios() {
  const [f, setF] = useState({ q: '', rol: '', pagina: 1 });
  const [r, recargar, error] = useDatos(`/admin/usuarios${qs({ ...f, porPagina: 20 })}`);
  const hacer = useHacer(recargar);
  return (
    <>
      <Filtros valores={f} alCambiar={setF} campos={[
        { nombre: 'q', etiqueta: 'Buscar (nombre o correo)', placeholder: 'ej: maria' },
        { nombre: 'rol', etiqueta: 'Rol', tipo: 'select', opciones: [['', 'Todos'], ['cliente', 'Clientes'], ['admin', 'Administradores']] },
      ]} />
      <ErrorPanel error={error} />
      {!r ? <p className="vacio">Cargando…</p> : (
        <Tabla filas={r.datos} columnas={[
          { titulo: 'Usuario', valor: (u) => <><strong>{u.nombre}</strong><div className="fila__meta">{u.email}</div></> },
          { titulo: 'Rol', valor: (u) => <Chip tipo={u.rol === 'admin' ? 'media' : 'gris'}>{u.rol === 'admin' ? 'Admin' : 'Cliente'}</Chip> },
          { titulo: 'Estado', valor: (u) => <>
            {u.activo ? <Chip tipo="ok">Activo</Chip> : <Chip tipo="cancelado">Desactivado</Chip>}
            {u.totp_activo && <Chip tipo="ok">2FA</Chip>}
            {u.bloqueadoHasta && <Chip tipo="alta">Bloqueado hasta {fecha(u.bloqueadoHasta)}</Chip>}
          </> },
          { titulo: 'Último ingreso', valor: (u) => fecha(u.ultimo_login) },
          { titulo: 'Acciones', valor: (u) => (
            <div className="acciones">
              {u.bloqueadoHasta && <Boton onClick={() => hacer(() => api('POST', `/admin/usuarios/${u.id}/desbloquear`), 'Cuenta desbloqueada')}>Desbloquear</Boton>}
              <Boton onClick={() => hacer(() => api('PATCH', `/admin/usuarios/${u.id}`, { rol: u.rol === 'admin' ? 'cliente' : 'admin' }), 'Rol actualizado')}>{u.rol === 'admin' ? 'Quitar admin' : 'Hacer admin'}</Boton>
              {u.activo
                ? <BotonPeligro onClick={() => hacer(() => api('PATCH', `/admin/usuarios/${u.id}`, { activo: false }), 'Cuenta desactivada y sesiones cerradas')}>Desactivar</BotonPeligro>
                : <Boton onClick={() => hacer(() => api('PATCH', `/admin/usuarios/${u.id}`, { activo: true }), 'Cuenta activada')}>Activar</Boton>}
              <BotonPeligro onClick={() => hacer(() => api('POST', `/admin/usuarios/${u.id}/cerrar-sesiones`), (x) => `Se cerraron ${x.datos.sesionesCerradas} sesión(es)`)}>Cerrar sesiones</BotonPeligro>
              {u.totp_activo && <BotonPeligro onClick={() => hacer(() => api('POST', `/admin/usuarios/${u.id}/2fa/reiniciar`), '2FA reiniciado: deberá configurarlo de nuevo')}>Reiniciar 2FA</BotonPeligro>}
            </div>
          ) },
        ]} />
      )}
      {r && <Paginador pag={r.paginacion} ir={(pagina) => setF({ ...f, pagina })} />}
    </>
  );
}

const TIPOS_ALERTA = {
  cuenta_bloqueada: 'Cuenta bloqueada por intentos fallidos',
  ataque_multiples_cuentas: 'Una IP probando muchas cuentas',
  fuerza_bruta_masiva: 'Muchos logins fallidos en poco tiempo',
  login_ip_nueva: 'Ingreso desde una IP nueva',
  login_ips_multiples: 'Ingresos desde varias IPs',
  '2fa_fallido_repetido': 'Códigos 2FA incorrectos repetidos',
};

export function Alertas() {
  const [f, setF] = useState({ revisada: 'false', severidad: '', pagina: 1 });
  const [r, recargar, error] = useDatos(`/admin/alertas${qs({ ...f, porPagina: 20 })}`);
  const hacer = useHacer(recargar);
  const p = r?.pendientes || {};
  return (
    <>
      <div className="kpis">
        <Kpi valor={p.alta || 0} etiqueta="Pendientes de severidad alta" />
        <Kpi valor={p.media || 0} etiqueta="Pendientes de severidad media" />
        <Kpi valor={p.baja || 0} etiqueta="Pendientes de severidad baja" />
      </div>
      <Filtros valores={f} alCambiar={setF} campos={[
        { nombre: 'revisada', etiqueta: 'Mostrar', tipo: 'select', opciones: [['false', 'Pendientes'], ['true', 'Revisadas'], ['', 'Todas']] },
        { nombre: 'severidad', etiqueta: 'Severidad', tipo: 'select', opciones: [['', 'Todas'], ['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']] },
      ]} />
      <ErrorPanel error={error} />
      {!r ? <p className="vacio">Cargando…</p> : (
        <Tabla filas={r.datos} columnas={[
          { titulo: 'Cuándo', valor: (a) => fecha(a.creado) },
          { titulo: 'Alerta', valor: (a) => <><strong>{TIPOS_ALERTA[a.tipo] || a.tipo}</strong> <Chip tipo={a.severidad}>{a.severidad}</Chip></> },
          { titulo: 'Cuenta / IP', valor: (a) => <>{a.usuario ? `${a.usuario} (${a.email})` : '—'}<div className="fila__meta">IP {a.ip || '—'}</div></> },
          { titulo: 'Detalle', valor: (a) => <div className="detalle-json">{a.detalle ? JSON.stringify(a.detalle) : ''}</div> },
          { titulo: 'Revisión', valor: (a) => a.revisada
            ? <><div className="fila__meta">Revisada por {a.revisada_por_nombre || '—'}</div><Boton onClick={() => hacer(() => api('PATCH', `/admin/alertas/${a.id}`, { revisada: false }))}>Reabrir</Boton></>
            : <Boton className="btn btn--mini" onClick={() => hacer(() => api('PATCH', `/admin/alertas/${a.id}`, { revisada: true }), 'Alerta revisada')}>Marcar revisada</Boton> },
        ]} />
      )}
      {r && <Paginador pag={r.paginacion} ir={(pagina) => setF({ ...f, pagina })} />}
    </>
  );
}

export function Auditoria() {
  const [f, setF] = useState({ accion: '', usuario: '', entidad: '', pagina: 1 });
  const [r, , error] = useDatos(`/admin/auditoria${qs({ ...f, porPagina: 30 })}`);
  return (
    <>
      <p className="nota">Registro inalterable de acciones: la aplicación solo puede agregar filas, nunca modificarlas ni borrarlas.</p>
      <Filtros valores={f} alCambiar={setF} campos={[
        { nombre: 'accion', etiqueta: 'Acción', placeholder: 'ej: login_fallido' },
        { nombre: 'entidad', etiqueta: 'Entidad', placeholder: 'ej: pedidos' },
        { nombre: 'usuario', etiqueta: 'Id de usuario', tipo: 'number', min: 1 },
      ]} />
      <ErrorPanel error={error} />
      {!r ? <p className="vacio">Cargando…</p> : (
        <Tabla filas={r.datos} columnas={[
          { titulo: 'Cuándo', valor: (a) => fecha(a.creado) },
          { titulo: 'Usuario', valor: (a) => (a.usuario ? `${a.usuario} (#${a.usuario_id})` : '—') },
          { titulo: 'Acción', valor: (a) => <code>{a.accion}</code> },
          { titulo: 'Entidad', valor: (a) => (a.entidad ? `${a.entidad}${a.entidad_id ? ` #${a.entidad_id}` : ''}` : '—') },
          { titulo: 'IP', valor: (a) => a.ip || '—' },
          { titulo: 'Detalle', valor: (a) => <div className="detalle-json">{a.detalle ? JSON.stringify(a.detalle) : ''}</div> },
        ]} />
      )}
      {r && <Paginador pag={r.paginacion} ir={(pagina) => setF({ ...f, pagina })} />}
    </>
  );
}
