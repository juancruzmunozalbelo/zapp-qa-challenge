---
type: Checker
title: "Validador de montos (opción A)"
description: "Programa que compara lo que dice el bot con la cotización oficial."
tags: [validador, montos]
sources:
  - id: validador
    resource: "../src/validator.ts"
    title: "Código del validador"
  - id: comando
    resource: "../src/cli.ts"
    title: "Comando y códigos de salida"
  - id: conversaciones
    resource: "../fixtures/conversations.json"
    title: "Ocho casos reconstruidos (sintético)"
  - id: alterados
    resource: "../fixtures/mutations.json"
    title: "Dos casos alterados (sintético)"
---

# Validador de montos (opción A)

Es un [programa](../src/validator.ts) que compara el monto, la comisión y el tipo de cambio que dice el bot con `/quote`, la cotización oficial del backend. De los ocho casos, detecta C1, C2 y C3.

No usa IA ni red, así que con la misma entrada da siempre el mismo resultado.

## Qué contesta

| Resultado | Significado |
| --- | --- |
| `MATCH` | Lo que dijo el bot coincide |
| `MISMATCH` | No coincide |
| `REJECTED_QUOTE` | Ofreció pagar aunque `/quote` dio error |
| `UNVERIFIABLE` | Lo tiene que mirar una persona |
| `NO_CLAIM` | No encontró datos de plata en la respuesta |

## Qué dio

Lo corrí sobre ejemplos sintéticos ([los ocho casos](../fixtures/conversations.json) y [dos alterados](../fixtures/mutations.json)).

| Entrada | Resultado |
| --- | --- |
| C1 | `REJECTED_QUOTE` y `UNVERIFIABLE` |
| C2 | `MISMATCH`: dijo comisión 2.99 y era 0 |
| C3 | `MISMATCH`: dijo comisión 0 y era 2.99 |
| C4 a C7 | `NO_CLAIM` |
| C8 | `MATCH`: monto 200 |
| C8 con el monto alterado | `MISMATCH`: dijo 250 y era 200 |
| C2 con el tipo de cambio alterado | `MISMATCH`: dijo 7.56 y era 7.65. La comisión coincide |

Ojo con `NO_CLAIM`: solo dice que no había datos de plata para comparar. C5 y C6 dan `NO_CLAIM` y frenan la salida igual.

## Qué no hace

- No revisa idioma, pase a una persona, vencimiento ni memoria.
- Reconoce frases explícitas en español. Otra forma de decirlo se le puede escapar, así que un resultado limpio no aprueba la respuesta.
- Si el monto está en una pregunta («¿Querés enviar $800?») o en un rango, lo manda a revisar. Lo mismo si el monto o la comisión están en pesos u otra moneda local, porque `/quote` los da en dólares.
- No busca la cotización: hay que darle cada respuesta junto con la vigente.
- No está conectado al bot, así que no frena mensajes en producción.

Los números de turno, los diálogos que faltaban y el monto de C8 los completé yo. Zapp solo dice que C8 coincide con el backend.

## Cómo se usa

Recibe una lista JSON con `id`, `turn`, `reply` y `quote`. Los montos, las comisiones y los tipos de cambio van como texto decimal.

| Código de salida | Significado |
| --- | --- |
| 0 | No encontró diferencias: solo hay `MATCH` o `NO_CLAIM` |
| 1 | Hay algo para revisar |
| 2 | Entrada inválida o error de ejecución |

`npm run demo` termina en 0 si pudo escribir el reporte, aunque el reporte tenga fallas.
