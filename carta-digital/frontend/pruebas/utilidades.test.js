// Pruebas de la interfaz React que no necesitan navegador (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rutaSegura, CODIGO_PEDIDO, moneda } from '../src/utilidades.js';

test('rutaSegura: tras el login solo vuelve a rutas internas (sin redirección abierta)', () => {
  for (const ok of ['/', '/cuenta', '/restaurantes/1/carrito', '/pedidos/K7P2QX9M']) assert.equal(rutaSegura(ok), ok);
  for (const malo of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '/a?x=1', '/a#b', '', null, undefined, 42]) {
    assert.equal(rutaSegura(malo), '/', String(malo));
  }
});

test('CODIGO_PEDIDO: solo 8 caracteres del alfabeto de códigos', () => {
  assert.ok(CODIGO_PEDIDO.test('K7P2QX9M'));
  for (const malo of ['k7p2qx9m', 'K7P2QX9', 'K7P2QX9M1', 'K7P2QX0M', '../admin', "1' OR '1'='1"]) assert.ok(!CODIGO_PEDIDO.test(malo), malo);
});

test('moneda: formato CLP y valores no numéricos como $0', () => {
  assert.match(moneda(12500), /12\.500/);
  assert.match(moneda('abc'), /\$\s?0/);
});
