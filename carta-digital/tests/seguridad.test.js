// Pruebas automáticas de funcionalidad y seguridad.
// Repiten contra la app nueva los ataques que funcionaban en el PHP original.
// Desde la versión React la interfaz usa solo la API /api/v1, así que los
// ataques se lanzan contra esa API (es la que la interfaz realmente llama).
//
// Requieren una BD de desarrollo/QA con los datos de ejemplo cargados (.env).
// Para las pruebas con login, crea un usuario de prueba y define:
//   TEST_EMAIL=...  TEST_PASSWORD=...  npm test
const { test, describe, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const { TEST_EMAIL, TEST_PASSWORD } = process.env;
const conLogin = { skip: !TEST_EMAIL || !TEST_PASSWORD ? 'define TEST_EMAIL y TEST_PASSWORD' : false };
const JSON_ = 'application/json';

// Agente con sesión y token CSRF, igual que la interfaz React (GET /auth/csrf).
async function nuevoAgente() {
  const agente = request.agent(app);
  const res = await agente.get('/api/v1/auth/csrf').set('Accept', JSON_);
  const sid = /carta\.sid=([^;]+)/.exec((res.headers['set-cookie'] || []).join(';'))?.[1];
  return { agente, csrf: res.body.datos.csrfToken, sid };
}

async function iniciarSesion(agente, csrf) {
  return agente.post('/api/v1/auth/login').set('X-CSRF-Token', csrf).set('Accept', JSON_).send({ email: TEST_EMAIL, password: TEST_PASSWORD });
}

after(() => pool.end());

describe('Carta', () => {
  test('muestra la carta del restaurante', async () => {
    const r = await request(app).get('/api/v1/restaurantes/1');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.datos.nombre, 'Afríca Restobar');
    const carta = await request(app).get('/api/v1/restaurantes/1/carta');
    assert.match(JSON.stringify(carta.body.datos), /Lomo a lo Pobre/);
  });

  test('no muestra ítems eliminados', async () => {
    const carta = await request(app).get('/api/v1/restaurantes/1/carta');
    assert.doesNotMatch(JSON.stringify(carta.body.datos), /Porotos Granados/);
  });

  test('healthcheck responde', async () => {
    const res = await request(app).get('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.estado, 'ok');
  });
});

describe('Inyección SQL (VUL: index.php?id=)', () => {
  for (const payload of ['1 OR 1=1', "1'--", '1 UNION SELECT 1,2,3', '-1', '99999999999']) {
    test(`id malicioso "${payload}" -> 4xx sin errores de SQL`, async () => {
      const res = await request(app).get(`/api/v1/restaurantes/${encodeURIComponent(payload)}`);
      assert.ok([400, 404].includes(res.status), `status ${res.status}`);
      assert.doesNotMatch(res.text, /syntax|postgres|sql|stack/i);
    });
  }

  test('la URL antigua index.php?id= solo acepta números', async () => {
    assert.strictEqual((await request(app).get('/index.php?id=3')).headers.location, '/restaurantes/3');
    assert.strictEqual((await request(app).get(`/index.php?id=${encodeURIComponent('1 OR 1=1')}`)).headers.location, '/');
  });

  test('itemId malicioso en el carrito -> 400', async () => {
    const { agente, csrf } = await nuevoAgente();
    const res = await agente.post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', csrf).send({ itemId: '1 OR 1=1' });
    assert.strictEqual(res.status, 400);
  });
});

describe('CSRF', () => {
  test('POST sin token es rechazado', async () => {
    const { agente } = await nuevoAgente();
    const res = await agente.post('/api/v1/restaurantes/1/carrito').send({ itemId: 5 });
    assert.strictEqual(res.status, 403);
  });

  test('POST con token falso es rechazado', async () => {
    const { agente } = await nuevoAgente();
    const res = await agente.post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', 'a'.repeat(64)).send({ itemId: 5 });
    assert.strictEqual(res.status, 403);
  });

  test('sin token en la sesión, ningún valor sirve (ni "undefined")', async () => {
    const res = await request(app).post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', 'undefined').send({ itemId: 5 });
    assert.strictEqual(res.status, 403);
  });
});

describe('Carrito', () => {
  test('agrega un producto y el precio viene de la BD', async () => {
    const { agente, csrf } = await nuevoAgente();
    const add = await agente.post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', csrf).send({ itemId: 5 });
    assert.strictEqual(add.status, 200);
    assert.strictEqual(add.body.datos.cantidad, 1);
    assert.strictEqual(add.body.datos.total, 12500); // precio real de la base
    const conPrecio = await agente.post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', csrf).send({ itemId: 5, precio: 1 });
    assert.strictEqual(conPrecio.status, 400, 'no se acepta un precio enviado por el cliente');
  });

  test('no permite agregar un producto de otro restaurante', async () => {
    const { agente, csrf } = await nuevoAgente();
    const res = await agente.post('/api/v1/restaurantes/2/carrito').set('X-CSRF-Token', csrf).send({ itemId: 5 });
    assert.strictEqual(res.status, 400);
  });

  test('vaciar el carrito no cierra la sesión del usuario', async () => {
    const { agente, csrf } = await nuevoAgente();
    await agente.post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', csrf).send({ itemId: 5 });
    await agente.delete('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', csrf);
    const res = await agente.post('/api/v1/restaurantes/1/carrito').set('X-CSRF-Token', csrf).send({ itemId: 5 });
    assert.strictEqual(res.status, 200); // el token CSRF sigue siendo válido: la sesión sigue viva
    assert.strictEqual(res.body.datos.cantidad, 1);
  });
});

describe('Control de acceso', () => {
  test('comentar sin sesión -> 401', async () => {
    const { agente, csrf } = await nuevoAgente();
    const res = await agente.post('/api/v1/restaurantes/1/comentarios').set('X-CSRF-Token', csrf).send({ comentario: 'hola' });
    assert.strictEqual(res.status, 401);
  });

  test('logout por GET no existe (evita CSRF por enlace)', async () => {
    const res = await request(app).get('/api/v1/auth/logout').set('Accept', JSON_);
    assert.strictEqual(res.status, 404);
  });
});

describe('Login', () => {
  test('credenciales incorrectas -> mensaje genérico', async () => {
    const { agente, csrf } = await nuevoAgente();
    const res = await agente.post('/api/v1/auth/login').set('X-CSRF-Token', csrf).send({ email: `noexiste${Date.now()}@x.cl`, password: "' OR '1'='1" });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error, 'Correo o contraseña incorrectos');
    assert.strictEqual((await agente.get('/api/v1/auth/yo')).status, 401);
  });

  test('login correcto cambia el id de sesión (anti fijación)', conLogin, async () => {
    const { agente, csrf, sid: antes } = await nuevoAgente();
    assert.ok(antes);
    const res = await iniciarSesion(agente, csrf);
    assert.strictEqual(res.status, 200);
    const nueva = /carta\.sid=([^;]+)/.exec(res.headers['set-cookie'].join(';'))[1];
    assert.notStrictEqual(nueva, antes);
  });
});

