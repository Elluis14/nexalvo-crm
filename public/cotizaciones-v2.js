'use strict';

// =====================================================
// NEXALVO CRM - MODULO 16
// FORMULARIO DE COTIZACIONES CORPORATIVAS
//
// - Crear versiones
// - Consultar historial
// - Configurar modulos y horas
// - Confirmar precio final
// - Activar DC-3
// - Fotografias opcionales
// - Descargar PDF
// =====================================================

(() => {

  const API = '/api/admin/cotizaciones-v2';

  const ESTADOS = [
    'borrador',
    'enviada',
    'aceptada',
    'rechazada',
    'cancelada'
  ];

  // ===================================================
  // ELEMENTOS HTML SEGUROS
  // ===================================================

  function elemento(tag, texto = '') {
    const nodo = document.createElement(tag);
    nodo.textContent = String(texto ?? '');
    return nodo;
  }

  function boton(texto, accion) {
    const nodo = elemento('button', texto);
    nodo.type = 'button';

    if (accion) {
      nodo.addEventListener('click', accion);
    }

    return nodo;
  }

  function campo(contenedor, titulo, tipo, opciones = {}) {
    const etiqueta = elemento('label', titulo);

    const control = document.createElement(
      tipo === 'textarea'
        ? 'textarea'
        : tipo === 'select'
          ? 'select'
          : 'input'
    );

    if (tipo !== 'textarea' && tipo !== 'select') {
      control.type = tipo;
    }

    if (opciones.nombre) {
      control.name = opciones.nombre;
    }

    if (opciones.requerido) {
      control.required = true;
    }

    if (opciones.maxLength) {
      control.maxLength = opciones.maxLength;
    }

    if (opciones.placeholder) {
      control.placeholder = opciones.placeholder;
    }

    if (opciones.valor !== undefined) {
      if (tipo === 'checkbox') {
        control.checked = opciones.valor === true;
      } else {
        control.value = String(opciones.valor);
      }
    }

    if (tipo === 'number') {
      control.min = String(opciones.min ?? 0);
      control.max = String(opciones.max ?? 9999999999.99);
      control.step = String(opciones.step ?? 1);
    }

    if (tipo === 'select') {
      for (const opcion of opciones.opciones || []) {
        const elementoOpcion = elemento(
          'option',
          opcion.texto
        );

        elementoOpcion.value = String(opcion.valor);
        control.appendChild(elementoOpcion);
      }

      if (opciones.valor !== undefined) {
        control.value = String(opciones.valor);
      }
    }

    etiqueta.appendChild(control);
    contenedor.appendChild(etiqueta);

    return control;
  }

  function mensaje(contenedor) {
    const nodo = elemento('p');
    nodo.setAttribute('role', 'status');
    nodo.setAttribute('aria-live', 'polite');
    contenedor.appendChild(nodo);

    return nodo;
  }

  // ===================================================
  // FORMATO
  // ===================================================

  function moneda(valor, codigo = 'MXN') {
    const numero = Number(valor);

    if (!Number.isFinite(numero)) {
      return 'Importe inválido';
    }

    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: codigo === 'USD' ? 'USD' : 'MXN'
    }).format(numero);
  }

  function fechaTexto(valor) {
    if (!valor) return 'Sin fecha';

    const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(
      String(valor)
    );

    if (!partes) return 'Fecha inválida';

    return `${partes[3]}/${partes[2]}/${partes[1]}`;
  }

  function fechaLocal() {
    const fecha = new Date();

    return [
      fecha.getFullYear(),
      String(fecha.getMonth() + 1).padStart(2, '0'),
      String(fecha.getDate()).padStart(2, '0')
    ].join('-');
  }

  function configuracion(cotizacion) {
    const datos = cotizacion.datos_pdf;

    return (
      datos &&
      typeof datos === 'object' &&
      !Array.isArray(datos)
    ) ? datos : {};
  }

  // ===================================================
  // AUTENTICACION Y SOLICITUDES
  // ===================================================

  async function obtenerToken() {
    const response = await fetch('/api/admin/me', {
      credentials: 'same-origin',
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(
        'La sesión administrativa expiró.'
      );
    }

    const datos = await response.json();

    const token = datos.csrf || datos.csrfToken;

    if (!token) {
      throw new Error(
        'No se encontró el token CSRF de la sesión.'
      );
    }

    return token;
  }

  async function solicitar(url, opciones = {}) {
    const metodo = (
      opciones.method || 'GET'
    ).toUpperCase();

    const headers = {
      ...(opciones.headers || {})
    };

    if (
      ['POST', 'PATCH', 'DELETE'].includes(metodo)
    ) {
      headers['X-CSRF-Token'] = await obtenerToken();
    }

    if (
      opciones.body &&
      !(opciones.body instanceof FormData)
    ) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      ...opciones,
      method: metodo,
      credentials: 'same-origin',
      cache: 'no-store',
      headers
    });

    const datos = await response.json().catch(
      () => ({})
    );

    if (!response.ok) {
      throw new Error(
        datos.error || `Error HTTP ${response.status}`
      );
    }

    return datos;
  }

  // ===================================================
  // DESCARGA DEL PDF
  // ===================================================

  async function descargarPDF(cotizacion, estado) {
    estado.textContent = 'Generando PDF...';

    try {
      const response = await fetch(
        `${API}/${cotizacion.id}/pdf`,
        {
          credentials: 'same-origin',
          cache: 'no-store'
        }
      );

      if (!response.ok) {
        const datos = await response.json().catch(
          () => ({})
        );

        throw new Error(
          datos.error ||
          `No se pudo generar el PDF (${response.status}).`
        );
      }

      const archivo = await response.blob();

      if (!archivo.size) {
        throw new Error('El PDF está vacío.');
      }

      const url = URL.createObjectURL(archivo);

      const enlace = document.createElement('a');

      enlace.href = url;

      enlace.download =
        `Nexalvo_Cotizacion_${cotizacion.id}` +
        `_V${cotizacion.version}.pdf`;

      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 30000);

      estado.textContent =
        '✅ PDF generado correctamente.';

    } catch (error) {
      estado.textContent = `❌ ${error.message}`;
    }
  }

  // ===================================================
  // INTERFAZ PRINCIPAL
  // ===================================================

  function crearPanel(solicitud) {
    const solicitudId = Number(solicitud.id);

    const panel = elemento('section');
    panel.className = 'box';

    panel.appendChild(
      elemento('h3', '📄 Cotizaciones corporativas')
    );

    panel.appendChild(
      elemento(
        'p',
        'Crea versiones comerciales y genera PDF ' +
        'con fotografías opcionales.'
      )
    );

    const actualizar = boton(
      'Ver / actualizar cotizaciones',
      cargarHistorial
    );

    panel.appendChild(actualizar);

    const resumen = mensaje(panel);

    const historial = elemento('div');
    historial.className = 'cotizaciones-historial';
    panel.appendChild(historial);

    let cargando = false;
    let guardando = false;

    // =================================================
    // FORMULARIO DE NUEVA COTIZACION
    // =================================================

    const nueva = document.createElement('details');

    const nuevaTitulo = elemento(
      'summary',
      'Crear nueva versión de cotización'
    );

    nueva.appendChild(nuevaTitulo);

    const formulario = document.createElement('form');
    formulario.className = 'box';

    const importe = campo(
      formulario,
      'Importe de la cotización *',
      'number',
      {
        requerido: true,
        min: 0,
        max: 9999999999.99,
        step: '0.01'
      }
    );

    const monedaCampo = campo(
      formulario,
      'Moneda',
      'select',
      {
        opciones: [
          { valor: 'MXN', texto: 'MXN' },
          { valor: 'USD', texto: 'USD' }
        ]
      }
    );

    const emision = campo(
      formulario,
      'Fecha de emisión',
      'date',
      {
        requerido: true,
        valor: fechaLocal()
      }
    );

    const vencimiento = campo(
      formulario,
      'Fecha de vencimiento',
      'date'
    );

    const descripcion = campo(
      formulario,
      'Descripción de la propuesta',
      'textarea',
      {
        maxLength: 4000
      }
    );

    const condiciones = campo(
      formulario,
      'Condiciones comerciales',
      'textarea',
      {
        maxLength: 4000
      }
    );

    const notas = campo(
      formulario,
      'Observaciones internas',
      'textarea',
      {
        maxLength: 4000
      }
    );

    formulario.appendChild(
      elemento(
        'p',
        'El importe se guardará inicialmente sin ' +
        'confirmación de IVA. Podrás confirmarlo ' +
        'antes de descargar el PDF.'
      )
    );

    const guardarNueva = elemento(
      'button',
      'Crear versión en borrador'
    );

    guardarNueva.type = 'submit';

    formulario.appendChild(guardarNueva);

    const mensajeNueva = mensaje(formulario);

    nueva.appendChild(formulario);
    panel.appendChild(nueva);

    formulario.addEventListener(
      'submit',
      async evento => {
        evento.preventDefault();

        if (guardando) return;

        const valorTexto = importe.value.trim();

        if (
          !/^\d+(\.\d{1,2})?$/.test(valorTexto)
        ) {
          mensajeNueva.textContent =
            'Introduce un importe válido de hasta dos decimales.';
          return;
        }

        const valor = Number(valorTexto);

        if (
          !Number.isFinite(valor) ||
          valor > 9999999999.99
        ) {
          mensajeNueva.textContent =
            'El importe no es válido.';
          return;
        }

        if (
          vencimiento.value &&
          vencimiento.value < emision.value
        ) {
          mensajeNueva.textContent =
            'La fecha de vencimiento es anterior a la emisión.';
          return;
        }

        guardando = true;
        guardarNueva.disabled = true;
        mensajeNueva.textContent = 'Guardando...';

        try {
          const result = await solicitar(API, {
            method: 'POST',
            body: JSON.stringify({
              solicitud_id: solicitudId,
              importe: valor,
              moneda: monedaCampo.value,
              fecha_emision: emision.value,
              fecha_vencimiento:
                vencimiento.value || null,
              descripcion: descripcion.value,
              condiciones: condiciones.value,
              observaciones_internas: notas.value
            })
          });

          formulario.reset();
          emision.value = fechaLocal();

          mensajeNueva.textContent =
            `✅ Versión ${result.version} creada.`;

          await cargarHistorial();

        } catch (error) {
          mensajeNueva.textContent =
            `❌ ${error.message}`;

        } finally {
          guardando = false;
          guardarNueva.disabled = false;
        }
      }
    );

    // =================================================
    // CONFIGURAR UNA COTIZACION
    // =================================================

    function crearConfigurador(cotizacion) {
      const datos = configuracion(cotizacion);

      const editable =
        cotizacion.estado === 'borrador';

      const contenedor = document.createElement(
        'details'
      );

      contenedor.appendChild(
        elemento(
          'summary',
          'Configurar PDF corporativo'
        )
      );

      const form = document.createElement('form');
      form.className = 'box';

      const tipoInicial =
        datos.tipo ||
        solicitud.course_name ||
        solicitud.course ||
        'Capacitación industrial';

      const esPLC = /\bplc\b/i.test(
        tipoInicial + ' ' +
        (cotizacion.descripcion || '')
      );

      const listaGuardada = Array.isArray(
        datos.modulos_seleccionados
      )
        ? datos.modulos_seleccionados
        : [];

      const tipo = campo(
        form,
        'Nombre de la capacitación *',
        'text',
        {
          requerido: true,
          maxLength: 120,
          valor: tipoInicial
        }
      );

      const modulos = campo(
        form,
        'Número de módulos *',
        'number',
        {
          requerido: true,
          min: 1,
          max: 12,
          step: 1,
          valor: datos.modulos ?? (listaGuardada.length || '')
        }
      );

      const horas = campo(
        form,
        'Horas por módulo *',
        'number',
        {
          requerido: true,
          min: 1,
          max: 80,
          step: 1,
          valor: datos.horas_por_modulo ?? ''
        }
      );

      const seleccion = campo(
        form,
        'Módulos seleccionados (uno por línea)',
        'textarea',
        {
          maxLength: 1200,
          placeholder:
            'Allen-Bradley - Básico\n' +
            'Siemens - Intermedio\n' +
            'Mitsubishi - Avanzado',
          valor: listaGuardada.join('\n')
        }
      );

      form.appendChild(
        elemento(
          'p',
          'Si aún no se han elegido los módulos, ' +
          'puedes dejar esta lista vacía. ' +
          'El documento indicará que están por definir.'
        )
      );

      // Catalogo personalizado para cualquier curso.

      const catalogo = campo(
        form,
        'Catálogo técnico personalizado (opcional)',
        'textarea',
        {
          maxLength: 2500,
          placeholder:
            'Marca | Nivel | Tema\n' +
            'Siemens | Básico | Fundamentos de TIA Portal',
          valor: Array.isArray(
            datos.catalogo_modulos
          )
            ? datos.catalogo_modulos.map(
              item =>
                `${item.marca} | ${item.nivel} | ${item.tema}`
            ).join('\n')
            : ''
        }
      );

      form.appendChild(
        elemento(
          'p',
          'Escribe una línea por módulo utilizando ' +
          'el separador |. Si lo dejas vacío y ' +
          'la capacitación es PLC, se utilizará ' +
          'el catálogo de 12 módulos.'
        )
      );

      const metodologia = campo(
        form,
        'Metodología y recursos didácticos',
        'textarea',
        {
          maxLength: 570,
          valor: datos.metodologia || ''
        }
      );

      const experiencia = campo(
        form,
        'Referencia de experiencia (opcional)',
        'text',
        {
          maxLength: 190,
          valor:
            datos.experiencia_referencia || '',
          placeholder:
            'Solo referencias autorizadas'
        }
      );

      const dc3 = campo(
        form,
        'Incluir constancia DC-3 cuando corresponda',
        'checkbox',
        {
          valor: datos.incluir_dc3 === true
        }
      );

      const fotos = campo(
        form,
        'Incluir fotografías en el PDF',
        'checkbox',
        {
          valor: datos.incluir_fotos === true
        }
      );

      const confirmado = campo(
        form,
        'Confirmo que el importe guardado es ' +
        'el precio final con IVA incluido',
        'checkbox',
        {
          valor:
            cotizacion.precio_final_confirmado === true
        }
      );

      form.appendChild(
        elemento(
          'p',
          'Las fotografías se cargan por separado. ' +
          'Al desactivar la opción, permanecen guardadas, ' +
          'pero no aparecerán en el PDF.'
        )
      );


      // NEXALVO_FORMULARIO_CALCULO_V1

      const seccionCalculo = elemento(
        'div',
        ''
      );

      seccionCalculo.className = 'box';

      seccionCalculo.appendChild(
        elemento('h4', 'Calculadora automática Nexalvo')
      );

      const participantesActuales = Number(
        solicitud.participants
      );

      seccionCalculo.appendChild(
        elemento(
          'p',
          'Participantes de la solicitud: ' +
          participantesActuales +
          '. Tarifa base interna: $1,200 MXN/hora.'
        )
      );

      const tarifaExtra = campo(
        seccionCalculo,
        'Tarifa aprobada por participante adicional (MXN)',
        'number',
        {
          min: 0,
          step: 0.01,
          valor: '',
          placeholder:
            'Obligatoria cuando hay más de 12 participantes'
        }
      );

      const trasladoPrecio = campo(
        seccionCalculo,
        'Traslado adicional (MXN)',
        'number',
        {
          min: 0,
          step: 0.01,
          valor: 0
        }
      );

      const gastosPrecio = campo(
        seccionCalculo,
        'Gastos extraordinarios (MXN)',
        'number',
        {
          min: 0,
          step: 0.01,
          valor: 0
        }
      );

      const recargoPrecio = campo(
        seccionCalculo,
        'Recargo porcentual (%)',
        'number',
        {
          min: 0,
          max: 100,
          step: 0.01,
          valor: 0
        }
      );

      const descuentoPrecio = campo(
        seccionCalculo,
        'Descuento porcentual (%)',
        'number',
        {
          min: 0,
          max: 100,
          step: 0.01,
          valor: 0
        }
      );

      const btnCalcular = elemento(
        'button',
        'Calcular precio estimado'
      );

      btnCalcular.type = 'button';
      btnCalcular.disabled = !editable;

      const btnAplicar = elemento(
        'button',
        'Aplicar precio estimado a la cotización'
      );

      btnAplicar.type = 'button';
      btnAplicar.disabled = true;

      const resultadoCalculo = elemento('p', '');

      const formatoMXN = valor =>
        new Intl.NumberFormat('es-MX', {
          style: 'currency',
          currency: 'MXN'
        }).format(valor);

      function parametrosCalculo() {
        return {
          tipo: tipo.value.trim(),
          modulos: Number(modulos.value),
          horas_por_modulo: Number(horas.value),
          tarifa_participante_extra:
            tarifaExtra.value,
          traslado: Number(trasladoPrecio.value),
          otros_gastos: Number(gastosPrecio.value),
          recargo_porcentaje:
            Number(recargoPrecio.value),
          descuento_porcentaje:
            Number(descuentoPrecio.value)
        };
      }

      let estimacionVigente = false;

      btnCalcular.addEventListener('click', async () => {
        btnCalcular.disabled = true;
        btnAplicar.disabled = true;
        estimacionVigente = false;

        resultadoCalculo.textContent =
          'Calculando presupuesto...';

        try {
          const respuesta = await solicitar(
            `${API}/${cotizacion.id}/calcular-precio`,
            {
              method: 'POST',
              body: JSON.stringify(parametrosCalculo())
            }
          );

          const calculo = respuesta.calculo;

          resultadoCalculo.textContent =
            'Horas: ' + calculo.horas_totales +
            ' | Subtotal: ' +
            formatoMXN(calculo.subtotal) +
            ' | IVA: ' +
            formatoMXN(calculo.iva) +
            ' | TOTAL: ' +
            formatoMXN(calculo.total);

          estimacionVigente = true;
          btnAplicar.disabled = false;

        } catch (error) {
          resultadoCalculo.textContent =
            'Error: ' + error.message;

        } finally {
          btnCalcular.disabled = !editable;
        }
      });

      btnAplicar.addEventListener('click', async () => {
        if (!estimacionVigente) return;

        const aprobado = window.confirm(
          '¿Aplicar este precio estimado? ' +
          'Se actualizará el importe guardado en MXN ' +
          'y será necesario confirmar nuevamente el IVA.'
        );

        if (!aprobado) return;

        btnAplicar.disabled = true;

        try {
          const respuesta = await solicitar(
            `${API}/${cotizacion.id}/aplicar-precio`,
            {
              method: 'POST',
              body: JSON.stringify(parametrosCalculo())
            }
          );

          resultadoCalculo.textContent =
            'Precio aplicado: ' +
            formatoMXN(respuesta.calculo.total) +
            '. Falta aprobar el precio final.';

          // Mostrar los importes nuevos del servidor.
          window.location.reload();

        } catch (error) {
          resultadoCalculo.textContent =
            'Error: ' + error.message;
          estimacionVigente = false;
        }
      });

      [
        tipo,
        modulos,
        horas,
        tarifaExtra,
        trasladoPrecio,
        gastosPrecio,
        recargoPrecio,
        descuentoPrecio
      ].forEach(control => {
        control.addEventListener('input', () => {
          estimacionVigente = false;
          btnAplicar.disabled = true;
        });
      });

      seccionCalculo.appendChild(btnCalcular);
      seccionCalculo.appendChild(btnAplicar);
      seccionCalculo.appendChild(resultadoCalculo);

      form.appendChild(seccionCalculo);


      // NEXALVO_AJUSTE_IVA_V1

      const panelIVA = elemento('div', '');
      panelIVA.className = 'box';

      panelIVA.appendChild(
        elemento('h4', 'Ajustar precio e IVA')
      );

      panelIVA.appendChild(
        elemento(
          'p',
          'Introduce el precio acordado. Puedes agregar ' +
          'IVA o indicar que el importe ya lo incluye. ' +
          'La cotizacion conservara su moneda actual.'
        )
      );

      const importeIVA = campo(
        panelIVA,
        'Importe a cotizar',
        'number',
        {
          min: 0.01,
          step: 0.01,
          valor: '',
          placeholder: 'Ejemplo: 18000'
        }
      );

      const incluidoIVA = campo(
        panelIVA,
        'El importe ingresado YA incluye IVA',
        'checkbox',
        {
          valor: false
        }
      );

      const botonVistaIVA = elemento(
        'button',
        'Calcular IVA'
      );

      botonVistaIVA.type = 'button';
      botonVistaIVA.disabled = !editable;

      const botonAplicarIVA = elemento(
        'button',
        'Guardar precio con IVA'
      );

      botonAplicarIVA.type = 'button';
      botonAplicarIVA.disabled = true;

      const resultadoIVA = elemento('p', '');

      const formatoIVA = (valor, moneda) =>
        new Intl.NumberFormat('es-MX', {
          style: 'currency',
          currency: moneda === 'USD' ? 'USD' : 'MXN'
        }).format(valor);

      let vistaIVAValida = false;
      let parametrosIVA = null;

      function invalidarVistaIVA() {
        vistaIVAValida = false;
        parametrosIVA = null;
        botonAplicarIVA.disabled = true;
        resultadoIVA.textContent = '';
      }

      importeIVA.addEventListener(
        'input',
        invalidarVistaIVA
      );

      incluidoIVA.addEventListener(
        'change',
        invalidarVistaIVA
      );

      botonVistaIVA.addEventListener(
        'click',
        async () => {
          invalidarVistaIVA();

          botonVistaIVA.disabled = true;
          resultadoIVA.textContent = 'Calculando IVA...';

          const parametros = {
            importe: importeIVA.value,
            iva_incluido: incluidoIVA.checked,
            aplicar: false
          };

          try {
            const respuesta = await solicitar(
              `${API}/${cotizacion.id}/ajustar-iva`,
              {
                method: 'POST',
                body: JSON.stringify(parametros)
              }
            );

            const c = respuesta.calculo;
            const moneda = respuesta.moneda;

            resultadoIVA.textContent =
              'Subtotal: ' +
              formatoIVA(c.subtotal, moneda) +
              ' | IVA 16%: ' +
              formatoIVA(c.iva, moneda) +
              ' | TOTAL: ' +
              formatoIVA(c.total, moneda);

            vistaIVAValida = true;
            parametrosIVA = parametros;
            botonAplicarIVA.disabled = false;

          } catch (error) {
            resultadoIVA.textContent =
              'Error: ' + error.message;

          } finally {
            botonVistaIVA.disabled = !editable;
          }
        }
      );

      botonAplicarIVA.addEventListener(
        'click',
        async () => {
          if (!vistaIVAValida || !parametrosIVA) {
            return;
          }

          const aceptar = window.confirm(
            '¿Guardar este importe con IVA incluido? ' +
            'La cotizacion quedara pendiente de ' +
            'confirmacion final.'
          );

          if (!aceptar) return;

          botonAplicarIVA.disabled = true;

          try {
            const respuesta = await solicitar(
              `${API}/${cotizacion.id}/ajustar-iva`,
              {
                method: 'POST',
                body: JSON.stringify({
                  ...parametrosIVA,
                  aplicar: true
                })
              }
            );

            resultadoIVA.textContent =
              respuesta.mensaje;

            window.location.reload();

          } catch (error) {
            resultadoIVA.textContent =
              'Error: ' + error.message;
            invalidarVistaIVA();
          }
        }
      );

      panelIVA.appendChild(botonVistaIVA);
      panelIVA.appendChild(botonAplicarIVA);
      panelIVA.appendChild(resultadoIVA);

      form.appendChild(panelIVA);

      const guardar = elemento(
        'button',
        'Guardar configuración del PDF'
      );

      guardar.type = 'submit';
      guardar.disabled = !editable;

      form.appendChild(guardar);


      const estado = mensaje(form);

      // ==========================================
      // NEXALVO_WIZARD_FORM_V1
      // Formulario compacto por pestañas
      // ==========================================

      if (!document.getElementById('nx-wizard-css')) {
        const estilos = document.createElement('style');
        estilos.id = 'nx-wizard-css';

        estilos.textContent = `
          .nx-wizard {
            display: block;
            max-width: 1050px;
            margin: 0 auto;
          }

          .nx-wizard-tabs {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px;
            margin: 14px 0 20px;
          }

          .nx-wizard-tab {
            border: 1px solid #d9e5eb;
            background: #f4f8fb;
            color: #092f5e;
            padding: 12px 8px;
            border-radius: 9px;
            cursor: pointer;
            font-size: 13px;
            font-weight: 600;
          }

          .nx-wizard-tab.activa {
            background: #092f5e;
            color: white;
            border-color: #092f5e;
          }

          .nx-wizard-panel {
            display: none;
            padding: 18px;
            border: 1px solid #d9e5eb;
            border-radius: 12px;
            background: white;
          }

          .nx-wizard-panel.activo {
            display: grid;
            grid-template-columns: repeat(2, minmax(0,1fr));
            align-content: start;
            gap: 16px;
          }

          .nx-wizard-panel > * {
            min-width: 0;
            max-width: 100%;
          }

          .nx-wizard-panel input:not([type="checkbox"]),
          .nx-wizard-panel select,
          .nx-wizard-panel textarea {
            box-sizing: border-box;
            max-width: 100%;
            width: 100%;
          }

          .nx-wizard-panel textarea {
            min-height: 100px;
          }

          .nx-wizard-panel > p,
          .nx-wizard-panel > .box,
          .nx-wizard-panel > button,
          .nx-wizard-panel > h3,
          .nx-wizard-panel > h4 {
            grid-column: 1 / -1;
          }

          .nx-wizard-nav {
            display: flex;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 12px;
            margin-top: 18px;
          }

          .nx-wizard-nav button {
            padding: 10px 20px;
            border-radius: 8px;
            cursor: pointer;
          }

          @media (max-width: 700px) {
            .nx-wizard-tabs {
              grid-template-columns: repeat(2, 1fr);
            }

            .nx-wizard-panel.activo {
              grid-template-columns: minmax(0, 1fr);
              padding: 13px;
            }
          }
        `;

        document.head.appendChild(estilos);
      }


      // ==========================================
      // NEXALVO_RESPONSIVE_EDITOR_V2
      // Editor amplio de cotizaciones
      // ==========================================

      const editorDetails = form.closest('details');

      if (editorDetails) {
        editorDetails.classList.add('nx-pdf-editor');
      }

      if (!document.getElementById('nx-responsive-editor-css')) {
        const style = document.createElement('style');
        style.id = 'nx-responsive-editor-css';

        style.textContent = `
          /* Editor de cotizaciones */

          .nx-pdf-editor[open] {
            position: fixed !important;
            inset: 4vh 3vw !important;
            z-index: 10000 !important;
            display: block !important;
            width: min(1180px, 94vw) !important;
            max-width: 1180px !important;
            height: 92vh !important;
            max-height: 92vh !important;
            margin: auto !important;
            padding: 22px !important;
            box-sizing: border-box !important;
            overflow-x: hidden !important;
            overflow-y: auto !important;
            background: #ffffff !important;
            border: 1px solid #d9e5eb !important;
            border-radius: 16px !important;
            box-shadow: 0 20px 80px rgba(0,0,0,.28) !important;
          }

          .nx-pdf-editor[open] > summary {
            position: sticky;
            top: -22px;
            z-index: 5;
            padding: 15px 12px;
            margin-bottom: 14px;
            background: white;
            color: #092f5e;
            font-weight: 700;
            font-size: 17px;
            cursor: pointer;
            border-bottom: 1px solid #d9e5eb;
          }

          .nx-pdf-editor .nx-wizard {
            display: block !important;
            width: 100% !important;
            max-width: none !important;
            min-width: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            box-sizing: border-box !important;
          }

          .nx-pdf-editor .nx-wizard,
          .nx-pdf-editor .nx-wizard * {
            box-sizing: border-box;
          }

          /* Pestañas */

          .nx-pdf-editor .nx-wizard-tabs {
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0,1fr)) !important;
            gap: 12px !important;
            width: 100% !important;
            margin: 0 0 20px !important;
          }

          .nx-pdf-editor .nx-wizard-tabs > .nx-wizard-tab {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 100% !important;
            min-width: 0 !important;
            min-height: 52px !important;
            margin: 0 !important;
            padding: 12px 8px !important;
            border: 1px solid #d9e5eb !important;
            border-radius: 9px !important;
            background: #f4f8fb !important;
            color: #092f5e !important;
            font-size: 14px !important;
            font-weight: 600 !important;
            line-height: 1.3 !important;
            white-space: normal !important;
            overflow-wrap: anywhere !important;
            cursor: pointer;
          }

          .nx-pdf-editor .nx-wizard-tabs > .nx-wizard-tab.activa {
            background: #092f5e !important;
            color: #fff !important;
            border-color: #092f5e !important;
          }

          .nx-pdf-editor .nx-wizard-tab:focus-visible {
            outline: 3px solid #00aaad !important;
            outline-offset: 2px;
          }

          /* Contenido */

          .nx-pdf-editor .nx-wizard-panel {
            display: none !important;
            width: 100% !important;
            min-width: 0 !important;
          }

          .nx-pdf-editor .nx-wizard-panel.activo {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0,1fr)) !important;
            gap: 22px !important;
            align-content: start !important;
            padding: 26px !important;
            border: 1px solid #d9e5eb !important;
            border-radius: 12px !important;
            background: #fff !important;
          }

          .nx-pdf-editor .nx-wizard-panel.activo > * {
            min-width: 0 !important;
            max-width: 100% !important;
          }

          .nx-pdf-editor .nx-wizard-panel input:not([type="checkbox"]),
          .nx-pdf-editor .nx-wizard-panel select,
          .nx-pdf-editor .nx-wizard-panel textarea {
            display: block;
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
          }

          .nx-pdf-editor .nx-wizard-panel textarea {
            min-height: 110px;
          }

          .nx-pdf-editor .nx-wizard-panel > p,
          .nx-pdf-editor .nx-wizard-panel > .box,
          .nx-pdf-editor .nx-wizard-panel > button,
          .nx-pdf-editor .nx-wizard-panel > h3,
          .nx-pdf-editor .nx-wizard-panel > h4 {
            grid-column: 1 / -1;
          }

          /* Botones de navegación */

          .nx-pdf-editor .nx-wizard-nav {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center;
            gap: 14px;
            margin-top: 20px;
          }

          .nx-pdf-editor .nx-wizard-nav button {
            width: auto !important;
            min-width: 130px !important;
            margin: 0 !important;
          }

          /* Tabletas */

          @media (max-width: 900px) {
            .nx-pdf-editor[open] {
              inset: 2vh 2vw !important;
              width: 96vw !important;
              height: 96vh !important;
              max-height: 96vh !important;
              padding: 15px !important;
            }

            .nx-pdf-editor .nx-wizard-panel.activo {
              gap: 14px !important;
              padding: 16px !important;
            }
          }

          /* Celulares */

          @media (max-width: 600px) {
            .nx-pdf-editor[open] {
              inset: 0 !important;
              width: 100vw !important;
              height: 100vh !important;
              height: 100dvh !important;
              max-height: none !important;
              margin: 0 !important;
              padding: 12px !important;
              border: 0 !important;
              border-radius: 0 !important;
            }

            .nx-pdf-editor[open] > summary {
              top: -12px;
              font-size: 15px;
              margin-bottom: 12px;
              padding: 14px 6px;
            }

            .nx-pdf-editor .nx-wizard-tabs {
              grid-template-columns: repeat(2, minmax(0,1fr)) !important;
              gap: 8px !important;
              margin-bottom: 12px !important;
            }

            .nx-pdf-editor .nx-wizard-tabs > .nx-wizard-tab {
              min-height: 44px !important;
              font-size: 12px !important;
              padding: 9px 5px !important;
              border-radius: 7px !important;
            }

            .nx-pdf-editor .nx-wizard-panel.activo {
              grid-template-columns: minmax(0,1fr) !important;
              gap: 12px !important;
              padding: 12px !important;
            }

            .nx-pdf-editor .nx-wizard-panel.activo > * {
              grid-column: 1 / -1 !important;
            }

            .nx-pdf-editor .nx-wizard-nav {
              gap: 8px;
            }

            .nx-pdf-editor .nx-wizard-nav button {
              flex: 1 1 0;
              min-width: 0 !important;
              font-size: 13px;
              padding: 10px 6px !important;
            }
          }
        `;

        document.head.appendChild(style);
      }

      form.classList.add('nx-wizard');

      function contenedorDirecto(control) {
        let actual = control;

        while (
          actual &&
          actual.parentElement !== form
        ) {
          actual = actual.parentElement;
        }

        return actual &&
          actual.parentElement === form
          ? actual
          : null;
      }

      const originales = Array.from(form.children);

      function posicion(control, defecto) {
        const elementoDirecto =
          contenedorDirecto(control);

        const indice = originales.indexOf(
          elementoDirecto
        );

        return indice >= 0 ? indice : defecto;
      }

      const inicioTemario = posicion(
        catalogo,
        originales.length
      );

      const inicioFinal = posicion(
        dc3,
        originales.length
      );

      const inicioPrecio = originales.findIndex(
        item =>
          item.textContent.includes(
            'Calculadora automática Nexalvo'
          ) ||
          item.textContent.includes(
            'Ajustar precio e IVA'
          )
      );

      const inicioGuardar = posicion(
        guardar,
        originales.length
      );

      const paneles = [
        {
          titulo: '1. Programa',
          nodos: []
        },
        {
          titulo: '2. Temario',
          nodos: []
        },
        {
          titulo: '3. Precios',
          nodos: []
        },
        {
          titulo: '4. Finalizar',
          nodos: []
        }
      ];

      originales.forEach((item, indice) => {
        if (
          item === guardar ||
          item === contenedorDirecto(estado)
        ) {
          return;
        }

        if (indice < inicioTemario) {
          paneles[0].nodos.push(item);

        } else if (indice < inicioFinal) {
          paneles[1].nodos.push(item);

        } else if (
          inicioPrecio >= 0 &&
          indice >= inicioPrecio &&
          indice < inicioGuardar
        ) {
          paneles[2].nodos.push(item);

        } else {
          paneles[3].nodos.push(item);
        }
      });

      const barra = document.createElement('div');
      barra.className = 'nx-wizard-tabs';
      barra.setAttribute(
        'role',
        'tablist'
      );

      const navegacion = document.createElement('div');
      navegacion.className = 'nx-wizard-nav';

      const anterior = document.createElement('button');
      anterior.type = 'button';
      anterior.textContent = '← Anterior';

      const siguiente = document.createElement('button');
      siguiente.type = 'button';
      siguiente.textContent = 'Siguiente →';

      const vistas = [];
      const botones = [];

      let pasoActual = 0;

      paneles.forEach((grupo, indice) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'nx-wizard-tab';
        tab.textContent = grupo.titulo;
        tab.setAttribute('role', 'tab');

        barra.appendChild(tab);
        botones.push(tab);

        const vista = document.createElement('section');
        vista.className = 'nx-wizard-panel';
        vista.setAttribute('role', 'tabpanel');

        grupo.nodos.forEach(nodo => {
          vista.appendChild(nodo);
        });

        form.appendChild(vista);
        vistas.push(vista);

        tab.addEventListener('click', () => {
          mostrarPaso(indice);
        });
      });

      function mostrarPaso(numero) {
        pasoActual = Math.max(
          0,
          Math.min(numero, vistas.length - 1)
        );

        vistas.forEach((vista, indice) => {
          const activa = indice === pasoActual;

          vista.classList.toggle('activo', activa);
          botones[indice].classList.toggle(
            'activa',
            activa
          );

          botones[indice].setAttribute(
            'aria-selected',
            String(activa)
          );
        });

        anterior.disabled = pasoActual === 0;
        siguiente.disabled =
          pasoActual === vistas.length - 1;
      }

      anterior.addEventListener('click', () => {
        mostrarPaso(pasoActual - 1);
      });

      siguiente.addEventListener('click', () => {
        mostrarPaso(pasoActual + 1);
      });

      navegacion.appendChild(anterior);
      navegacion.appendChild(siguiente);

      // Guardar desde la pestaña Finalizar.
      vistas[3].appendChild(guardar);
      vistas[3].appendChild(
        contenedorDirecto(estado) || estado
      );

      form.prepend(barra);
      form.appendChild(navegacion);

      // Mostrar el campo que necesite correccion
      // si la validacion impide enviar el formulario.
      form.addEventListener(
        'invalid',
        evento => {
          const indice = vistas.findIndex(
            vista => vista.contains(evento.target)
          );

          if (indice >= 0) {
            mostrarPaso(indice);
          }
        },
        true
      );

      mostrarPaso(0);

      if (!editable) {
        estado.textContent =
          'La configuración solo puede modificarse ' +
          'mientras la cotización esté en borrador.';

        form.querySelectorAll(
          'input, select, textarea'
        ).forEach(control => {
          control.disabled = true;
        });
      }

      form.addEventListener(
        'submit',
        async evento => {
          evento.preventDefault();

          if (!editable) return;

          const seleccionados = seleccion.value
            .split(/\r?\n/)
            .map(item => item.trim())
            .filter(Boolean);

          const cantidad = Number(modulos.value);
          const duracion = Number(horas.value);

          if (
            !Number.isSafeInteger(cantidad) ||
            cantidad < 1 ||
            cantidad > 12 ||
            !Number.isSafeInteger(duracion) ||
            duracion < 1 ||
            duracion > 80
          ) {
            estado.textContent =
              '❌ Revisa la cantidad de módulos y horas.';
            return;
          }

          if (
            seleccionados.length &&
            seleccionados.length !== cantidad
          ) {
            estado.textContent =
              '❌ Los módulos seleccionados deben ' +
              'coincidir con la cantidad indicada.';
            return;
          }

          let catalogoPersonalizado = [];

          try {
            const lineas = catalogo.value
              .split(/\r?\n/)
              .map(item => item.trim())
              .filter(Boolean);

            if (lineas.length > 12) {
              throw new Error(
                'El catálogo admite máximo 12 módulos.'
              );
            }

            catalogoPersonalizado = lineas.map(
              (linea, indice) => {
                const partes = linea
                  .split('|')
                  .map(item => item.trim());

                if (
                  partes.length !== 3 ||
                  partes.some(item => !item)
                ) {
                  throw new Error(
                    `Revisa el formato del catálogo ` +
                    `en la línea ${indice + 1}.`
                  );
                }

                return {
                  marca: partes[0],
                  nivel: partes[1],
                  tema: partes[2]
                };
              }
            );

          } catch (error) {
            estado.textContent =
              `❌ ${error.message}`;
            return;
          }

          guardar.disabled = true;
          estado.textContent =
            'Guardando configuración...';

          try {
            await solicitar(
              `${API}/${cotizacion.id}/pdf-config`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  tipo: tipo.value.trim(),
                  modulos: cantidad,
                  horas_por_modulo: duracion,
                  modulos_seleccionados: seleccionados,
                  catalogo_modulos:
                    catalogoPersonalizado,
                  metodologia:
                    metodologia.value.trim(),
                  experiencia_referencia:
                    experiencia.value.trim(),
                  incluir_fotos: fotos.checked,
                  incluir_dc3: dc3.checked,
                  precio_final_confirmado:
                    confirmado.checked
                })
              }
            );

            resumen.textContent =
              '✅ Configuración del PDF guardada.';

            await cargarHistorial();

          } catch (error) {
            estado.textContent =
              `❌ ${error.message}`;

          } finally {
            guardar.disabled = false;
          }
        }
      );

      contenedor.appendChild(form);

      return contenedor;
    }

    // =================================================
    // FOTOGRAFIAS OPCIONALES
    // =================================================

    function crearGestorFotos(cotizacion) {
      const editable =
        cotizacion.estado === 'borrador';

      const contenedor = document.createElement(
        'details'
      );

      contenedor.appendChild(
        elemento(
          'summary',
          'Administrar fotografías'
        )
      );

      const cuerpo = elemento('div');
      cuerpo.className = 'box';

      cuerpo.appendChild(
        elemento(
          'p',
          'Puedes guardar hasta cuatro fotografías ' +
          'diferentes para esta cotización. ' +
          'No se cargan imágenes automáticamente.'
        )
      );

      const ver = boton(
        'Ver / actualizar fotografías',
        cargarFotos
      );

      cuerpo.appendChild(ver);

      const estado = mensaje(cuerpo);

      const lista = elemento('div');
      cuerpo.appendChild(lista);

      let cargandoFotos = false;

      async function cargarFotos() {
        if (cargandoFotos) return;

        cargandoFotos = true;
        ver.disabled = true;

        estado.textContent =
          'Consultando fotografías...';

        try {
          const result = await solicitar(
            `${API}/${cotizacion.id}/fotos`
          );

          lista.replaceChildren();

          const items = Array.isArray(result.items)
            ? result.items
            : [];

          if (!items.length) {
            lista.appendChild(
              elemento(
                'p',
                'No hay fotografías cargadas.'
              )
            );
          }

          for (const foto of items) {
            const tarjeta = elemento('div');
            tarjeta.className = 'box';

            tarjeta.appendChild(
              elemento(
                'p',
                `Posición ${foto.orden}: ` +
                foto.nombre_original
              )
            );

            const imagen = document.createElement(
              'img'
            );

            imagen.src =
              `${API}/${cotizacion.id}/fotos/${foto.id}`;

            imagen.alt =
              `Fotografía ${foto.orden} de la cotización`;

            imagen.loading = 'lazy';

            imagen.style.maxWidth = '220px';
            imagen.style.maxHeight = '180px';
            imagen.style.objectFit = 'contain';

            tarjeta.appendChild(imagen);

            if (editable) {
              const eliminar = boton(
                'Eliminar fotografía',
                async () => {
                  const aceptar = window.confirm(
                    '¿Eliminar esta fotografía?'
                  );

                  if (!aceptar) return;

                  eliminar.disabled = true;

                  try {
                    await solicitar(
                      `${API}/${cotizacion.id}/fotos/${foto.id}`,
                      {
                        method: 'DELETE'
                      }
                    );

                    estado.textContent =
                      '✅ Fotografía eliminada.';

                    await cargarFotos();

                  } catch (error) {
                    estado.textContent =
                      `❌ ${error.message}`;
                  } finally {
                    eliminar.disabled = false;
                  }
                }
              );

              tarjeta.appendChild(eliminar);
            }

            lista.appendChild(tarjeta);
          }

          estado.textContent =
            `${items.length} fotografía(s) guardada(s).`;

        } catch (error) {
          estado.textContent =
            `❌ ${error.message}`;

        } finally {
          cargandoFotos = false;
          ver.disabled = false;
        }
      }

      if (editable) {
        const form = document.createElement('form');
        form.className = 'box';

        const posicion = campo(
          form,
          'Posición de la fotografía',
          'select',
          {
            opciones: [1, 2, 3, 4].map(
              numero => ({
                valor: numero,
                texto: `Fotografía ${numero}`
              })
            )
          }
        );

        const archivo = campo(
          form,
          'Seleccionar imagen JPG, PNG o WebP',
          'file'
        );

        archivo.accept =
          'image/jpeg,image/png,image/webp';

        archivo.required = true;

        form.appendChild(
          elemento(
            'p',
            'Tamaño máximo de subida: 8 MB. ' +
            'El servidor optimizará la fotografía.'
          )
        );

        const subir = elemento(
          'button',
          'Subir o reemplazar fotografía'
        );

        subir.type = 'submit';

        form.appendChild(subir);

        const estadoSubida = mensaje(form);

        form.addEventListener(
          'submit',
          async evento => {
            evento.preventDefault();

            if (!archivo.files?.length) {
              estadoSubida.textContent =
                'Selecciona una imagen.';
              return;
            }

            const imagen = archivo.files[0];

            if (imagen.size > 8 * 1024 * 1024) {
              estadoSubida.textContent =
                '❌ La imagen supera 8 MB.';
              return;
            }

            if (
              ![
                'image/jpeg',
                'image/png',
                'image/webp'
              ].includes(imagen.type)
            ) {
              estadoSubida.textContent =
                '❌ Formato no permitido.';
              return;
            }

            subir.disabled = true;
            estadoSubida.textContent =
              'Subiendo fotografía...';

            try {
              const datos = new FormData();

              datos.append(
                'orden',
                posicion.value
              );

              datos.append(
                'foto',
                imagen
              );

              await solicitar(
                `${API}/${cotizacion.id}/fotos`,
                {
                  method: 'POST',
                  body: datos
                }
              );

              archivo.value = '';

              estadoSubida.textContent =
                '✅ Fotografía guardada.';

              await cargarFotos();

            } catch (error) {
              estadoSubida.textContent =
                `❌ ${error.message}`;

            } finally {
              subir.disabled = false;
            }
          }
        );

        cuerpo.appendChild(form);
      }

      contenedor.appendChild(cuerpo);

      return contenedor;
    }

    // =================================================
    // MOSTRAR COTIZACION EXISTENTE
    // =================================================

    function crearTarjeta(cotizacion) {
      const tarjeta = elemento('article');
      tarjeta.className = 'box';

      tarjeta.appendChild(
        elemento(
          'h4',
          `Cotización · Versión ${cotizacion.version}`
        )
      );

      tarjeta.appendChild(
        elemento(
          'p',
          `Importe: ${moneda(
            cotizacion.importe,
            cotizacion.moneda
          )}`
        )
      );

      tarjeta.appendChild(
        elemento(
          'p',
          `Estado: ${cotizacion.estado}`
        )
      );

      tarjeta.appendChild(
        elemento(
          'p',
          `Emisión: ${fechaTexto(
            cotizacion.fecha_emision
          )}`
        )
      );

      tarjeta.appendChild(
        elemento(
          'p',
          `Vencimiento: ${fechaTexto(
            cotizacion.fecha_vencimiento
          )}`
        )
      );

      const confirmado =
        cotizacion.precio_final_confirmado === true;

      tarjeta.appendChild(
        elemento(
          'p',
          confirmado
            ? '✅ Precio final con IVA confirmado.'
            : '⚠️ Falta confirmar precio final con IVA.'
        )
      );

      const selectorEstado = campo(
        tarjeta,
        'Estado comercial',
        'select',
        {
          valor: cotizacion.estado,
          opciones: ESTADOS.map(
            estado => ({
              valor: estado,
              texto: estado
            })
          )
        }
      );

      const actualizarEstado = boton(
        'Guardar estado',
        async () => {
          const nuevoEstado = selectorEstado.value;

          if (
            nuevoEstado === 'aceptada' &&
            !window.confirm(
              '¿Confirmas que el cliente aceptó la propuesta?'
            )
          ) {
            return;
          }

          actualizarEstado.disabled = true;

          try {
            await solicitar(
              `${API}/${cotizacion.id}/estado`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  estado: nuevoEstado
                })
              }
            );

            resumen.textContent =
              '✅ Estado comercial actualizado.';

            await cargarHistorial();

          } catch (error) {
            resumen.textContent =
              `❌ ${error.message}`;

          } finally {
            actualizarEstado.disabled = false;
          }
        }
      );

      tarjeta.appendChild(actualizarEstado);

      tarjeta.appendChild(
        crearConfigurador(cotizacion)
      );

      tarjeta.appendChild(
        crearGestorFotos(cotizacion)
      );

      const mensajePDF = mensaje(tarjeta);

      const descargar = boton(
        '📄 Descargar PDF corporativo',
        async () => {
          descargar.disabled = true;

          try {
            await descargarPDF(
              cotizacion,
              mensajePDF
            );
          } finally {
            descargar.disabled = !confirmado;
          }
        }
      );

      descargar.disabled = !confirmado;

      tarjeta.appendChild(descargar);

      if (!confirmado) {
        mensajePDF.textContent =
          'Guarda la configuración y confirma ' +
          'el precio final antes de generar el PDF.';
      }

      return tarjeta;
    }

    // =================================================
    // CONSULTAR HISTORIAL
    // =================================================

    async function cargarHistorial() {
      if (cargando) return;

      cargando = true;
      actualizar.disabled = true;
      resumen.textContent = 'Cargando cotizaciones...';

      try {
        const result = await solicitar(
          `${API}/solicitudes/${solicitudId}`
        );

        const items = Array.isArray(result.items)
          ? result.items
          : [];

        historial.replaceChildren();

        if (!items.length) {
          historial.appendChild(
            elemento(
              'p',
              'No hay cotizaciones registradas.'
            )
          );
        }

        for (const cotizacion of items) {
          historial.appendChild(
            crearTarjeta(cotizacion)
          );
        }

        resumen.textContent =
          `${items.length} versión(es) registrada(s).`;

      } catch (error) {
        resumen.textContent =
          `❌ ${error.message}`;

      } finally {
        cargando = false;
        actualizar.disabled = false;
      }
    }

    return panel;
  }

  // ===================================================
  // EXPORTAR MODULO PARA ADMIN.JS
  // ===================================================

  window.NexalvoCotizaciones = {
    crearPanel
  };

})();
