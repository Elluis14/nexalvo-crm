'use strict';require('dotenv').config();
const express=require('express'),helmet=require('helmet'),rateLimit=require('express-rate-limit'),session=require('express-session'),PgSession=require('connect-pg-simple')(session),bcrypt=require('bcryptjs'),crypto=require('crypto'),path=require('path');
const {pool,init}=require('./db');
const { createEmpresasRouter } = require('../routes/empresas');
const { createContactosRouter } = require('../routes/contactos');
const { createVinculacionesRouter } = require('../routes/vinculaciones');
const { generateQuotationPDF } = require('../services/quotationPdf');
const app=express();
const courseNames={powerbi:'Análisis de datos con Power BI',loto:'LOTO: candadeo y etiquetado',alturas:'Trabajos en alturas',montacargas:'Operador de montacargas',refrigeracion:'Refrigeración industrial',quimicos:'Seguridad en el manejo de químicos',sga:'SGA / NOM-018-STPS',agentes:'Agentes químicos contaminantes del ambiente laboral'};

// NEXALVO: Catalogo comercial de 44 cursos.
// Conserva tambien los codigos historicos del CRM.
Object.assign(
  courseNames,
  Object.fromEntries(
    require('../../public/catalogo-44.json')
      .map(c => [c.id, c.name])
  )
);

for(const key of ['DATABASE_URL','SESSION_SECRET','ADMIN_EMAIL','ADMIN_PASSWORD_HASH'])if(!process.env[key])throw Error('Falta variable segura '+key);if(process.env.SESSION_SECRET.length<32)throw Error('SESSION_SECRET debe tener al menos 32 caracteres');
app.disable('x-powered-by');
app.set('trust proxy',process.env.NODE_ENV==='production'?1:false);
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'"],imgSrc:["'self'",'data:'],formAction:["'self'"],objectSrc:["'none'"],upgradeInsecureRequests:process.env.NODE_ENV==='production'?[]:null}}}));

// NEXALVO TAWK CSP SOLO PUBLICO
//
// Conserva la politica CSP de Helmet.
// Autoriza recursos externos de tawk.to solamente
// en la pagina comercial, no en el panel privado.

app.use((req, res, next) => {
  const esPaginaPublica =
    (req.method === 'GET' || req.method === 'HEAD') &&
    (req.path === '/' || req.path === '/index.html');

  if (!esPaginaPublica) {
    return next();
  }

  const actual = res.getHeader('Content-Security-Policy');

  if (typeof actual !== 'string') {
    return next();
  }

  const permisos = {
    'script-src': [
      'https://*.tawk.to',
      'https://tawk.to',
      'https://cdn.jsdelivr.net'
    ],
    'frame-src': [
      'https://*.tawk.to',
      'https://tawk.to'
    ],
    'connect-src': [
      'https://*.tawk.to',
      'https://tawk.to',
      'wss://*.tawk.to'
    ],
    'img-src': [
      'https://*.tawk.to',
      'https://tawk.to',
      'https://tawk.link',
      'https://cdn.jsdelivr.net',
      'https://s3.amazonaws.com'
    ],
    'style-src': [
      'https://*.tawk.to',
      'https://fonts.googleapis.com',
      'https://cdn.jsdelivr.net'
    ],
    'font-src': [
      'https://*.tawk.to',
      'https://fonts.gstatic.com'
    ],
    'form-action': [
      'https://*.tawk.to'
    ]
  };

  const directivas = actual
    .split(';')
    .map(valor => valor.trim())
    .filter(Boolean);

  // Si la politica ya define script-src-elem,
  // tambien debemos autorizar el widget ahi.
  if (directivas.some(
    d => d.split(/\s+/)[0] === 'script-src-elem'
  )) {
    permisos['script-src-elem'] = permisos['script-src'];
  }

  for (const [nombre, fuentes] of Object.entries(permisos)) {
    const indice = directivas.findIndex(
      d => d.split(/\s+/)[0] === nombre
    );

    if (indice === -1) {
      directivas.push(
        [nombre, ...fuentes].join(' ')
      );
      continue;
    }

    const partes = directivas[indice]
      .split(/\s+/)
      .filter(Boolean);

    const existentes = partes.slice(1)
      .filter(valor => valor !== "'none'");

    for (const fuente of fuentes) {
      if (!existentes.includes(fuente)) {
        existentes.push(fuente);
      }
    }

    directivas[indice] = [
      nombre,
      ...existentes
    ].join(' ');
  }

  res.setHeader(
    'Content-Security-Policy',
    directivas.join('; ')
  );

  next();
});

