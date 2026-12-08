'use strict';

// ==================================================
// NEXALVO CRM - AGENDA DE CAPACITACIONES
// ==================================================

(() => {

  const $ = (selector) => document.querySelector(selector);

  const statuses = [
    'programado',
    'confirmado',
    'realizado',
    'cancelado'
  ];

  let editingId = null;
  let trainingCache = [];

  // ==================================================
  // COMUNICACIÓN SEGURA CON EXPRESS
  // ==================================================

  async function request(url, options = {}) {

    const headers = {
      ...(options.headers || {})
    };

    // Las solicitudes que modifican datos requieren CSRF.
    if (options.method === 'POST' || options.method === 'PATCH') {

      const sessionResponse = await fetch('/api/admin/me', {
        credentials: 'same-origin'
      });

      if (!sessionResponse.ok) {
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');
      }

      const session = await sessionResponse.json();

      headers['Content-Type'] = 'application/json';
      headers['X-CSRF-Token'] = session.csrf;
    }

    const response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || `Error del servidor: HTTP ${response.status}`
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
  // CAMBIO ENTRE MÓDULOS
  // ==================================================

  function showSection(section) {

    const sections = {
      solicitudes: {
        panel: '#sectionSolicitudes',
        tab: '#tabSolicitudes'
      },
      agenda: {
        panel: '#sectionAgenda',
        tab: '#tabAgenda'
      },
      empresas: {
        panel: '#sectionEmpresas',
        tab: '#tabEmpresas'
      }
    };

    if (!sections[section]) return;

    for (const [name, config] of Object.entries(sections)) {

      const active = name === section;

      $(config.panel).hidden = !active;

      $(config.tab).classList.toggle('active', active);

      $(config.tab).setAttribute(
        'aria-selected',
        String(active)
      );
    }

    if (section === 'agenda') {
      loadAgenda();
      loadSolicitudes();
    }

    if (section === 'empresas') {
      document.dispatchEvent(
        new CustomEvent('nexalvo:empresas:open')
      );
    }
  }

  $('#tabSolicitudes').addEventListener('click', () => {
    if ($('#dashboard').hidden) return;
    showSection('solicitudes');
  });

  $('#tabAgenda').addEventListener('click', () => {
    if ($('#dashboard').hidden) return;
    showSection('agenda');
  });

  $('#tabEmpresas').addEventListener('click', () => {
    if ($('#dashboard').hidden) return;
    showSection('empresas');
  });

  // ==================================================
  // CARGAR SOLICITUDES PARA PROGRAMAR CURSOS
  // ==================================================

  async function loadSolicitudes() {

    try {

      const result = await request('/api/admin/solicitudes');

      const select = $('#trainingSolicitud');
      const previousValue = select.value;

      select.replaceChildren();

      const empty = document.createElement('option');
      empty.value = '';
      empty.textContent = 'Selecciona una solicitud';

      select.append(empty);

      result.items.forEach((item) => {

        const option = document.createElement('option');

        option.value = item.id;

        option.textContent =
          `#${item.id} | ${item.company} | ${item.course_name}`;

        select.append(option);
      });

      if ([...select.options].some(
        option => option.value === previousValue
      )) {
        select.value = previousValue;
      }

    } catch (error) {

      message('#trainingFormMsg', error.message);

    }
  }

  // ==================================================
  // CONSULTAR CAPACITACIONES
  // ==================================================

  async function loadAgenda() {

    message('#trainingListMsg', 'Cargando agenda...');

    try {

      const result = await request('/api/admin/capacitaciones');

      trainingCache = result.items;

      message(
        '#trainingListMsg',
        `${trainingCache.length} capacitaciones registradas`
      );

      const container = $('#trainingCards');

      container.replaceChildren();

      if (trainingCache.length === 0) {

        const empty = document.createElement('p');

        empty.textContent =
          'Todavía no hay capacitaciones programadas.';

        container.append(empty);

        return;
      }

      trainingCache.forEach((item) => {

        container.append(createTrainingCard(item));

      });

    } catch (error) {

      message('#trainingListMsg', error.message);

    }
  }

  // ==================================================
  // CREAR TARJETAS DE CAPACITACIONES
  // ==================================================

  function createTrainingCard(item) {

    const article = document.createElement('article');
    article.className = 'card';

    const title = document.createElement('h2');
    title.textContent = item.company;

    const course = document.createElement('p');
    course.textContent = item.course_name;

    const date = document.createElement('p');

    date.textContent =
      `Fecha: ${item.fecha} | ${item.hora_inicio} - ${item.hora_fin}`;

    const instructor = document.createElement('p');

    instructor.textContent =
      `Instructor: ${item.instructor || 'Sin asignar'}`;

    const location = document.createElement('p');

    location.textContent =
      `Ubicación: ${item.ubicacion || 'Por confirmar'}`;

    const modality = document.createElement('p');

    modality.textContent =
      `Modalidad: ${item.modalidad}`;

    const status = document.createElement('p');

    status.textContent =
      `Estado: ${item.estado}`;

    const observations = document.createElement('p');

    observations.textContent =
      `Observaciones: ${item.observaciones || '—'}`;

    const editButton = document.createElement('button');

    editButton.type = 'button';
    editButton.textContent = 'Editar capacitación';

    editButton.addEventListener('click', () => {
      editTraining(item);
    });

    article.append(
      title,
      course,
      date,
      instructor,
      location,
      modality,
      status,
      observations,
      editButton
    );

    return article;
  }

  // ==================================================
  // EDITAR CAPACITACIÓN EXISTENTE
  // ==================================================

  function editTraining(item) {

    editingId = item.id;

    $('#trainingSolicitud').value = String(item.solicitud_id);

    $('#trainingFecha').value = item.fecha;

    $('#trainingInicio').value = item.hora_inicio;

    $('#trainingFin').value = item.hora_fin;

    $('#trainingInstructor').value = item.instructor || '';

    $('#trainingUbicacion').value = item.ubicacion || '';

    $('#trainingModalidad').value = item.modalidad;

    $('#trainingEstado').value = item.estado;

    $('#trainingObservaciones').value = item.observaciones || '';

    $('#trainingSave').textContent = 'Actualizar capacitación';

    message(
      '#trainingFormMsg',
      `Editando capacitación #${item.id}`
    );

    $('#trainingForm').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  // ==================================================
  // RESTABLECER FORMULARIO
  // ==================================================

  function resetForm() {

    editingId = null;

    $('#trainingForm').reset();

    $('#trainingSave').textContent = 'Guardar capacitación';
  }

  // ==================================================
  // GUARDAR O ACTUALIZAR CAPACITACIÓN
  // ==================================================

  $('#trainingForm').addEventListener('submit', async (event) => {

    event.preventDefault();

    const saveButton = $('#trainingSave');

    saveButton.disabled = true;

    message('#trainingFormMsg', 'Guardando capacitación...');

    try {

      const data = {

        solicitud_id: Number($('#trainingSolicitud').value),

        fecha: $('#trainingFecha').value,

        hora_inicio: $('#trainingInicio').value,

        hora_fin: $('#trainingFin').value,

        instructor: $('#trainingInstructor').value.trim(),

        ubicacion: $('#trainingUbicacion').value.trim(),

        modalidad: $('#trainingModalidad').value,

        estado: $('#trainingEstado').value,

        observaciones: $('#trainingObservaciones').value.trim()

      };

      if (data.hora_fin <= data.hora_inicio) {
        throw new Error(
          'La hora de finalización debe ser posterior a la de inicio.'
        );
      }

      const updating = editingId !== null;

      const url = updating
        ? `/api/admin/capacitaciones/${editingId}`
        : '/api/admin/capacitaciones';

      const result = await request(url, {

        method: updating ? 'PATCH' : 'POST',

        body: JSON.stringify(data)

      });

      resetForm();

      message(
        '#trainingFormMsg',
        updating
          ? `✅ Capacitación #${result.id} actualizada correctamente.`
          : `✅ Capacitación #${result.id} programada correctamente.`
      );

      await loadAgenda();

    } catch (error) {

      message(
        '#trainingFormMsg',
        `❌ ${error.message}`
      );

    } finally {

      saveButton.disabled = false;

    }

  });

  // ==================================================
  // ACTUALIZAR AGENDA
  // ==================================================

  $('#trainingRefresh').addEventListener('click', () => {

    loadAgenda();
    loadSolicitudes();

  });

  // ==================================================
  // INICIALIZACIÓN
  // ==================================================

  // La agenda se carga cuando el administrador
  // selecciona su pestaña, después de iniciar sesión.

})();
