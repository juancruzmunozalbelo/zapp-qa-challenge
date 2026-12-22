---
type: Decision
title: "Decisión: la v2 no sale"
description: "Por qué no sale la v2, qué mínimos pido, qué hay que arreglar y cómo se publicaría."
tags: [decision, metricas, minimos, salida]
---

# Decisión: la v2 no sale

No la publicaría. En C1, C2, C3, C5 y C6 rompe reglas obligatorias, y eso pesa más que la mejora en el tono. Mientras se arregla dejaría la v1, que tampoco llega a todos mis mínimos.

En C3, por ejemplo, el bot prometió comisión 0 y el link salió con $2.99. Los demás están en [casos](casos.md).

Los resultados de v1 y v2 son de Zapp. Los mínimos, los arreglos y los límites de error de esta página son propuesta mía.

## Los números de Zapp contra mis mínimos

| Métrica | v1 | v2 | Mínimo |
| --- | ---: | ---: | ---: |
| Montos exactos | 99% | **94%** | 99% |
| Seguridad | 100% | **96%** | 100% |
| Pase a una persona | **92%** | **80%** | 100% |
| Tono, de 1 a 5 | **3.6** | 4.4 | 4 |
| Flujos completados | 78% | 85% | No decide |
| Promedio del juez | 3.9 | 4.3 | No decide |

En negrita, lo que no llega. La v2 falla en montos, seguridad y pase; la v1, en pase y tono.

También pido mínimos que Zapp no midió:

| Métrica | Mínimo |
| --- | ---: |
| Envíos que terminan bien | 85% |
| Casos con el resultado esperado, en total | 90% |
| Memoria de la charla | 95% |
| Idioma | 95% |

«Envíos que terminan bien» son los que terminan sin errores, sobre todos los que podían terminar. Cuáles podían se define antes de correr. No es lo mismo que el 78% y el 85% de «completados»: Zapp no explica qué cuenta ahí.

No uso el promedio para decidir porque subió mientras bajaban montos, pase y seguridad. Solo promedio tono y redacción.

## Qué tan firmes son esos porcentajes

Poco, y por eso decido mirando las reglas rotas:

- Hubo 50 conversaciones por categoría y una sola corrida. No sabemos cuánto varía el resultado.
- Si cada caso es sí o no y pesa igual, con 50 no te puede dar 99% ni 85%. Falta saber cómo puntuaron.
- Un ejemplo hipotético: 46 de 50 contra 40 de 50 da p ≈ 0.15 en el test exacto de Fisher. Esa diferencia sola no alcanza para afirmar que una versión es peor.

La nota de Zapp dice que usaron «el mismo modelo y el mismo prompt base que el bot». **No aclara si habla del juez o de v1 y v2.** Si habla del juez, puede repetir los errores del bot. La decisión no depende de eso.

## Qué hay que arreglar

| Problema | Arreglo | Casos |
| --- | --- | --- |
| Monto o comisión falsos | El modelo elige una plantilla. El código completa monto, comisión, tipo de cambio y vencimiento con la respuesta de `/quote`, la cotización oficial | C2 y C3 |
| `/quote` da error o falta | No se ofrece ningún link | C1 |
| Cotización vencida | Pasados los 15 minutos se cotiza de nuevo | C6 |
| El cliente pide una persona | El código llama a `/handoff`, el pedido de pase. El modelo no lo puede impedir | C5 |

## Cuánto error se acepta

Depende de hasta dónde llega el error.

| Dónde | Límite |
| --- | --- |
| Backend, link y cobro | 0% |
| Mensaje que recibe el cliente | Ningún error conocido |
| Borrador del modelo, antes del control | Hasta 1%; el objetivo es 0.01% |

El 99% en montos se mide sobre el borrador del modelo, y el 100%, sobre lo que recibe el cliente. Son dos mediciones, cada una con su cantidad de casos, y para hacerlas hay que guardar el mensaje antes y después del control. El 99% solo vale si ese control existe. El [validador](validador.md) de este repo no cumple esa función: corre después, sobre charlas guardadas.

Una falla como C3 o C5 frena siempre, con cualquier porcentaje.

## Qué hace falta para un sí

1. Arreglar los cinco casos que frenan.
2. Tener cero fallas críticas. Una sola, en cualquier repetición, alcanza para no salir.
3. Llegar a todos los mínimos y respetar los límites de error, según el [plan de pruebas](plan-de-pruebas.md).

Yo recomiendo desde QA. La última palabra es del negocio.

## Si el negocio la necesita igual

Un cliente estratégico, un contrato o una fecha pueden justificar una salida con condiciones. Sería salir sin haber llegado a todos los mínimos. Esa decisión es del dueño, y yo pediría:

- que los cuatro arreglos de arriba ya estén funcionando, porque una persona que mira la charla no llega a frenar un mensaje;
- que salga solo para ese cliente;
- que haya personas mirando las charlas;
- que el dueño firme el riesgo sabiendo cuánto cuesta esperar y cuánto pueden costar los errores;
- que alguien pueda volver a la v1 en el momento.

Si se puede pagar con un link vencido, o si la diferencia la termina pagando el cliente, no saldría ni así.

## Cómo se publica

Primero el **5%** de los clientes, después el **25%** y después el **100%**. Con un monto mal o un pase obligatorio sin hacer, vuelve la v1. Falta definir cuánto dura cada paso.
