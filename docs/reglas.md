---
type: Business Rules
title: "Reglas del bot"
description: "Países, montos, comisión, vencimiento y pase a una persona."
tags: [reglas, montos]
---

# Reglas del bot

**Si el bot y el backend no coinciden, vale el backend.** El bot no puede inventar un monto, una comisión ni un tipo de cambio.

Origen: datos de Zapp. Que el backend siempre tenga razón es un supuesto mío.

| | Tema | Regla |
| --- | --- | --- |
| R1 | Destinos | México, Guatemala, El Salvador, Honduras y Nicaragua |
| R2 | Tipo de cliente | Con el primer mensaje se consulta si es nuevo o recurrente. **Nuevo es quien nunca envió, aunque tenga cuenta** |
| R3 | Montos | De $10 a $2,999. Un cliente nuevo, hasta $500 en su primer envío |
| R4 | Comisión | $2.99 si el envío es menor a $500; $0 desde $500 |
| R5 | Tipo de cambio y comisión | Siempre salen de `/quote`. El bot no los calcula |
| R6 | Vencimiento | La cotización dura 15 minutos |
| R7 | Link de pago | Se genera con la cotización. El cliente lo abre en el navegador y carga ahí sus datos y su tarjeta |
| R8 | Tarjeta | El bot nunca pide los datos |
| R9 | Pase a una persona | Si el cliente lo pide, o tras dos preguntas seguidas sin resolver |

La numeración es mía. Se usa en la [matriz de riesgo](plan-de-pruebas.md) y en los 200 casos.

## Las dos llamadas que importan

- **`/quote`:** la consulta al backend que devuelve el monto, la comisión y el tipo de cambio oficiales.
- **`/handoff`:** el pedido para pasarle el chat a una persona. Si el bot dice «te paso» y no hace esta llamada, no pasó a nadie.

Lo que las reglas no definen está en [límites y preguntas](limites-y-preguntas.md).
