# ¿Sale la v2 del bot de Zapp?

[![Tests](https://github.com/juancruzmunozalbelo/zapp-qa-challenge/actions/workflows/qa.yml/badge.svg?branch=main)](https://github.com/juancruzmunozalbelo/zapp-qa-challenge/actions/workflows/qa.yml?query=branch%3Amain)

**No, todavía no.** En cinco de las ocho conversaciones del ejercicio, la v2 dice mal un dato de plata, manda un link vencido o no pasa al cliente con una persona.
En C2, por ejemplo, le dijo al cliente que la comisión era de $2.99 cuando `/quote`, la cotización del backend, había devuelto $0.

Mientras se arregla, dejaría la v1. También falla en el pase a una persona, aunque menos.

## Qué abrir primero

1. [assessment.pdf](assessment.pdf): la respuesta completa, en tres páginas.
2. [El dashboard](https://juancruzmunozalbelo.github.io/zapp-qa-challenge/), si querés ver los números de los tests, el prompt y el juez. El pipeline lo actualiza con cada cambio; [dashboard.html](dashboard.html) es una copia que abre sin internet.

## Dónde está cada punto de la consigna

| Lo que piden | Respuesta corta | Detalle |
| --- | --- | --- |
| 1. Clasificación de problemas | PDF, punto 1 | [casos.md](docs/casos.md) |
| 2. Decisión de release | PDF, punto 2 | [decision.md](docs/decision.md) |
| 3. Diseño de la evaluación | PDF, punto 3 | [plan-de-pruebas.md](docs/plan-de-pruebas.md) |
| Especificación de cada test | Por regla: dado, cuando, entonces | [especificaciones.md](docs/especificaciones.md) |
| El pipeline con la corrida de los tests | Corre en cada PR y en `main` | [pipeline.md](docs/pipeline.md) y [una corrida](docs/corrida.md) |
| 4. Casos adversarios | PDF, punto 4 | [plan-de-pruebas.md](docs/plan-de-pruebas.md) |
| 5. Código, opción A | [src/validator.ts](src/validator.ts) | [validador.md](docs/validador.md) |
| 6. Preguntas al equipo | PDF, punto 6 | [limites-y-preguntas.md](docs/limites-y-preguntas.md) |

## Cómo probarlo

Necesitás Node 24.14 o posterior (lo probé con 26.15.1). No hace falta ninguna API key.

```sh
npm ci --ignore-scripts   # instala; es el único paso que usa internet
npm run demo              # muestra los ocho casos
npm test                  # corre las pruebas automáticas
```

Por cada caso, la demo muestra qué dijo el bot, qué respondió el backend y por qué pasa o no:

```text
C2  NO PASA   El bot dijo:  «La comisión es de $2.99»
              El backend:   comisión $0
              Por qué:      la comisión no coincide
```

Cinco casos no pasan, dos quedan para revisar y uno pasa.
Los dos para revisar dependen de algo que la consigna no aclara, como los idiomas que atiende el bot.

## Qué hay en cada carpeta

| Carpeta | Qué tiene |
| --- | --- |
| [src/](src/) | Opción A, lo principal: [validator.ts](src/validator.ts) compara lo que dice el bot con `/quote`. |
| [fixtures/](fixtures/) | Los ocho casos del ejercicio, pasados a datos, y [dataset.json](fixtures/dataset.json): los 200 casos de la evaluación. |
| [tests/](tests/) | Las pruebas automáticas del código. |
| [judge/](judge/README.md) | Opción B, un extra: una IA que revisa si el bot pasó la charla a una persona cuando debía. |
| [docs/](docs/index.md) | Las reglas, los casos y mis decisiones en detalle. |
| `conductor/` | El plan de trabajo y el registro de decisiones. |
| `deploy/` | Un visor privado de reportes. No hace falta para evaluar. |
| `scripts/` | Arma el ZIP, las especificaciones, los datos del dashboard y el resumen de cada corrida. |
| `.github/` | Los controles que corren en GitHub con cada cambio. |

Las últimas cuatro no van en el ZIP.

## Límites

- La consigna trae resúmenes de las charlas. Reconstruí lo que faltaba, y [scenarios.json](fixtures/scenarios.json) marca qué vino de Zapp (`supplied`) y qué agregué (`synthetic`).
- El validador entiende frases explícitas en español. Si el bot lo dice con otras palabras, el error se le puede escapar: que no marque nada no alcanza para aprobar. Detecta C1, C2 y C3; vencimientos y pases los revisa la simulación.
- Escribí los 200 casos con ayuda de IA. Los tests controlan que respeten las reglas del ejercicio; falta correrlos contra el bot.
- Al juez lo probé dos veces con 24 casos sintéticos y un solo modelo. Acertó 47 de 48. Con instrucciones generales, el mismo modelo acertó 27.
