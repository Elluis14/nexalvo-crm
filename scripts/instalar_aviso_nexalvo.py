#!/usr/bin/env python3
# NEXALVO INDUSTRIAL
# Instalador de aviso de privacidad
# La publicación requiere un domicilio comercial válido.

from pathlib import Path
from datetime import datetime
from html import escape
import argparse
import re
import shutil

ROOT = Path.cwd()
DRAFT = ROOT / "drafts" / "privacidad"
PUBLIC = ROOT / "public"

HTML = """<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport"
        content="width=device-width, initial-scale=1">

  <meta name="robots" content="noindex,nofollow">

  <title>Aviso de privacidad | Nexalvo Industrial</title>

  <meta name="description"
        content="Aviso de privacidad integral de Nexalvo Industrial.">

  <link rel="stylesheet" href="/privacidad.css">
</head>

<body>

<header class="cabecera">
  <div class="ancho">
    <a href="/" class="marca">
      NEXALVO <span>INDUSTRIAL</span>
    </a>

    <a href="/" class="volver">Volver al inicio</a>
  </div>
</header>

<main>

<section class="portada">
  <div class="ancho">

    <p class="supratitulo">
      TRANSPARENCIA Y PROTECCIÓN DE DATOS
    </p>

    <h1>Aviso de privacidad integral</h1>

    <p>
      Información sobre el tratamiento de datos
      personales en Nexalvo Industrial.
    </p>

  </div>
</section>

<div class="ancho documento">

<!--BORRADOR_INICIO-->
<div class="alerta">
  <strong>BORRADOR INTERNO. NO PUBLICAR.</strong>
  Falta domicilio comercial para recibir
  notificaciones y revisar las operaciones reales.
</div>
<!--BORRADOR_FIN-->

<p class="fecha">
  Última actualización: 2 de diciembre de 2026
</p>

<section>
  <h2>1. Responsable y domicilio</h2>

  <p>
    <strong>Luis Angel Ramos Bañuelos</strong>,
    persona física que opera con el nombre comercial
    <strong>Nexalvo Industrial</strong>,
    es responsable del tratamiento de los datos
    personales.
  </p>

  <p>
    <strong>Domicilio para oír y recibir notificaciones:</strong>
    __DOMICILIO__.
  </p>

  <p>
    <strong>Contacto de privacidad y derechos ARCO:</strong>
    <a href="mailto:privacidad@nexalvogroup.com">
      privacidad@nexalvogroup.com
    </a>
  </p>
</section>

<section>
  <h2>2. Datos personales que tratamos</h2>

  <p>
    <strong>Solicitudes y prospectos:</strong>
    nombre, correo electrónico, teléfono cuando
    se proporcione, empresa, puesto, curso solicitado,
    participantes, lugar del servicio, comunicaciones
    y datos de cotización.
  </p>

  <p>
    <strong>Contratación:</strong>
    datos de contacto y, cuando sean necesarios,
    datos fiscales y de facturación.
  </p>

  <p>
    <strong>Capacitación:</strong>
    nombre, puesto, empresa, firma, asistencia,
    resultados de evaluaciones y datos necesarios
    para emitir constancias cuando corresponda.
  </p>

  <p>
    <strong>Imágenes:</strong>
    fotografías, videos y voz de participantes,
    conforme a las finalidades informadas
    y autorizaciones aplicables.
  </p>

  <p>
    <strong>Información técnica:</strong>
    dirección IP, datos del navegador,
    cookies y registros técnicos del sitio
    y sus herramientas integradas.
  </p>

  <p>
    No solicitamos datos personales sensibles
    mediante los formularios comerciales.
    Si una actividad los requiere, se informará
    específicamente y se solicitará el
    consentimiento correspondiente.
  </p>
</section>

<section>
  <h2>3. Finalidades necesarias</h2>

  <p>
    Utilizamos los datos para atender consultas,
    preparar cotizaciones, dar seguimiento a
    solicitudes, administrar clientes y contratos,
    coordinar e impartir capacitaciones,
    registrar asistencias y evaluaciones,
    emitir documentación cuando proceda,
    gestionar pagos y cumplir obligaciones
    contractuales, fiscales y legales.
  </p>

  <p>
    Las fotografías y grabaciones utilizadas
    como evidencia interna de capacitación
    se limitarán a la finalidad comunicada
    y a los accesos autorizados.
  </p>
</section>

<section>
  <h2>4. Finalidades opcionales</h2>

  <p>
    Con autorización independiente podremos
    enviar promociones, invitaciones,
    novedades de cursos y comunicaciones
    comerciales no indispensables para
    la prestación del servicio.
  </p>

  <p>
    La publicación promocional de fotografías,
    videos, voz o testimonios identificables
    en el sitio web, redes sociales y catálogos
    requerirá autorización específica por separado.
  </p>

  <p>
    Rechazar estas finalidades no impedirá
    solicitar cotizaciones ni participar
    en capacitaciones contratadas.
  </p>

  <p>
    Puedes oponerte o revocar el consentimiento
    aplicable escribiendo a
    <a href="mailto:privacidad@nexalvogroup.com">
      privacidad@nexalvogroup.com
    </a>.
  </p>
</section>

<section>
  <h2>5. Proveedores y comunicación de información</h2>

  <p>
    Para brindar nuestros servicios utilizamos,
    según las funciones activas, Replit y su
    infraestructura de alojamiento,
    Google Workspace para correo empresarial
    y tawk.to para atención en línea.
  </p>

  <p>
    Estos proveedores pueden tratar información
    por cuenta de Nexalvo conforme a sus
    funciones, condiciones y acuerdos aplicables.
  </p>

  <p>
    Podremos comunicar información estrictamente
    necesaria a empresas clientes, instructores
    o intermediarios comerciales, como EP&amp;O
    cuando participen en la prestación
    de nuestros servicios.
  </p>

  <p>
    Las transferencias a terceros responsables
    que requieran consentimiento se informarán
    y autorizarán específicamente antes
    de realizarse, salvo excepción legal.
  </p>
</section>

<section>
  <h2>6. Conservación de datos</h2>

  <p>
    Los datos de prospectos que no contrataron
    se conservarán hasta
    <strong>24 meses desde la última interacción
    comercial relevante</strong>,
    salvo cancelación procedente o fundamento
    legal válido para conservarlos.
  </p>

  <p>
    Los expedientes de capacitación,
    contratos, facturas y documentación relacionada
    podrán conservarse durante los plazos
    exigidos por las disposiciones aplicables.
  </p>

  <p>
    Posteriormente se procederá al bloqueo
    y eliminación cuando corresponda.
  </p>
</section>

<section>
  <h2>7. Derechos ARCO y revocación</h2>

  <p>
    Las personas titulares pueden solicitar
    acceso, rectificación, cancelación
    u oposición respecto de sus datos.
  </p>

  <p>
    También pueden solicitar la revocación
    del consentimiento o la limitación
    de su uso, cuando proceda.
  </p>

  <p>
    Para presentar una solicitud escribe a
    <a href="mailto:privacidad@nexalvogroup.com">
      privacidad@nexalvogroup.com
    </a>.
  </p>

  <p>
    Indica tu nombre, medio para recibir respuesta,
    derecho solicitado, datos involucrados
    e información necesaria para localizarlos.
    Podremos solicitar documentación para
    acreditar identidad o representación.
  </p>

  <p>
    Comunicaremos la determinación dentro
    del plazo legal máximo de
    <strong>20 días</strong> desde la recepción
    de la solicitud y, cuando proceda,
    la haremos efectiva dentro de los
    <strong>15 días</strong> siguientes,
    considerando las ampliaciones legalmente
    permitidas.
  </p>
</section>

<section>
  <h2>8. Cookies y servicios integrados</h2>

  <p>
    El sitio puede utilizar cookies
    o tecnologías similares para sesiones,
    seguridad y funcionamiento del chat.
  </p>

  <p>
    Antes de activar nuevas herramientas
    publicitarias o de analítica se evaluarán
    los avisos y mecanismos de elección
    que resulten aplicables.
  </p>
</section>

<section>
  <h2>9. Seguridad y modificaciones</h2>

  <p>
    Aplicamos controles de acceso,
    medidas de seguridad razonables
    y limitaciones de uso en el CRM
    y nuestros servicios.
  </p>

  <p>
    Las actualizaciones a este aviso
    se darán a conocer en
    <a href="/aviso-de-privacidad.html">
      esta misma página
    </a>.
  </p>

  <p>
    Se solicitarán nuevas autorizaciones
    cuando corresponda.
  </p>
</section>

<div class="contacto">
  <h2>¿Necesitas información sobre tus datos?</h2>

  <p>
    <a href="mailto:privacidad@nexalvogroup.com">
      privacidad@nexalvogroup.com
    </a>
  </p>
</div>

</div>
</main>

<footer>
  <div class="ancho">
    NEXALVO INDUSTRIAL
    · Capacitación y soluciones para la industria
  </div>
</footer>

</body>
</html>
"""

