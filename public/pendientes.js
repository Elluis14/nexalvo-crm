'use strict';

// ==================================================
// NEXALVO CRM
// MODULO 13 - SEGUIMIENTOS Y FILTROS
// ==================================================

(() => {

  const $ = selector => document.querySelector(selector);

  const actualizar = $('#pendientesActualizar');
  const resumen = $('#pendientesResumen');
  const lista = $('#pendientesLista');
  const mensaje = $('#pendientesMsg');

  if (!actualizar || !resumen || !lista || !mensaje) {
    console.error('No se encontraron los elementos de seguimiento.');
    return;
  }

  let actividades = [];
  let completadas = [];
  let filtroActivo = 'todos';
  let cargando = false;
  let datosCargados = false;

  const filtros = [
    { id: 'todos', titulo: 'Pendientes' },
    { id: 'vencidos', titulo: 'Vencidos' },
    { id: 'programados', titulo: 'Programados' },
    { id: 'sin-fecha', titulo: 'Sin fecha' },
    { id: 'completadas', titulo: 'Completadas' }
  ];

  // ==================================================
  // FUNCIONES AUXILIARES
  // ==================================================

  function elemento(tag, texto = '') {
    const el = document.createElement(tag);
    el.textContent = String(texto ?? '');
    return el;
  }

  function fechaTexto(value) {
    if (!value) return 'Sin fecha';

    const fecha = new Date(value);

    if (Number.isNaN(fecha.getTime())) {
      return 'Fecha inválida';
    }

    return fecha.toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  }

  function clasificar(item) {
    if (!item.proximo_seguimiento) {
      return 'sin-fecha';
    }

    const fecha = new Date(
      item.proximo_seguimiento
    ).getTime();

    if (!Number.isFinite(fecha)) {
      return 'sin-fecha';
    }

    return fecha < Date.now()
      ? 'vencidos'
      : 'programados';
  }

  function actividadesFiltradas() {
    if (filtroActivo === 'completadas') {
      return completadas;
    }

    if (filtroActivo === 'todos') {
      return actividades;
    }

    return actividades.filter(
      item => clasificar(item) === filtroActivo
    );
  }

  // ==================================================
  // INDICADORES INTERACTIVOS
  // ==================================================

  function mostrarResumen() {

    resumen.replaceChildren();

    const cantidades = {
      todos: actividades.length,
      vencidos: 0,
      programados: 0,
      'sin-fecha': 0,
      completadas: completadas.length
    };

    for (const actividad of actividades) {
      cantidades[clasificar(actividad)]++;
    }

    const contenedor = elemento('div');
    contenedor.className = 'cards';

    for (const filtro of filtros) {

      const boton = elemento('button');
      boton.type = 'button';

      boton.className = 'box indicador-seguimiento';

      const activo = filtroActivo === filtro.id;

      boton.classList.toggle('activo', activo);
      boton.setAttribute('aria-pressed', String(activo));

      const titulo = elemento('span', filtro.titulo);
      titulo.className = 'indicador-titulo';

      const cantidad = elemento(
        'strong',
        cantidades[filtro.id]
      );

      cantidad.className = 'indicador-cantidad';

      boton.append(cantidad, titulo);

      boton.addEventListener('click', () => {

        filtroActivo = filtro.id;

        mostrarResumen();
        mostrarActividades();

      });

      contenedor.appendChild(boton);
    }

    resumen.appendChild(contenedor);
  }

  // ==================================================
  // TABLA DE ACTIVIDADES
  // ==================================================

  function mostrarActividades() {

    lista.replaceChildren();

    const items = actividadesFiltradas();

    if (!items.length) {

      lista.appendChild(
        elemento(
          'p',
          'No hay seguimientos en esta categoría.'
        )
      );

      return;
    }

    const wrapper = elemento('div');
    wrapper.className = 'seguimientos-tabla-scroll';

    const tabla = document.createElement('table');
    tabla.className = 'seguimientos-tabla';

    const thead = document.createElement('thead');
    const encabezado = document.createElement('tr');

    const columnas = [
      'Empresa',
      'Curso',
      'Actividad',
      'Responsable',
      'Próximo seguimiento',
      'Estado',
      'Acciones'
    ];

    for (const columna of columnas) {

      const th = elemento('th', columna);
      th.scope = 'col';

      encabezado.appendChild(th);
    }

    thead.appendChild(encabezado);

    const tbody = document.createElement('tbody');

    for (const item of items) {

      const tr = document.createElement('tr');

      const categoria = item.estado === 'completada'
        ? 'completadas'
        : clasificar(item);

      const valores = [
        item.company || 'Sin empresa',
        item.course || '—',
        item.tipo || '—',
        item.responsable || '—',
        fechaTexto(item.proximo_seguimiento),
        categoria === 'completadas'
          ? 'Completada'
          : categoria === 'vencidos'
            ? 'Vencido'
            : categoria === 'programados'
            ? 'Programado'
            : 'Sin fecha'
      ];

      valores.forEach((valor, indice) => {

        const td = elemento('td', valor);

        if (indice === 2) {
          td.title = item.descripcion || '';
        }

        if (indice === 5) {
          td.className = categoria === 'vencidos'
            ? 'seguimiento-vencido'
            : 'seguimiento-normal';
        }

        tr.appendChild(td);
      });

      const acciones = document.createElement('td');

      const ver = elemento('button', 'Ver solicitud');
      ver.type = 'button';

      ver.addEventListener('click', () => {

        const tarjeta = Array.from(
          document.querySelectorAll(
            '#cards [data-solicitud-id]'
          )
        ).find(element =>
          element.dataset.solicitudId === String(item.solicitud_id)
        );

        if (!tarjeta) {
          mensaje.textContent =
            'No se encuentra la solicitud en el listado actual. ' +
            'Selecciona el filtro Todos y actualiza las solicitudes.';
          return;
        }

        tarjeta.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });

        tarjeta.classList.add('solicitud-destacada');

        setTimeout(() => {
          tarjeta.classList.remove('solicitud-destacada');
        }, 3000);

      });

      acciones.appendChild(ver);
      tr.appendChild(acciones);

      tbody.appendChild(tr);
    }

    tabla.append(thead, tbody);
    wrapper.appendChild(tabla);
    lista.appendChild(wrapper);
  }

  // ==================================================
  // CARGAR SEGUIMIENTOS DESDE POSTGRESQL
  // ==================================================

  async function cargarPendientes() {

    if (cargando) return;

    cargando = true;
    actualizar.disabled = true;

    mensaje.textContent = 'Cargando seguimientos...';

    try {

      const response = await fetch(
        '/api/admin/seguimiento/pendientes',
        {
          credentials: 'same-origin',
          cache: 'no-store'
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Error HTTP ${response.status}`
        );
      }

      const completadasResponse = await fetch(
        '/api/admin/seguimiento/completadas',
        {
          credentials: 'same-origin',
          cache: 'no-store'
        }
      );

      const completadasData = await completadasResponse
        .json().catch(() => ({}));

      if (!completadasResponse.ok) {
        throw new Error(
          completadasData.error ||
          `Error HTTP ${completadasResponse.status} al consultar completadas`
        );
      }

      actividades = Array.isArray(data.items)
        ? data.items
        : [];

      completadas = Array.isArray(completadasData.items)
        ? completadasData.items
        : [];

      datosCargados = true;

      mostrarResumen();
      mostrarActividades();

      mensaje.textContent =
        `${actividadesFiltradas().length} actividades mostradas. ` +
        `Pendientes: ${actividades.length}. ` +
        `Completadas: ${completadas.length}.` +
        (actividades.length === 200
          ? ' La API devuelve un máximo de 200 registros.'
          : '');

    } catch (error) {

      mensaje.textContent = `❌ ${error.message}`;

    } finally {

      cargando = false;
      actualizar.disabled = false;

    }
  }

  // ==================================================
  // EVENTOS
  // ==================================================

  actualizar.addEventListener(
    'click',
    cargarPendientes
  );

  $('#tabSolicitudes')?.addEventListener(
    'click',
    () => {

      if (!$('#dashboard').hidden) {
        cargarPendientes();
      }

    }
  );

  document.addEventListener(
    'nexalvo:pendientes:refresh',
    cargarPendientes
  );

  // Actualizar si se ha dejado abierta la pantalla
  // y el navegador vuelve a estar visible.
  document.addEventListener(
    'visibilitychange',
    () => {

      if (
        !document.hidden &&
        datosCargados &&
        !$('#dashboard').hidden &&
        !$('#sectionSolicitudes').hidden
      ) {
        cargarPendientes();
      }

    }
  );

})();
