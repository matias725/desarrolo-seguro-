import { useState } from 'react';

export const Cargando = () => <p className="vacio contenedor">Cargando…</p>;

export const Chip = ({ tipo = 'gris', children }) => <span className={`chip chip--${tipo}`}>{children}</span>;

export function Boton({ onClick, className = 'btn btn--fantasma btn--mini', children, ...resto }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <button type="button" className={className} disabled={ocupado || resto.disabled} {...resto}
      onClick={async () => { setOcupado(true); try { await onClick(); } catch { /* el error ya se mostró */ } finally { setOcupado(false); } }}>
      {children}
    </button>
  );
}

// Acción destructiva: hay que tocar dos veces (sin window.confirm, que bloquea la página).
export function BotonPeligro({ onClick, children, className = 'btn--mini' }) {
  const [armado, setArmado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  return (
    <button type="button" disabled={ocupado} className={`btn ${armado ? 'btn--peligro' : 'btn--fantasma'} ${className}`}
      onClick={async () => {
        if (!armado) {
          setArmado(true);
          setTimeout(() => setArmado(false), 3500);
          return;
        }
        setOcupado(true);
        try { await onClick(); } catch { /* el error ya se mostró */ } finally { setOcupado(false); setArmado(false); }
      }}>
      {armado ? '¿Seguro? Toca de nuevo' : children}
    </button>
  );
}

export function Paginador({ pag, ir }) {
  if (!pag || !pag.total) return null;
  if (pag.paginas <= 1) return <p className="paginador">{pag.total} resultado(s)</p>;
  return (
    <div className="paginador">
      <button type="button" className="btn btn--fantasma btn--mini" disabled={pag.pagina <= 1} onClick={() => ir(pag.pagina - 1)}>← Anterior</button>
      Página {pag.pagina} de {pag.paginas} · {pag.total} resultado(s)
      <button type="button" className="btn btn--fantasma btn--mini" disabled={pag.pagina >= pag.paginas} onClick={() => ir(pag.pagina + 1)}>Siguiente →</button>
    </div>
  );
}

export function Tabla({ columnas, filas, clave = 'id' }) {
  if (!filas.length) return <p className="vacio">No hay resultados.</p>;
  return (
    <div className="tabla-scroll">
      <table className="tabla">
        <thead><tr>{columnas.map((c) => <th key={c.titulo} className={c.num ? 'num' : undefined}>{c.titulo}</th>)}</tr></thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f[clave]}>{columnas.map((c) => <td key={c.titulo} className={c.num ? 'num' : undefined}>{c.valor(f)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Estrellas({ n }) {
  if (!n) return null;
  return (
    <span className="estrellas" aria-label={`${n} de 5 estrellas`}>
      {'★'.repeat(n)}<span className="estrellas__vacias">{'★'.repeat(5 - n)}</span>
    </span>
  );
}