app.use(express.json({limit:'18kb'}));app.use(session({store:new PgSession({pool,createTableIfMissing:true,tableName:'user_sessions'}),name:'nexalvo.sid',secret:process.env.SESSION_SECRET,resave:false,saveUninitialized:false,cookie:{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:1000*60*60*6}}));app.use('/api',(_,res,next)=>{res.set('Cache-Control','no-store');next()});
const quoteLimiter=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:'draft-7',legacyHeaders:false});
const loginLimiter=rateLimit({windowMs:15*60*1000,limit:6,standardHeaders:'draft-7',legacyHeaders:false});function str(x,max){return typeof x==='string'?x.trim().slice(0,max+1):'';}function validEmail(s){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&s.length<=160;}
app.post('/api/solicitudes',quoteLimiter,async(req,res)=>{try{const b=req.body||{};if(b.website)return res.status(200).json({ok:true,folio:'RECIBIDA'});
const company=str(b.company,120),person=str(b.person,100),email=str(b.email,160),location=str(b.location,140),details=str(b.details,1200),course=str(b.course,60),participants=b.participants;if(!company||company.length>120||!person||person.length>100||!validEmail(email)||!courseNames[course]||!Number.isInteger(participants)||participants<1||participants>20||location.length>140||details.length>1200)return res.status(400).json({error:'Revisa los datos del formulario.'});
const q=await pool.query('INSERT INTO solicitudes(company,person,email,course,participants,location,details,marketing_consent,marketing_consent_at,privacy_notice_version) VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $8 THEN NOW() ELSE NULL END,$9) RETURNING id',[company,person,email,course,participants,location,details,b.marketing_consent===true,'2026-12-02']);return res.status(201).json({ok:true,folio:'NX-'+String(q.rows[0].id).padStart(5,'0')});}catch(e){console.error('Create inquiry error:',e.message);return res.status(503).json({error:'Servicio temporalmente no disponible.'});}});
function auth(req,res,next){if(req.session?.admin===true)return next();return res.status(401).json({error:'Inicia sesión para continuar.'});}function csrf(req,res,next){if(req.get('X-CSRF-Token')===req.session.csrf&&req.session.csrf)return next();return res.status(403).json({error:'Token de seguridad inválido.'});}
app.post('/api/admin/login',loginLimiter,async(req,res)=>{const email=str(req.body?.email,160).toLowerCase(),password=typeof req.body?.password==='string'?req.body.password:'';const match=email===process.env.ADMIN_EMAIL.toLowerCase()&&password.length<=256&&await bcrypt.compare(password,process.env.ADMIN_PASSWORD_HASH);if(!match)return res.status(401).json({error:'Credenciales incorrectas.'});req.session.regenerate(err=>{if(err)return res.status(500).json({error:'No se pudo crear sesión.'});req.session.admin=true;req.session.csrf=crypto.randomBytes(32).toString('hex');res.json({ok:true});});});app.get('/api/admin/me',auth,(req,res)=>res.json({email:process.env.ADMIN_EMAIL,csrf:req.session.csrf}));app.post('/api/admin/logout',auth,csrf,(req,res)=>req.session.destroy(()=>{res.clearCookie('nexalvo.sid');res.json({ok:true})}));
app.get('/api/admin/solicitudes',auth,async(req,res)=>{try{const status=str(req.query.estado,30);if(status&&!['nuevo','contactado','cotizado','negociacion','ganado','perdido'].includes(status))return res.status(400).json({error:'Filtro inválido'});const q=await pool.query(`SELECT id,company,person,email,course,participants,location,details,status,amount,internal_notes,empresa_id,created_at FROM solicitudes ${status?'WHERE status=$1':''} ORDER BY created_at DESC LIMIT 300`,status?[status]:[]);res.json({items:q.rows.map(x=>({...x,course_name:courseNames[x.course]}))});}catch(e){console.error(e.message);res.status(503).json({error:'No se pueden cargar solicitudes.'})}});
app.patch('/api/admin/solicitudes/:id',auth,csrf,async(req,res)=>{try{const id=Number(req.params.id),status=str(req.body?.status,30),notes=str(req.body?.internal_notes,4000),amount=req.body?.amount;if(!Number.isSafeInteger(id)||id<1||!['nuevo','contactado','cotizado','negociacion','ganado','perdido'].includes(status)||notes.length>4000||!(amount===null||(typeof amount==='number'&&Number.isFinite(amount)&&amount>=0&&amount<=99999999)))return res.status(400).json({error:'Datos inválidos'});const q=await pool.query('UPDATE solicitudes SET status=$1,amount=$2,internal_notes=$3,updated_at=NOW() WHERE id=$4 RETURNING id',[status,amount,notes,id]);if(!q.rowCount)return res.status(404).json({error:'No encontrada'});res.json({ok:true});}catch(e){console.error(e.message);res.status(503).json({error:'No se pudo guardar.'})}});
// ==================================================
// NEXALVO CRM - GENERACIÓN DE COTIZACIONES PDF
// ==================================================