CSS = """
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: #f3f6f8;
  color: #253449;
  font: 16px/1.7 Arial, Helvetica, sans-serif;
}

.ancho {
  width: min(1080px, calc(100% - 40px));
  margin: auto;
}

.cabecera {
  background: #0b1c31;
  border-bottom: 2px solid #c6a263;
}

.cabecera .ancho {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 18px 0;
}

.marca {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: .08em;
  color: white;
  text-decoration: none;
}

.marca span {
  color: #34c2bd;
}

.volver {
  color: #d6e9ed;
  font-size: 14px;
}

.portada {
  padding: 58px 0 60px;
  color: white;
  background: linear-gradient(
    115deg, #0b1c31, #193c56
  );
}

.supratitulo {
  color: #41c9c2;
  font-size: 12px;
  letter-spacing: .16em;
  font-weight: bold;
}

h1 {
  font-size: clamp(32px, 5vw, 48px);
  line-height: 1.2;
  margin: 12px 0;
}

h2 {
  color: #0b243e;
  font-size: 21px;
  margin: 0 0 12px;
}

.documento {
  padding: 32px 0 65px;
}

.fecha {
  font-size: 13px;
  color: #657385;
  text-align: right;
}

.documento section {
  background: white;
  border-left: 4px solid #2bbdb8;
  border-radius: 9px;
  margin: 16px 0;
  padding: 23px 28px;
  box-shadow: 0 2px 10px #10243c0c;
}

a {
  color: #087c78;
  overflow-wrap: anywhere;
}

.alerta {
  padding: 16px 20px;
  background: #fff7de;
  border: 1px solid #d9ad48;
  border-radius: 8px;
  margin-bottom: 20px;
}

.contacto {
  background: #0b1c31;
  border-radius: 10px;
  color: white;
  padding: 28px;
  margin-top: 25px;
}

.contacto h2 {
  color: white;
}

.contacto a {
  color: #6fe3dc;
}

footer {
  background: #09192c;
  color: #b9ccd9;
  padding: 24px 0;
  font-size: 13px;
}

@media (max-width: 600px) {
  .documento section {
    padding: 20px;
  }

  .cabecera .ancho {
    flex-wrap: wrap;
  }

  .portada {
    padding: 40px 0;
  }
}
"""

