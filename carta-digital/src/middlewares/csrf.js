// Protección CSRF con "synchronizer token":
// cada sesión tiene un token aleatorio; todo POST debe devolverlo
// la interfaz React lo obtiene de GET /api/v1/auth/csrf y lo envía en la
// cabecera X-CSRF-Token.
const crypto = require('crypto');

function generarToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

function iguales(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function proteccionCsrf(req, res, next) {
  // El token se crea solo cuando la interfaz lo pide (GET /api/v1/auth/csrf):
  // así visitar la página no crea una sesión en la base para cada visitante.
  const metodosSeguros = ['GET', 'HEAD', 'OPTIONS'];
  if (metodosSeguros.includes(req.method)) return next();

  const enviado = req.get('x-csrf-token') || (req.body && req.body._csrf);
  // Sin token en la sesión se rechaza siempre (evita comparar contra "undefined").
  if (enviado && req.session.csrfToken && iguales(enviado, req.session.csrfToken)) return next();

  const err = new Error('Token CSRF inválido o ausente');
  err.status = 403;
  err.expose = true; // la interfaz usa el mensaje para pedir un token nuevo
  return next(err);
}

module.exports = { proteccionCsrf, generarToken };
