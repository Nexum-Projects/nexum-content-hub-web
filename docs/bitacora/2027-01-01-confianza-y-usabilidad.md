# Confianza y usabilidad del panel

**Fecha:** 2027-01-01

## Qué se implementó

- «Actividad reciente» con los cinco últimos registros modificados entre productos, eventos, banners y logros.
- Enlace real en «Ver sitio web», arrastre táctil, menú lateral, orden semanal de horarios y tildes.

## Decisiones

- La actividad dice qué registro cambió y cuándo, no si se creó, editó o publicó: el API no guarda ese historial.
- El API ordena `day` como texto. Al ordenar por día, el CMS pide la lista completa, filtra y ordena en memoria; son
  pocos registros por proyecto.
- El dominio es texto libre: solo se enlaza si forma una URL `http` o `https` válida.

## Contratos afectados

- Ninguno.

## Validación

- Lint, tipos y build: PASS
- Navegador, build de producción con API simulada y contenido local: PASS (13 comprobaciones)
- Guardado real contra el API: NOT RUN
- Sonar: FAIL, 0 hallazgos nuevos. El repositorio no tiene tests (cobertura 0 %, también en `main`) y la duplicación
  en código nuevo es 3,6 % (límite 3 %), por corregir tildes en formularios que ya estaban duplicados.