app.get(
  '/api/admin/cotizaciones/:id/pdf',
  auth,
  async (req, res) => {

    try {

      const id = Number(req.params.id);

      // Validar el identificador de la solicitud
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({
          error: 'Identificador de solicitud inválido.'
        });
      }

      // Consultar los datos de PostgreSQL
      const result = await pool.query(
        `
        SELECT
          id,
          company,
          person,
          email,
          course,
          participants,
          location,
          details,
          status,
          amount,
          created_at
        FROM solicitudes
        WHERE id = $1
        `,
        [id]
      );

      // Comprobar que la solicitud existe
      if (result.rowCount === 0) {
        return res.status(404).json({
          error: 'No se encontró la solicitud.'
        });
      }

      const quotation = result.rows[0];

      // Evitar emitir cotizaciones sin importe
      if (quotation.amount === null) {
        return res.status(409).json({
          error: 'Debes asignar un importe antes de generar la cotización.'
        });
      }

      // Construir nombre del archivo
      const folio = `NX-COT-${String(id).padStart(5, '0')}`;

      const filename = `${folio}.pdf`;

      // Indicar al navegador que recibirá un PDF
      res.setHeader(
        'Content-Type',
        'application/pdf'
      );

      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename}"`
      );

      res.setHeader(
        'Cache-Control',
        'no-store'
      );

      // Generar PDF a partir de los datos de PostgreSQL
      generateQuotationPDF({
        ...quotation,
        course:
          courseNames[quotation.course] ||
          quotation.course
      }, res);

    } catch (error) {

      console.error(
        'Error al generar cotización:',
        error.message
      );

      if (!res.headersSent) {
        return res.status(500).json({
          error: 'No se pudo generar la cotización.'
        });
      }

      res.destroy(error);
    }

  }
);
// ==================================================
// NEXALVO CRM - AGENDA DE CAPACITACIONES
// ==================================================

const trainingStates = [
  'programado',
  'confirmado',
  'realizado',
  'cancelado'
];

const trainingModalities = [
  'presencial',
  'virtual',
  'hibrida'
];

