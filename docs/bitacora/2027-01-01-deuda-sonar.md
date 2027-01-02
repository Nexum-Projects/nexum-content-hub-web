# Deuda de SonarQube del CMS

**Fecha:** 2027-01-01

## Punto de partida (`main`, a3b7b5d)

| Métrica | Valor | Umbral |
|---|---|---|
| Bugs | 3 | 0 |
| Code smells | 266 | 15 |
| Duplicación | 9,7 % | 3 % |
| Cobertura | 0 % | 80 % |

## Entregas

1. Code smells de los archivos sin otro trabajo abierto, con la configuración de cobertura.
2. Duplicación en las acciones del servidor.
3. Los 3 bugs y la duplicación de los formularios.
4. Code smells y duplicación de los listados y del resto de componentes.
5. Tests del resto de páginas y componentes.

## Decisiones

- La cobertura usa `experimentalAstAwareRemapping`: sin esa opción, V8 cuenta cada línea de JSX como instrucción.
- El color de las miniaturas sin imagen conserva su cálculo: con `codePointAt`, como sugiere la regla, cambiaría el color
  de los títulos con emoji.
- Vitest 3.2 omite de la cobertura los archivos sin tests con corchetes en la ruta. `vitest.config.mts` lo corrige.

- Los tests de las acciones se ejecutaron también sobre el código anterior a unificarlas, con el mismo resultado.

- Crear, editar, reordenar y subir imágenes se probó en Chrome contra la API local, con una base de datos de prueba y un
  almacén de imágenes simulado. La versión de `main` y la de los formularios guardan los mismos datos.

- Un archivo rechazado deja inválido el campo de imagen, así que el navegador no envía ningún formulario hasta elegir otro
  o descartarlo.

- Los tests de crear productos y banners pasan también sobre el código anterior a unificar sus controles.

- El HTML inicial de los 11 listados se comparó con el del código anterior: solo cambian el espaciado, el orden de algunas
  clases y el nombre accesible del botón «Ver medio».

- Revisión independiente de los listados: los diálogos de medios y de asignar miembro no tenían nombre accesible en tres
  campos. Los tests buscan ahora los campos por su nombre y comprueban la redirección al caducar la sesión.

- Los tests de las páginas simulan solo la API (`baseAxios`), no las acciones, así que también comprueban las direcciones que
  se piden. Una página nueva hace fallar el test hasta añadirla a la tabla.

- Al escribir los tests aparecieron dos fallos anteriores, comprobados en Chrome: el mapa en blanco al elegir una ubicación
  nueva y la vista previa rota al editar una imagen.

- Se eliminaron cinco componentes de `components/ui` sin uso y las dependencias que solo usaban ellos.

- Cada test de orden, permisos y rutas se comprobó rompiendo a propósito el código que protege. Las rutas del proxy se
  comprueban contra `config.matcher`, no solo llamando a la función.

## Cómo analizar

```bash
yarn test:coverage
npx @sonar/scan -Dsonar.host.url="$SONAR_HOST_URL"
```

Una rama se analiza con otra clave (`-Dsonar.projectKey=…`) para no sustituir el resultado de `main`.