parser = argparse.ArgumentParser()

parser.add_argument(
    "--publicar",
    action="store_true",
    help="Publicar con domicilio comercial autorizado"
)

args = parser.parse_args()

# Crear borrador privado

DRAFT.mkdir(
    parents=True,
    exist_ok=True
)

(DRAFT / "aviso-de-privacidad.html").write_text(
    HTML,
    encoding="utf-8"
)

(DRAFT / "privacidad.css").write_text(
    CSS,
    encoding="utf-8"
)

print("Borrador de privacidad instalado.")

# No publicar sin domicilio

if not args.publicar:
    print("Los archivos están en drafts/privacidad/")
    print("La página pública no fue modificada.")
    print("Tu domicilio particular no fue publicado.")
    raise SystemExit(0)

# Activación posterior

domicilio = input(
    "Domicilio comercial COMPLETO y autorizado: "
).strip()

if (
    len(domicilio) < 28
    or "pendiente" in domicilio.casefold()
    or "ejemplo" in domicilio.casefold()
):
    raise SystemExit(
        "Domicilio insuficiente. No se publicó nada."
    )

index_path = PUBLIC / "index.html"

if not index_path.exists():
    raise SystemExit(
        "No existe public/index.html."
    )

# Preparar aviso definitivo

page = HTML.replace(
    "__DOMICILIO__",
    escape(domicilio)
)

page = re.sub(
    r"<!--BORRADOR_INICIO-->.*?<!--BORRADOR_FIN-->",
    "",
    page,
    flags=re.S
)

page = page.replace(
    '<meta name="robots" content="noindex,nofollow">',
    '<meta name="robots" content="index,follow">'
)

# Respaldar los archivos existentes

stamp = datetime.now().strftime(
    "%Y%m%d_%H%M%S"
)

backup = (
    ROOT / "backups" / ("privacidad_" + stamp)
)

backup.mkdir(
    parents=True,
    exist_ok=True
)

for original in [
    PUBLIC / "index.html",
    PUBLIC / "aviso-de-privacidad.html",
    PUBLIC / "privacidad.css"
]:
    if original.exists():
        shutil.copy2(
            original,
            backup / original.name
        )

# Agregar enlace en el pie de la web

index = index_path.read_text(
    encoding="utf-8"
)

if (
    'href="/aviso-de-privacidad.html"' not in index
    and 'href="aviso-de-privacidad.html"' not in index
):

    link = (
        '\n<a class="enlace-aviso-privacidad" '
        'href="/aviso-de-privacidad.html">'
        'Aviso de privacidad</a>\n'
    )

    if re.search(
        r"</footer\s*>",
        index,
        flags=re.I
    ):
        index = re.sub(
            r"</footer\s*>",
            link + "</footer>",
            index,
            count=1,
            flags=re.I
        )

    elif re.search(
        r"</body\s*>",
        index,
        flags=re.I
    ):
        index = re.sub(
            r"</body\s*>",
            link + "</body>",
            index,
            count=1,
            flags=re.I
        )

    else:
        raise SystemExit(
            "No se encontró el cierre de footer/body."
        )

# Publicación

PUBLIC.mkdir(
    parents=True,
    exist_ok=True
)

(PUBLIC / "aviso-de-privacidad.html").write_text(
    page,
    encoding="utf-8"
)

(PUBLIC / "privacidad.css").write_text(
    CSS,
    encoding="utf-8"
)

index_path.write_text(
    index,
    encoding="utf-8"
)

print("Aviso de privacidad publicado.")
print("Ruta: /aviso-de-privacidad.html")
print("Enlace agregado al sitio.")
print("Respaldo:", backup)
