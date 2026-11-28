import { createElement } from 'react';

// Formato simple para comentarios: **texto** en negrita y saltos de línea.
// Devuelve elementos de React (no HTML): el texto del usuario se inserta como
// texto y React lo escapa, así un comentario con <img onerror=...> o <script>
// se muestra literal y no se interpreta (corrige el XSS del commit 8e3aca9).
export function formatoComentario(texto) {
  return String(texto ?? '')
    .split('\n')
    .flatMap((linea, i) => {
      // split con grupo: las posiciones impares son lo que iba entre **...**
      const partes = linea
        .split(/\*\*(.+?)\*\*/g)
        .map((parte, j) => (j % 2 ? createElement('strong', { key: `${i}-${j}` }, parte) : parte))
        .filter((parte) => parte !== '');
      return i === 0 ? partes : [createElement('br', { key: `br-${i}` }), ...partes];
    });
}
