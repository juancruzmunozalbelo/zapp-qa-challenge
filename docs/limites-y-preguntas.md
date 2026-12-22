---
type: Open Questions
title: "Límites y preguntas"
description: "Qué no se puede afirmar con esta evidencia y qué le preguntaría a Zapp."
tags: [limites, preguntas]
---

# Límites y preguntas

Con el material alcanza para decir que la v2 rompe reglas. No alcanza para decir que sea peor en todo, ni que alguien haya pagado de más.

## Qué no sé

- Zapp mandó resúmenes de las charlas. Lo que faltaba lo reconstruí.
- No hay prueba de un pago, una pérdida ni un cobro corregido.
- Los resultados de v1 y v2 vienen sin datos crudos, sin decir cuánto pesa cada caso y con una sola corrida.
- El [validador](validador.md) revisa solo datos de plata.
- La prueba del [juez](juez.md) usa casos sintéticos y un solo modelo.
- Usé IA para escribir el código, los casos y estos textos.

## Qué le preguntaría a Zapp

Hoy no la publicaría. Estas respuestas podrían cambiar eso:

| Pregunta | Cómo cambia mi decisión |
| --- | --- |
| ¿Hay un cliente estratégico o una fecha que obligue a salir con esta v2? | Aceptaría una [salida con condiciones](decision.md): con los arreglos hechos, solo para ese cliente y con personas mirando las charlas |
| ¿Cuánto gana Zapp si sale ahora y cuánto pierde si espera los arreglos? | Si esperar sale barato, primero se arregla. Si se cae un contrato, hay algo que discutir |
| Si el bot promete comisión $0 y se cobran $2.99, ¿quién pone la diferencia? | Si la pone Zapp, es un costo que se calcula. Si la paga el cliente, no sale |
| ¿Se puede pagar con un link vencido? | Si se puede, C6 es P0 y no hay excepción |
| ¿Quién firma ese riesgo y quién puede volver a la v1 en el momento? | Tiene que firmarlo el dueño. Sin vuelta atrás rápida, no sale |

## Huecos en las reglas

No cambian la decisión, pero hay que cerrarlos para probar bien:

- ¿El primer envío cuenta cuando se paga o cuando se acredita? ¿El estado se consulta otra vez en la misma charla?
- ¿Los 15 minutos corren desde la cotización? ¿Vale pagar justo a los 15:00, o con la página ya abierta?
- ¿La comisión se suma al monto o se descuenta?
- ¿Qué cuenta como pregunta sin resolver? ¿Qué pasa si `/handoff` falla?
- ¿Qué datos del beneficiario se piden? ¿Qué idiomas atiende el bot?

También pediría el prompt, las trazas, qué cuenta como «completado» y qué modelo usó el juez.
