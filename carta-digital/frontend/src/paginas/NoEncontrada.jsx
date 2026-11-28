import { Link } from 'react-router-dom';

export default function NoEncontrada() {
  return (
    <section className="contenedor bloque">
      <div className="tarjeta tarjeta--angosta">
        <h1 className="titulo-pagina">Página no encontrada</h1>
        <p>La página que buscas no existe o fue movida.</p>
        <Link className="btn" to="/">Volver al inicio</Link>
      </div>
    </section>
  );
}
