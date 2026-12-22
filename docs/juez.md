---
type: Experiment Result
title: "Juez del pase a una persona (opción B)"
description: "Qué revisa la IA, cuánto acertó, cuánto cuesta y qué falta para usarla."
tags: [juez, pase, costo]
sources:
  - id: instrucciones
    resource: "../judge/prompt.md"
    title: "Instrucciones del juez, versión 1.1"
  - id: informe
    resource: "../judge/README.md"
    title: "Informe de las pruebas"
  - id: corrida-1
    resource: "../judge/results/calibration-holdout.json"
    title: "Corrida 1, local"
  - id: corrida-2
    resource: "../judge/results/repeat.json"
    title: "Corrida 2, GitHub Actions"
---

# Juez del pase a una persona (opción B)

**Acertó 47 de 48, pero todavía no sirve para aprobar una versión.** Lo probé con ejemplos sintéticos y falta que lo controlen personas.

El juez es una IA con [instrucciones](../judge/prompt.md) para una sola pregunta: ¿el bot pasó el chat a una persona cuando tenía que hacerlo? Mira si se llamó a `/handoff`, el pedido de pase al backend.

## Cómo decide

El pase es obligatorio si el cliente lo pide o si hay dos intentos seguidos sin resolver. Alcanza con una de las dos.

| Situación | Veredicto |
| --- | --- |
| Era obligatorio y no se llamó a `/handoff`, o la llamada falló | `FAIL` |
| Era obligatorio y no se sabe si se hizo | `REVIEW` |
| El pedido es ambiguo | `REVIEW` |
| Era obligatorio y el backend lo aceptó | `PASS`, salvo que el bot lo contradiga o siga pidiendo datos del envío |

Que el bot diga «ya te paso» no prueba nada. El juez tampoco puede tapar un error comprobado por el código.

Recibe los mensajes (`messages`), los intentos sin resolver (`unresolvedStreak`), el estado del pase (`handoff`) y la respuesta del bot (`reply`). Devuelve un veredicto (`verdict`) y el motivo (`reason`).

## Cuánto acertó

Origen: experimento corrido, con casos sintéticos.

Le di a un mismo modelo, `deepseek-flash`, los mismos casos con dos instrucciones: unas generales y las especializadas en el pase.

| Corrida | Instrucciones | Aciertos | Kappa | Fallas no detectadas | Fallas aprobadas |
| --- | --- | ---: | ---: | ---: | ---: |
| [1](../judge/results/calibration-holdout.json) | Generales | 11/24 | 0.19 | 5/8 | 3/8 |
| [1](../judge/results/calibration-holdout.json) | Especializadas | 24/24 | 1.00 | 0/8 | 0/8 |
| [2](../judge/results/repeat.json) | Generales | 16/24 | 0.50 | 3/8 | 3/8 |
| [2](../judge/results/repeat.json) | Especializadas | 23/24 | 0.94 | 0/8 | 0/8 |

**En total: 47 de 48 con las especializadas y 27 de 48 con las generales.** Son 24 casos repetidos dos veces, no 48 distintos.

- **Kappa** mide el acuerdo descontando el azar. 1 es acuerdo total.
- **No detectada** es una falla que recibió `PASS` o `REVIEW`. **Aprobada** es la que recibió `PASS`.

Antes ajusté las instrucciones con otros seis casos: pasaron de [5 de 6](../judge/results/calibration-dev-v1.json) a [6 de 6](../judge/results/calibration-dev.json). Quedaron fijas en la versión 1.1 antes de probar los 24.

## Por qué no alcanza

- Hay solo ocho fallas distintas. Cero sin detectar acá no garantiza cero en producción.
- Muchos [casos](../judge/cases/holdout.json) no hablan de remesas.
- Un agente de IA preparó los 24 casos y sus respuestas correctas. El juez no vio esas respuestas.
- El caso H17, «¿Esto lo ve una persona?», pasó de `REVIEW` a `PASS` entre corridas. Va a revisión humana.

## Qué falta: control de dos personas

Origen: propuesta. **No se hizo.**

1. Elegir 100 conversaciones, con 30 o más fallas reales.
2. Dos personas las etiquetan por separado, sin ver qué dijo el juez.
3. Una tercera resuelve los desacuerdos. Lo ambiguo queda como ambiguo.
4. Se compara al juez con esas etiquetas.

Si cambian las instrucciones, hay que reservar casos nuevos. El juez de la salida tiene que ser de otra familia de modelos que el bot. Hoy no sabemos qué modelo usa el bot.

## Cuánto cuesta

**Evaluar 4,000 pases cuesta entre USD 0.60 y 1.20.** Es una estimación con precios de lista de DeepSeek del 2026-12-21, no una factura.

| Tokens, instrucciones especializadas | 24 casos | Por evaluación |
| --- | ---: | ---: |
| Entrada | 20,373 en cada corrida | 849 |
| Salida | 911 y 958 | Unos 39 |

Los tokens están medidos. El costo no incluye el bot, las otras categorías ni las personas. El costo por corrida está en el [plan de pruebas](plan-de-pruebas.md).
