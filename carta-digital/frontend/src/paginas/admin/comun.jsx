import { useEffect, useState } from 'react';
import { api } from '../../api.js';

export const qs = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.set(k, v);
  const s = u.toString();
  return s ? `?${s}` : '';
};

// Barra de filtros: campos = [{ nombre, etiqueta, tipo: 'select'|'text'|'date'|'number', opciones }]
export function Filtros({ campos, valores, alCambiar }) {
  const [borrador, setBorrador] = useState(valores);
  useEffect(() => setBorrador(valores), [valores]);
  return (
    <form className="filtros" onSubmit={(e) => { e.preventDefault(); alCambiar({ ...borrador, pagina: 1 }); }}>
      {campos.map((c) => (
        <label key={c.nombre}>{c.etiqueta}
          {c.tipo === 'select' ? (
            <select value={borrador[c.nombre] ?? ''} onChange={(e) => alCambiar({ ...borrador, [c.nombre]: e.target.value, pagina: 1 })}>
              {c.opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          ) : (
            <input type={c.tipo || 'text'} value={borrador[c.nombre] ?? ''} placeholder={c.placeholder} min={c.min}
              onChange={(e) => setBorrador({ ...borrador, [c.nombre]: e.target.value })} />
          )}
        </label>
      ))}
      <button type="submit" className="btn btn--chico">Filtrar</button>
    </form>
  );
}

export const Kpi = ({ valor, etiqueta }) => (
  <div className="kpi"><span className="kpi__valor">{valor}</span><span className="kpi__etiqueta">{etiqueta}</span></div>
);

// Carga datos de la API cada vez que cambia la URL; devuelve [respuesta, recargar, error].
export function useDatos(url, cadaMs) {
  const [resp, setResp] = useState(null);
  const [error, setError] = useState(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    const cargar = () => api('GET', url).then((r) => vivo && (setResp(r), setError(null))).catch((e) => vivo && setError(e));
    cargar();
    const t = cadaMs ? setInterval(() => !document.hidden && cargar(), cadaMs) : null;
    return () => { vivo = false; if (t) clearInterval(t); };
  }, [url, n, cadaMs]);
  return [resp, () => setN((x) => x + 1), error];
}

let cacheRestaurantes = null;
export function useRestaurantes(forzar = 0) {
  const [lista, setLista] = useState(cacheRestaurantes);
  useEffect(() => {
    api('GET', '/admin/restaurantes?porPagina=100&incluirEliminados=true').then((r) => { cacheRestaurantes = r.datos; setLista(r.datos); }).catch(() => {});
  }, [forzar]);
  return lista || [];
}

export const opcionesRestaurantes = (lista) => [['', 'Todos'], ...lista.filter((r) => !r.eliminado).map((r) => [String(r.id), r.nombre])];

export function ErrorPanel({ error }) {
  if (!error) return null;
  return <p className="aviso-inline aviso-inline--error">{error.message}</p>;
}
