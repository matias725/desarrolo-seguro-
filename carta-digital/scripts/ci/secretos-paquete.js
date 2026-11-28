#!/usr/bin/env node
// Revisa que el paquete React compilado (lo que descarga el navegador) no
// contenga credenciales ni source maps. Bloquea el pipeline si encuentra algo.
//   node scripts/ci/secretos-paquete.js frontend/dist
// 1) Patrones de credenciales conocidas (AWS, claves privadas, Resend, URLs de
//    PostgreSQL con contraseña, nombres de variables secretas del servidor).
// 2) Los VALORES reales de las variables secretas presentes en el entorno de
//    Jenkins (SESSION_SECRET, contraseñas de la BD de pruebas...): si alguno
//    aparece en el paquete, se filtró.
'use strict';
const fs = require('fs');
const path = require('path');

const raiz = process.argv[2] || 'frontend/dist';
if (!fs.existsSync(path.join(raiz, 'index.html'))) {
  console.error(`BLOQUEADO: no existe ${raiz}/index.html (¿se compiló la interfaz?)`);
  process.exit(1);
}

const PATRONES = [
  ['clave de acceso AWS', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['secreto AWS', /aws_secret_access_key|aws_session_token/i],
  ['clave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['clave de Resend', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8,}/],
  ['URL de PostgreSQL con contraseña', /postgres(ql)?:\/\/[^:\s/]+:[^@\s]+@/i],
  ['variable secreta del servidor', /\b(SESSION_SECRET|DB_PASSWORD|DB_ADMIN_PASSWORD|DB_APP_PASSWORD|RESEND_API_KEY|CLAVE_CIFRADO)\b/],
];
const valores = Object.entries(process.env)
  .filter(([k, v]) => /SECRET|PASSWORD|PASS$|TOKEN|API_KEY|CLAVE/i.test(k) && v && v.length >= 8)
  .map(([k, v]) => [k, v]);

const archivos = [];
(function recorrer(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p); else archivos.push(p);
  }
})(raiz);

const hallazgos = [];
for (const archivo of archivos) {
  if (archivo.endsWith('.map')) { hallazgos.push(`${archivo}: source map publicado (expone el código fuente)`); continue; }
  if (!/\.(js|css|html|json|txt|svg)$/.test(archivo)) continue;
  const texto = fs.readFileSync(archivo, 'utf8');
  for (const [nombre, re] of PATRONES) if (re.test(texto)) hallazgos.push(`${archivo}: ${nombre}`);
  for (const [k, v] of valores) if (texto.includes(v)) hallazgos.push(`${archivo}: contiene el valor de ${k}`);
}

console.log(`Paquete React: ${archivos.length} archivo(s) revisados, ${PATRONES.length} patrones y ${valores.length} valores secretos del entorno`);
if (hallazgos.length) {
  for (const h of hallazgos) console.log(`  [BLOQUEA] ${h}`);
  console.error(`BLOQUEADO: ${hallazgos.length} posible(s) secreto(s) en el paquete del navegador`);
  process.exit(1);
}
console.log('OK: sin credenciales ni source maps en el paquete del navegador');