// Validar datos de una capacitación
function validateTraining(body) {

  const solicitudId = Number(body.solicitud_id);

  const fecha = str(body.fecha, 10);
  const horaInicio = str(body.hora_inicio, 5);
  const horaFin = str(body.hora_fin, 5);

  const instructor = str(body.instructor, 120);
  const ubicacion = str(body.ubicacion, 200);

  const modalidad = str(body.modalidad, 30);
  const estado = str(body.estado, 30);

  const observaciones = str(body.observaciones, 4000);

  if (!Number.isSafeInteger(solicitudId) || solicitudId < 1) {
    throw new Error('Solicitud inválida.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new Error('Fecha inválida.');
  }

  // Comprobar que la fecha existe en el calendario
  const parsedDate = new Date(`${fecha}T00:00:00Z`);

  if (
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== fecha
  ) {
    throw new Error('La fecha no existe.');
  }

  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (
    !validTime.test(horaInicio) ||
    !validTime.test(horaFin) ||
    horaFin <= horaInicio
  ) {
    throw new Error('Horario inválido.');
  }

  if (
    instructor.length > 120 ||
    ubicacion.length > 200 ||
    observaciones.length > 4000
  ) {
    throw new Error('Texto demasiado largo.');
  }

  if (!trainingModalities.includes(modalidad)) {
    throw new Error('Modalidad inválida.');
  }

  if (!trainingStates.includes(estado)) {
    throw new Error('Estado inválido.');
  }

  return {
    solicitudId,
    fecha,
    horaInicio,
    horaFin,
    instructor,
    ubicacion,
    modalidad,
    estado,
    observaciones
  };
}

// ==================================================
// CONSULTAR CAPACITACIONES
// ==================================================

app.get('/api/admin/capacitaciones', auth, async (req, res) => {

  try {

    const result = await pool.query(`
      SELECT
        c.id,
        c.solicitud_id,
        TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha,
        TO_CHAR(c.hora_inicio, 'HH24:MI') AS hora_inicio,
        TO_CHAR(c.hora_fin, 'HH24:MI') AS hora_fin,
        c.instructor,
        c.ubicacion,
        c.modalidad,
        c.estado,
        c.observaciones,
        s.company,
        s.person,
        s.course,
        s.participants
      FROM capacitaciones c
      INNER JOIN solicitudes s
        ON s.id = c.solicitud_id
      ORDER BY c.fecha ASC, c.hora_inicio ASC
      LIMIT 300
    `);

    res.json({
      items: result.rows.map((item) => ({
        ...item,
        course_name: courseNames[item.course] || item.course
      }))
    });

  } catch (error) {

    console.error('Training list error:', error.message);

    res.status(503).json({
      error: 'No se pudo consultar la agenda.'
    });

  }

});


// ==================================================
// NEXALVO CRM - DETECCIÓN DE CONFLICTOS
// ==================================================

// Todas las operaciones de escritura realizadas por esta
// API utilizarán el mismo bloqueo transaccional.
//
// Esto impide que dos solicitudes concurrentes comprueben
// simultáneamente un horario libre y lo ocupen ambas.

async function guardarCapacitacion(data, id = null) {

  const client = await pool.connect();

  try {

    await client.query('BEGIN');

    // Bloqueo compartido por las operaciones de esta API.
    // Se libera automáticamente con COMMIT o ROLLBACK.
    await client.query(
      'SELECT pg_advisory_xact_lock($1, $2)',
      [71002, 11]
    );

    // No comprobar conflictos si está cancelada
    // o todavía no tiene instructor asignado.
    if (
      data.estado !== 'cancelado' &&
      data.instructor.trim() !== ''
    ) {

      const conflict = await client.query(`
        SELECT
          id,
          instructor,
          TO_CHAR(hora_inicio, 'HH24:MI') AS inicio,
          TO_CHAR(hora_fin, 'HH24:MI') AS fin
        FROM capacitaciones
        WHERE fecha = $2::date
          AND LOWER(BTRIM(instructor)) =
              LOWER(BTRIM($1::text))
          AND estado <> 'cancelado'
          AND hora_inicio < $4::time
          AND hora_fin > $3::time
          AND ($5::bigint IS NULL OR id <> $5::bigint)
        LIMIT 1
      `, [
        data.instructor,
        data.fecha,
        data.horaInicio,
        data.horaFin,
        id
      ]);

      if (conflict.rowCount > 0) {

        const item = conflict.rows[0];

        await client.query('ROLLBACK');

        return {
          conflict: true,
          existing: item
        };
      }
    }

    let result;

    if (id === null) {

      // ============================================
      // CREAR CAPACITACIÓN
      // ============================================

      result = await client.query(`
        INSERT INTO capacitaciones (
          solicitud_id,
          fecha,
          hora_inicio,
          hora_fin,
          instructor,
          ubicacion,
          modalidad,
          estado,
          observaciones
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING id
      `, [
        data.solicitudId,
        data.fecha,
        data.horaInicio,
        data.horaFin,
        data.instructor,
        data.ubicacion,
        data.modalidad,
        data.estado,
        data.observaciones
      ]);

    } else {

      // ============================================
      // ACTUALIZAR CAPACITACIÓN
      // ============================================

      result = await client.query(`
        UPDATE capacitaciones
        SET
          solicitud_id = $1,
          fecha = $2,
          hora_inicio = $3,
          hora_fin = $4,
          instructor = $5,
          ubicacion = $6,
          modalidad = $7,
          estado = $8,
          observaciones = $9,
          updated_at = NOW()
        WHERE id = $10
        RETURNING id
      `, [
        data.solicitudId,
        data.fecha,
        data.horaInicio,
        data.horaFin,
        data.instructor,
        data.ubicacion,
        data.modalidad,
        data.estado,
        data.observaciones,
        id
      ]);

    }

    if (result.rowCount === 0) {

      await client.query('ROLLBACK');

      return {
        notFound: true
      };
    }

    await client.query('COMMIT');

    return {
      ok: true,
      id: result.rows[0].id
    };

  } catch (error) {

    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error(
        'Training rollback error:',
        rollbackError.message
      );
    }

    throw error;

  } finally {

    client.release();

  }

}


