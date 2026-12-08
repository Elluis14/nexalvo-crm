'use strict';

// ==================================================
// NEXALVO CRM - CONTACTOS EMPRESARIALES
// ==================================================

(() => {

  let empresaActual = null;
  let editingId = null;
  let panelActual = null;

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  // ==================================================
  // COMUNICACIÓN SEGURA CON LA API
  // ==================================================

  async function request(url, options = {}) {

    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };

    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {

      const sessionResponse = await fetch('/api/admin/me', {
        credentials: 'same-origin'
      });

      if (!sessionResponse.ok) {
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');
      }

      const session = await sessionResponse.json();

      if (!session.csrf) {
        throw new Error('Token de seguridad no disponible.');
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
  // ELEMENTOS VISUALES SEGUROS
  // ==================================================

  function elemento(tag, texto = '', className = '') {

    const el = document.createElement(tag);

    el.textContent = String(texto ?? '');

    if (className) {
      el.className = className;
    }

    return el;
  }

  function boton(texto, accion) {

    const btn = elemento('button', texto);

    btn.type = 'button';
    btn.addEventListener('click', accion);

    return btn;
  }

  function campo(form, etiqueta, nombre, opciones = {}) {

    const label = elemento('label', etiqueta);

    const input = document.createElement(
      opciones.multilinea ? 'textarea' : 'input'
    );

    input.name = nombre;

    if (!opciones.multilinea) {
      input.type = opciones.tipo || 'text';
    }

    if (opciones.max) {
      input.maxLength = opciones.max;
    }

    if (opciones.required) {
      input.required = true;
    }

    label.appendChild(input);
    form.appendChild(label);

    return input;
  }

  function mensaje(texto) {

    const el = $('#contactosMsg', panelActual);

    if (el) {
      el.textContent = texto;
    }
  }

  // ==================================================
  // CONSTRUIR FORMULARIO
  // ==================================================

  function construirInterfaz() {

    panelActual.replaceChildren();

    const titulo = elemento('h4', 'Contactos empresariales');
    panelActual.appendChild(titulo);

    const descripcion = elemento(
      'p',
      'Registra personal de Seguridad Industrial, Recursos Humanos, Compras y otros departamentos.'
    );

    panelActual.appendChild(descripcion);

    const form = document.createElement('form');
    form.id = 'contactoForm';

    const tituloForm = elemento('h4', 'Agregar contacto');
    tituloForm.id = 'contactoFormTitulo';

    form.appendChild(tituloForm);

    campo(form, 'Nombre completo *', 'nombre', {
      max: 150,
      required: true
    });

    campo(form, 'Puesto', 'puesto', {
      max: 120
    });

    campo(form, 'Departamento', 'departamento', {
      max: 100
    });

    campo(form, 'Correo electrónico', 'email', {
      tipo: 'email',
      max: 160
    });

    campo(form, 'Teléfono', 'telefono', {
      tipo: 'tel',
      max: 30
    });

    const principalLabel = elemento('label');

    const principal = document.createElement('input');
    principal.type = 'checkbox';
    principal.name = 'principal';

    principalLabel.append(
      principal,
      document.createTextNode(' Contacto principal')
    );

    form.appendChild(principalLabel);

    campo(form, 'Observaciones', 'observaciones', {
      multilinea: true,
      max: 4000
    });

    const acciones = elemento('div', '', 'toolbar');

    const guardar = document.createElement('button');
    guardar.type = 'submit';
    guardar.textContent = 'Guardar contacto';
    guardar.id = 'contactoGuardar';

    const cancelar = boton('Limpiar formulario', resetForm);

    acciones.append(guardar, cancelar);

    form.appendChild(acciones);

    const msg = elemento('p');
    msg.id = 'contactosMsg';
    msg.setAttribute('role', 'status');

    panelActual.append(form, msg);

    const listaTitulo = elemento('h4', 'Contactos registrados');
    panelActual.appendChild(listaTitulo);

    const actualizar = boton(
      'Actualizar contactos',
      cargarContactos
    );

    panelActual.appendChild(actualizar);

    const lista = elemento('div', '', 'cards');
    lista.id = 'contactosLista';

    panelActual.appendChild(lista);

    form.addEventListener('submit', guardarContacto);
  }

  // ==================================================
  // REINICIAR FORMULARIO
  // ==================================================

  function resetForm() {

    editingId = null;

    const form = $('#contactoForm', panelActual);

    if (!form) return;

    form.reset();

    $('#contactoFormTitulo', panelActual).textContent =
      'Agregar contacto';

    $('#contactoGuardar', panelActual).textContent =
      'Guardar contacto';

    mensaje('');
  }

  // ==================================================
  // OBTENER DATOS
  // ==================================================

  function datosFormulario() {

    const form = $('#contactoForm', panelActual);

    const dato = nombre =>
      form.elements.namedItem(nombre);

    return {
      empresa_id: Number(empresaActual),
      nombre: dato('nombre').value.trim(),
      puesto: dato('puesto').value.trim(),
      departamento: dato('departamento').value.trim(),
      email: dato('email').value.trim(),
      telefono: dato('telefono').value.trim(),
      principal: dato('principal').checked,
      observaciones: dato('observaciones').value.trim()
    };
  }

  // ==================================================
  // REGISTRAR O ACTUALIZAR
  // ==================================================

  async function guardarContacto(event) {

    event.preventDefault();

    const datos = datosFormulario();
    const empresaId = empresaActual;
    const panel = panelActual;

    if (!datos.nombre) {
      mensaje('El nombre del contacto es obligatorio.');
      return;
    }

    const guardar = $('#contactoGuardar', panel);
    guardar.disabled = true;

    mensaje('Guardando contacto...');

    try {

      const url = editingId
        ? `/api/admin/contactos/${editingId}`
        : '/api/admin/contactos';

      const method = editingId ? 'PATCH' : 'POST';

      await request(url, {
        method,
        body: JSON.stringify(datos)
      });

      if (empresaActual !== empresaId || panelActual !== panel) {
        return;
      }

      resetForm();

      await cargarContactos();

      mensaje('✅ Contacto guardado correctamente.');

    } catch (error) {

      if (panelActual === panel) {
        mensaje(`❌ ${error.message}`);
      }

    } finally {

      guardar.disabled = false;

    }
  }

  // ==================================================
  // EDITAR CONTACTO
  // ==================================================

  function editarContacto(contacto) {

    editingId = contacto.id;

    const form = $('#contactoForm', panelActual);

    const asignar = (nombre, valor) => {
      form.elements.namedItem(nombre).value = valor || '';
    };

    asignar('nombre', contacto.nombre);
    asignar('puesto', contacto.puesto);
    asignar('departamento', contacto.departamento);
    asignar('email', contacto.email);
    asignar('telefono', contacto.telefono);
    asignar('observaciones', contacto.observaciones);

    form.elements.namedItem('principal').checked =
      contacto.principal === true;

    $('#contactoFormTitulo', panelActual).textContent =
      'Editar contacto';

    $('#contactoGuardar', panelActual).textContent =
      'Actualizar contacto';

    form.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  // ==================================================
  // MOSTRAR CONTACTOS
  // ==================================================

  function mostrarContactos(contactos) {

    const lista = $('#contactosLista', panelActual);
    lista.replaceChildren();

    if (!contactos.length) {

      lista.appendChild(
        elemento('p', 'Esta empresa todavía no tiene contactos.')
      );

      return;
    }

    for (const contacto of contactos) {

      const card = elemento('article', '', 'box');

      card.appendChild(
        elemento('h4', contacto.nombre)
      );

      if (contacto.principal) {
        card.appendChild(
          elemento('strong', '⭐ Contacto principal')
        );
      }

      const datos = [
        ['Departamento', contacto.departamento],
        ['Puesto', contacto.puesto],
        ['Correo', contacto.email],
        ['Teléfono', contacto.telefono]
      ];

      for (const [etiqueta, valor] of datos) {

        if (!valor) continue;

        card.appendChild(
          elemento('p', `${etiqueta}: ${valor}`)
        );
      }

      card.appendChild(
        boton('Editar contacto', () => {
          editarContacto(contacto);
        })
      );

      lista.appendChild(card);
    }
  }

  // ==================================================
  // CONSULTAR CONTACTOS
  // ==================================================

  async function cargarContactos() {

    const empresaId = empresaActual;
    const panel = panelActual;

    if (!empresaId || !panel) return;

    const lista = $('#contactosLista', panel);

    lista.replaceChildren(
      elemento('p', 'Cargando contactos...')
    );

    try {

      const result = await request(
        `/api/admin/contactos/empresa/${empresaId}`
      );

      if (empresaActual !== empresaId || panelActual !== panel) {
        return;
      }

      mostrarContactos(
        Array.isArray(result.items) ? result.items : []
      );

    } catch (error) {

      if (empresaActual !== empresaId || panelActual !== panel) {
        return;
      }

      lista.replaceChildren(
        elemento('p', `❌ ${error.message}`)
      );

    }
  }

  // ==================================================
  // INTEGRACIÓN CON EXPEDIENTES
  // ==================================================

  document.addEventListener(
    'nexalvo:expediente:loaded',
    event => {

      const { empresaId, panel } = event.detail || {};

      if (!empresaId || !panel) return;

      empresaActual = empresaId;
      panelActual = panel;
      editingId = null;

      construirInterfaz();
      cargarContactos();
    }
  );

})();
