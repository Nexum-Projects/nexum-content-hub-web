# Planes con reservas y tienda

**Fecha:** 2027-01-01

## Qué se implementó

- Recursos `RESERVATIONS` y `STORE` en el catálogo de planes y permisos del CMS, con sus etiquetas.

## Decisiones

- Va antes que la pantalla «Módulos» para que el CMS los acepte cuando la API empiece a enviarlos. Con una API que aún no
  los envía no cambia nada: las casillas salen de `GET /api/admin/resources`.

## Validación

- Tests (uno nuevo, falla sin el cambio), lint, tipos y build: PASS
