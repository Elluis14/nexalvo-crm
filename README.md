# Nexalvo V2 — Replit / CRM privado

## Qué funciona
- Web y catálogo de ocho cursos, **sin precios públicos**.
- Formulario que guarda solicitudes en PostgreSQL.
- Panel privado `/admin` protegido con contraseña y sesión.
- Gestión de estados, importe **solo interno** y notas internas.
- Consultas parametrizadas, limitación de intentos, cookies HttpOnly y protección CSRF para cambios administrativos.

## Preparar Replit
1. Conserva una copia del proyecto V1. Importa este ZIP como nuevo proyecto **o sustituye los archivos del proyecto actual**. Este ZIP contiene carpeta raíz `Nexalvo_Replit_V2_CRM`; mueve sus contenidos a la raíz si Replit los anida.
2. Abre Shell y ejecuta `npm install`.
3. Crea una base de datos PostgreSQL en Replit y configura `DATABASE_URL` desde los Secrets/variables privadas. **Nunca la pegues en código ni la compartas aquí.**
4. Crea una contraseña privada de 14+ caracteres. Ejecuta `npm run hash -- "TU_CONTRASEÑA_LARGA"` en Shell. Copia solo el hash resultante a Secret `ADMIN_PASSWORD_HASH`. Evita poner la contraseña en comandos si compartes el historial del Shell; una alternativa es generar el hash fuera de línea.
5. Agrega Secrets: `ADMIN_EMAIL` (tu correo real), `SESSION_SECRET` (valor aleatorio de 32+ caracteres), `NODE_ENV` (`production` cuando publiques). `PORT` es opcional. `DATABASE_URL` es obligatorio.
6. Pulsa Run; se crearán automáticamente tablas `solicitudes` y `user_sessions`.
7. Revisa `/` y `/admin`. El enlace de administración no aparece en la web pública.
8. Realiza una solicitud de prueba y comprueba que aparezca dentro del panel.
9. Antes de enviar datos reales de clientes, publica por HTTPS, revisa tu aviso de privacidad y la política de retención.

## Importante
- No hay envío automático de correos ni integración con Trello/EP&O. Debes entrar al panel a revisar solicitudes.
- El campo de importe es **manual y privado**; ninguna ruta pública devuelve importes.
- La cuenta admin es **una sola** y el acceso requiere HTTPS en producción.
- El panel no permite adjuntos ni genera aún PDF; eso se añade después.
- El catálogo PDF existente puede contener precios u otros datos antiguos: **revisa su contenido antes de dejarlo accesible al público**.
- No almacenar CURP, RFC, constancias, ni datos sensibles de trabajadores en los campos de observaciones.
