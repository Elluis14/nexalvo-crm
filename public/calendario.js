'use strict';

// ==================================================
// NEXALVO CRM - CALENDARIO VISUAL
// ==================================================

(() => {
  const $ = selector => document.querySelector(selector);

  const grid = $('#calendarGrid');
  const title = $('#calendarTitle');
  const message = $('#calendarMsg');

  if (!grid || !title) {
    console.warn('Calendario: elementos HTML no encontrados.');
    return;
  }

  let currentMonth = new Date();
  currentMonth.setDate(1);

  let events = [];

  // ==================================================
  // FECHAS
  // ==================================================

  function dateKey(year, month, day) {
    return [
      year,
      String(month + 1).padStart(2, '0'),
      String(day).padStart(2, '0')
    ].join('-');
  }

  function todayKey() {
    const today = new Date();

    return dateKey(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
  }

  // ==================================================
  // RECUPERAR CAPACITACIONES DESDE EXPRESS
  // ==================================================

  async function loadCalendar() {
    message.textContent = 'Cargando calendario...';

    try {
      const response = await fetch(
        '/api/admin/capacitaciones',
        { credentials: 'same-origin' }
      );

      if (response.status === 401) {
        message.textContent = 'Inicia sesión para consultar el calendario.';
        return;
      }

      if (!response.ok) {
        throw new Error(`Error HTTP ${response.status}`);
      }

      const data = await response.json();

      events = Array.isArray(data.items) ? data.items : [];

      renderCalendar();

      message.textContent =
        `${events.length} capacitación(es) registradas.`;

    } catch (error) {
      message.textContent = `No se pudo cargar el calendario: ${error.message}`;
    }
  }

  // ==================================================
  // DIBUJAR CALENDARIO MENSUAL
  // ==================================================

  function renderCalendar() {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    title.textContent = new Intl.DateTimeFormat('es-MX', {
      month: 'long',
      year: 'numeric'
    }).format(currentMonth);

    grid.replaceChildren();

    const firstDay = new Date(year, month, 1);

    // Lunes = 0, domingo = 6
    const offset = (firstDay.getDay() + 6) % 7;

    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const totalCells = Math.ceil(
      (offset + daysInMonth) / 7
    ) * 7;

    const today = todayKey();

    for (let cell = 0; cell < totalCells; cell++) {
      const dayNumber = cell - offset + 1;

      const date = new Date(year, month, dayNumber);

      const key = dateKey(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      );

      const day = document.createElement('div');
      day.className = 'calendar-day';

      if (date.getMonth() !== month) {
        day.classList.add('other-month');
      }

      if (key === today) {
        day.classList.add('today');
      }

      const number = document.createElement('span');
      number.className = 'calendar-day-number';
      number.textContent = date.getDate();

      day.append(number);

      const dayEvents = events.filter(event => event.fecha === key);

      dayEvents.forEach(event => {
        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'calendar-event';

        if ([
          'programado',
          'confirmado',
          'realizado',
          'cancelado'
        ].includes(event.estado)) {
          button.classList.add(event.estado);
        }

        button.textContent =
          `${event.hora_inicio} · ${event.course_name || event.course}`;

        button.title =
          `${event.company}\n` +
          `${event.course_name || event.course}\n` +
          `${event.hora_inicio} - ${event.hora_fin}\n` +
          `Estado: ${event.estado}`;

        button.addEventListener('click', () => {
          const details = [
            `Empresa: ${event.company}`,
            `Curso: ${event.course_name || event.course}`,
            `Fecha: ${event.fecha}`,
            `Horario: ${event.hora_inicio} - ${event.hora_fin}`,
            `Instructor: ${event.instructor || 'Sin asignar'}`,
            `Ubicación: ${event.ubicacion || 'Por confirmar'}`,
            `Estado: ${event.estado}`,
            `Observaciones: ${event.observaciones || 'Sin observaciones'}`
          ].join('\n');

          // Vista de detalles; la edición permanece
          // disponible desde el listado de la agenda.
          window.alert(details);
        });

        day.append(button);
      });

      grid.append(day);
    }
  }

  // ==================================================
  // NAVEGACIÓN ENTRE MESES
  // ==================================================

  $('#calendarPrev').addEventListener('click', () => {
    currentMonth.setMonth(currentMonth.getMonth() - 1);
    renderCalendar();
  });

  $('#calendarNext').addEventListener('click', () => {
    currentMonth.setMonth(currentMonth.getMonth() + 1);
    renderCalendar();
  });

  $('#calendarToday').addEventListener('click', () => {
    currentMonth = new Date();
    currentMonth.setDate(1);
    renderCalendar();
  });

  // ==================================================
  // ACTUALIZACIÓN AUTOMÁTICA
  // ==================================================

  // Cargar al abrir la pestaña de agenda.
  $('#tabAgenda').addEventListener('click', loadCalendar);

  // Actualizar después de consultar la agenda.
  $('#trainingRefresh').addEventListener('click', loadCalendar);

  // Actualizar después de guardar una capacitación.
  // El formulario ejecuta este evento al finalizar.
  $('#trainingForm').addEventListener('submit', () => {
    // Dar tiempo a que la API termine de guardar.
    // En una mejora posterior usaremos un evento
    // explícito de guardado exitoso.
    setTimeout(loadCalendar, 1500);
  });

})();
