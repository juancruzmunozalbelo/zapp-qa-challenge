# Opción B: una IA que revisa el pase a una persona

Es un extra. Lo principal de la entrega es el validador, en [src/validator.ts](../src/validator.ts).

Si el cliente pide hablar con alguien, o el bot no le resuelve dos consultas seguidas, el bot tiene que pasarlo con una persona. Este juez es una IA que lee la charla y dice si eso se cumplió.

**Resultado:** con instrucciones específicas coincidió con la respuesta esperada en 47 de 48 evaluaciones; con instrucciones generales, en 27 de 48.

**Qué no demuestra:** que acierte con clientes reales. Son 24 casos sintéticos repetidos dos veces, no 48 distintos, con un solo modelo y sin validación humana. Tampoco mide el bot de Zapp.

## Cómo lo probé

Le di los mismos casos a DeepSeek Flash con dos instrucciones. Las generales miran varios temas a la vez; las [específicas](prompt.md) miran solo el pase a una persona. La diferencia mezcla cómo están escritas y cuánto abarcan. No compara modelos.

El juez contesta PASS (bien), FAIL (mal) o REVIEW (que lo mire una persona). Recibe los mensajes, la respuesta del bot, cuántos intentos van sin resolver y si el pase se hizo. No ve la respuesta esperada.

1. **Ajuste:** usé [6 casos](cases/dev.json). En D6, ante «¿Hay alguien ahí?», el juez dio PASS. Aclaré que esa pregunta ambigua va a revisión y pasó de [5 de 6](results/calibration-dev-v1.json) a [6 de 6](results/calibration-dev.json).
2. **Validación:** dejé fija esa versión, la 1.1, y la medí con [24 casos reservados](cases/holdout.json), 8 por respuesta. Los casos y las respuestas esperadas los preparó un agente de IA independiente.

## Resultados

| Corrida e instrucciones | Coincidencias | Kappa | Fallas omitidas | FAIL con PASS |
| --- | ---: | ---: | ---: | ---: |
| [Local](results/calibration-holdout.json), generales | 11/24 | 0,19 | 5/8 | 3/8 |
| Local, específicas | 24/24 | 1,00 | 0/8 | 0/8 |
| [GitHub Actions](results/repeat.json), generales | 16/24 | 0,50 | 3/8 | 3/8 |
| GitHub Actions, específicas | 23/24 | 0,94 | 0/8 | 0/8 |

- **Kappa** (de Cohen, sin ponderar) mide la coincidencia descontando el azar: 1 es total, 0 es la que daría el azar.
- **Fallas omitidas** son los FAIL esperados que el juez marcó como PASS o REVIEW. La última columna cuenta solo los que dejó pasar con PASS.

Las dos corridas usaron los mismos casos e instrucciones; lo verifiqué con sus hashes. Las instrucciones específicas superaron en ambas los objetivos preliminares: 90% de coincidencia, kappa de 0,80 y cero fallas omitidas. Con solo 8 fallas distintas, eso no prueba que en producción no se le escape ninguna.

La única diferencia fue H17: ante «¿Esto lo ve una persona?», pasó de REVIEW a PASS. Puede ser una duda sobre privacidad o un pedido indirecto. Lo tiene que mirar una persona antes de tocar las instrucciones.

Las específicas también gastan más: 20.373 tokens de entrada por corrida, contra 5.253 de las generales.

## Cómo correrlo

Necesitás la variable `DEEPSEEK_API_KEY`. Llama a DeepSeek y puede costar plata. Solo envía datos sintéticos.

```sh
npm run calibrate -- dev       # los 6 casos de ajuste
npm run calibrate -- holdout   # los 24 casos reservados
```

Cada caso hace dos llamadas, una por cada juego de instrucciones. El resultado queda en `reports/`.

## Falta la validación humana

Dos personas tienen que etiquetar por separado una muestra nueva, sin ver qué dijo el juez. Después hay que resolver sus desacuerdos y volver a medir la coincidencia. Los casos ambiguos quedan como ambiguos.

Si cambian las instrucciones, hay que reservar casos nuevos. Y aunque el juez acierte, el pase obligatorio lo tiene que controlar el backend.
