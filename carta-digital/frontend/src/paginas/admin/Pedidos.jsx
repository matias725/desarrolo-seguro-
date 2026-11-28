import { useState } from 'react';
import { Boton, BotonPeligro, Chip, Paginador } from '../../componentes/Comunes.jsx';
import { api } from '../../api.js';
import { useAvisos } from '../../contexto.jsx';
import { ESTADOS, fecha, moneda } from '../../utilidades.js';
import { ErrorPanel, Filtros, opcionesRestaurantes, qs, useDatos, useRestaurantes } from './comun.jsx';

const TRANSICIONES = { pendiente: ['preparando', 'cancelado'], preparando: ['listo', 'cancelado'], listo: ['entregado'], entregado: [], cancelado: [] };
const TEXTO = { preparando: 'Preparar', listo: 'Listo', entregado: 'Entregado', cancelado: 'Cancelar' };

function Fila({ p, recargar }) {
  const avisar = useAvisos();
  const [detalle, setDetalle] = useState(null);
  const avanzar = async (sig) => {
    try {
      await api('PATCH', `/admin/pedidos/${p.id}/estado`, { estado: sig });
      avisar(`Pedido ${p.codigo}: ${ESTADOS[sig]}`);
      recargar();
    } catch (e) { avisar(e.message, true); }
  };
  return (
    <>
      <tr>
        <td><a className="codigo" href={`/pedidos/${p.codigo}`} target="_blank" rel="noopener noreferrer">{p.codigo}</a></td>
        <td>{p.restaurante}</td>
        <td>{p.usuario || 'Sin cuenta'}</td>
        <td>{p.mesa || '—'}</td>
        <td className="num">{p.productos}</td>
        <td className="num">{moneda(p.total)}</td>
        <td>{fecha(p.creado)}</td>
        <td><Chip tipo={p.estado}>{ESTADOS[p.estado]}</Chip></td>
        <td>
          <div className="acciones">
            <Boton onClick={async () => setDetalle(detalle ? null : (await api('GET', `/admin/pedidos/${p.id}`)).datos)}>{detalle ? 'Ocultar' : 'Ver'}</Boton>
            {TRANSICIONES[p.estado].map((sig) => sig === 'cancelado'
              ? <BotonPeligro key={sig} onClick={() => avanzar(sig)}>{TEXTO[sig]}</BotonPeligro>
              : <Boton key={sig} className="btn btn--mini" onClick={() => avanzar(sig)}>{TEXTO[sig]}</Boton>)}
          </div>
        </td>
      </tr>
      {detalle && (
        <tr className="detalle-pedido">
          <td colSpan={9}>
            <ul>{detalle.items.map((i) => <li key={i.nombre}>{i.cantidad} × {i.nombre} — {moneda(i.subtotal)}</li>)}</ul>
            {detalle.nota && <p><strong>Nota: </strong>{detalle.nota}</p>}
            <p className="fila__meta">Última actualización: {fecha(detalle.actualizado || detalle.creado)}</p>
          </td>
        </tr>
      )}
    </>
  );
}

export default function Pedidos() {
  const restaurantes = useRestaurantes();
  const [f, setF] = useState({ estado: 'pendiente', restaurante: '', desde: '', hasta: '', pagina: 1 });
  const [r, recargar, error] = useDatos(`/admin/pedidos${qs({ ...f, porPagina: 20 })}`, 20000);
  return (
    <>
      <Filtros valores={f} alCambiar={setF} campos={[
        { nombre: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: [['', 'Todos'], ...Object.entries(ESTADOS)] },
        { nombre: 'restaurante', etiqueta: 'Restaurante', tipo: 'select', opciones: opcionesRestaurantes(restaurantes) },
        { nombre: 'desde', etiqueta: 'Desde', tipo: 'date' },
        { nombre: 'hasta', etiqueta: 'Hasta', tipo: 'date' },
      ]} />
      <p className="nota">La lista se actualiza sola cada 20 segundos.</p>
      <ErrorPanel error={error} />
      {!r ? <p className="vacio">Cargando…</p> : r.datos.length === 0 ? <p className="vacio">No hay pedidos con esos filtros.</p> : (
        <div className="tabla-scroll">
          <table className="tabla">
            <thead><tr><th>Código</th><th>Restaurante</th><th>Cliente</th><th>Mesa</th><th className="num">Prod.</th><th className="num">Total</th><th>Hora</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{r.datos.map((p) => <Fila key={p.id} p={p} recargar={recargar} />)}</tbody>
          </table>
        </div>
      )}
      {r && <Paginador pag={r.paginacion} ir={(pagina) => setF({ ...f, pagina })} />}
    </>
  );
}
