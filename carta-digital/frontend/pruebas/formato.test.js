import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatoComentario } from '../src/formato.js';

const pintar = (texto) => renderToStaticMarkup(createElement('p', null, formatoComentario(texto)));

test('formatoComentario: **texto** en negrita y saltos de línea', () => {
  assert.equal(pintar('Muy **rico** el lomo\nVolveremos'), '<p>Muy <strong>rico</strong> el lomo<br/>Volveremos</p>');
});

// Regresión del defecto del commit 8e3aca9 (XSS almacenado en comentarios).
test('formatoComentario: el HTML del usuario se muestra como texto (anti XSS)', () => {
  const ataques = [
    '<img src=x onerror=alert(1)>',
    '<script>alert(document.cookie)</script>',
    '**<a href="javascript:alert(1)">premio</a>**',
    '<form action="https://evil.example"><input name=clave></form>',
  ];
  for (const ataque of ataques) {
    const html = pintar(ataque);
    assert.doesNotMatch(html, /<(img|script|a|form|input)\b/i, html);
    assert.match(html, /&lt;/, html);
  }
  assert.equal(pintar('**<b>x</b>**'), '<p><strong>&lt;b&gt;x&lt;/b&gt;</strong></p>');
});
