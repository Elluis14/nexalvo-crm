'use strict';

// NEXALVO - TARJETAS EXPANDIBLES V1
// Solo modifica presentación y orden visual.
// No cambia datos, formularios ni solicitudes.

(() => {
  function iniciar() {
    const contenedor = document.getElementById('cards');

    if (!contenedor || contenedor.dataset.nxCardsReady) {
      return;
    }

    contenedor.dataset.nxCardsReady = '1';

    function cerrarTarjeta(tarjeta) {
      tarjeta.classList.remove('nx-expanded');

      const boton = tarjeta.querySelector(
        ':scope > .nx-card-head'
      );

      if (boton) {
        boton.setAttribute('aria-expanded', 'false');

        const accion = boton.querySelector(
          '.nx-card-action'
        );

        if (accion) accion.textContent = 'Abrir solicitud';
      }
    }

    function abrirTarjeta(tarjeta) {
      contenedor
        .querySelectorAll('.nx-request-card.nx-expanded')
        .forEach(cerrarTarjeta);

      tarjeta.classList.add('nx-expanded');

      const boton = tarjeta.querySelector(
        ':scope > .nx-card-head'
      );

      if (boton) {
        boton.setAttribute('aria-expanded', 'true');

        const accion = boton.querySelector(
          '.nx-card-action'
        );

        if (accion) accion.textContent = 'Cerrar solicitud';
      }

      // Mover al inicio sin destruir la tarjeta,
      // formularios, eventos ni datos existentes.
      contenedor.prepend(tarjeta);

      tarjeta.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }

    function prepararTarjeta(tarjeta) {
      if (
        tarjeta.dataset.nxCardReady ||
        tarjeta.classList.contains('nx-card-head')
      ) {
        return;
      }

      tarjeta.dataset.nxCardReady = '1';
      tarjeta.classList.add('nx-request-card');

      const tituloOriginal = tarjeta.querySelector(
        'h3, h2, h4'
      );

      const titulo = tituloOriginal
        ? tituloOriginal.textContent.trim()
        : 'Solicitud de capacitación';

      const contenidoOriginal =
        tarjeta.textContent.replace(/\s+/g, ' ').trim();

      const folio = contenidoOriginal.match(
        /Folio\s*#?\s*(\d+)/i
      );

      const encabezado = document.createElement('button');

      encabezado.type = 'button';
      encabezado.className = 'nx-card-head';
      encabezado.setAttribute('aria-expanded', 'false');

      const nombre = document.createElement('span');
      nombre.className = 'nx-card-title';
      nombre.textContent = titulo;

      const descripcion = document.createElement('span');
      descripcion.className = 'nx-card-meta';
      descripcion.textContent = folio
        ? `Folio #${folio[1]} · Selecciona para ver detalles`
        : 'Selecciona para ver información y cotizaciones';

      const accion = document.createElement('span');
      accion.className = 'nx-card-action';
      accion.textContent = 'Abrir solicitud';

      encabezado.append(
        nombre,
        descripcion,
        accion
      );

      encabezado.addEventListener('click', () => {
        if (tarjeta.classList.contains('nx-expanded')) {
          cerrarTarjeta(tarjeta);
        } else {
          abrirTarjeta(tarjeta);
        }
      });

      tarjeta.prepend(encabezado);
      cerrarTarjeta(tarjeta);
    }

    function prepararTodas() {
      Array.from(contenedor.children).forEach(elemento => {
        if (elemento instanceof HTMLElement) {
          prepararTarjeta(elemento);
        }
      });
    }

    // Soporta que admin.js actualice la lista.
    const observador = new MutationObserver(() => {
      prepararTodas();
    });

    observador.observe(contenedor, {
      childList: true
    });

    prepararTodas();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
