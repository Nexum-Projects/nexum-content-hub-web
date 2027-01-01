# Confianza y usabilidad del panel

**Fecha:** 2027-01-01

## Qué se implementó

- «Actividad reciente» con los cinco últimos registros modificados entre productos, eventos, banners y logros.
- Enlace real en «Ver sitio web», arrastre táctil, menú lateral, orden semanal de horarios y tildes.

## Decisiones

- La actividad dice qué registro cambió y cuándo, no si se creó, editó o publicó: el API no guarda ese historial.
- El API ordena `day` como texto. Al ordenar por día, el CMS pide la lista completa, filtra y ordena en memoria; son
  pocos registros por proyecto.
- El dominio es texto libre: solo se enlaza si es un sitio `http` o `https` con punto en el host y sin
  credenciales.

## Contratos afectados

- Ninguno.

## Validación

- Tests: PASS (83, 21 de este cambio)
- Lint, tipos y build: PASS
- Navegador, build de producción con API simulada y contenido local: PASS (14 comprobaciones)
- Guardado real contra el API: NOT RUN
- Sonar: 0 hallazgos nuevos. El umbral no aprueba, tampoco en `main`, por la deuda previa. Criterio de fusión acordado:
  exigir solo lo nuevo. Cobertura no medida: el repositorio no tiene proveedor de cobertura.
