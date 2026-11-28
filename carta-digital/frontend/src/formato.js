// Formato simple para comentarios: **texto** en negrita y saltos de línea.
export function formatoComentario(texto) {
  return String(texto ?? '')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}