// ==================================================
// PROGRAMAR CAPACITACIÓN
// ==================================================

app.post(
  '/api/admin/capacitaciones',
  auth,
  csrf,
  async (req, res) => {

    let data;

    try {
      data = validateTraining(req.body || {});
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    try {

      const result = await guardarCapacitacion(data);

      if (result.conflict) {

        const existing = result.existing;

        return res.status(409).json({
          error:
            `Conflicto de horario: ${data.instructor} ` +
            `ya tiene la capacitación #${existing.id} ` +
            `de ${existing.inicio} a ${existing.fin}.`
        });

      }

      return res.status(201).json(result);

    } catch (error) {

      if (error.code === '23503') {
        return res.status(404).json({
          error: 'La solicitud indicada no existe.'
        });
      }

      console.error(
        'Training create error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo programar la capacitación.'
      });

    }

  }
);


// ==================================================
// ACTUALIZAR CAPACITACIÓN
// ==================================================

app.patch(
  '/api/admin/capacitaciones/:id',
  auth,
  csrf,
  async (req, res) => {

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        error: 'Identificador inválido.'
      });
    }

    let data;

    try {
      data = validateTraining(req.body || {});
    } catch (error) {
      return res.status(400).json({
        error: error.message
      });
    }

    try {

      const result = await guardarCapacitacion(data, id);

      if (result.conflict) {

        const existing = result.existing;

        return res.status(409).json({
          error:
            `Conflicto de horario: ${data.instructor} ` +
            `ya tiene la capacitación #${existing.id} ` +
            `de ${existing.inicio} a ${existing.fin}.`
        });

      }

      if (result.notFound) {

        return res.status(404).json({
          error: 'Capacitación no encontrada.'
        });

      }

      return res.json(result);

    } catch (error) {

      if (error.code === '23503') {
        return res.status(404).json({
          error: 'La solicitud indicada no existe.'
        });
      }

      console.error(
        'Training update error:',
        error.message
      );

      return res.status(503).json({
        error: 'No se pudo actualizar la capacitación.'
      });

    }

  }
);


