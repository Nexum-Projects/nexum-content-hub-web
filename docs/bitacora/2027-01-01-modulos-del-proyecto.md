# Módulos del proyecto

**Fecha:** 2027-01-01

## Qué se implementó

- Pantalla `/dashboard/projects/{id}/modules`, con un interruptor para reservas y otro para tienda.
- Recursos `RESERVATIONS` y `STORE` en el catálogo de planes y permisos.

## Decisiones

- La ven quienes pueden gestionar miembros: el API exige el mismo acceso para cambiar un módulo.
- Un módulo encendido que sale del plan queda oculto, pero se puede apagar.
- El interruptor muestra el estado que devuelve el API; no se adelanta al guardado.

## Contratos afectados

- Consume `GET` y `PUT /api/admin/projects/{id}/modules` de `content-hub-api` (migración `V19`). El API se despliega antes.

## Validación

- Tests: PASS (99, 16 de este cambio)
- Lint, tipos y build: PASS
- Navegador, build de producción contra el API real con base desechable: PASS, antes de las correcciones de foco, de
  mensajes y de conexión perdida, que cubren los tests.

## Pendiente

- Encender un módulo responde «no disponible» hasta que reservas o tienda estén implementadas en el API.
