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
3. Tests del resto de páginas y componentes.
4. Bugs y code smells de los archivos que quedaron fuera.

## Decisiones

- La cobertura usa `experimentalAstAwareRemapping`: sin esa opción, V8 cuenta cada línea de JSX como instrucción.
- El color de las miniaturas sin imagen conserva su cálculo: con `codePointAt`, como sugiere la regla, cambiaría el color
  de los títulos con emoji.
- Vitest 3.2 omite de la cobertura los archivos sin tests con corchetes en la ruta. `vitest.config.mts` lo corrige.

- Los tests de las acciones se ejecutaron también sobre el código anterior a unificarlas, con el mismo resultado.

## Cómo analizar

```bash
yarn test:coverage
npx @sonar/scan -Dsonar.host.url="$SONAR_HOST_URL"
```

Una rama se analiza con otra clave (`-Dsonar.projectKey=…`) para no sustituir el resultado de `main`.
