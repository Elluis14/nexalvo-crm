'use strict';

// ==================================================
// NEXALVO CRM - SEGUIMIENTO COMERCIAL
// MODULO 13
// ==================================================

(() => {

  const tipos = [
    'llamada',
    'correo',
    'reunion',
    'visita',
    'whatsapp',
    'otro'
  ];

  const estados = [
    'pendiente',
    'completada',
    'cancelada'
  ];

  function el(tag, text = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  function addField(form, labelText, name, type = 'text') {
    const label = el('label', labelText);

    const input = document.createElement(
      type === 'textarea' ? 'textarea' : 'input'
    );

    if (type !== 'textarea') {
      input.type = type;
    }

    input.name = name;
    label.appendChild(input);
    form.appendChild(label);

    return input;
  }

  function addSelect(form, labelText, name, choices) {
    const label = el('label', labelText);
    const select = document.createElement('select');

    select.name = name;

    for (const choice of choices) {
      const option = el('option', choice);
      option.value = choice;
      select.appendChild(option);
    }

    label.appendChild(select);
    form.appendChild(label);

    return select;
  }

  function formatDate(value) {
    if (!value) return 'Sin fecha';

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? 'Fecha inválida'
      : date.toLocaleString('es-MX');
  }

  function toLocalInput(value) {
    if (!value) return '';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    const local = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 16);
  }

  // Convertir la hora local del navegador a UTC.
  function toApiDate(value) {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new Error('Fecha u hora inválida.');
    }

    return date.toISOString();
  }

  async function api(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };

    if (['POST', 'PATCH'].includes(method)) {
      const sessionResponse = await fetch('/api/admin/me', {
        credentials: 'same-origin'
      });

      if (!sessionResponse.ok) {
        throw new Error('Tu sesión expiró.');
      }

      const session = await sessionResponse.json();

      if (!session.csrf) {
        throw new Error('Token de seguridad no disponible.');
      }

      headers['X-CSRF-Token'] = session.csrf;
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(path, {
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
  // PANEL DE SEGUIMIENTO DE UNA SOLICITUD
  // ==================================================

  function crearPanel(solicitudId) {

    const panel = el('section');
    panel.className = 'box';

    const title = el('h3', '📞 Seguimiento comercial');
    panel.appendChild(title);

    const form = document.createElement('form');
    form.className = 'seguimiento-form';

    const tipo = addSelect(
      form,
      'Tipo de actividad',
      'tipo',
      tipos
    );

    const descripcion = addField(
      form,
      'Descripción *',
      'descripcion',
      'textarea'
    );
    descripcion.required = true;
    descripcion.maxLength = 4000;

    const resultado = addField(
      form,
      'Resultado o acuerdos',
      'resultado',
      'textarea'
    );
    resultado.maxLength = 4000;

    const responsable = addField(
      form,
      'Responsable *',
      'responsable'
    );
    responsable.required = true;
    responsable.maxLength = 120;

    const fecha = addField(
      form,
      'Próximo seguimiento',
      'proximo_seguimiento',
      'datetime-local'
    );

    const estado = addSelect(
      form,
      'Estado de la actividad',
      'estado',
      estados
    );

    const actions = el('div');
    actions.className = 'toolbar';

    const save = el('button', 'Guardar actividad');
    save.type = 'submit';

    const clear = el('button', 'Limpiar formulario');
    clear.type = 'button';

    actions.append(save, clear);
    form.appendChild(actions);

    const msg = el('p');
    msg.setAttribute('role', 'status');

    const historyTitle = el('h4', 'Historial de actividades');

    const refresh = el('button', 'Actualizar historial');
    refresh.type = 'button';

    const history = el('div');
    history.className = 'cards';

    panel.append(
      form,
      msg,
      historyTitle,
      refresh,
      history
    );

    let editingId = null;
    let loading = false;

    function reset() {
      editingId = null;
      form.reset();
      save.textContent = 'Guardar actividad';
      msg.textContent = '';
    }

    function formData() {
      return {
        solicitud_id: Number(solicitudId),
        tipo: tipo.value,
        descripcion: descripcion.value.trim(),
        resultado: resultado.value.trim(),
        responsable: responsable.value.trim(),
        fecha_actividad: null,
        proximo_seguimiento: toApiDate(fecha.value),
        estado: estado.value
      };
    }

    function edit(activity) {
      editingId = activity.id;

      tipo.value = activity.tipo;
      descripcion.value = activity.descripcion || '';
      resultado.value = activity.resultado || '';
      responsable.value = activity.responsable || '';
      fecha.value = toLocalInput(
        activity.proximo_seguimiento
      );
      estado.value = activity.estado;

      save.textContent = 'Actualizar actividad';
      msg.textContent = '';

      form.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }

    async function complete(activity) {
      msg.textContent = 'Actualizando actividad...';

      try {
        await api(
          `/api/admin/seguimiento/${activity.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              solicitud_id: Number(solicitudId),
              tipo: activity.tipo,
              descripcion: activity.descripcion,
              resultado: activity.resultado || '',
              responsable: activity.responsable,
              fecha_actividad: null,
              proximo_seguimiento:
                activity.proximo_seguimiento,
              estado: 'completada'
            })
          }
        );

        await loadHistory();

        msg.textContent = '✅ Actividad completada.';

      } catch (error) {
        msg.textContent = `❌ ${error.message}`;
      }
    }

    function renderHistory(activities) {
      history.replaceChildren();

      if (!activities.length) {
        history.appendChild(
          el('p', 'Todavía no hay actividades registradas.')
        );
        return;
      }

      for (const activity of activities) {
        const card = el('article');
        card.className = 'box';

        card.append(
          el('h4', `${activity.tipo} — ${activity.estado}`),
          el('p', activity.descripcion),
          el('p', `Responsable: ${activity.responsable}`),
          el('p', `Resultado: ${activity.resultado || '—'}`),
          el('p', `Registrado: ${formatDate(
            activity.fecha_actividad
          )}`),
          el('p', `Próximo seguimiento: ${formatDate(
            activity.proximo_seguimiento
          )}`)
        );

        if (
          activity.estado === 'pendiente' &&
          activity.proximo_seguimiento &&
          new Date(activity.proximo_seguimiento) < new Date()
        ) {
          card.appendChild(
            el('strong', '⚠️ Seguimiento vencido')
          );
        }

        const editButton = el('button', 'Editar');
        editButton.type = 'button';
        editButton.addEventListener('click', () => {
          edit(activity);
        });

        card.appendChild(editButton);

        if (activity.estado === 'pendiente') {
          const done = el('button', 'Marcar completada');
          done.type = 'button';
          done.addEventListener('click', () => {
            complete(activity);
          });
          card.appendChild(done);
        }

        history.appendChild(card);
      }
    }

    async function loadHistory() {
      if (loading) return;

      loading = true;

      history.replaceChildren(
        el('p', 'Cargando actividades...')
      );

      try {
        const result = await api(
          `/api/admin/seguimiento/solicitudes/${solicitudId}`
        );

        renderHistory(
          Array.isArray(result.items) ? result.items : []
        );

      } catch (error) {
        history.replaceChildren(
          el('p', `❌ ${error.message}`)
        );

      } finally {
        loading = false;
      }
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      save.disabled = true;
      msg.textContent = 'Guardando actividad...';

      try {
        const data = formData();

        const path = editingId
          ? `/api/admin/seguimiento/${editingId}`
          : '/api/admin/seguimiento';

        await api(path, {
          method: editingId ? 'PATCH' : 'POST',
          body: JSON.stringify(data)
        });

        reset();
        await loadHistory();

        msg.textContent = '✅ Actividad guardada correctamente.';

      } catch (error) {
        msg.textContent = `❌ ${error.message}`;

      } finally {
        save.disabled = false;
      }
    });

    clear.addEventListener('click', reset);

    refresh.addEventListener('click', loadHistory);

    // Cargar el historial solamente cuando se solicite.
    const show = el('button', 'Ver historial de seguimiento');
    show.type = 'button';

    show.addEventListener('click', () => {
      loadHistory();
    });

    panel.insertBefore(show, historyTitle);

    return panel;
  }

  window.NexalvoSeguimiento = {
    crearPanel
  };

})();
