---
okf_version: "0.3"
title: Evaluación del bot v2 de Zapp
description: "Qué responde cada archivo sobre la decisión de no publicar la v2 del bot de remesas."
---

# Evaluación del bot v2

La v2 no sale: en cinco de los ocho casos dice mal un dato de plata, manda un link vencido o no pasa al cliente con una persona.

La respuesta está en [assessment.html](assessment.html), de tres páginas. Acá está el detalle de cada parte.

| Pregunta | Archivo |
| --- | --- |
| ¿Por qué no sale y qué falta para que salga? | [Decisión](decision.md) |
| ¿Qué falló en cada conversación? | [Casos](casos.md) |
| ¿Qué reglas tiene que cumplir el bot? | [Reglas](reglas.md) |
| ¿Con qué pruebas se aprueba una versión? | [Plan de pruebas](plan-de-pruebas.md) |
| ¿Qué tiene que hacer el bot en cada caso? | [Especificaciones](especificaciones.md) |
| ¿Cómo corren los tests en el pipeline? | [Pipeline](pipeline.md) |
| ¿Qué revisa el programa que armé (opción A)? | [Validador](validador.md) |
| ¿Se le puede creer a la IA que revisa los pases (opción B)? | [Juez](juez.md) |
| ¿Qué no sé y qué le preguntaría a Zapp? | [Límites y preguntas](limites-y-preguntas.md) |

## De dónde sale cada dato

- **Dato de Zapp:** vino en la consigna.
- **Sintético:** un ejemplo reconstruido o inventado para este repo.
- **Experimento corrido:** lo ejecuté y el resultado está guardado en el repo.
- **Propuesta:** la recomiendo yo y todavía no se probó.
