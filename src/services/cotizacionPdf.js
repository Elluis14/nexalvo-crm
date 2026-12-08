'use strict';

// =====================================================
// NEXALVO INDUSTRIAL
// GENERADOR DE COTIZACIONES PDF
// Modulo 16
//
// - Cotizaciones con texto seleccionable
// - Diseño corporativo
// - Catalogo dinamico
// - Fotografias opcionales
// - Sin precios internos ni comisiones
// =====================================================

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const COLOR = {
  navy: '#092F5E',
  deep: '#06264D',
  turquoise: '#00AAAD',
  aqua: '#E6F5F5',
  ink: '#20364D',
  muted: '#64768A',
  line: '#D9E5EB',
  pale: '#F4F8FB',
  white: '#FFFFFF'
};

const PAGE_WIDTH = 595.28;
const LEFT = 45;
const RIGHT = PAGE_WIDTH - 45;
const CONTENT_WIDTH = RIGHT - LEFT;

// =====================================================
// FUNCIONES GENERALES
// =====================================================

function texto(value, max = 400) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function obtenerConfig(cotizacion) {
  const value = cotizacion.datos_pdf;

  return (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) ? value : {};
}

function formatearFecha(value) {
  if (!value) return 'Por definir';

  const iso = value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);

  const match =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

  return match
    ? `${match[3]}/${match[2]}/${match[1]}`
    : 'Por definir';
}

function formatearImporte(cotizacion) {
  const valor = Number(cotizacion.importe);

  const moneda = cotizacion.moneda === 'USD'
    ? 'USD'
    : 'MXN';

  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error(
      'El importe final de la cotizacion es invalido.'
    );
  }

  const numero = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(valor);

  return `${moneda} $${numero}`;
}

