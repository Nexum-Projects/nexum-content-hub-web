# Tienda, fase 1 — administración de presentaciones y existencias

**Fecha:** 2027-01-01

## Qué se implementó

- Página «Tienda» del proyecto: crear, editar y quitar presentaciones, y ajustar existencias.
- Recurso `STORE` en el menú, los planes y los permisos.

## Decisiones

- El CMS solo administra. La tienda se verá en la landing, que consumirá las API públicas.
- Las existencias se ajustan sumando o restando unidades; editar una presentación no las cambia.
- Los errores se muestran dentro del formulario, que conserva lo escrito aunque el API no responda.
- La página solo aparece si el plan del proyecto incluye `STORE`. Hoy no lo incluye ninguno.

## Contratos afectados

- Requiere los endpoints `/api/admin/projects/{projectId}/store/products` de ContentHubApi. Sin esa versión del API, la
  página no aparece en el menú.

## Validación

- `yarn test`, `yarn lint`, `tsc --noEmit` y `yarn build`: PASS.
- Sonar: 0 hallazgos nuevos. El umbral no aprueba, tampoco en `main`, por la deuda previa.
- Navegador, contra un API local: crear, ajustar y quitar presentaciones, error con el API parado y vista a 375 px: PASS.
