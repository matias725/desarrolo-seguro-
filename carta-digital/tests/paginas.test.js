// Interfaz React (SPA) servida por Express.
// La interfaz es solo presentación: el CONTROL DE ACCESO se hace siempre en la
// API (/api/v1). Aquí se prueba que:
//  - Express entrega la SPA para las rutas de la interfaz y JSON para la API,
//  - el HTML compilado no trae scripts inline (la CSP los bloquearía),
//  - los datos que la interfaz necesita para decidir (pedido propio, admin
//    con 2FA) vienen del servidor y no se pueden falsificar desde el navegador.
// Requiere la interfaz compilada: cd frontend && npm ci && npm run build
process.env.TRUST_PROXY = '1';
process.env.LIMITE_LOGIN_15MIN = '1000';
process.env.LIMITE_REGISTRO_HORA = '1000';
process.env.LIMITE_RECUPERACION_HORA = '1000';
process.env.LIMITE_PEDIDOS_HORA = '1000';
process.env.LIMITE_API_5MIN = '100000';

const { test, describe, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/config/db');
const { buzon } = require('../src/services/correoService');
const { cliente, nuevoUsuario, nuevoAdmin, esperarCorreos } = require('./ayudantes');

after(() => pool.end());

let ipN = 10;
const ipNueva = () => `198.51.100.${ipN++}`;
const html = (url) => request(app).get(url).set('Accept', 'text/html');
const DIST = path.join(__dirname, '..', 'frontend', 'dist');

async function itemDisponible(c) {
  const r = await c.get('/api/v1/restaurantes/1/platos?porPagina=1');
  assert.strictEqual(r.status, 200);
  return r.body.datos[0].id;
}

describe('SPA servida por Express', () => {
  test('las rutas de la interfaz devuelven la SPA (index.html)', async () => {
    for (const ruta of ['/', '/restaurantes/1', '/restaurantes/1/carrito', '/pedidos/K7P2QX9M', '/ingresar', '/registro', '/recuperar', '/cuenta', '/mis-pedidos', '/admin']) {
      const r = await html(ruta);
      assert.strictEqual(r.status, 200, ruta);
      assert.match(r.headers['content-type'], /text\/html/);
      assert.match(r.text, /<div id="raiz">/, ruta);
      assert.strictEqual(r.headers['cache-control'], 'no-cache');
      assert.strictEqual(r.headers['set-cookie'], undefined, `${ruta}: entregar la SPA no crea sesiones`);
    }
  });

  test('la API nunca devuelve la SPA: rutas desconocidas -> 404 JSON sin stack', async () => {
    for (const ruta of ['/api/v1/no-existe', '/api/otra']) {
      const r = await html(ruta);
      assert.strictEqual(r.status, 404, ruta);
      assert.match(r.headers['content-type'], /application\/json/);
      assert.strictEqual(r.body.ok, false);
      assert.doesNotMatch(r.text, /<div id="raiz">|at \w+ \(/);
    }
  });

  test('peticiones que no aceptan HTML no reciben la SPA', async () => {
    const r = await request(app).get('/cuenta').set('Accept', 'application/json');
    assert.strictEqual(r.status, 404);
    assert.match(r.headers['content-type'], /application\/json/);
  });

  test('el HTML compilado no tiene scripts ni estilos inline (CSP estricta)', async () => {
    const r = await html('/');
    const scripts = r.text.match(/<script\b[^>]*>/g) || [];
    assert.ok(scripts.length > 0);
    for (const s of scripts) assert.match(s, /\ssrc="\/assets\/[\w-]+\.js"/, s);
    assert.doesNotMatch(r.text, /<script\b[^>]*>[^<]+<\/script>/, 'script inline');
    assert.doesNotMatch(r.text, /\son[a-z]+="/i, 'atributos on*= inline');
    assert.doesNotMatch(r.text, /\sstyle="/i, 'estilos inline');
    const csp = r.headers['content-security-policy'];
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.match(csp, /style-src 'self'(;|$)/);
  });

  test('los recursos compilados se cachean como inmutables y sin source maps', async () => {
    const js = /src="(\/assets\/[\w-]+\.js)"/.exec((await html('/')).text)[1];
    const r = await request(app).get(js);
    assert.strictEqual(r.status, 200);
    assert.match(r.headers['cache-control'], /immutable/);
    assert.ok(!fs.readdirSync(path.join(DIST, 'assets')).some((f) => f.endsWith('.map')), 'no se publican source maps');
    assert.strictEqual((await request(app).get('/assets/no-existe.js')).status, 404);
  });

  test('la URL antigua index.php?id= redirige a la ruta de la SPA', async () => {
    assert.strictEqual((await request(app).get('/index.php?id=3')).headers.location, '/restaurantes/3');
    assert.strictEqual((await request(app).get(`/index.php?id=${encodeURIComponent('1 OR 1=1')}`)).headers.location, '/');
  });
});

describe('Cuenta', () => {
  test('sin sesión, los datos privados no salen de la API', async () => {
    const anonimo = await cliente(ipNueva());
    for (const ruta of ['/api/v1/auth/yo', '/api/v1/mis-pedidos', '/api/v1/auth/sesiones']) {
      assert.strictEqual((await anonimo.get(ruta)).status, 401, ruta);
    }
  });

  test('/auth/yo entrega lo que la interfaz necesita, sin secretos', async () => {
    const c = await cliente(ipNueva());
    const u = await nuevoUsuario(c);
    const r = await c.get('/api/v1/auth/yo');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.datos.email, u.email);
    assert.doesNotMatch(JSON.stringify(r.body), /password|hash|totp_secreto|secreto/i);
  });

  test('el correo de recuperación lleva a /recuperar con el código después de "#"', async () => {
    const c = await cliente(ipNueva());
    const u = await nuevoUsuario(c);
    await c.post('/api/v1/auth/password/olvide', { email: u.email });
    await esperarCorreos();
    const correo = buzon.filter((m) => m.para === u.email && /Recupera/.test(m.asunto)).pop();
    assert.match(correo.texto, /\/recuperar#token=[A-Za-z0-9_-]{43}/);
    assert.doesNotMatch(correo.texto, /\?token=/, 'el token no debe ir en la query (quedaría en logs)');
  });
});

describe('Panel de administración', () => {
  test('un cliente no obtiene datos de admin aunque abra /admin', async () => {
    const c = await cliente(ipNueva());
    await nuevoUsuario(c);
    assert.strictEqual((await c.get('/api/v1/auth/yo')).body.datos.rol, 'cliente');
    for (const ruta of ['/api/v1/admin/estadisticas', '/api/v1/admin/pedidos', '/api/v1/admin/usuarios']) {
      assert.strictEqual((await c.get(ruta)).status, 403, ruta);
    }
  });

  test('admin sin 2FA: la API lo rechaza; con 2FA: entrega los datos', async () => {
    const sin = await cliente(ipNueva());
    await nuevoUsuario(sin, { rol: 'admin', password: 'AdminClave123' });
    assert.strictEqual((await sin.get('/api/v1/admin/estadisticas')).status, 403);

    const con = await cliente(ipNueva());
    await nuevoAdmin(con);
    assert.strictEqual((await con.get('/api/v1/admin/estadisticas')).status, 200);
  });

  test('si le quitan el rol, pierde el acceso al instante (se lee de la BD)', async () => {
    const jefe = await cliente(ipNueva());
    await nuevoAdmin(jefe);
    const otro = await cliente(ipNueva());
    const u = await nuevoAdmin(otro);
    assert.strictEqual((await otro.get('/api/v1/admin/pedidos')).status, 200);
    assert.strictEqual((await jefe.patch(`/api/v1/admin/usuarios/${u.id}`, { rol: 'cliente' })).status, 200);
    assert.strictEqual((await otro.get('/api/v1/admin/pedidos')).status, 403);
    assert.strictEqual((await otro.get('/api/v1/auth/yo')).body.datos.rol, 'cliente');
  });
});

describe('Pedidos', () => {
  test('confirmar, seguir, ver en el historial y cancelar solo el dueño', async () => {
    const c = await cliente(ipNueva());
    await nuevoUsuario(c);
    const itemId = await itemDisponible(c);
    assert.strictEqual((await c.post('/api/v1/restaurantes/1/carrito', { itemId, cantidad: 2 })).status, 200);
    const nota = '<script>alert(1)</script> sin cebolla';
    const r = await c.post('/api/v1/restaurantes/1/pedidos', { mesa: '7', nota });
    assert.strictEqual(r.status, 201);
    const { codigo } = r.body.datos;

    const seguimiento = await c.get(`/api/v1/pedidos/${codigo}`);
    assert.strictEqual(seguimiento.status, 200);
    assert.strictEqual(seguimiento.body.datos.nota, nota, 'la nota llega como texto; React la escapa');
    assert.strictEqual(seguimiento.body.datos.puedeCancelar, true);

    // Otra persona con el código ve el estado, pero no puede cancelarlo.
    const extrano = await cliente(ipNueva());
    const ajena = await extrano.get(`/api/v1/pedidos/${codigo}`);
    assert.strictEqual(ajena.status, 200);
    assert.strictEqual(ajena.body.datos.puedeCancelar, false);
    assert.strictEqual((await extrano.post(`/api/v1/pedidos/${codigo}/cancelar`)).status, 403);

    assert.ok(JSON.stringify((await c.get('/api/v1/mis-pedidos')).body.datos).includes(codigo));
    assert.strictEqual((await c.post(`/api/v1/pedidos/${codigo}/cancelar`)).status, 200);
    assert.strictEqual((await c.get(`/api/v1/pedidos/${codigo}`)).body.datos.puedeCancelar, false);
  });

  test('códigos de pedido inválidos o inexistentes -> 4xx', async () => {
    for (const malo of ['NOEXISTE', "1' OR '1'='1", 'abc']) {
      const r = await request(app).get(`/api/v1/pedidos/${encodeURIComponent(malo)}`);
      assert.ok([400, 404].includes(r.status), `${malo}: ${r.status}`);
      assert.doesNotMatch(r.text, /syntax|postgres|stack/i);
    }
  });
});

describe('Versión publicada', () => {
  test('/health informa versión e instancia y no se guarda en caché', async () => {
    const r = await request(app).get('/health');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers['cache-control'], 'no-store');
    assert.ok(r.body.version, 'falta la versión');
    assert.ok(r.body.instancia, 'falta la instancia');
    assert.doesNotMatch(JSON.stringify(r.body), /password|secret|DB_/i);
  });
});
