'use strict';

// =====================================================
// NEXALVO INDUSTRIAL
// CHAT EMPRESARIAL - TAWK.TO
//
// Widget oficial de Nexalvo.
// No publica telefonos personales.
// =====================================================

(() => {
  const WIDGET_URL =
    'https://embed.tawk.to/' +
    '6afc8e9ddbbf063c91a6ff44/' +
    '1k7l8q5pu';

  window.Tawk_API = window.Tawk_API || {};
  window.Tawk_LoadStart = new Date();

  if (document.getElementById('nexalvo-tawk')) {
    return;
  }

  const script = document.createElement('script');

  script.id = 'nexalvo-tawk';
  script.src = WIDGET_URL;
  script.async = true;
  script.charset = 'UTF-8';
  script.crossOrigin = 'anonymous';

  script.onerror = () => {
    console.error(
      'No se pudo cargar el chat de Nexalvo. ' +
      'Revisa la conexión y la política CSP.'
    );
  };

  document.head.appendChild(script);
})();
