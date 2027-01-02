# Changelog

Una entrada por tarea, con sus componentes anidados. El detalle de cada tarea va en [`docs/bitacora/`](docs/bitacora/).
Los cambios anteriores a este archivo están en el historial de git.

## [Unreleased]

### Fixed

- **Planes con reservas y tienda**: los planes y los permisos de miembros aceptan los recursos `RESERVATIONS` y `STORE`. Sin
  ellos, guardar un plan con esas casillas no hacía nada ni mostraba un error.
- **Confianza y usabilidad del panel**:
  - Dashboard del proyecto: «Actividad reciente» muestra los últimos registros modificados con su fecha real, sin horarios
    ni contenido de ejemplo.
  - Dashboard del proyecto: «Ver sitio web» abre el dominio configurado; si no es válido, se indica.
  - Pantallas de orden: los elementos se pueden arrastrar con el dedo.
  - Menú lateral: «Dashboard» solo se marca en su propia página.
  - Horario de atención: los días se ordenan de lunes a domingo.
  - Textos: tildes y eñes corregidas en la interfaz.

- **Formularios de contenido**:
  - La zona para subir imágenes se puede usar con el teclado.
  - Si el archivo no es válido, se explica el motivo junto a la imagen y no se guarda hasta elegir otro o descartarlo.
    Antes, en varios formularios, no pasaba nada y el contenido se guardaba sin la imagen.
  - Los botones del editor de texto tienen nombre para lectores de pantalla y se marcan según la posición del cursor.
  - Las etiquetas de los formularios de edición llevan a su campo.

### Changed

- **Calidad del código (SonarQube)**:
  - Props de solo lectura, ternarios anidados y funciones complejas simplificados, sin cambios de comportamiento.
  - Los permisos de un miembro se cargan en `MemberPermissionsSection`.
  - Acciones del servidor: los errores de la API (`actionError`), los formularios, el orden y los listados con filtros
    usan una sola función cada uno.
  - Productos y banners usan el editor de texto y la subida de imágenes comunes, en lugar de copias propias.
  - El aviso de cambios sin guardar sale de `useUnsavedWarning`.

### Removed

- Acción sin uso `getDashboardData`.

### Added

- `yarn test:coverage` y `sonar-project.properties`, para medir la cobertura en SonarQube.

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
