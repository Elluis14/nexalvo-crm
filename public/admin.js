'use strict';

// ==================================================
// NEXALVO CRM - PANEL ADMINISTRATIVO
// ==================================================

const $ = (selector) => document.querySelector(selector);

let csrf = '';

const states = [
  'nuevo',
  'contactado',
  'cotizado',
  'negociacion',
  'ganado',
  'perdido'
];

const fmt = (number) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN'
  }).format(number);


// ==================================================
// COMUNICACIÓN CON LA API
// ==================================================

async function api(path, options = {}) {

  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body
        ? {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrf
          }
        : {}),
      ...(options.headers || {})
    }
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      `El servidor respondió con HTTP ${response.status}.`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.error || 'Error de comunicación.'
    );
  }

  return data;
}


// ==================================================
// FUNCIONES PARA CREAR ELEMENTOS HTML
// ==================================================

function node(tag, content = '', className = '') {

  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  element.textContent = content;

  return element;
}


function field(label, value, kind = 'text') {

  const wrapper = node('label', label);

  const input = document.createElement(
    kind === 'textarea' ? 'textarea' : 'input'
  );

  if (kind !== 'textarea') {
    input.type = kind;
  }

  input.value = value ?? '';

  wrapper.append(input);

  return {
    wrap: wrapper,
    input
  };
}


// ==================================================
// VERIFICAR SESIÓN ADMINISTRATIVA
// ==================================================

async function check() {

  try {

    const result = await api('/api/admin/me');

    csrf = result.csrf;

    $('#loginPane').hidden = true;
    $('#dashboard').hidden = false;
    $('#logout').hidden = false;

    await load();

  } catch {

    csrf = '';

    $('#loginPane').hidden = false;
    $('#dashboard').hidden = true;
    $('#logout').hidden = true;

  }

}


// ==================================================
// CARGAR SOLICITUDES DESDE POSTGRESQL
// ==================================================

async function load() {

  try {

    const status = encodeURIComponent(
      $('#filter').value
    );

    const result = await api(
      '/api/admin/solicitudes?estado=' + status
    );

    $('#dashboardMsg').textContent =
      `${result.items.length} solicitudes`;

    $('#cards').replaceChildren(
      ...result.items.map(card)
    );

  } catch (error) {

    $('#dashboardMsg').textContent = error.message;

  }

}


// ==================================================
// CREAR TARJETA DE SOLICITUD
// ==================================================

