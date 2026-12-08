'use strict';

const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// ==================================================
// NEXALVO INDUSTRIAL - CATÁLOGO DE CAPACITACIONES
// ==================================================

const courseNames = {
  powerbi: 'Análisis de datos con Power BI',
  loto: 'Bloqueo y Etiquetado (LOTO)',
  alturas: 'Trabajos en Alturas',
  montacargas: 'Operador de Montacargas',
  refrigeracion: 'Refrigeración Industrial',
  quimicos: 'Manejo Seguro de Productos Químicos',
  sga: 'Sistema Globalmente Armonizado (NOM-018-STPS)',
  agentes: 'Agentes Químicos Contaminantes'
};

const durations = {
  powerbi: 20,
  loto: 8,
  alturas: 8,
  montacargas: 6,
  refrigeracion: 20,
  quimicos: 5,
  sga: 8,
  agentes: 4
};

// ==================================================
// FUNCIONES AUXILIARES
// ==================================================

function formatMoney(value) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN'
  }).format(value);
}

function formatDate(value) {
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Mexico_City'
  }).format(new Date(value));
}

// ==================================================
// GENERADOR DE COTIZACIONES PDF
// ==================================================

function generateQuotationPDF(quotation, output) {

  const doc = new PDFDocument({
    size: 'A4',
    margins: {
      top: 45,
      bottom: 90,
      left: 50,
      right: 50
    },
    bufferPages: true
  });

  doc.pipe(output);

  // Colores corporativos
  const navy = '#142B45';
  const turquoise = '#00A9A5';
  const gray = '#596579';
  const dark = '#263445';

  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;

  const left = 50;
  const contentWidth = pageWidth - 100;

  // ==================================================
  // 1. ENCABEZADO CORPORATIVO
  // ==================================================

  const logoPath = path.resolve(
    __dirname,
    '../../public/assets/nexalvo-icon.png'
  );

  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, left, 40, {
      fit: [65, 65]
    });
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(23)
    .fillColor(navy)
    .text('NEXALVO', 130, 50);

  doc
    .font('Helvetica')
    .fontSize(11)
    .fillColor(turquoise)
    .text('INDUSTRIAL', 132, 78);

  doc
    .moveTo(left, 120)
    .lineTo(pageWidth - 50, 120)
    .strokeColor(turquoise)
    .lineWidth(2)
    .stroke();

  // ==================================================
  // 2. TÍTULO Y FOLIO
  // ==================================================

  doc
    .font('Helvetica-Bold')
    .fontSize(18)
    .fillColor(navy)
    .text(
      'PROPUESTA DE CAPACITACIÓN',
      left,
      140,
      { width: contentWidth }
    );

  const folio =
    `NX-COT-${String(quotation.id).padStart(5, '0')}`;

  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(gray)
    .text(`Folio: ${folio}`, left, 172);

  doc.text(
    `Fecha: ${formatDate(new Date())}`,
    left,
    188
  );

  // ==================================================
  // 3. DATOS DEL CLIENTE
  // ==================================================

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(navy)
    .text('DATOS DEL CLIENTE', left, 220);

  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(dark);

  doc.text(
    `Empresa: ${quotation.company}`,
    left,
    242,
    { width: contentWidth }
  );

  doc.text(
    `Contacto: ${quotation.person}`,
    left,
    258,
    { width: contentWidth }
  );

  doc.text(
    `Correo: ${quotation.email}`,
    left,
    274,
    { width: contentWidth }
  );

  doc.text(
    `Ubicación: ${quotation.location || 'Por confirmar'}`,
    left,
    290,
    { width: contentWidth }
  );

  // ==================================================
  // 4. SERVICIO PROPUESTO
  // ==================================================

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(navy)
    .text('SERVICIO PROPUESTO', left, 322);

  const courseName =
    courseNames[quotation.course] || quotation.course;

  const duration = durations[quotation.course];

  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(dark);

  doc.text(
    `Curso: ${courseName}`,
    left,
    345,
    { width: contentWidth }
  );

  doc.text(
    `Duración: ${duration || 'Por confirmar'} horas`,
    left,
    361
  );

  doc.text(
    `Participantes: ${quotation.participants}`,
    left,
    377
  );

  doc.text(
    'Modalidad: Por confirmar',
    left,
    393
  );

  doc
    .fontSize(9)
    .fillColor(gray)
    .text(
      'Capacitación dirigida al personal designado por la empresa, ' +
      'con actividades teóricas y prácticas según el contenido del curso.',
      left,
      420,
      {
        width: contentWidth,
        align: 'justify'
      }
    );

  // ==================================================
  // 5. IMPORTE DE LA CAPACITACIÓN
  // ==================================================

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(navy)
    .text('INVERSIÓN', left, 475);

  const amount = quotation.amount;

  if (amount !== null && amount !== undefined) {

    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor(turquoise)
      .text(
        formatMoney(Number(amount)),
        left,
        498
      );

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(gray)
      .text(
        'Importe registrado en MXN. Impuestos por confirmar.',
        left,
        530,
        { width: contentWidth }
      );

  } else {

    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor(gray)
      .text(
        'Importe pendiente de autorización.',
        left,
        500
      );

  }

  // ==================================================
  // 6. CONDICIONES COMERCIALES
  // ==================================================

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(navy)
    .text('CONDICIONES COMERCIALES', left, 570);

  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(dark);

  const conditions = [
    'Fecha y horario sujetos a confirmación.',
    'Lugar de capacitación por acordar con el cliente.',
    'Condiciones de pago por confirmar.',
    'Vigencia de la propuesta por confirmar.',
    'Entregables y constancias sujetos al alcance acordado.'
  ];

  let conditionY = 594;

  conditions.forEach((condition) => {

    doc.text(
      `• ${condition}`,
      left + 5,
      conditionY,
      { width: contentWidth - 10 }
    );

    conditionY += 18;

  });

  // ==================================================
  // 7. PIE DE PÁGINA
  // ==================================================

  const footerY = pageHeight - 75;

  doc
    .moveTo(left, footerY)
    .lineTo(pageWidth - 50, footerY)
    .strokeColor(turquoise)
    .lineWidth(1)
    .stroke();

  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(gray)
    .text(
      'NEXALVO INDUSTRIAL | nexalvogroup.com',
      left,
      footerY + 12,
      {
        width: contentWidth,
        height: 15,
        align: 'center',
        lineBreak: false
      }
    );

  // ==================================================
  // FINALIZAR DOCUMENTO
  // ==================================================

  doc.end();

}

module.exports = {
  generateQuotationPDF
};