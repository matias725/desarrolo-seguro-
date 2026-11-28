// Cliente de la API /api/v1. Toda la seguridad (validación, permisos, CSRF,
// límites, auditoría) vive en el servidor: aquí solo se arma la petición.
let tokenCsrf = null;

async function obtenerCsrf() {
  if (!tokenCsrf) {
    const r = await fetch('/api/v1/auth/csrf', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    tokenCsrf = (await r.json()).datos.csrfToken;
  }
  return tokenCsrf;
}

export class ErrorApi extends Error {
  constructor(mensaje, status, detalles) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles || [];
  }
}

export async function api(metodo, ruta, cuerpo, { reintentoCsrf = true } = {}) {
  const opciones = { method: metodo, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (metodo !== 'GET') opciones.headers['X-CSRF-Token'] = await obtenerCsrf();
  if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(cuerpo);
  }
  let resp;
  try {
    resp = await fetch(`/api/v1${ruta}`, opciones);
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revisa tu internet.', 0);
  }
  let json = {};
  try { json = await resp.json(); } catch { /* sin cuerpo */ }

  // La sesión cambió (venció o se regeneró): se pide un token nuevo y se reintenta una vez.
  if (resp.status === 403 && /csrf/i.test(json.error || '') && reintentoCsrf && metodo !== 'GET') {
    tokenCsrf = null;
    return api(metodo, ruta, cuerpo, { reintentoCsrf: false });
  }
  if (!resp.ok || !json.ok) {
    const detalle = json.detalles?.[0]?.mensaje;
    throw new ErrorApi(detalle && detalle !== json.error ? `${json.error}: ${detalle}` : json.error || `Error ${resp.status}`, resp.status, json.detalles);
  }
  if (json.datos?.csrfToken) tokenCsrf = json.datos.csrfToken;
  return json;
}

// Tras login/logout el servidor regenera la sesión: el token viejo deja de servir.
export function olvidarCsrf() {
  tokenCsrf = null;
}
