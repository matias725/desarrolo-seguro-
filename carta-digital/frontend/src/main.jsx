import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ProveedorAvisos, ProveedorSesion } from './contexto.jsx';
import App from './App.jsx';
import './estilos.css';

// Con JavaScript activo: muestra las pestañas de la carta (estilos.css).
document.documentElement.classList.add('con-js');

createRoot(document.getElementById('raiz')).render(
  <StrictMode>
    <BrowserRouter>
      <ProveedorAvisos>
        <ProveedorSesion>
          <App />
        </ProveedorSesion>
      </ProveedorAvisos>
    </BrowserRouter>
  </StrictMode>
);
