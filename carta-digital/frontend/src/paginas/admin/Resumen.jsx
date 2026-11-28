import { useState } from 'react';
import { Chip, Tabla } from '../../componentes/Comunes.jsx';
import { ESTADOS, moneda } from '../../utilidades.js';
import { ErrorPanel, Filtros, Kpi, qs, useDatos } from './comun.jsx';

export default function Resumen() {
  const [f, setF] = useState({ desde: '', hasta: '' });
  const [r, , error] = useDatos(`/admin/estadisticas${qs({ desde: f.desde, hasta: f.hasta })}`);
  if (error) return <ErrorPanel error={error} />;
  if (!r) return <p className="vacio">Cargando…</p>;
  const e = r.datos;
  const max = Math.max(1, ...e.platosMasPedidos.map((p) => p.unidades));
  const porEstado = Object.fromEntries(e.porEstado.map((x) => [x.estado, x.pedidos]));
  return (
    <>
      <Filtros campos={[{ nombre: 'desde', etiqueta: 'Desde', tipo: 'date' }, { nombre: 'hasta', etiqueta: 'Hasta', tipo: 'date' }]} valores={f} alCambiar={setF} />
      <div className="kpis">
        <Kpi valor={moneda(e.resumen.ventas)} etiqueta="Ventas (sin cancelados)" />
        <Kpi valor={e.resumen.pedidos} etiqueta="Pedidos" />
        <Kpi valor={moneda(e.resumen.ticketPromedio)} etiqueta="Ticket promedio" />
        <Kpi valor={porEstado.pendiente || 0} etiqueta="Pendientes por atender" />
      </div>
      <div className="grilla-admin">
        <article className="tarjeta">
          <h2 className="titulo-tarjeta">Pedidos por estado</h2>
          {e.porEstado.length ? <p>{e.porEstado.map((x) => <Chip key={x.estado} tipo={x.estado}>{ESTADOS[x.estado]}: {x.pedidos}</Chip>)}</p> : <p className="vacio">Aún no hay pedidos.</p>}
        </article>
        <article className="tarjeta">
          <h2 className="titulo-tarjeta">Platos más pedidos</h2>
          <Tabla clave="nombre" filas={e.platosMasPedidos} columnas={[
            { titulo: 'Plato', valor: (p) => <>{p.nombre}<div className="fila__meta">{p.restaurante}</div></> },
            { titulo: 'Unid.', num: true, valor: (p) => p.unidades },
            { titulo: '', valor: (p) => <div className="barra-mini" style={{ width: `${Math.round((p.unidades / max) * 100)}px` }} /> },
          ]} />
        </article>
        <article className="tarjeta">
          <h2 className="titulo-tarjeta">Ventas por restaurante</h2>
          <Tabla clave="nombre" filas={e.porRestaurante} columnas={[
            { titulo: 'Restaurante', valor: (x) => x.nombre },
            { titulo: 'Pedidos', num: true, valor: (x) => x.pedidos },
            { titulo: 'Ventas', num: true, valor: (x) => moneda(x.ventas) },
          ]} />
        </article>
        <article className="tarjeta">
          <h2 className="titulo-tarjeta">Últimos días</h2>
          <Tabla clave="dia" filas={e.porDia.slice(0, 10)} columnas={[
            { titulo: 'Día', valor: (d) => d.dia },
            { titulo: 'Pedidos', num: true, valor: (d) => d.pedidos },
            { titulo: 'Ventas', num: true, valor: (d) => moneda(d.ventas) },
          ]} />
        </article>
      </div>
    </>
  );
}
