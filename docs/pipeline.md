---
type: Pipeline
title: "Pipeline"
description: "Qué corre en cada cambio, cómo se ve y qué se suma cuando haya acceso al bot."
tags: [pipeline, ci, tests]
---

# Pipeline

Corre en GitHub Actions con cada PR y con cada cambio en `main`. Si un paso falla, el PR queda en rojo y el dashboard no se publica.

```mermaid
flowchart LR
  A[PR o cambio en main] --> B[Tipos]
  B --> C[Tests y cobertura]
  C --> D[Ocho conversaciones]
  D --> E[Errores puestos a propósito]
  E --> F[Resumen y reportes]
  F -->|solo en main| G[Dashboard publicado]
```

| Paso | Qué controla |
| --- | --- |
| Tipos | Que el código TypeScript no tenga errores |
| Tests y cobertura | El validador, la simulación, los 200 casos y el juez |
| Ocho conversaciones | Muestra qué falló en cada una y la decisión |
| Errores puestos a propósito | Que el validador detecte un monto y un tipo de cambio alterados |
| Resumen y reportes | Deja los resultados en la página de la corrida, guardados 14 días |

## Así se ve una corrida

![Una corrida en GitHub Actions: los tests pasaron y el dashboard se publicó](pipeline.png)

`regression` corre todos los controles y `pages` publica el dashboard.

**[Ver los tests de una corrida, uno por uno](corrida.md).** Ese resumen aparece en cada corrida de [Actions](https://github.com/juancruzmunozalbelo/zapp-qa-challenge/actions/workflows/qa.yml), pero GitHub lo muestra solo si iniciás sesión. Los números de la última están en el [dashboard](https://juancruzmunozalbelo.github.io/zapp-qa-challenge/).

El verde quiere decir que el código de este repo funciona. La v2 del bot sigue sin salir: eso lo dice el resultado de las ocho conversaciones.

## Cuando haya acceso al bot

Es una propuesta. Se suman las corridas contra el bot, con los casos y los tiempos del [plan de pruebas](plan-de-pruebas.md).

```mermaid
flowchart LR
  A[Cambio en el bot] --> B[Tests del código]
  B --> C[En el PR: 50 casos × 3]
  C --> D[Antes del deploy: 200 casos, 1,080 charlas]
  D --> E{¿Cumple todo?}
  E -->|No| F[No sale]
  E -->|Sí| G[5% de los clientes]
  G --> H[25%]
  H --> I[100%]
  G & H & I -->|monto mal o pase sin hacer| J[Vuelve la v1]
```
