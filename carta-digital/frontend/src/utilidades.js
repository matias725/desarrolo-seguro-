const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
const fmtFecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

export const moneda = (v) => clp.format(Number(v) || 0);
export const fecha = (v) => (v ? fmtFecha.format(new Date(v)) : '—');

export const ESTADOS = {
  pendiente: 'Pendiente',
  preparando: 'En preparación',
  listo: 'Listo para retirar',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

export const CODIGO_PEDIDO = /^[A-Z2-9]{8}$/;

// Solo rutas internas ("/algo"): evita redirecciones abiertas a otros sitios
// después del login (?volver=//sitio-malo.com).
export function rutaSegura(v) {
  return typeof v === 'string' && /^\/(?![/\\])[\w\-/]*$/.test(v) ? v : '/';
}

// Lee un formulario como objeto, sin campos vacíos. Las contraseñas no se recortan.
export function datosDe(form) {
  const datos = {};
  new FormData(form).forEach((v, k) => {
    if (typeof v === 'string' && v.trim() !== '') datos[k] = /password/i.test(k) ? v : v.trim();
  });
  return datos;
}

export function navegadorLegible(ua) {
  if (!ua) return 'Navegador desconocido';
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : /curl|node|axios|python/i.test(ua) ? 'Programa / API' : 'Otro';
  const so = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return so ? `${nav} en ${so}` : nav;
}
