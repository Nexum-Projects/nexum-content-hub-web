# Seguridad de imágenes y HTML del CMS

**Fecha:** 2027-01-01

## Qué se implementó

- `lib/storage/storage.ts`: subida y borrado en Supabase, limitados a `nexum-content-hub/<sección>/<id>/`.
- `lib/storage/with-image-upload.ts`: orden único para todas las acciones con imagen: permiso, validación, subida,
  guardado en la API y limpieza.
- `utils/helpers/image-file.ts`: detecta JPG, PNG, WEBP y SVG por contenido.
- `components/content/safe-html.tsx`: único punto que inserta HTML del editor, con lista blanca de DOMPurify.

## Decisiones

- El permiso se pregunta a la API (`me/permissions`; `admin/resources` para SUPER_ADMIN), porque el CMS no verifica la
  firma de la cookie de sesión.
- Si la API responde 5xx o no responde, lo subido no se borra: pudo haberse guardado. Queda un fichero huérfano como
  máximo.
- `baseAxios` rechaza toda ruta codificada o que cambie al normalizarla. Sin eso, un id como `../../<otro>/banners/<id>` hacía que la
  API autorizara un proyecto y el CMS borrara en otro.
- Se sube `file.slice(..., tipo)` porque supabase-js ignora `contentType` cuando recibe un `File`.
- Proyectos y usuarios pueden borrar también en `pending/`, donde se guarda lo que se sube antes de tener id. Solo un
  SUPER_ADMIN llega a esas acciones.
- Una imagen guardada fuera de la carpeta de su proyecto ya no se borra al reemplazarla.
- El HTML se limpia y se pinta en el navegador, así que aparece al hidratar la página. Limpiarlo en servidor pedía una
  librería que exige Node 22.12 o simular un DOM.

## Validación

- Tests: PASS. Las pruebas de seguridad fallan con el código anterior.
- Lint, tipos y build: PASS.
- Sonar: ver la descripción de la PR.
- Prueba en navegador contra la API: NOT RUN.

## Pendiente

- La API sigue aceptando HTML e `imageUrl` sin validar, también `avatarUrl` en el registro público: conviene validarlo allí.
- Si dos personas editan a la vez el mismo contenido, guardar sin cambiar la foto puede devolver una URL ya borrada. Se
  arregla en la API, con control de versión o conservando la imagen si no se envía.
