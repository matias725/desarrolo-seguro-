import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAvisos } from '../../contexto.jsx';
import { Boton, BotonPeligro, Chip } from '../../componentes/Comunes.jsx';
import { moneda } from '../../utilidades.js';
import { useRestaurantes } from './comun.jsx';

const CAMPOS = {
  restaurante: [
    { n: 'nombre', t: 'Nombre', req: true, max: 200 }, { n: 'rut', t: 'RUT (ej: 76543210-K)', req: true, max: 10 },
    { n: 'fono', t: 'Teléfono', req: true, max: 45 }, { n: 'email', t: 'Correo', tipo: 'email', max: 100 },
    { n: 'direccion.calle', t: 'Calle', req: true, max: 100 }, { n: 'direccion.numero', t: 'Número', req: true, max: 15 },
    { n: 'direccion.comuna', t: 'Comuna', req: true, max: 100 }, { n: 'direccion.region', t: 'Región', max: 100 },
    { n: 'foto', t: 'Logo (nombre de archivo)', max: 100 },
  ],
  carta: [{ n: 'nombre', t: 'Nombre de la carta', req: true, max: 45 }, { n: 'orden', t: 'Orden', tipo: 'number' }, { n: 'visible', t: 'Visible', tipo: 'check', def: true }],
  categoria: [{ n: 'nombre', t: 'Nombre de la categoría', req: true, max: 100 }, { n: 'orden', t: 'Orden', tipo: 'number' }, { n: 'visible', t: 'Visible', tipo: 'check', def: true }],
  item: [
    { n: 'nombre', t: 'Nombre', req: true, max: 100 }, { n: 'precio', t: 'Precio (CLP)', tipo: 'number', req: true },
    { n: 'descripcion', t: 'Descripción', tipo: 'textarea', max: 300 }, { n: 'observaciones', t: 'Observaciones', max: 300 },
    { n: 'tiempo', t: 'Tiempo de preparación', max: 100 }, { n: 'puntuacion', t: 'Estrellas (0 a 5)', tipo: 'number', def: 0, maxN: 5 },
    { n: 'orden', t: 'Orden', tipo: 'number' }, { n: 'foto', t: 'Foto (nombre de archivo)', max: 100 },
    { n: 'visible', t: 'Visible en la carta', tipo: 'check', def: true }, { n: 'destacado', t: 'Destacado', tipo: 'check', def: false },
  ],
};

const leer = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
function fijar(obj, ruta, valor) {
  const p = ruta.split('.');
  let o = obj;
  p.slice(0, -1).forEach((k) => { o = o[k] = o[k] || {}; });
  o[p[p.length - 1]] = valor;
}

// Formulario de creación/edición: en edición solo envía lo que cambió.
function Editor({ campos, actual, enviar, cancelar }) {
  const avisar = useAvisos();
  const [ocupado, setOcupado] = useState(false);
  const modo = actual ? 'editar' : 'crear';
  return (
    <form className="editor" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const cuerpo = {};
      for (const c of campos) {
        const el = form.elements[c.n];
        let v;
        if (c.tipo === 'check') v = el.checked;
        else {
          const texto = el.value.trim();
          if (texto === '') {
            if (modo === 'crear' || c.req) continue;
            v = c.n === 'puntuacion' ? 0 : null;
          } else v = c.tipo === 'number' ? Number(texto) : texto;
        }
        if (modo === 'editar' && v === (leer(actual, c.n) ?? null)) continue;
        fijar(cuerpo, c.n, v);
      }
      if (modo === 'editar' && !Object.keys(cuerpo).length) return avisar('No hay cambios');
      setOcupado(true);
      try { await enviar(cuerpo); } catch { /* el error ya se mostró */ } finally { setOcupado(false); }
    }}>
      <div className="editor__fila">
        {campos.filter((c) => c.tipo !== 'check').map((c) => {
          const def = actual ? leer(actual, c.n) ?? '' : c.def ?? '';
          return (
            <label key={c.n}>{c.t}
              {c.tipo === 'textarea'
                ? <textarea name={c.n} rows={2} maxLength={c.max} defaultValue={def} />
                : <input name={c.n} type={c.tipo || 'text'} maxLength={c.max} required={c.req && modo === 'crear'} min={c.tipo === 'number' ? 0 : undefined} max={c.maxN} defaultValue={def} />}
            </label>
          );
        })}
      </div>
      <div className="acciones">
        {campos.filter((c) => c.tipo === 'check').map((c) => (
          <label key={c.n} className="check"><input type="checkbox" name={c.n} defaultChecked={actual ? Boolean(leer(actual, c.n)) : c.def} />{c.t}</label>
        ))}
      </div>
      <div className="acciones">
        <button type="submit" className="btn btn--chico" disabled={ocupado}>{modo === 'crear' ? 'Crear' : 'Guardar cambios'}</button>
        <button type="button" className="btn btn--fantasma btn--chico" onClick={cancelar}>Cancelar</button>
      </div>
    </form>
  );
}

