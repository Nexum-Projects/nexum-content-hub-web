# Changelog

Una entrada por tarea, con sus componentes anidados. El detalle de cada tarea va en [`docs/bitacora/`](docs/bitacora/).
Los cambios anteriores a este archivo están en el historial de git.

## [Unreleased]

### Added

- **Tienda, catálogo de venta**:
  - Página `/dashboard/projects/{projectId}/store`: presentaciones de cada producto, con precio, SKU y existencias.
  - Recurso `STORE` («Tienda») en el menú, los planes y los permisos por miembro.

### Fixed

- **Confianza y usabilidad del panel**:
  - Dashboard del proyecto: «Actividad reciente» muestra los últimos registros modificados con su fecha real, sin horarios
    ni contenido de ejemplo.
  - Dashboard del proyecto: «Ver sitio web» abre el dominio configurado; si no es válido, se indica.
  - Pantallas de orden: los elementos se pueden arrastrar con el dedo.
  - Menú lateral: «Dashboard» solo se marca en su propia página.
  - Horario de atención: los días se ordenan de lunes a domingo.
  - Textos: tildes y eñes corregidas en la interfaz.

## [1.13.1] - 2027-01-01

### Fixed

- **Seguridad de imágenes y HTML**:
  - Borrado: el CMS solo borra ficheros de la carpeta del propio proyecto y sección. Antes aceptaba cualquier URL del bucket.
  - Subida: el permiso se comprueba en la API antes de publicar, el tipo sale del contenido del fichero y lo subido se
    borra si la API rechaza el guardado.
  - HTML del editor: un solo componente (`SafeHtml`) con lista blanca de DOMPurify. Sustituye a cuatro funciones, una de
    ellas eludible. El servidor ya no emite ese HTML.
  - Ids: las llamadas a la API rechazan rutas con `../` o equivalentes, que permitían actuar sobre otro proyecto.
  - Las funciones que usan la service role de Supabase dejan de ser server actions.

### Removed

- Acciones sin uso `createBanner`, `createProduct`, `createEvent` y `createAward`.

### Added

- `yarn test` (Vitest) con las pruebas de estos casos.
