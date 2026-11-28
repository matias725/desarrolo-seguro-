import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatoComentario } from '../src/formato.js';

test('formatoComentario: **texto** en negrita y saltos de línea', () => {
  const html = formatoComentario('Muy **rico** el lomo\nVolveremos');
  assert.ok(html.includes('<strong>rico</strong>'));
  assert.ok(html.includes('<br>'));
});