function Item({ i, accion, editando, setEditando }) {
  const clave = `item-${i.id}`;
  return (
    <li className={`item-admin ${i.visible ? '' : 'item-admin--oculto'}`}>
      <div>
        <strong>{i.nombre}</strong> <span className="precio">{moneda(i.precio)}</span>
        {i.destacado && <Chip tipo="media">★ Destacado</Chip>}
        {!i.visible && <Chip>Oculto</Chip>}
        {i.descripcion && <div className="fila__meta">{i.descripcion}</div>}
      </div>
      <div className="acciones">
        <Boton onClick={() => accion('PATCH', `/admin/items/${i.id}`, { visible: !i.visible })}>{i.visible ? 'Ocultar' : 'Mostrar'}</Boton>
        <Boton onClick={() => accion('PATCH', `/admin/items/${i.id}`, { destacado: !i.destacado })}>{i.destacado ? 'Quitar destacado' : 'Destacar'}</Boton>
        <Boton onClick={() => setEditando(editando === clave ? null : clave)}>Editar</Boton>
        <BotonPeligro onClick={() => accion('DELETE', `/admin/items/${i.id}`, undefined, 'Plato eliminado')}>Eliminar</BotonPeligro>
      </div>
      {editando === clave && (
        <Editor campos={CAMPOS.item} actual={i} cancelar={() => setEditando(null)} enviar={async (c) => { await accion('PATCH', `/admin/items/${i.id}`, c, 'Plato guardado'); setEditando(null); }} />
      )}
    </li>
  );
}

