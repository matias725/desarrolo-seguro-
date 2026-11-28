import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, olvidarCsrf } from './api.js';

// ---------------- Sesión (quién está conectado)
const SesionCtx = createContext(null);

export function ProveedorSesion({ children }) {
  const [usuario, setUsuario] = useState(undefined); // undefined = cargando, null = sin sesión

  const recargar = useCallback(async () => {
    try {
      setUsuario((await api('GET', '/auth/yo')).datos);
    } catch {
      setUsuario(null);
    }
  }, []);

  useEffect(() => { recargar(); }, [recargar]);

  const salir = useCallback(async () => {
    try { await api('POST', '/auth/logout'); } finally {
      olvidarCsrf();
      setUsuario(null);
    }
  }, []);

  const valor = useMemo(() => ({ usuario, recargar, salir }), [usuario, recargar, salir]);
  return <SesionCtx.Provider value={valor}>{children}</SesionCtx.Provider>;
}

export const useSesion = () => useContext(SesionCtx);

// ---------------- Avisos breves (toast)
const AvisoCtx = createContext(() => {});

export function ProveedorAvisos({ children }) {
  const [aviso, setAviso] = useState(null);
  const temporizador = useRef();
  const avisar = useCallback((texto, error = false) => {
    setAviso({ texto, error });
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setAviso(null), error ? 4500 : 2800);
  }, []);
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      {/* React escapa el texto: nunca se interpreta como HTML */}
      <div className={`toast ${aviso?.error ? 'toast--error' : ''}`} role="status" aria-live="polite" hidden={!aviso}>
        {aviso?.texto}
      </div>
    </AvisoCtx.Provider>
  );
}

export const useAvisos = () => useContext(AvisoCtx);

// Ejecuta una acción mostrando el error si falla; devuelve [ejecutar, ocupado].
export function useAccion() {
  const avisar = useAvisos();
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = useCallback(async (fn) => {
    setOcupado(true);
    try {
      return await fn();
    } catch (err) {
      avisar(err.message, true);
      return undefined;
    } finally {
      setOcupado(false);
    }
  }, [avisar]);
  return [ejecutar, ocupado];
}
