'use strict';

// ==================================================
// NEXALVO CRM
// MÓDULO 12 - VINCULACIÓN DE SOLICITUDES
// ==================================================

(() => {

  let empresasCache = null;

  // ==================================================
  // CONSULTAR EMPRESAS
  // ==================================================

  async function obtenerEmpresas() {

    const response = await fetch(
      '/api/admin/empresas',
      { credentials: 'same-origin' }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || 'No se pudieron consultar las empresas.'
      );
    }

    empresasCache = Array.isArray(data.items)
      ? data.items
      : [];

    return empresasCache;
  }

  // ==================================================
  // GUARDAR VINCULACIÓN
  // ==================================================

  async function guardarVinculacion(solicitudId, empresaId) {

    const sessionResponse = await fetch(
      '/api/admin/me',
      { credentials: 'same-origin' }
    );

    if (!sessionResponse.ok) {
      throw new Error(
        'La sesión expiró. Inicia sesión nuevamente.'
      );
    }

    const session = await sessionResponse.json();

    if (!session.csrf) {
      throw new Error('Token de seguridad no disponible.');
    }

    const response = await fetch(
      `/api/admin/vinculaciones/solicitudes/${solicitudId}/empresa`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': session.csrf
        },
        body: JSON.stringify({
          empresa_id: empresaId
        })
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || `Error HTTP ${response.status}`
      );
    }

    return data;
  }

  // ==================================================
  // CREAR CONTROLES DE VINCULACIÓN
  // ==================================================

  function crearSelector(item) {

    const container = document.createElement('div');
    container.className = 'box';

    const titulo = document.createElement('h3');
    titulo.textContent = '🏢 Vinculación empresarial';

    const label = document.createElement('label');
    label.textContent = 'Empresa vinculada';

    const select = document.createElement('select');
    select.disabled = true;

    const vacia = document.createElement('option');
    vacia.value = '';
    vacia.textContent = 'Sin empresa vinculada';

    select.appendChild(vacia);
    label.appendChild(select);

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Guardar vinculación';
    button.disabled = true;

    const mensaje = document.createElement('p');
    mensaje.setAttribute('role', 'status');

    container.append(
      titulo,
      label,
      button,
      mensaje
    );

    // La empresa que está guardada actualmente.
    let empresaGuardada = item.empresa_id == null
      ? ''
      : String(item.empresa_id);

    async function cargarOpciones() {

      mensaje.textContent = 'Cargando empresas...';

      try {

        const empresas = empresasCache || await obtenerEmpresas();

        select.replaceChildren();

        const opcionVacia = document.createElement('option');
        opcionVacia.value = '';
        opcionVacia.textContent = 'Sin empresa vinculada';

        select.appendChild(opcionVacia);

        for (const empresa of empresas) {

          const option = document.createElement('option');

          option.value = String(empresa.id);
          option.textContent = empresa.nombre_comercial;

          select.appendChild(option);
        }

        select.value = empresaGuardada;

        // Si la empresa todavía no existe en las opciones,
        // evitar sustituirla involuntariamente.
        if (select.value !== empresaGuardada) {
          throw new Error(
            'La empresa vinculada no está disponible.'
          );
        }

        select.disabled = false;
        button.disabled = false;

        mensaje.textContent = '';

      } catch (error) {

        select.disabled = true;
        button.disabled = true;

        mensaje.textContent = `❌ ${error.message}`;

      }
    }

    button.addEventListener('click', async () => {

      button.disabled = true;
      mensaje.textContent = 'Guardando vinculación...';

      try {

        const empresaId = select.value === ''
          ? null
          : Number(select.value);

        await guardarVinculacion(item.id, empresaId);

        empresaGuardada = select.value;
        item.empresa_id = empresaId;

        mensaje.textContent =
          '✅ Vinculación guardada correctamente.';

        // Notificar a otros módulos que los datos cambiaron.
        document.dispatchEvent(
          new CustomEvent('nexalvo:vinculacion:updated', {
            detail: {
              solicitudId: item.id,
              empresaId
            }
          })
        );

      } catch (error) {

        mensaje.textContent = `❌ ${error.message}`;

      } finally {

        button.disabled = false;

      }
    });

    cargarOpciones();

    return container;
  }

  // ==================================================
  // DISPONIBILIDAD PARA ADMIN.JS
  // ==================================================

  window.NexalvoVinculaciones = {
    crearSelector
  };

  // Actualizar empresas después de registrar una nueva
  // o cambiar la información empresarial.
  document.addEventListener(
    'nexalvo:empresas:open',
    () => {
      empresasCache = null;
    }
  );

})();