function escribir(
  doc,
  value,
  x,
  y,
  width,
  size = 10,
  color = COLOR.ink,
  bold = false,
  options = {}
) {
  doc
    .font(bold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(size)
    .fillColor(color)
    .text(texto(value, 2000), x, y, {
      width,
      lineBreak: false,
      ellipsis: true,
      ...options
    });
}

function linea(doc, y) {
  doc
    .moveTo(LEFT, y)
    .lineTo(RIGHT, y)
    .lineWidth(0.8)
    .strokeColor(COLOR.line)
    .stroke();
}

function tituloSeccion(doc, titulo, y) {
  escribir(
    doc,
    titulo,
    LEFT,
    y,
    CONTENT_WIDTH,
    12,
    COLOR.navy,
    true
  );

  doc
    .rect(LEFT, y + 23, 31, 3)
    .fill(COLOR.turquoise);
}

// =====================================================
// ENCABEZADO CORPORATIVO
// =====================================================

function dibujarEncabezado(doc, cotizacion) {
  const logo = path.resolve(
    __dirname,
    '../../public/assets/nexalvo-icon.png'
  );

  if (fs.existsSync(logo)) {
    try {
      doc.image(logo, LEFT, 31, {
        fit: [51, 54]
      });
    } catch (error) {
      doc
        .rect(LEFT, 35, 47, 47)
        .fill(COLOR.turquoise);
    }
  } else {
    doc
      .rect(LEFT, 35, 47, 47)
      .fill(COLOR.turquoise);
  }

  escribir(
    doc,
    'NEXALVO',
    106,
    36,
    214,
    22,
    COLOR.navy,
    true
  );

  escribir(
    doc,
    'INDUSTRIAL',
    108,
    66,
    180,
    9,
    COLOR.turquoise,
    true
  );

  const folio =
    `NX-COT-${texto(cotizacion.id, 14)}` +
    ` / V${texto(cotizacion.version || 1, 4)}`;

  escribir(
    doc,
    'PROPUESTA TÉCNICO-COMERCIAL',
    332,
    37,
    216,
    9,
    COLOR.navy,
    true,
    { align: 'right' }
  );

  escribir(
    doc,
    folio,
    333,
    56,
    215,
    8.5,
    COLOR.muted,
    false,
    { align: 'right' }
  );

  escribir(
    doc,
    formatearFecha(cotizacion.fecha_emision),
    333,
    73,
    215,
    8.5,
    COLOR.muted,
    false,
    { align: 'right' }
  );

  linea(doc, 108);
}

function dibujarPie(doc, pagina, total) {
  linea(doc, 792);

  escribir(
    doc,
    'NEXALVO INDUSTRIAL  |  nexalvogroup.com',
    LEFT,
    806,
    375,
    8,
    COLOR.navy,
    true
  );

  escribir(
    doc,
    `Página ${pagina} de ${total}`,
    RIGHT - 120,
    806,
    120,
    8,
    COLOR.muted,
    false,
    { align: 'right' }
  );
}

// =====================================================
// CONFIGURACION DE MODULOS
// =====================================================

function numeroPositivo(value, defecto, limite) {
  const numero = Number(value);

  return (
    Number.isSafeInteger(numero) &&
    numero > 0 &&
    numero <= limite
  ) ? numero : defecto;
}

function modulosSeleccionados(config) {
  if (!Array.isArray(config.modulos_seleccionados)) {
    return [];
  }

  return config.modulos_seleccionados
    .slice(0, 12)
    .map(item => {
      if (typeof item === 'string') {
        return texto(item, 95);
      }

      if (!item || typeof item !== 'object') {
        return '';
      }

      return texto(
        [
          item.marca,
          item.nivel,
          item.nombre
        ].filter(Boolean).join(' - '),
        95
      );
    })
    .filter(Boolean);
}

function obtenerDatosBase(cotizacion) {
  const config = obtenerConfig(cotizacion);

  const tipo = texto(
    config.tipo ||
    cotizacion.course ||
    'Capacitación industrial',
    70
  );

  const esPLC = /\bplc\b/i.test(tipo);

  const modulos = modulosSeleccionados(config);

  const cantidad = numeroPositivo(
    config.modulos,
    modulos.length || 1,
    12
  );

  const horas = numeroPositivo(
    config.horas_por_modulo,
    esPLC ? 18 : 8,
    80
  );

  const totalModulos = modulos.length
    ? modulos.length
    : cantidad;

  return {
    config,
    tipo,
    esPLC,
    modulos,
    cantidad: totalModulos,
    horas,
    totalHoras: totalModulos * horas
  };
}

// =====================================================
// CATALOGO PLC - 12 MODULOS INFORMATIVOS
// =====================================================

function catalogoPLC() {
  const temas = {
    'Allen-Bradley': [
      'Arquitectura, entradas/salidas y lógica Ladder',
      'Tags, temporizadores, contadores y subrutinas',
      'Diagnóstico, comunicaciones e integración'
    ],
    Siemens: [
      'TIA Portal, hardware S7 y fundamentos LAD',
      'FB, FC, DB, señales analógicas y monitoreo',
      'Arquitectura, comunicación y puesta en marcha'
    ],
    Mitsubishi: [
      'Entorno GX Works, arquitectura y Ladder',
      'Registros, secuencias, temporizadores y fallas',
      'Tratamiento de datos e integración avanzada'
    ],
    Omron: [
      'Software según familia, E/S y lógica básica',
      'Temporizadores, contadores y diagnóstico',
      'Programación modular y comunicaciones'
    ]
  };

  const niveles = [
    'Básico',
    'Intermedio',
    'Avanzado'
  ];

  return Object.entries(temas).flatMap(
    ([marca, descripciones]) =>
      niveles.map((nivel, index) => ({
        marca,
        nivel,
        tema: descripciones[index]
      }))
  );
}

function obtenerCatalogo(datos) {
  const lista = datos.config.catalogo_modulos;

  if (Array.isArray(lista) && lista.length) {
    return lista.slice(0, 12).map(item => {
      if (typeof item === 'string') {
        return {
          marca: datos.tipo,
          nivel: 'Módulo',
          tema: texto(item, 105)
        };
      }

      return {
        marca: texto(item?.marca || datos.tipo, 28),
        nivel: texto(item?.nivel || 'Módulo', 22),
        tema: texto(
          item?.tema || item?.descripcion || '',
          105
        )
      };
    });
  }

  return datos.esPLC ? catalogoPLC() : [];
}

// =====================================================

// ==============================================
// NEXALVO - DISENO CORPORATIVO DE COTIZACIONES
// ==============================================

function nxParrafo(
  doc, contenido, x, y, ancho,
  tam = 9, alto = 48,
  negrita = false,
  color = COLOR.ink
) {
  doc
    .font(negrita ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(tam)
    .fillColor(color)
    .text(texto(contenido, 1500), x, y, {
      width: ancho,
      height: alto,
      lineBreak: true,
      ellipsis: true
    });
}

function nxEtiqueta(
  doc, valor, x, y, ancho,
  tam = 8, color = COLOR.muted
) {
  escribir(
    doc, valor, x, y, ancho,
    tam, color, true
  );
}

function nxLista(
  doc, items, x, y, ancho,
  tam = 8.7, paso = 34
) {
  items.forEach((item, i) => {
    const posicion = y + i * paso;

    doc
      .circle(x + 4, posicion + 5, 2.3)
      .fill(COLOR.turquoise);

    nxParrafo(
      doc, item,
      x + 15, posicion,
      ancho - 15,
      tam, paso - 3
    );
  });
}

function nxTextoModulo(item) {
  if (typeof item === 'string') {
    return texto(item, 180);
  }

  if (!item || typeof item !== 'object') {
    return '';
  }

  return texto(
    [
      item.marca,
      item.nivel,
      item.nombre || item.tema
    ].filter(Boolean).join(' - '),
    180
  );
}

// PAGINA 1 - PROPUESTA COMERCIAL
// =====================================================

function paginaComercial(
  doc,
  cotizacion,
  datos,
  totalPaginas
) {

  dibujarEncabezado(doc, cotizacion);

  const c = datos.config || {};

  const seleccion = Array.isArray(
    c.modulos_seleccionados
  )
    ? c.modulos_seleccionados
        .map(nxTextoModulo)
        .filter(Boolean)
    : datos.modulos;

  const cliente = texto(
    cotizacion.company || 'Empresa por definir',
    90
  );

  const modalidad = texto(
    c.modalidad || 'Presencial / in-company',
    70
  );

  const moneda = cotizacion.moneda === 'USD'
    ? 'Dolares estadounidenses (USD)'
    : 'Pesos mexicanos (MXN)';

  const titulo = datos.esPLC
    ? 'Propuesta de capacitacion en PLC'
    : 'Propuesta de capacitacion: ' + datos.tipo;

  const introduccion = c.introduccion || (
    datos.esPLC
      ? 'Programa presencial de entrenamiento tecnico ' +
        'con niveles Basico, Intermedio y Avanzado, ' +
        'disponible para Allen-Bradley, Siemens, ' +
        'Mitsubishi y Omron.'
      : 'Programa de capacitacion industrial disenado ' +
        'para desarrollar competencias tecnicas mediante ' +
        'formacion aplicada, ejercicios y evaluacion.'
  );

  // ENCABEZADO COMERCIAL

  nxEtiqueta(
    doc,
    'AUTOMATIZACION INDUSTRIAL / FORMACION TECNICA',
    LEFT + 5, 127,
    CONTENT_WIDTH - 10,
    9, COLOR.turquoise
  );

  nxParrafo(
    doc, titulo,
    LEFT + 5, 151,
    CONTENT_WIDTH - 10,
    22, 55,
    true, COLOR.navy
  );

  nxParrafo(
    doc, introduccion,
    LEFT + 5, 204,
    CONTENT_WIDTH - 10,
    9.2, 42
  );

  // DATOS DE LA EMPRESA

  doc.rect(
    LEFT, 259,
    CONTENT_WIDTH, 49
  ).fill(COLOR.pale);

  const columnas = [
    LEFT + 14,
    LEFT + 198,
    LEFT + 366
  ];

  nxEtiqueta(
    doc, 'CLIENTE',
    columnas[0], 269, 170, 7.4
  );

  nxEtiqueta(
    doc, 'MODALIDAD',
    columnas[1], 269, 152, 7.4
  );

  nxEtiqueta(
    doc, 'MONEDA',
    columnas[2], 269, 124, 7.4
  );

  nxParrafo(
    doc, cliente,
    columnas[0], 283,
    170, 8.2, 23
  );

  nxParrafo(
    doc, modalidad,
    columnas[1], 283,
    150, 8.2, 23
  );

  nxParrafo(
    doc, moneda,
    columnas[2], 283,
    125, 8, 23
  );

  // INDICADORES DE CAPACITACION

  const valores = [
    [
      datos.cantidad + ' modulos',
      seleccion.length
        ? 'Seleccionados'
        : 'A seleccionar'
    ],
    [
      datos.horas + ' horas',
      'Por modulo'
    ],
    [
      datos.totalHoras + ' horas',
      'Duracion contratada'
    ]
  ];

  valores.forEach(([numero, subtitulo], i) => {
    const x = LEFT + i * 171;

    doc.rect(
      x, 325, 163, 61
    ).fill(COLOR.pale);

    nxParrafo(
      doc, numero,
      x + 7, 339,
      149, 13.5, 22,
      true, COLOR.navy
    );

    nxParrafo(
      doc, subtitulo,
      x + 7, 363,
      149, 7.7, 15,
      false, COLOR.muted
    );
  });

  // ALCANCE DE LA PROPUESTA

  nxParrafo(
    doc,
    'Alcance de la propuesta',
    LEFT + 5, 403,
    CONTENT_WIDTH - 10,
    12, 22,
    true, COLOR.navy
  );

  const alcance = c.alcance || (
    seleccion.length
      ? 'Se contempla la imparticion de ' +
        datos.cantidad + ' modulo(s) de ' +
        datos.horas + ' horas cada uno (' +
        datos.totalHoras + ' horas en total). ' +
        'Modulos: ' + seleccion.join('; ') + '.'
      : 'Se cotiza la imparticion de ' +
        datos.cantidad + ' modulo(s) de ' +
        datos.horas + ' horas cada uno (' +
        datos.totalHoras + ' horas en total). ' +
        'La seleccion del contenido tecnico y ' +
        'el calendario se confirmara con el cliente.'
  );

  nxParrafo(
    doc, alcance,
    LEFT + 5, 427,
    CONTENT_WIDTH - 10,
    8.8, 54
  );

  // INVERSION FINAL

  doc
    .roundedRect(
      LEFT, 491,
      CONTENT_WIDTH, 92, 4
    )
    .fill(COLOR.aqua);

  doc
    .rect(
      LEFT, 491, 4, 92
    )
    .fill(COLOR.turquoise);

  nxEtiqueta(
    doc,
    'INVERSION TOTAL DEL SERVICIO',
    LEFT + 19, 505,
    CONTENT_WIDTH - 38,
    9, COLOR.navy
  );

  nxParrafo(
    doc,
    formatearImporte(cotizacion),
    LEFT + 19, 524,
    CONTENT_WIDTH - 38,
    26, 39,
    true, COLOR.navy
  );

  nxParrafo(
    doc,
    'Precio final con IVA incluido.',
    LEFT + 19, 563,
    CONTENT_WIDTH - 38,
    8, 14,
    false, COLOR.muted
  );

  // SERVICIOS INCLUIDOS

  nxParrafo(
    doc,
    'El servicio incluye',
    LEFT + 5, 599,
    CONTENT_WIDTH - 10,
    12, 20,
    true, COLOR.navy
  );

  const items = [
    'Capacitacion presencial, demostraciones, ' +
    'ejercicios guiados y evaluacion de aprendizaje.',

    datos.esPLC
      ? 'Equipo PLC didactico Allen-Bradley, Siemens ' +
        'y Mitsubishi disponible segun los modulos acordados.'
      : 'Material didactico y actividades de aprendizaje ' +
        'conforme a los objetivos contratados.',

    'Material de apoyo y ejercicios practicos ' +
    'acordes con el nivel seleccionado.',

    c.incluir_dc3 === true
      ? 'Constancia DC-3 para participantes que acrediten, ' +
        'sujeta al curso registrado y requisitos aplicables.'
      : 'Constancia de participacion o evidencia de ' +
        'evaluacion conforme a lo acordado.',

    datos.esPLC
      ? 'Para practicas fisicas con Omron, el equipo, ' +
        'software y licencias se confirmaran con el cliente.'
      : 'Sede, equipo, calendario y recursos adicionales ' +
        'se confirmaran antes de impartir el curso.'
  ];

  nxLista(
    doc, items,
    LEFT + 5, 626,
    CONTENT_WIDTH - 10,
    8.4, 29
  );

  dibujarPie(
    doc, 1, totalPaginas
  );

}

// =====================================================
// PAGINA 2 - CATALOGO Y CONDICIONES
// =====================================================

function paginaCatalogo(
  doc,
  cotizacion,
  datos,
  totalPaginas
) {

  doc.addPage();

  dibujarEncabezado(doc, cotizacion);

  const catalogo = obtenerCatalogo(datos);

  const seleccion = Array.isArray(
    datos.config.modulos_seleccionados
  )
    ? datos.config.modulos_seleccionados
        .map(nxTextoModulo)
        .filter(Boolean)
    : datos.modulos;

  nxEtiqueta(
    doc,
    'CATALOGO INFORMATIVO / CONTENIDO TECNICO',
    LEFT + 5, 128,
    CONTENT_WIDTH - 10,
    11, COLOR.navy
  );

  nxParrafo(
    doc,
    catalogo.length
      ? 'Opciones de capacitacion por plataforma'
      : 'Contenido de la capacitacion',
    LEFT + 5, 158,
    CONTENT_WIDTH - 10,
    12, 24,
    true, COLOR.navy
  );

  const aviso = catalogo.length
    ? 'El catalogo presenta ' + catalogo.length +
      ' opciones informativas. Esta cotizacion contempla ' +
      'solamente ' + datos.cantidad + ' modulo(s), ' +
      (seleccion.length
        ? 'identificados en la propuesta.'
        : 'a seleccionar con el cliente.')
    : 'El contenido definitivo se ajustara a las ' +
      'necesidades del cliente y al temario acordado.';

  nxParrafo(
    doc, aviso,
    LEFT + 5, 183,
    CONTENT_WIDTH - 10,
    8.8, 36
  );

  let y = 234;

  // TABLA DE CATALOGO

  if (catalogo.length) {
    doc.rect(
      LEFT, y,
      CONTENT_WIDTH, 29
    ).fill(COLOR.navy);

    nxEtiqueta(
      doc, 'PLATAFORMA',
      LEFT + 10, y + 9,
      125, 8.2, COLOR.white
    );

    nxEtiqueta(
      doc, 'NIVEL',
      LEFT + 145, y + 9,
      90, 8.2, COLOR.white
    );

    nxEtiqueta(
      doc, 'TEMARIO DE REFERENCIA',
      LEFT + 237, y + 9,
      258, 8.2, COLOR.white
    );

    y += 29;

    const filas = catalogo.slice(0, 12);

    const altoFila = filas.length > 9
      ? 29
      : 35;

    filas.forEach((item, i) => {
      if (i % 2 === 0) {
        doc.rect(
          LEFT, y,
          CONTENT_WIDTH, altoFila
        ).fill(COLOR.pale);
      }

      nxParrafo(
        doc, item.marca,
        LEFT + 9, y + 6,
        128, 8.1,
        altoFila - 9,
        true, COLOR.navy
      );

      nxParrafo(
        doc, item.nivel,
        LEFT + 145, y + 6,
        85, 8.1,
        altoFila - 9
      );

      nxParrafo(
        doc, item.tema,
        LEFT + 237, y + 4,
        258, 7.4,
        altoFila - 5
      );

      y += altoFila;
    });

  } else {
    doc
      .roundedRect(
        LEFT, y,
        CONTENT_WIDTH, 105, 5
      )
      .fill(COLOR.pale);

    nxParrafo(
      doc, datos.tipo,
      LEFT + 14, y + 15,
      CONTENT_WIDTH - 28,
      14, 26,
      true, COLOR.navy
    );

    nxParrafo(
      doc,
      cotizacion.descripcion ||
      datos.config.descripcion ||
      'Programa teorico-practico y evaluacion.',
      LEFT + 14, y + 44,
      CONTENT_WIDTH - 28,
      9.2, 52
    );

    y += 116;
  }

  // CONDICIONES COMERCIALES

  const yCond = Math.min(
    y + 20, 655
  );

  nxParrafo(
    doc,
    'Condiciones de imparticion',
    LEFT + 5, yCond,
    CONTENT_WIDTH - 10,
    11, 22,
    true, COLOR.navy
  );

  const condiciones =
    cotizacion.condiciones ||
    'Constancias DC-3 unicamente cuando proceda ' +
    'conforme al registro y requisitos aplicables. ' +
    'La empresa proporcionara un area segura. ' +
    'Sede, calendario, participantes, materiales ' +
    'y equipos se confirmaran antes del inicio. ' +
    'Vigencia y pago sujetos a lo acordado.';

  nxParrafo(
    doc, condiciones,
    LEFT + 5, yCond + 27,
    CONTENT_WIDTH - 10,
    8.5,
    Math.max(
      30,
      779 - (yCond + 27)
    )
  );

  dibujarPie(
    doc, 2, totalPaginas
  );

}

// =====================================================
// FOTOGRAFIAS OPCIONALES
// =====================================================

function seleccionarFotos(fotos) {
  if (!Array.isArray(fotos)) {
    return [];
  }

  return fotos
    .filter(foto =>
      foto &&
      Buffer.isBuffer(foto.contenido) &&
      foto.contenido.length <= 2000000 &&
      foto.mime_type === 'image/jpeg'
    )
    .sort(
      (a, b) =>
        Number(a.orden || 0) -
        Number(b.orden || 0)
    )
    .slice(0, 4);
}

function paginaFotografias(
  doc,
  cotizacion,
  datos,
  fotos,
  totalPaginas
) {
  doc.addPage();

  dibujarEncabezado(doc, cotizacion);

  tituloSeccion(
    doc,
    'EVIDENCIA FOTOGRÁFICA',
    128
  );

  escribir(
    doc,
    'Imágenes seleccionadas para acompañar ' +
    'esta propuesta. Su inclusión es opcional.',
    LEFT,
    166,
    CONTENT_WIDTH,
    10,
    COLOR.muted,
    false,
    {
      lineBreak: true,
      height: 32
    }
  );

  // Referencia comercial opcional.
  // No incluye nombres de clientes automaticamente.

  const referencia = texto(
    datos.config.experiencia_referencia,
    190
  );

  if (referencia) {
    doc
      .roundedRect(
        LEFT,
        196,
        CONTENT_WIDTH,
        52,
        7
      )
      .fill(COLOR.aqua);

    escribir(
      doc,
      referencia,
      LEFT + 16,
      211,
      CONTENT_WIDTH - 32,
      10,
      COLOR.navy,
      true
    );
  }

  const anchoFoto = 242;
  const altoFoto = 221;
  const espacio = 19;

  const inicioY = referencia ? 268 : 218;

  fotos.forEach((foto, index) => {
    const columna = index % 2;
    const fila = Math.floor(index / 2);

    const x = LEFT +
      columna * (anchoFoto + espacio);

    const y = inicioY + fila * 246;

    doc
      .roundedRect(
        x,
        y,
        anchoFoto,
        altoFoto,
        6
      )
      .fill(COLOR.pale);

    doc.image(
      foto.contenido,
      x + 5,
      y + 5,
      {
        fit: [
          anchoFoto - 10,
          altoFoto - 10
        ],
        align: 'center',
        valign: 'center'
      }
    );

    escribir(
      doc,
      `Fotografía ${index + 1}`,
      x,
      y + altoFoto + 5,
      anchoFoto,
      8,
      COLOR.muted
    );
  });

  dibujarPie(
    doc,
    totalPaginas,
    totalPaginas
  );
}

// =====================================================
// CREAR PDF EN MEMORIA
// =====================================================

function generarCotizacionPDF(
  cotizacion,
  fotos = []
) {
  if (
    !cotizacion ||
    typeof cotizacion !== 'object'
  ) {
    return Promise.reject(
      new Error('Faltan los datos de la cotizacion.')
    );
  }

  if (cotizacion.precio_final_confirmado !== true) {
    return Promise.reject(
      new Error(
        'Falta confirmar el precio final con IVA.'
      )
    );
  }

  const datos = obtenerDatosBase(cotizacion);

  // Las fotos se usan EXCLUSIVAMENTE si el usuario
  // habilito la opcion para esta cotizacion.

  const adjuntos =
    datos.config.incluir_fotos === true
      ? seleccionarFotos(fotos)
      : [];

  const totalPaginas = adjuntos.length ? 3 : 2;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0
      },
      autoFirstPage: true,
      info: {
        Title:
          'Cotizacion Nexalvo - ' +
          texto(cotizacion.company, 80),
        Author: 'Nexalvo Industrial',
        Subject:
          'Propuesta tecnico-comercial de capacitacion'
      }
    });

    const partes = [];

    doc.on('data', parte => {
      partes.push(parte);
    });

    doc.once('end', () => {
      resolve(Buffer.concat(partes));
    });

    doc.once('error', reject);

    try {
      paginaComercial(
        doc,
        cotizacion,
        datos,
        totalPaginas
      );

      paginaCatalogo(
        doc,
        cotizacion,
        datos,
        totalPaginas
      );

      if (adjuntos.length) {
        paginaFotografias(
          doc,
          cotizacion,
          datos,
          adjuntos,
          totalPaginas
        );
      }

      doc.end();

    } catch (error) {
      reject(error);
    }
  });
}

// =====================================================
// ENTREGAR PDF DESDE EXPRESS
// =====================================================

async function escribirCotizacionPDF(
  res,
  cotizacion,
  fotos = []
) {
  const archivo = await generarCotizacionPDF(
    cotizacion,
    fotos
  );

  const id = texto(
    cotizacion.id,
    24
  ).replace(/[^\w-]/g, '') || 'cotizacion';

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition':
      `attachment; filename="Nexalvo_Cotizacion_${id}.pdf"`,
    'Cache-Control': 'private, no-store',
    'Content-Length': String(archivo.length)
  });

  res.status(200).end(archivo);
}

module.exports = {
  generarCotizacionPDF,
  escribirCotizacionPDF
};