function DetalleRestaurante({ id, alCambiarLista }) {
  const avisar = useAvisos();
  const [r, setR] = useState(null);
  const [editando, setEditando] = useState(null);
  const cargar = useCallback(() => api('GET', `/admin/restaurantes/${id}`).then((x) => setR(x.datos)), [id]);
  useEffect(() => { setR(null); cargar(); }, [cargar]);

  // Muestra el error y lo vuelve a lanzar (el editor se queda abierto si falla).
  const accion = async (metodo, ruta, cuerpo, mensaje) => {
    try {
      await api(metodo, ruta, cuerpo);
    } catch (e) {
      avisar(e.message, true);
      throw e;
    }
    if (mensaje) avisar(mensaje);
    await cargar();
  };
  const ed = (clave, campos, actual, metodo, ruta, mensaje, alTerminar) => editando === clave && (
    <Editor campos={campos} actual={actual} cancelar={() => setEditando(null)}
      enviar={async (c) => { await accion(metodo, ruta, c, mensaje); setEditando(null); alTerminar?.(); }} />
  );
  if (!r) return <p className="vacio">Cargando…</p>;

  return (
    <div>
      <article className="tarjeta">
        <div className="tarjeta__cabecera">
          <div>
            <h2 className="titulo-tarjeta">{r.nombre} {r.eliminado && <Chip tipo="cancelado">Eliminado</Chip>}</h2>
            <p className="fila__meta">RUT {r.rut} · {r.direccion.calle} #{r.direccion.numero}, {r.direccion.comuna} · {r.fono}{r.email ? ` · ${r.email}` : ''}</p>
          </div>
          <div className="acciones">
            {r.eliminado ? (
              <Boton className="btn btn--mini" onClick={async () => { await accion('POST', `/admin/restaurantes/${id}/restaurar`, undefined, 'Restaurante restaurado'); alCambiarLista(); }}>Restaurar</Boton>
            ) : (
              <>
                <a className="btn btn--fantasma btn--mini" href={`/restaurantes/${id}`} target="_blank" rel="noopener noreferrer">Ver carta pública</a>
                <Boton onClick={() => setEditando(editando === 'resto' ? null : 'resto')}>Editar datos</Boton>
                <BotonPeligro onClick={async () => { await accion('DELETE', `/admin/restaurantes/${id}`, undefined, 'Restaurante eliminado (se puede restaurar)'); alCambiarLista(); }}>Eliminar</BotonPeligro>
              </>
            )}
          </div>
        </div>
        {ed('resto', CAMPOS.restaurante, r, 'PATCH', `/admin/restaurantes/${id}`, 'Datos guardados', alCambiarLista)}
      </article>

      <h2 className="titulo-seccion espacio-arriba">Carta</h2>
      {r.cartas.length === 0 && <p className="vacio">Este restaurante no tiene cartas todavía.</p>}
      {r.cartas.map((c) => (
        <section className="arbol-carta" key={c.id}>
          <header>
            <h3>{c.nombre} {!c.visible && <Chip>Oculta</Chip>}</h3>
            <div className="acciones">
              <Boton onClick={() => setEditando(`nueva-cat-${c.id}`)}>+ Categoría</Boton>
              <Boton onClick={() => accion('PATCH', `/admin/cartas/${c.id}`, { visible: !c.visible })}>{c.visible ? 'Ocultar' : 'Mostrar'}</Boton>
              <Boton onClick={() => setEditando(`carta-${c.id}`)}>Editar</Boton>
              <BotonPeligro onClick={() => accion('DELETE', `/admin/cartas/${c.id}`, undefined, 'Carta eliminada')}>Eliminar</BotonPeligro>
            </div>
          </header>
          {ed(`carta-${c.id}`, CAMPOS.carta, c, 'PATCH', `/admin/cartas/${c.id}`, 'Carta guardada')}
          {ed(`nueva-cat-${c.id}`, CAMPOS.categoria, null, 'POST', `/admin/cartas/${c.id}/categorias`, 'Categoría creada')}
          {(c.categorias || []).length === 0 && <p className="vacio-chico">Sin categorías.</p>}
          {(c.categorias || []).map((cat) => (
            <div className="arbol-cat" key={cat.id}>
              <header>
                <h4>{cat.nombre} {!cat.visible && <Chip>Oculta</Chip>}</h4>
                <div className="acciones">
                  <Boton onClick={() => setEditando(`nuevo-item-${cat.id}`)}>+ Plato</Boton>
                  <Boton onClick={() => setEditando(`cat-${cat.id}`)}>Editar</Boton>
                  <BotonPeligro onClick={() => accion('DELETE', `/admin/categorias/${cat.id}`, undefined, 'Categoría eliminada')}>Eliminar</BotonPeligro>
                </div>
              </header>
              {ed(`cat-${cat.id}`, CAMPOS.categoria, cat, 'PATCH', `/admin/categorias/${cat.id}`, 'Categoría guardada')}
              {ed(`nuevo-item-${cat.id}`, CAMPOS.item, null, 'POST', `/admin/categorias/${cat.id}/items`, 'Plato creado')}
              {(cat.items || []).length === 0 ? <p className="vacio-chico">Sin platos.</p> : (
                <ul className="items-admin">
                  {cat.items.map((i) => <Item key={i.id} i={i} accion={accion} editando={editando} setEditando={setEditando} />)}
                </ul>
              )}
            </div>
          ))}
        </section>
      ))}
      {!r.eliminado && (
        <>
          <p><Boton className="btn btn--chico" onClick={() => setEditando('nueva-carta')}>+ Nueva carta</Boton></p>
          {ed('nueva-carta', CAMPOS.carta, null, 'POST', `/admin/restaurantes/${id}/cartas`, 'Carta creada')}
        </>
      )}
    </div>
  );
}

export default function Catalogo() {
  const avisar = useAvisos();
  const [version, setVersion] = useState(0);
  const lista = useRestaurantes(version);
  const [sel, setSel] = useState(null);
  const [creando, setCreando] = useState(false);
  const elegido = sel ?? (lista.find((r) => !r.eliminado) || lista[0])?.id;

  return (
    <div className="catalogo">
      <aside>
        <ul className="lista-restos">
          {lista.map((r) => (
            <li key={r.id}>
              <button type="button" className={r.eliminado ? 'eliminado' : undefined} aria-current={r.id === elegido} onClick={() => setSel(r.id)}>{r.nombre}</button>
            </li>
          ))}
        </ul>
        <p><button type="button" className="btn btn--chico" onClick={() => setCreando(!creando)}>+ Nuevo restaurante</button></p>
        {creando && (
          <Editor campos={CAMPOS.restaurante} actual={null} cancelar={() => setCreando(false)} enviar={async (c) => {
            let r;
            try { r = await api('POST', '/admin/restaurantes', c); } catch (e) { avisar(e.message, true); throw e; }
            avisar(`Restaurante "${r.datos.nombre}" creado`);
            setCreando(false);
            setSel(r.datos.id);
            setVersion((v) => v + 1);
          }} />
        )}
      </aside>
      {elegido ? <DetalleRestaurante key={elegido} id={elegido} alCambiarLista={() => setVersion((v) => v + 1)} /> : <p className="vacio">Elige un restaurante.</p>}
    </div>
  );
}