function card(item) {

  const root = node('article', '', 'card');

  root.dataset.solicitudId = String(item.id);

  // Información del cliente

  root.append(
    node('h2', item.company),

    node(
      'p',
      `Folio #${item.id} · ${item.person} · ${item.email}`,
      'muted'
    ),

    node(
      'p',
      `${item.course_name} · ${item.participants} participante(s) · ${item.location || 'Ubicación pendiente'}`
    ),

    node(
      'p',
      `Observaciones: ${item.details || '—'}`,
      'muted'
    ),

    node(
      'p',
      `Recibido: ${new Date(item.created_at).toLocaleString('es-MX')}`,
      'tiny'
    )
  );


  // ==================================================
  // ESTADO DE LA SOLICITUD
  // ==================================================

  const row = node('div', '', 'row');

  const status = node('label', 'Estado');

  const select = document.createElement('select');

  states.forEach((state) => {

    const option = document.createElement('option');

    option.value = state;
    option.textContent = state;

    select.append(option);

  });

  select.value = item.status;

  status.append(select);


  // ==================================================
  // IMPORTE PRIVADO
  // ==================================================

  const amount = field(
    'Importe Nexalvo sin IVA (MXN), privado',
    item.amount ?? '',
    'number'
  );

  amount.input.min = '0';
  amount.input.step = '0.01';


  // ==================================================
  // NOTAS INTERNAS
  // ==================================================

  const note = field(
    'Notas internas',
    item.internal_notes || '',
    'textarea'
  );

  note.wrap.classList.add('wide');

  row.append(
    status,
    amount.wrap,
    note.wrap
  );


  // ==================================================
  // BOTÓN GUARDAR CAMBIOS
  // ==================================================

  const saveBtn = node(
    'button',
    'Guardar cambios'
  );

  const msg = node('span', '', 'muted');

  // Importe que está guardado en PostgreSQL
  let savedAmount = item.amount;

  saveBtn.onclick = async () => {

    saveBtn.disabled = true;

    msg.textContent = ' Guardando cambios...';

    try {

      const value = amount.input.value.trim();

      const number = value === ''
        ? null
        : Number(value);

      if (
        number !== null &&
        (
          !Number.isFinite(number) ||
          number < 0 ||
          number > 99999999
        )
      ) {
        throw new Error('Importe inválido.');
      }

      await api(
        '/api/admin/solicitudes/' + item.id,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: select.value,
            amount: number,
            internal_notes: note.input.value
          })
        }
      );

      // Actualizar importe guardado
      savedAmount = number;

      // Habilitar o deshabilitar descarga
      pdfBtn.disabled = savedAmount === null;

      msg.textContent = ' ✅ Cambios guardados';

    } catch (error) {

      msg.textContent = ' ❌ ' + error.message;

    } finally {

      saveBtn.disabled = false;

    }

  };


  // ==================================================
  // BOTÓN DESCARGAR COTIZACIÓN PDF
  // ==================================================

  const pdfBtn = node(
    'button',
    '📄 Descargar cotización PDF'
  );

  pdfBtn.disabled = savedAmount === null;

  pdfBtn.onclick = async () => {

    pdfBtn.disabled = true;

    msg.textContent = ' Generando cotización PDF...';

    try {

      const response = await fetch(
        `/api/admin/cotizaciones/${item.id}/pdf`,
        {
          method: 'GET',
          credentials: 'same-origin'
        }
      );

      if (!response.ok) {

        let message = 'No se pudo generar la cotización.';

        try {

          const errorData = await response.json();

          message = errorData.error || message;

        } catch {
          // Conservar el mensaje original
        }

        throw new Error(message);

      }

      // Verificar que recibimos un PDF
      const contentType =
        response.headers.get('Content-Type') || '';

      if (!contentType.includes('application/pdf')) {
        throw new Error(
          'El servidor no devolvió un archivo PDF.'
        );
      }

      // Crear archivo descargable
      const blob = await response.blob();

      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = url;

      link.download =
        `NX-COT-${String(item.id).padStart(5, '0')}.pdf`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      // Liberar memoria
      setTimeout(() => {

        URL.revokeObjectURL(url);

      }, 1000);

      msg.textContent =
        ' ✅ Cotización PDF generada correctamente';

    } catch (error) {

      msg.textContent = ' ❌ ' + error.message;

    } finally {

      pdfBtn.disabled = savedAmount === null;

    }

  };


  // ==================================================
  // AGREGAR CONTROLES A LA TARJETA
  // ==================================================

  // ==================================================
  // VINCULACIÓN EMPRESARIAL
  // ==================================================

  const vinculacion = window.NexalvoVinculaciones
    .crearSelector(item);

  const seguimiento = window.NexalvoSeguimiento
    .crearPanel(item.id);

  // VERSIONES DE COTIZACIONES

  const cotizaciones = window.NexalvoCotizaciones
    .crearPanel(item);

  root.append(
    row,
    vinculacion,
    seguimiento,
    cotizaciones,
    saveBtn,
    pdfBtn,
    msg
  );

  return root;

}


// ==================================================
// INICIO DE SESIÓN
// ==================================================

$('#loginForm').addEventListener(
  'submit',
  async (event) => {

    event.preventDefault();

    $('#loginMsg').textContent = 'Verificando…';

    try {

      await api(
        '/api/admin/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email: $('#loginEmail').value,
            password: $('#loginPassword').value
          })
        }
      );

      $('#loginPassword').value = '';

      $('#loginMsg').textContent = '';

      await check();

    } catch (error) {

      $('#loginMsg').textContent = error.message;

    }

  }
);


// ==================================================
// CERRAR SESIÓN
// ==================================================

$('#logout').onclick = async () => {

  try {

    await api(
      '/api/admin/logout',
      {
        method: 'POST',
        body: JSON.stringify({})
      }
    );

    csrf = '';

    await check();

  } catch (error) {

    $('#dashboardMsg').textContent = error.message;

  }

};


// ==================================================
// FILTROS Y ACTUALIZACIÓN
// ==================================================

$('#filter').onchange = load;

$('#refresh').onclick = load;


// ==================================================
// INICIAR PANEL ADMINISTRATIVO
// ==================================================

check();