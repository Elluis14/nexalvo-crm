'use strict';

// ==================================================
// NEXALVO CRM
// MÓDULO 12 - GESTIÓN DE EMPRESAS
// ==================================================

(() => {

  const $ = (selector) => document.querySelector(selector);

  let empresas = [];
  let editingId = null;

  // ==================================================
  // COMUNICACIÓN CON LA API
  // ==================================================

  async function request(url, options = {}) {

    const method = (options.method || 'GET').toUpperCase();

    const headers = {
      ...(options.headers || {})
    };

    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {

      const sessionResponse = await fetch('/api/admin/me', {
        credentials: 'same-origin'
      });

      if (!sessionResponse.ok) {
        throw new Error(
          'La sesión expiró. Inicia sesión nuevamente.'
        );
      }

      const session = await sessionResponse.json();

      if (!session.csrf) {
        throw new Error(
          'No se encontró el token de seguridad.'
        );
      }

      headers['Content-Type'] = 'application/json';
      headers['X-CSRF-Token'] = session.csrf;
    }

    const response = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || `Error HTTP ${response.status}`
      );
    }

    return data;
  }

  // ==================================================
  // MENSAJES
  // ==================================================

  function message(selector, text) {

    const element = $(selector);

    if (element) {
      element.textContent = text;
    }
  }

  // ==================================================
  // DATOS DEL FORMULARIO
  // ==================================================

  function getFormData() {

    return {
      nombre_comercial: $('#empresaNombre').value.trim(),
      razon_social: $('#empresaRazon').value.trim(),
      rfc: $('#empresaRFC').value.trim().toUpperCase(),
      sector: $('#empresaSector').value.trim(),
      telefono: $('#empresaTelefono').value.trim(),
      direccion: $('#empresaDireccion').value.trim(),
      sitio_web: $('#empresaWeb').value.trim(),
      estado: $('#empresaEstado').value,
      observaciones: $('#empresaObservaciones').value.trim()
    };
  }

  // ==================================================
  // LIMPIAR FORMULARIO
  // ==================================================

  function resetForm() {

    editingId = null;

    $('#empresaForm').reset();

    $('#empresaId').value = '';

    $('#empresaEstado').value = 'prospecto';

    $('#empresaFormTitulo').textContent = 'Registrar empresa';

    $('#empresaGuardar').textContent = 'Guardar empresa';

    message('#empresaFormMsg', '');
  }

  // ==================================================
  // GUARDAR EMPRESA
  // ==================================================

  async function saveEmpresa(event) {

    event.preventDefault();

    const data = getFormData();

    if (!data.nombre_comercial) {
      message(
        '#empresaFormMsg',
        'El nombre comercial es obligatorio.'
      );
      return;
    }

    const button = $('#empresaGuardar');

    button.disabled = true;

    message('#empresaFormMsg', 'Guardando empresa...');

    try {

      const url = editingId
        ? `/api/admin/empresas/${editingId}`
        : '/api/admin/empresas';

      const method = editingId ? 'PATCH' : 'POST';

      await request(url, {
        method,
        body: JSON.stringify(data)
      });

      resetForm();

      message(
        '#empresaFormMsg',
        '✅ Empresa guardada correctamente.'
      );

      await loadEmpresas();

    } catch (error) {

      message(
        '#empresaFormMsg',
        `❌ ${error.message}`
      );

    } finally {

      button.disabled = false;

    }
  }

  // ==================================================
  // EDITAR EMPRESA
  // ==================================================

  function editEmpresa(empresa) {

    editingId = empresa.id;

    $('#empresaId').value = empresa.id;

    $('#empresaNombre').value =
      empresa.nombre_comercial || '';

    $('#empresaRazon').value =
      empresa.razon_social || '';

    $('#empresaRFC').value =
      empresa.rfc || '';

    $('#empresaSector').value =
      empresa.sector || '';

    $('#empresaTelefono').value =
      empresa.telefono || '';

    $('#empresaDireccion').value =
      empresa.direccion || '';

    $('#empresaWeb').value =
      empresa.sitio_web || '';

    $('#empresaEstado').value =
      empresa.estado || 'prospecto';

    $('#empresaObservaciones').value =
      empresa.observaciones || '';

    $('#empresaFormTitulo').textContent =
      'Editar empresa';

    $('#empresaGuardar').textContent =
      'Actualizar empresa';

    message('#empresaFormMsg', '');

    $('#empresaForm').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  // ==================================================
  // CREAR ELEMENTOS SEGUROS
  // ==================================================

  function createText(tag, value) {

    const element = document.createElement(tag);

    element.textContent = String(value ?? '');

    return element;
  }

  function createButton(label, onClick) {

    const button = document.createElement('button');

    button.type = 'button';

    button.textContent = label;

    button.addEventListener('click', onClick);

    return button;
  }

  function addDetail(container, label, value) {

    const paragraph = document.createElement('p');

    const strong = createText('strong', `${label}: `);

    const text = document.createTextNode(
      String(value ?? 'No registrado')
    );

    paragraph.append(strong, text);

    container.appendChild(paragraph);
  }

  // ==================================================
  // MOSTRAR DIRECTORIO
  // ==================================================

  function renderEmpresas() {

    const container = $('#empresasLista');

    container.replaceChildren();

    const search = $('#empresaBuscar')
      .value.trim()
      .toLocaleLowerCase('es-MX');

    const filtered = empresas.filter(empresa =>
      empresa.nombre_comercial
        .toLocaleLowerCase('es-MX')
        .includes(search)
    );

    if (!filtered.length) {

      container.appendChild(
        createText(
          'p',
          empresas.length
            ? 'No se encontraron empresas con ese nombre.'
            : 'Todavía no hay empresas registradas.'
        )
      );

      return;
    }

    for (const empresa of filtered) {

      const card = document.createElement('article');

      card.className = 'box';

      card.appendChild(
        createText('h3', empresa.nombre_comercial)
      );

      addDetail(
        card,
        'Estado',
        empresa.estado
      );

      addDetail(
        card,
        'Sector',
        empresa.sector
      );

      addDetail(
        card,
        'Teléfono',
        empresa.telefono
      );

      addDetail(
        card,
        'Solicitudes',
        empresa.total_solicitudes ?? 0
      );

      const actions = document.createElement('div');

      actions.className = 'toolbar';

      actions.appendChild(
        createButton('Editar', () => {
          editEmpresa(empresa);
        })
      );

      actions.appendChild(
        createButton('Ver expediente', () => {
          loadExpediente(empresa.id);
        })
      );

      card.appendChild(actions);

      container.appendChild(card);
    }
  }

  // ==================================================
  // CONSULTAR EMPRESAS
  // ==================================================

  async function loadEmpresas() {

    message(
      '#empresasMsg',
      'Cargando directorio empresarial...'
    );

    try {

      const result = await request(
        '/api/admin/empresas'
      );

      empresas = Array.isArray(result.items)
        ? result.items
        : [];

      renderEmpresas();

      message(
        '#empresasMsg',
        `Empresas registradas: ${empresas.length}`
      );

    } catch (error) {

      message(
        '#empresasMsg',
        `❌ ${error.message}`
      );

    }
  }

  // ==================================================
  // EXPEDIENTE EMPRESARIAL
  // ==================================================

  async function loadExpediente(id) {

    const section = $('#empresaExpediente');

    const container = $('#empresaDetalle');

    section.hidden = false;

    container.replaceChildren();

    container.appendChild(
      createText('p', 'Cargando expediente...')
    );

    try {

      const result = await request(
        `/api/admin/empresas/${id}`
      );

      const empresa = result.empresa;

      container.replaceChildren();

      container.appendChild(
        createText('h3', empresa.nombre_comercial)
      );

      addDetail(
        container,
        'Razón social',
        empresa.razon_social
      );

      addDetail(
        container,
        'RFC',
        empresa.rfc
      );

      addDetail(
        container,
        'Sector',
        empresa.sector
      );

      addDetail(
        container,
        'Dirección',
        empresa.direccion
      );

      addDetail(
        container,
        'Observaciones internas',
        empresa.observaciones
      );

      const contactos = result.contactos || [];

      const solicitudes = result.solicitudes || [];

      const capacitaciones = result.capacitaciones || [];

      const contactosPanel = document.createElement('div');
      contactosPanel.id = 'contactosPanel';

      container.appendChild(contactosPanel);

      document.dispatchEvent(
        new CustomEvent('nexalvo:expediente:loaded', {
          detail: {
            empresaId: empresa.id,
            panel: contactosPanel
          }
        })
      );

      container.appendChild(
        createText(
          'h4',
          `Solicitudes: ${solicitudes.length}`
        )
      );

      for (const solicitud of solicitudes) {

        addDetail(
          container,
          `Solicitud #${solicitud.id}`,
          `${solicitud.course} - ${solicitud.status}`
        );
      }

      container.appendChild(
        createText(
          'h4',
          `Capacitaciones: ${capacitaciones.length}`
        )
      );

      for (const capacitacion of capacitaciones) {

        addDetail(
          container,
          `Capacitación #${capacitacion.id}`,
          `${String(capacitacion.fecha).slice(0, 10)} - ${
            capacitacion.estado
          }`
        );
      }

      section.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });

    } catch (error) {

      container.replaceChildren();

      container.appendChild(
        createText(
          'p',
          `❌ ${error.message}`
        )
      );

    }
  }

  // ==================================================
  // EVENTOS
  // ==================================================

  $('#empresaForm').addEventListener(
    'submit',
    saveEmpresa
  );

  $('#empresaCancelar').addEventListener(
    'click',
    resetForm
  );

  $('#empresaActualizar').addEventListener(
    'click',
    loadEmpresas
  );

  $('#empresaBuscar').addEventListener(
    'input',
    renderEmpresas
  );

  document.addEventListener(
    'nexalvo:empresas:open',
    () => {

      if ($('#dashboard').hidden) return;

      loadEmpresas();

    }
  );

})();
