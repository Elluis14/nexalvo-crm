'use strict';

// =====================================================
// NEXALVO GROUP
// MODULO 17 - CONTACTO COMERCIAL
//
// Configuracion centralizada de contacto.
// No incluir contraseñas ni claves privadas.
// =====================================================

(() => {

  // =============================================
  // DATOS DE CONTACTO
  // =============================================

  const CONTACTO = {
    whatsapp: '',
    telefono: '',
    correo: ''
  };

  // WhatsApp:
  // Introducir codigo de pais + numero.
  // Ejemplo de formato para Mexico: 52XXXXXXXXXX
  //
  // Telefono:
  // Introducir el numero que deseas mostrar.
  // Puede ser distinto del numero de WhatsApp.
  //
  // Correo:
  // Introducir el correo comercial de Nexalvo.

  // =============================================
  // FUNCIONES AUXILIARES
  // =============================================

  function crearEnlace(url, texto, clase = '') {
    const enlace = document.createElement('a');

    enlace.href = url;
    enlace.textContent = texto;

    if (clase) {
      enlace.className = clase;
    }

    return enlace;
  }

  function agregarEnlace(contenedor, enlace, externo = false) {
    if (!contenedor) return;

    if (externo) {
      enlace.target = '_blank';
      enlace.rel = 'noopener noreferrer';
    }

    contenedor.appendChild(enlace);
  }

  function configurar() {

    const principal = document.getElementById(
      'contactoDirecto'
    );

    const pie = document.getElementById(
      'contactoPie'
    );

    const numeroWhatsApp = String(
      CONTACTO.whatsapp || ''
    ).replace(/\D/g, '');

    const telefono = String(
      CONTACTO.telefono || ''
    ).trim();

    const correo = String(
      CONTACTO.correo || ''
    ).trim();

    // ===========================================
    // WHATSAPP
    // ===========================================

    // Para Nexalvo se espera numero mexicano:
    // 52 + 10 digitos.

    if (/^52\d{10}$/.test(numeroWhatsApp)) {

      const mensaje =
        'Hola, me gustaría solicitar información ' +
        'sobre los cursos de capacitación de ' +
        'Nexalvo Industrial.';

      const url =
        `https://wa.me/${numeroWhatsApp}` +
        `?text=${encodeURIComponent(mensaje)}`;

      agregarEnlace(
        principal,
        crearEnlace(
          url,
          'Contactar por WhatsApp',
          'btn primary'
        ),
        true
      );

      agregarEnlace(
        pie,
        crearEnlace(
          url,
          'WhatsApp empresarial'
        ),
        true
      );
    }

    // ===========================================
    // TELEFONO
    // ===========================================

    const telefonoNumerico = telefono.replace(
      /[^\d+]/g,
      ''
    );

    if (
      telefono &&
      /^\+?\d{10,15}$/.test(telefonoNumerico)
    ) {
      agregarEnlace(
        pie,
        crearEnlace(
          `tel:${telefonoNumerico}`,
          `Teléfono: ${telefono}`
        )
      );
    }

    // ===========================================
    // CORREO EMPRESARIAL
    // ===========================================

    if (
      correo &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
    ) {

      const mailto = `mailto:${correo}`;

      agregarEnlace(
        principal,
        crearEnlace(
          mailto,
          'Enviar correo',
          'btn ghost'
        )
      );

      agregarEnlace(
        pie,
        crearEnlace(
          mailto,
          correo
        )
      );
    }

    // Si no existen datos configurados,
    // no se muestran botones incompletos.

    if (principal && !principal.children.length) {
      principal.hidden = true;
    }

    if (pie && !pie.children.length) {
      pie.hidden = true;
    }
  }

  document.addEventListener(
    'DOMContentLoaded',
    configurar
  );

})();