// ==================================================
// NEXALVO CRM - GESTIÓN DE EMPRESAS
// ==================================================

app.use(
  '/api/admin/empresas',
  createEmpresasRouter({ pool, auth, csrf })
);


// ==================================================
// NEXALVO CRM - CONTACTOS EMPRESARIALES
// ==================================================

app.use(
  '/api/admin/contactos',
  createContactosRouter({ pool, auth, csrf })
);


// ==================================================
// NEXALVO CRM - VINCULACIONES EMPRESARIALES
// ==================================================

app.use(
  '/api/admin/vinculaciones',
  createVinculacionesRouter({ pool, auth, csrf })
);

const { createSeguimientoRouter } = require('../routes/seguimiento');


// ==================================================
// NEXALVO CRM - SEGUIMIENTO COMERCIAL
// ==================================================

app.use(
  '/api/admin/seguimiento',
  createSeguimientoRouter({ pool, auth, csrf })
);

const { createPdfCotizacionesRouter } = require('../routes/pdf-cotizaciones');
const { createCotizacionesRouter } = require('../routes/cotizaciones');


// ==================================================
// NEXALVO CRM - VERSIONES DE COTIZACIONES
// ==================================================

app.use(
  '/api/admin/cotizaciones-v2',
  createCotizacionesRouter({ pool, auth, csrf })
);

// ==============================================
// NEXALVO - COTIZACIONES PDF Y FOTOGRAFIAS
// ==============================================

app.use(
  '/api/admin/cotizaciones-v2',
  createPdfCotizacionesRouter({
    pool,
    auth,
    csrf
  })
);



const pub = path.resolve(__dirname, '../../public');
app.get('/admin',(req,res)=>res.sendFile(path.join(pub,'admin.html')));

// NEXALVO_CSP_FORM_SELF_V1
// Autoriza fetch al propio servidor en la página pública.
// Conserva los dominios externos ya permitidos por tawk.to.

app.use((req, res, next) => {

  if (
    req.path !== '/' &&
    req.path !== '/index.html'
  ) {
    return next();
  }

  const original = res.getHeader(
    'Content-Security-Policy'
  );

  if (!original) {
    return next();
  }

  const directivas = String(original)
    .split(';')
    .map(item => item.trim())
    .filter(Boolean);

  const indice = directivas.findIndex(
    item => /^connect-src(?:\s|$)/i.test(item)
  );

  if (indice >= 0) {

    const valores = directivas[indice]
      .split(/\s+/);

    if (!valores.includes("'self'")) {

      valores.splice(1, 0, "'self'");

      directivas[indice] = valores.join(' ');

      res.setHeader(
        'Content-Security-Policy',
        directivas.join('; ')
      );
    }

  } else {

    const indiceDefault = directivas.findIndex(
      item => /^default-src(?:\s|$)/i.test(item)
    );

    if (indiceDefault >= 0) {

      const fuentes = directivas[indiceDefault]
        .split(/\s+/)
        .slice(1);

      if (!fuentes.includes("'self'")) {

        // Preserva las fuentes existentes del default-src.
        // Elimina 'none' porque no puede combinarse
        // con otros orígenes permitidos.

        const permitidas = fuentes.filter(
          fuente => fuente !== "'none'"
        );

        directivas.push(
          ["connect-src", "'self'", ...permitidas]
            .join(' ')
        );

        res.setHeader(
          'Content-Security-Policy',
          directivas.join('; ')
        );
      }
    }
  }

  next();
});


app.use(express.static(pub,{index:'index.html',dotfiles:'deny'}));
app.use((req,res)=>res.status(404).json({error:'No encontrado'}));init().then(()=>{app.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Nexalvo CRM running'))}).catch(e=>{console.error('Database init failed',e.message);process.exit(1)});
