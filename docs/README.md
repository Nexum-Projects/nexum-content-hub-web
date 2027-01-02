# Documentación técnica — nexum-content-hub-front

**Versión:** `v1.5`  
**Fecha:** 2027-01-01  
**Dirigido a:** equipo de desarrollo Content Hub

---

## Qué vive aquí

| Carpeta | Se sube a Git | Uso |
|---------|---------------|-----|
| `docs/plans/` | Sí | Planes de implementación y contratos de cambio |
| `docs/bitacora/` | Sí | Una nota por tarea: qué cambió, decisiones y pendientes |

Los planes se nombran `YYYY-MM-DD-<tema>.md`. Llevan versión y changelog.

## Módulos del proyecto

`/dashboard/projects/{id}/modules` enciende o apaga las funciones públicas del proyecto (reservas y tienda). Solo la ven el
propietario y los super administradores. Nacen apagadas, y no se pueden encender mientras el plan del proyecto no incluya el
módulo; si uno encendido sale del plan, queda oculto y se puede apagar. Contrato: `GET` y
`PUT /api/admin/projects/{id}/modules`, en `content-hub-api`.

Para agregar un módulo: `lib/cms-resources.ts`, `lib/project-modules.ts` y su descripción en
`components/project-modules/project-modules-form.tsx`.

## Reservas

| Ruta, dentro de `/dashboard/projects/{id}` | Qué hace |
|---|---|
| `/reservations` | Lista desde hoy, con filtros por periodo, día y estado |
| `/reservations/{reservationId}` | Detalle con alergias y pago; cancelar, aceptar, consultar el pago y reenviar el correo |
| `/reservations/settings` | Precio, personas, horas, fechas bloqueadas, plazos, textos y correo interno |

- Necesitan el recurso `RESERVATIONS`. Con permiso de solo lectura no se muestran las acciones ni se puede guardar.
- Cancelar no devuelve el dinero: la devolución se hace en el panel de Recurrente, y la pantalla lo avisa.
- Las fechas son de `America/Guatemala`. Reglas y estados: `docs/arquitectura/reservas.md` de `content-hub-api`.

---

## Changelog

| Versión | Fecha | Cambio |
|---------|-------|--------|
| `v1.5` | 2027-01-01 | Pantallas de reservas |
| `v1.4` | 2027-01-01 | Pantalla de módulos del proyecto |
| `v1.3` | 2027-01-01 | Carpeta `docs/bitacora/` y `CHANGELOG.md` en la raíz |
| `v1.2` | 2026-09-27 | Plan de planes y permisos por recurso |
| `v1.1` | 2026-09-13 | Plan de username slug |
| `v1.0` | 2026-09-13 | Carpeta `docs/plans/` para planes del CMS |