describe('XSS almacenado en comentarios', () => {
  test('el comentario se guarda como texto y la interfaz no permite HTML inline', conLogin, async () => {
    const { agente, csrf } = await nuevoAgente();
    const login = await iniciarSesion(agente, csrf);
    const token = login.body.datos.csrfToken;

    const payload = `<script>alert('xss-${Date.now()}')</script>`;
    const res = await agente.post('/api/v1/restaurantes/1/comentarios').set('X-CSRF-Token', token).send({ comentario: payload });
    assert.strictEqual(res.status, 201);
    // La API devuelve JSON (no HTML) y React lo pinta como texto. Además la CSP
    // prohíbe scripts inline, así que aunque llegara al DOM no se ejecutaría.
    const lista = await request(app).get('/api/v1/restaurantes/1/comentarios?porPagina=50');
    assert.match(lista.headers['content-type'], /application\/json/);
    assert.ok(lista.body.datos.some((c) => c.comentario === payload));
    const csp = (await request(app).get('/restaurantes/1').set('Accept', 'text/html')).headers['content-security-policy'];
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.match(csp, /script-src-attr 'none'/);
  });
});

describe('Cabeceras de seguridad', () => {
  test('CSP, anti-clickjacking, nosniff y cookie HttpOnly', async () => {
    const res = await request(app).get('/restaurantes/1').set('Accept', 'text/html');
    assert.match(res.headers['content-security-policy'], /script-src 'self'/);
    assert.match(res.headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(res.headers['x-powered-by'], undefined);
    const cookie = (await request(app).get('/api/v1/auth/csrf')).headers['set-cookie'].join(';');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
  });

  test('visitar la página no crea sesiones en la base', async () => {
    const res = await request(app).get('/restaurantes/1').set('Accept', 'text/html');
    assert.strictEqual(res.headers['set-cookie'], undefined);
  });

  test('errores sin stack trace', async () => {
    const res = await request(app).get('/api/v1/no-existe');
    assert.strictEqual(res.status, 404);
    assert.doesNotMatch(res.text, /at \w+ \(|node_modules/);
  });
});

describe('Fuerza bruta', () => {
  test('bloquea el login tras 5 intentos fallidos', async () => {
    const { agente, csrf } = await nuevoAgente();
    let ultimo;
    for (let i = 0; i < 7; i++) {
      ultimo = await agente.post('/api/v1/auth/login').set('X-CSRF-Token', csrf).send({ email: `ataque${i}-${Date.now()}@x.cl`, password: `intento${i}` });
    }
    assert.strictEqual(ultimo.status, 429);
  });
});
