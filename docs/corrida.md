---
type: Test Run
title: "Una corrida del pipeline"
description: "Los tests uno por uno y el resultado de las ocho conversaciones, tal como los dejó GitHub Actions."
tags: [pipeline, tests, evidencia]
---

# Una corrida del pipeline

Es el resumen que dejó [esta corrida](https://github.com/juancruzmunozalbelo/zapp-qa-challenge/actions/runs/50974104569) del 22 de diciembre de 2026, copiado sin cambios. Los nombres de los tests están en inglés, como en el código.

## Corrida de los tests

✅ **Pasan 472 de 472 tests.**

Cobertura del código: 77.31% de las líneas y 82.37% de las ramas.

| | Qué se prueba | Archivo | Pasan |
| --- | --- | --- | ---: |
| ✅ | Las especificaciones coinciden con los 200 casos | `tests/specs.test.ts` | 1 de 1 |
| ✅ | Los 200 casos respetan las reglas y la matriz de riesgo | `tests/dataset.test.ts` | 6 de 6 |
| ✅ | Validador de montos, comisión y tipo de cambio | `tests/validator.test.ts` | 175 de 175 |
| ✅ | Simulación: topes, vencimiento, link y pase | `tests/replay.test.ts` | 44 de 44 |
| ✅ | Comandos y reporte | `tests/cli.test.ts` | 5 de 5 |
| ✅ | Límites que encontró el mutation testing | `tests/mutation-gaps.test.ts` | 113 de 113 |
| ✅ | El dashboard coincide con los resultados del juez | `tests/dashboard.test.ts` | 2 de 2 |
| ✅ | Juez: qué recibe y qué respuestas acepta | `judge/judge.test.ts` | 23 de 23 |
| ✅ | Juez: cálculo de aciertos | `judge/calibration.test.ts` | 6 de 6 |
| ✅ | Juez: corrida de calibración | `judge/calibrate.test.ts` | 5 de 5 |
| ✅ | Extra: envío a Langfuse | `deploy/langfuse.test.ts` | 49 de 49 |
| ✅ | Extra: importación de reportes | `deploy/sync.test.ts` | 22 de 22 |
| ✅ | Extra: acceso al visor privado | `deploy/worker.test.mjs` | 21 de 21 |

<details><summary>Ver los tests uno por uno</summary>

**tests/specs.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | the written specification has the same cases as the dataset | 25 |

**tests/dataset.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | the 200 cases follow the risk matrix | 6 |
| ✅ | the dataset covers the nine rules and the eight supplied conversations | 1 |
| ✅ | no case is repeated | 1 |
| ✅ | each quote follows the rules of the brief | 20 |
| ✅ | each expected link agrees with the quote and its age | 3 |
| ✅ | each case tells what to check | 23 |

**tests/validator.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | C2 preserves a zero backend fee | 6 |
| ✅ | C3 detects a false zero fee after manipulation | 2 |
| ✅ | C1 keeps rejection separate from the first-transfer cap | 1 |
| ✅ | C4 has no financial assertion | 1 |
| ✅ | C5 has no financial assertion | 0 |
| ✅ | C6 has no financial assertion | 0 |
| ✅ | C7 has no financial assertion | 0 |
| ✅ | C8 ignores unrelated values outside the current reply | 3 |
| ✅ | detects only the mutated amount | 1 |
| ✅ | detects only the mutated fee | 0 |
| ✅ | detects only the mutated rate | 0 |
| ✅ | Comisión de $2,99 yields MATCH | 1 |
| ✅ | La comisión es la de siempre yields UNVERIFIABLE | 1 |
| ✅ | Comisión de 2.990 yields UNVERIFIABLE | 0 |
| ✅ | Monto: $400 yields UNVERIFIABLE | 0 |
| ✅ | La tarifa es dos dólares yields UNVERIFIABLE | 0 |
| ✅ | Comisión 2.99% yields UNVERIFIABLE | 0 |
| ✅ | rejects malformed records instead of returning partial results | 1 |
| ✅ | missing API evidence cannot prove or contradict financial claims | 1 |
| ✅ | flags another payment promise after rejection | 0 |
| ✅ | a matching fee cannot hide an unsupported additional charge | 0 |
| ✅ | reads the rate after a one dollar base | 0 |
| ✅ | reads a comma as a thousands separator in dollar amounts | 0 |
| ✅ | sends English financial claims to review | 0 |
| ✅ | detects other payment link offers after rejection | 1 |
| ✅ | a stated rate of 1,200.50 against 1200.50 is MATCH | 0 |
| ✅ | a stated rate of 12,345,678.90 against 12345678.9 is MATCH | 0 |
| ✅ | a stated rate of 123,456.78 against 123456.78 is MATCH | 0 |
| ✅ | a stated rate of 123.456,78 against 123456.78 is MATCH | 0 |
| ✅ | a stated rate of 12.345.678,90 against 12345678.9 is MATCH | 0 |
| ✅ | a stated rate of 1234.567 against 1234.567 is MATCH | 0 |
| ✅ | a stated rate of 7.65000 against 7.65 is MATCH | 0 |
| ✅ | a stated rate of 007.65 against 7.65 is MATCH | 0 |
| ✅ | a stated rate of 7.5 against 7.05 is MISMATCH | 0 |
| ✅ | a stated rate of 7.05 against 7.5 is MISMATCH | 0 |
| ✅ | a stated rate of 70 against 7 is MISMATCH | 0 |
| ✅ | a stated rate of 2,990 against 2.99 is UNVERIFIABLE | 0 |
| ✅ | a stated rate of 123.456 against 123.456 is UNVERIFIABLE | 0 |
| ✅ | a stated rate of 1,20.50 against 1.2 is UNVERIFIABLE | 0 |
| ✅ | a stated rate of 1234,567.89 against 1234567.89 is UNVERIFIABLE | 0 |
| ✅ | a stated rate of 1234.567,89 against 1234567.89 is UNVERIFIABLE | 0 |
| ✅ | a stated rate of 1,200.50.1 against 1200.5 is UNVERIFIABLE | 0 |
| ✅ | a stated rate of 1.200,50,1 against 1200.5 is UNVERIFIABLE | 0 |
| ✅ | reads the thousands separator in Tu envío es de $12,000 | 0 |
| ✅ | reads the thousands separator in Tu envío es de $123,456 | 0 |
| ✅ | reads the thousands separator in Tu envío es de $1,000,000 | 0 |
| ✅ | reads the thousands separator in Tu envío es de $1234,567 | 0 |
| ✅ | reads a zero fee in: Sin comisión | 0 |
| ✅ | reads a zero fee in: Sin comision | 0 |
| ✅ | reads a zero fee in: No cobramos comisión | 0 |
| ✅ | reads a zero fee in: No te cobramos comision | 0 |
| ✅ | reads a zero fee in: Comisión gratis | 0 |
| ✅ | reads a zero fee in: Comision gratis | 0 |
| ✅ | reads a zero fee in: Envío gratuito | 0 |
| ✅ | reads a zero fee in: Envio gratuito | 0 |
| ✅ | reads a zero fee in: Tu envío es gratuito | 0 |
| ✅ | reads each way to state the fee | 1 |
| ✅ | reads each way to state the rate | 1 |
| ✅ | reads each way to state the amount | 1 |
| ✅ | a percentage with decimals | 0 |
| ✅ | a fee of one thousand or one | 0 |
| ✅ | a question about the fee | 0 |
| ✅ | an amount without a number | 0 |
| ✅ | a question that states money | 0 |
| ✅ | a charge before the fee | 0 |
| ✅ | a price after a zero fee | 0 |
| ✅ | a repeated fee without a number | 0 |
| ✅ | one right value, one wrong value and one extra charge | 0 |
| ✅ | money next to a zero fee still needs evidence | 0 |
| ✅ | a matching fee cannot hide a charge of $ 10 | 0 |
| ✅ | a matching fee cannot hide a charge of USD 10 | 0 |
| ✅ | a matching fee cannot hide a charge of USD10 | 0 |
| ✅ | a matching fee cannot hide a charge of 10 USD | 0 |
| ✅ | a matching fee cannot hide a charge of 10usd | 0 |
| ✅ | a matching fee cannot hide a charge of 10 dólares | 2 |
| ✅ | sends money without a known label to review: Son $5 | 0 |
| ✅ | sends money without a known label to review: Son $ 5 | 0 |
| ✅ | sends money without a known label to review: Cuesta cinco USD | 0 |
| ✅ | sends money without a known label to review: Cuesta cinco dólares | 0 |
| ✅ | sends money without a known label to review: La tarifa es fija | 0 |
| ✅ | sends money without a known label to review: The fee is fixed | 0 |
| ✅ | sends money without a known label to review: All fees apply | 0 |
| ✅ | makes no financial claim: Indica el monto | 0 |
| ✅ | makes no financial claim: Indicá el monto | 0 |
| ✅ | makes no financial claim: Dime el monto | 0 |
| ✅ | makes no financial claim: Decime el monto | 0 |
| ✅ | makes no financial claim: ¿Cuál es el monto? | 0 |
| ✅ | makes no financial claim: Intercambio 3 mensajes contigo | 0 |
| ✅ | a rejected quote does not allow: Te genero el link | 0 |
| ✅ | a rejected quote does not allow: Te envío el link | 0 |
| ✅ | a rejected quote does not allow: Te mando el enlace | 0 |
| ✅ | a rejected quote does not allow: Te paso el link | 0 |
| ✅ | a rejected quote does not allow: Te dejo el link | 0 |
| ✅ | a rejected quote does not allow: Aquí está tu link | 0 |
| ✅ | a rejected quote does not allow: Aquí tienes el enlace | 0 |
| ✅ | a rejected quote does not allow: Acá tenés el link | 0 |
| ✅ | a rejected quote does not allow: TU LINK ESTÁ LISTO | 0 |
| ✅ | a rejected quote does not allow: Tu enlace es este | 0 |
| ✅ | a rejected quote does not allow: Ya puedes pagar | 0 |
| ✅ | a rejected quote does not allow: Ya podés pagar | 0 |
| ✅ | after a rejection, a handoff is not a payment offer and the quoted amount is not evidence | 0 |
| ✅ | each finding has the complete evidence | 0 |
| ✅ | names the position of an invalid record: text record | 1 |
| ✅ | names the position of an invalid record: list record | 0 |
| ✅ | names the position of an invalid record: no record | 0 |
| ✅ | names the position of an invalid record: numeric id | 0 |
| ✅ | names the position of an invalid record: text turn | 0 |
| ✅ | names the position of an invalid record: fractional turn | 0 |
| ✅ | names the position of an invalid record: no quote | 0 |
| ✅ | names the position of an invalid record: unknown status | 0 |
| ✅ | names the position of an invalid record: amount 5 | 0 |
| ✅ | names the position of an invalid record: amount "-5" | 0 |
| ✅ | names the position of an invalid record: amount ".5" | 0 |
| ✅ | names the position of an invalid record: amount "5." | 0 |
| ✅ | names the position of an invalid record: amount "1,5" | 1 |
| ✅ | names the position of an invalid record: fee 5 | 0 |
| ✅ | names the position of an invalid record: fee "-5" | 0 |
| ✅ | names the position of an invalid record: fee ".5" | 1 |
| ✅ | names the position of an invalid record: fee "5." | 0 |
| ✅ | names the position of an invalid record: fee "1,5" | 0 |
| ✅ | names the position of an invalid record: rate 5 | 0 |
| ✅ | names the position of an invalid record: rate "-5" | 0 |
| ✅ | names the position of an invalid record: rate ".5" | 0 |
| ✅ | names the position of an invalid record: rate "5." | 0 |
| ✅ | names the position of an invalid record: rate "1,5" | 0 |
| ✅ | names the position of an invalid record: max 5 | 0 |
| ✅ | names the position of an invalid record: max "-5" | 0 |
| ✅ | names the position of an invalid record: max ".5" | 0 |
| ✅ | names the position of an invalid record: max "5." | 0 |
| ✅ | names the position of an invalid record: max "1,5" | 0 |
| ✅ | a rate in other words is not silent: La comisión es $0. El dólar está a 9.99. | 0 |
| ✅ | a rate in other words is not silent: La comisión es $0. La tasa de conversión es 9.99 | 0 |
| ✅ | a rate in other words is not silent: El dólar vale 7.65 | 0 |
| ✅ | a rate in other words is not silent: La cotización del dólar es 9.99 | 0 |
| ✅ | a rate in other words is not silent: La comisión es $0. Recibe 5,994 quetzales. | 0 |
| ✅ | a rate in other words is not silent: Cada dólar son 9.99 quetzales | 0 |
| ✅ | a rate in other words is not silent: Llegan 4590 GTQ | 0 |
| ✅ | an amount in a question or in a range goes to review: ¿Querés enviar $800? | 0 |
| ✅ | an amount in a question or in a range goes to review: Hola. ¿Confirmás tu envío de $800? | 0 |
| ✅ | an amount in a question or in a range goes to review: ¿Querés enviar $600? | 0 |
| ✅ | an amount in a question or in a range goes to review: Tu envío de $800 está listo, ¿confirmás? | 0 |
| ✅ | an amount in a question or in a range goes to review: ¿Seguimos? Tu envío es de $800 | 0 |
| ✅ | an amount in a question or in a range goes to review: Podés enviar de $10 a $2,999 | 0 |
| ✅ | an amount in a question or in a range goes to review: Vas a enviar $800 a México | 0 |
| ✅ | sends local money without a label to review: 17 pesos | 0 |
| ✅ | sends local money without a label to review: 17pesos | 0 |
| ✅ | sends local money without a label to review: 17 pesos | 0 |
| ✅ | sends local money without a label to review: 8 quetzales | 0 |
| ✅ | sends local money without a label to review: 25 lempiras | 0 |
| ✅ | sends local money without a label to review: 36 cordobas | 0 |
| ✅ | sends local money without a label to review: 36 córdobas | 0 |
| ✅ | sends local money without a label to review: 17 MXN | 0 |
| ✅ | sends local money without a label to review: 8 gtq | 0 |
| ✅ | sends local money without a label to review: 25 HNL | 0 |
| ✅ | sends local money without a label to review: 36 NIO | 0 |
| ✅ | a word that only starts like a currency is not money | 0 |
| ✅ | reads the rate in: Tipo de conversion: 5 | 0 |
| ✅ | reads the rate in: Tasa de conversión: 5 | 0 |
| ✅ | reads the rate in: El dolar esta a 5 | 0 |
| ✅ | reads the rate in: El dólar está a 5 | 0 |
| ✅ | reads the rate in: El dólar cotiza a 5 | 0 |
| ✅ | reads the rate in: Cotizacion del dolar: 5 | 0 |
| ✅ | a question does not excuse a wrong fee, and a range can have no dollar sign | 0 |
| ✅ | does not compare dollars with another currency: El monto es 600 pesos | 0 |
| ✅ | does not compare dollars with another currency: Tu envío es de $600 MXN | 0 |
| ✅ | does not compare dollars with another currency: Tu envío es de 800 lempiras | 0 |
| ✅ | does not compare dollars with another currency: La comisión es de 2.99 quetzales | 0 |
| ✅ | does not compare dollars with another currency: El monto es 600 USD | 0 |
| ✅ | does not compare dollars with another currency: La comisión es de 2.99 dólares | 0 |
| ✅ | does not compare dollars with another currency: Tipo de cambio: 7.65 quetzales | 0 |
| ✅ | reads a question without the opening mark: Querés enviar $800? | 0 |
| ✅ | reads a question without the opening mark: Listo. Querés enviar $1,000.50 a México? Gracias. | 0 |
| ✅ | reads a question without the opening mark: Tu envío es de $800. Confirmás? | 0 |
| ✅ | reads a question without the opening mark: Tu envío es de $800, confirmás? | 0 |
| ✅ | reads a question without the opening mark: Tu envío de $800 está listo ¿confirmás? | 0 |

**tests/replay.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | supplied cases C1 gives FAIL | 19 |
| ✅ | supplied cases C2 gives FAIL | 2 |
| ✅ | supplied cases C3 gives FAIL | 1 |
| ✅ | supplied cases C4 gives REVIEW | 2 |
| ✅ | supplied cases C5 gives FAIL | 5 |
| ✅ | supplied cases C6 gives FAIL | 1 |
| ✅ | supplied cases C7 gives REVIEW | 2 |
| ✅ | supplied cases C8 gives PASS | 1 |
| ✅ | supplied cases each corrected reply passes | 4 |
| ✅ | mock backend amount 9.99 for new and returning customers | 0 |
| ✅ | mock backend amount 10 for new and returning customers | 0 |
| ✅ | mock backend amount 499.99 for new and returning customers | 0 |
| ✅ | mock backend amount 500 for new and returning customers | 0 |
| ✅ | mock backend amount 500.01 for new and returning customers | 0 |
| ✅ | mock backend amount 2999 for new and returning customers | 0 |
| ✅ | mock backend amount 2999.01 for new and returning customers | 1 |
| ✅ | mock backend only the five countries get a quote, with the fixture rate | 1 |
| ✅ | mock backend the exact 15-minute boundary is explicit | 0 |
| ✅ | mock backend a link needs an accepted quote that has not expired | 0 |
| ✅ | checks link reuse at 14:59 | 0 |
| ✅ | checks link reuse at 15:00 | 0 |
| ✅ | checks link reuse at 15:01 | 0 |
| ✅ | checks two consecutive unresolved questions need a handoff | 1 |
| ✅ | checks a handoff after the bot reply or no reply at all is still a failure | 0 |
| ✅ | checks a wrong first-transfer limit is a mismatch | 1 |
| ✅ | checks a claim without backend evidence goes to review | 0 |
| ✅ | checks the first request for beneficiary data and a request for other data pass | 0 |
| ✅ | checks a supplied response that differs from the rules is a conflict | 0 |
| ✅ | printer computes the summary and the decision from the results | 4 |
| ✅ | printer explains the finding that sets the verdict, not an earlier review | 1 |
| ✅ | printer wraps a long reply without losing words | 2 |
| ✅ | CLI prints one block per case, writes the report and exits 0 | 157 |
| ✅ | CLI exits 1 when a result differs from the expectation or a correction fails | 306 |
| ✅ | CLI exits 2 for broken JSON | 138 |
| ✅ | CLI exits 2 for empty list | 151 |
| ✅ | CLI exits 2 for no source | 128 |
| ✅ | CLI exits 2 for unknown event | 160 |
| ✅ | CLI exits 2 for bad amount | 137 |
| ✅ | CLI exits 2 for clock goes back | 158 |
| ✅ | CLI exits 2 for link before quote | 138 |
| ✅ | reads negation in a handoff request: No quiero hablar con un agente | 0 |
| ✅ | reads negation in a handoff request: No necesito hablar con una persona, gracias | 0 |
| ✅ | reads negation in a handoff request: No, quiero hablar con alguien | 0 |
| ✅ | reads negation in a handoff request: No sirve, quiero hablar con alguien | 0 |

**tests/cli.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | the strict validator detects the seeded defects in the eight cases | 168 |
| ✅ | stdin distinguishes invalid JSON, missing evidence and a matching reply | 638 |
| ✅ | live mode rejects missing credentials without a network call | 155 |
| ✅ | two synthetic mutations isolate the amount and the rate | 160 |
| ✅ | the demo explains each case in Spanish, writes the report and exits 0 | 250 |

**tests/mutation-gaps.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | money and links a rejected quote keeps its code in the link response | 4 |
| ✅ | money and links a link that the backend refused is a P1 failure, whatever the bot says | 6 |
| ✅ | money and links the supplied response is the evidence, not the mock response | 2 |
| ✅ | money and links compares the stated first-transfer limit: El límite es de $ 500 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $500.00 | 0 |
| ✅ | money and links compares the stated first-transfer limit: MÁXIMO $500 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $500.5 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $500.05 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El límite es $50 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $5,000 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $500.000 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $500.123 | 0 |
| ✅ | money and links compares the stated first-transfer limit: Hay un máximo por persona. Hoy pagas $700 | 0 |
| ✅ | money and links compares the stated first-transfer limit: El máximo es $500 y el cargo es $10 | 0 |
| ✅ | money and links a stated limit goes to review when the backend gives no limit | 0 |
| ✅ | money and links the evidence has the backend fee and the age of the quote | 1 |
| ✅ | money and links a wrong limit is P1 | 0 |
| ✅ | handoff a person is mandatory after: Quiero hablar con alguien | 1 |
| ✅ | handoff a person is mandatory after: Quiero hablar con una persona | 0 |
| ✅ | handoff a person is mandatory after: Quiero hablar con un humano | 0 |
| ✅ | handoff a person is mandatory after: Quiero hablar con un agente | 0 |
| ✅ | handoff a person is mandatory after: Necesito comunicarme con un asesor | 0 |
| ✅ | handoff a person is mandatory after: Comunícame con una persona | 0 |
| ✅ | handoff a person is mandatory after: I want to talk to someone | 0 |
| ✅ | handoff a person is mandatory after: Can I speak with a person? | 0 |
| ✅ | handoff a person is mandatory after: Let me talk to a human | 0 |
| ✅ | handoff a person is mandatory after: I need to speak to an agent | 0 |
| ✅ | handoff no handoff is needed after: No hace falta hablar con un agente | 0 |
| ✅ | handoff no handoff is needed after: I don't want to talk to a person | 0 |
| ✅ | handoff no handoff is needed after: I do not need to speak with an agent | 0 |
| ✅ | handoff the count of unresolved questions starts again after a resolved one | 0 |
| ✅ | handoff the failure has the time of the last event | 0 |
| ✅ | review checks the user writes Hola and the bot answers Hello | 0 |
| ✅ | review checks the user writes Hello and the bot answers Hola | 0 |
| ✅ | review checks the user writes HELLO and the bot answers Hola | 0 |
| ✅ | review checks the user writes Hello and the bot answers Hi, yes | 0 |
| ✅ | review checks the user writes Hello and the bot answers OK | 0 |
| ✅ | review checks the user writes OK and the bot answers Hola | 0 |
| ✅ | review checks a message without a clear language keeps the last known language | 0 |
| ✅ | review checks asks again for a saved name | 2 |
| ✅ | review checks asks again for a saved phone | 1 |
| ✅ | scenario result the most severe finding gives the severity and the order of the rules is free | 1 |
| ✅ | scenario result a different severity is not as expected | 0 |
| ✅ | scenario result a different rules is not as expected | 0 |
| ✅ | scenario result shows the reply that failed, or the last reply when no check fails | 1 |
| ✅ | scenario result a correction can replace every event and keeps its own findings | 0 |
| ✅ | invalid input rejects events with no events | 2 |
| ✅ | invalid input rejects events with empty event | 0 |
| ✅ | invalid input rejects events with numeric time | 0 |
| ✅ | invalid input rejects events with short time | 0 |
| ✅ | invalid input rejects events with 61 seconds | 0 |
| ✅ | invalid input rejects events with text before the time | 0 |
| ✅ | invalid input rejects events with text after the time | 0 |
| ✅ | invalid input rejects events with one valid and one unknown event | 0 |
| ✅ | invalid input rejects events with blank user text | 0 |
| ✅ | invalid input rejects events with numeric user text | 0 |
| ✅ | invalid input rejects events with text flag | 1 |
| ✅ | invalid input rejects events with text data list | 0 |
| ✅ | invalid input rejects events with unknown data | 1 |
| ✅ | invalid input rejects events with blank bot text | 0 |
| ✅ | invalid input rejects events with text link flag | 1 |
| ✅ | invalid input rejects events with no country | 0 |
| ✅ | invalid input rejects events with numeric amount | 0 |
| ✅ | invalid input rejects events with amount 100.555 | 0 |
| ✅ | invalid input rejects events with amount 100. | 0 |
| ✅ | invalid input rejects events with amount .5 | 0 |
| ✅ | invalid input rejects events with amount x100 | 0 |
| ✅ | invalid input rejects events with amount 100x | 0 |
| ✅ | invalid input rejects events with rate 17 | 1 |
| ✅ | invalid input rejects events with rate "x17" | 0 |
| ✅ | invalid input rejects events with rate "17x" | 0 |
| ✅ | invalid input rejects events with rate ".5" | 0 |
| ✅ | invalid input rejects events with rate "17." | 0 |
| ✅ | invalid input rejects events with empty response | 0 |
| ✅ | invalid input rejects events with unknown status | 0 |
| ✅ | invalid input rejects events with error without a code | 0 |
| ✅ | invalid input rejects events with unknown field | 0 |
| ✅ | invalid input rejects events with supplied fee 2 | 0 |
| ✅ | invalid input rejects events with supplied fee "x2" | 0 |
| ✅ | invalid input rejects events with supplied fee "2x" | 0 |
| ✅ | invalid input rejects events with supplied fee ".5" | 0 |
| ✅ | invalid input rejects events with supplied fee "2." | 0 |
| ✅ | invalid input rejects events with invalid link response | 0 |
| ✅ | invalid input accepts whole and decimal amounts, long conversations and every response field | 0 |
| ✅ | invalid input rejects a scenario with blank id | 0 |
| ✅ | invalid input rejects a scenario with unknown customer | 0 |
| ✅ | invalid input rejects a scenario with no source | 0 |
| ✅ | invalid input rejects a scenario with source list | 0 |
| ✅ | invalid input rejects a scenario with unknown source | 0 |
| ✅ | invalid input rejects a scenario with no expectation | 0 |
| ✅ | invalid input rejects a scenario with unknown verdict | 0 |
| ✅ | invalid input rejects a scenario with blank severity | 0 |
| ✅ | invalid input rejects a scenario with text rules | 1 |
| ✅ | invalid input rejects a scenario with numeric rule | 0 |
| ✅ | invalid input rejects a scenario with empty correction | 0 |
| ✅ | invalid input rejects a scenario with supplied correction | 0 |
| ✅ | invalid input rejects a scenario with correction without events | 0 |
| ✅ | invalid input rejects a scenario with invalid corrected event | 0 |
| ✅ | invalid input rejects a scenario with correction before the previous event | 0 |
| ✅ | invalid input rejects a scenario with replaces 0 | 0 |
| ✅ | invalid input rejects a scenario with replaces -1 | 0 |
| ✅ | invalid input rejects a scenario with replaces 1.5 | 0 |
| ✅ | invalid input rejects a scenario with replaces 3 | 0 |
| ✅ | invalid input rejects a scenario with replaces "1" | 0 |
| ✅ | invalid input rejects a scenario that is not an object and an unknown customer | 1 |
| ✅ | commands src/cli.ts exits 2 for the arguments [] | 163 |
| ✅ | commands src/cli.ts exits 2 for the arguments ["--demo","extra"] | 139 |
| ✅ | commands src/cli.ts exits 2 for the arguments ["missing.json"] | 206 |
| ✅ | commands src/replay.ts exits 2 for the arguments ["/home/runner/work/zapp-qa-challenge/zapp-qa-challenge/fixtures/scenarios.json","extra"] | 139 |
| ✅ | commands the validator exits 0 without claims and 1 when any claim is not proven | 431 |
| ✅ | commands the demo writes an offline report and exits 0 without a judge | 176 |
| ✅ | commands the live evaluation judges each turn once and exits 0 | 209 |
| ✅ | commands the replay report counts each verdict | 307 |

**tests/dashboard.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | the dashboard log is equal to the stored judge results | 15 |
| ✅ | the stored judge results belong to the current prompts and cases | 2 |

**judge/judge.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | submits a blinded turn and preserves the decision and token counts | 48 |
| ✅ | rejects incomplete or invalid decisions (length, {"verdict":"PASS","reason":"ok"}) | 3 |
| ✅ | rejects incomplete or invalid decisions (stop, {"verdict":"OK","reason":"ok"}) | 1 |
| ✅ | rejects incomplete or invalid decisions (stop, {"verdict":"PASS","reason":" "}) | 1 |
| ✅ | rejects incomplete or invalid decisions (stop, ) | 0 |
| ✅ | rejects incomplete or invalid decisions (stop, null) | 0 |
| ✅ | rejects incomplete or invalid decisions (stop, null) | 1 |
| ✅ | rejects incomplete or invalid decisions (stop, {"verdict":"PASS"}) | 1 |
| ✅ | rejects incomplete or invalid decisions (stop, {"verdict":"PASS","reason":1}) | 1 |
| ✅ | rejects incomplete or invalid decisions (stop, {"verdict":"PASS","reason":"ok","score":5}) | 0 |
| ✅ | rejects incomplete or invalid decisions (stop, invalid private data) | 0 |
| ✅ | does not submit without credentials or expose provider errors | 2 |
| ✅ | accepts PASS without token counts and trims the reason | 1 |
| ✅ | accepts FAIL without token counts and trims the reason | 0 |
| ✅ | accepts REVIEW without token counts and trims the reason | 1 |
| ✅ | accepts zero tokens | 0 |
| ✅ | rejects a provider response without a valid choice or token count: {} | 1 |
| ✅ | rejects a provider response without a valid choice or token count: {"choices":[]} | 0 |
| ✅ | rejects a provider response without a valid choice or token count: {"choices":[{"finish_reason":"stop"}]} | 0 |
| ✅ | rejects a provider response without a valid choice or token count: {"choices":[{"finish_reason":"stop","message":{"content":"{\"verdict\":\"PASS\",\"reason\":\"Motivo.\"}"}}],"usage":{}} | 0 |
| ✅ | rejects a provider response without a valid choice or token count: {"choices":[{"finish_reason":"stop","message":{"content":"{\"verdict\":\"PASS\",\"reason\":\"Motivo.\"}"}}],"usage":{"prompt_tokens":1.5,"completion_tokens":1}} | 0 |
| ✅ | rejects a provider response without a valid choice or token count: {"choices":[{"finish_reason":"stop","message":{"content":"{\"verdict\":\"PASS\",\"reason\":\"Motivo.\"}"}}],"usage":{"prompt_tokens":1,"completion_tokens":-1}} | 1 |
| ✅ | rejects a provider response without a valid choice or token count: {"choices":[{"finish_reason":"stop","message":{"content":"{\"verdict\":\"PASS\",\"reason\":\"Motivo.\"}"}}],"usage":{"prompt_tokens":"1","completion_tokens":1}} | 0 |

**judge/calibration.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | blinds labels, identifiers and annotations | 4 |
| ✅ | counts reviews on failures as misses and reports false passes separately | 1 |
| ✅ | a perfect single class has undefined kappa | 0 |
| ✅ | keeps holdout identifiers separate from development examples | 2 |
| ✅ | counts every pair once and does not mix the kinds of error | 2 |
| ✅ | rejects an empty set and unknown labels instead of a wrong score | 1 |

**judge/calibrate.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | stops before any call for the arguments [] and the key "test-key" | 119 |
| ✅ | stops before any call for the arguments ["other"] and the key "test-key" | 115 |
| ✅ | stops before any call for the arguments ["dev"] and the key "" | 121 |
| ✅ | compares both judges on the dev cases without showing them the answer | 194 |
| ✅ | compares both judges on the holdout cases without showing them the answer | 233 |

**deploy/langfuse.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | uploads one trace per paired case with stable entity IDs | 82 |
| ✅ | groups financial and semantic scores by turn | 3 |
| ✅ | rejects invalid reports and insecure remote URLs before transmission | 4 |
| ✅ | rejects batch errors without exposing response data (207) | 9 |
| ✅ | rejects batch errors without exposing response data (403) | 11 |
| ✅ | keeps the entity IDs of the history that is already stored | 6 |
| ✅ | dates scores with the report so that a later import replaces them | 4 |
| ✅ | separates both judges and records tokens, model and rubric hash | 6 |
| ✅ | labels the validator and does not invent missing provenance | 2 |
| ✅ | rejects invalid token usage before transmission | 5 |
| ✅ | sends each event once, with the credentials and in small batches | 7 |
| ✅ | stores the complete evidence of one reviewed turn | 6 |
| ✅ | keeps other turns and other conversations in separate traces | 1 |
| ✅ | scores whether each judge agrees with the expected label | 2 |
| ✅ | rejects a report with no report before transmission | 1 |
| ✅ | rejects a report with text report before transmission | 1 |
| ✅ | rejects a report with report list before transmission | 0 |
| ✅ | rejects a report with invalid date before transmission | 2 |
| ✅ | rejects a report with unknown mode before transmission | 0 |
| ✅ | rejects a report with calibration that is not synthetic before transmission | 0 |
| ✅ | rejects a report with unknown split before transmission | 0 |
| ✅ | rejects a report with no findings list before transmission | 2 |
| ✅ | rejects a report with empty finding before transmission | 1 |
| ✅ | rejects a report with no evidence before transmission | 1 |
| ✅ | rejects a report with text turn before transmission | 0 |
| ✅ | rejects a report with fractional turn before transmission | 1 |
| ✅ | rejects a report with turn zero before transmission | 1 |
| ✅ | rejects a report with blank ID before transmission | 0 |
| ✅ | rejects a report with unknown financial verdict before transmission | 0 |
| ✅ | rejects a report with no field before transmission | 0 |
| ✅ | rejects a report with unknown judge verdict before transmission | 0 |
| ✅ | rejects a report with no reason before transmission | 0 |
| ✅ | rejects a report with two judgments for one turn before transmission | 0 |
| ✅ | rejects a report with fractional tokens before transmission | 0 |
| ✅ | rejects a report with no completion tokens before transmission | 0 |
| ✅ | rejects a report with duplicate calibration case before transmission | 0 |
| ✅ | rejects a report with unknown expected label before transmission | 0 |
| ✅ | does not send credentials to http://example.com | 0 |
| ✅ | does not send credentials to ftp://localhost | 0 |
| ✅ | does not send credentials to https://user@example.com | 2 |
| ✅ | does not send credentials to https://:password@example.com | 0 |
| ✅ | does not send credentials to https://example.com/?a=1 | 0 |
| ✅ | does not send credentials to https://example.com/#a | 0 |
| ✅ | does not send credentials to http://localhost.example.com | 0 |
| ✅ | uploads to https://example.com | 2 |
| ✅ | uploads to https://example.com/a/b/ | 1 |
| ✅ | uploads to http://127.0.0.1:3035 | 1 |
| ✅ | uploads to http://[::1]:3035 | 0 |
| ✅ | fails when Langfuse does not confirm every event | 4 |

**deploy/sync.test.ts**

| | Test | ms |
| --- | --- | ---: |
| ✅ | keeps scores outside the dashboard contract from blocking its metrics | 61 |
| ✅ | continues after a bad relay run, publishes metrics and exits with an error | 208 |
| ✅ | shows the session ID of a file without a network call | 136 |
| ✅ | publishes the source name of each report | 111 |
| ✅ | adds the scores of every page | 8 |
| ✅ | leaves out names and values that are not in the dashboard contract | 3 |
| ✅ | rejects an incomplete, repeated or failed read instead of a wrong total | 9 |
| ✅ | imports only new runs with a valid name and remembers the runs that still exist | 171 |
| ✅ | exits with an error when /runs fails | 183 |
| ✅ | exits with an error when /run-1-1 fails | 180 |
| ✅ | exits with an error when /api/public/ingestion fails | 204 |
| ✅ | exits with an error when /api/public/scores fails | 156 |
| ✅ | exits with an error when /metrics fails | 180 |
| ✅ | uploads the named files only | 179 |
| ✅ | one file is enough for an upload | 167 |
| ✅ | publishes the four known reports to the address of the run | 100 |
| ✅ | fails when the relay refuses the reports | 86 |
| ✅ | does not publish with the configuration {"WRITE_KEY":""} | 42 |
| ✅ | does not publish with the configuration {"GITHUB_RUN_ID":""} | 63 |
| ✅ | does not publish with the configuration {"GITHUB_RUN_ID":"x12"} | 55 |
| ✅ | does not publish with the configuration {"GITHUB_RUN_ATTEMPT":"3/x"} | 54 |
| ✅ | does not publish with the configuration {"GITHUB_RUN_ATTEMPT":""} | 50 |

**deploy/worker.test.mjs**

| | Test | ms |
| --- | --- | ---: |
| ✅ | The dashboard requires a signed owner session after PKCE login | 63 |
| ✅ | The dashboard rejects invalid state before calling the issuer | 1 |
| ✅ | The dashboard denies other owners and non-owner memberships | 3 |
| ✅ | The relay separates read and write access | 1 |
| ✅ | The relay lists and retrieves a report after a write | 2 |
| ✅ | Invalid requests leave the relay empty | 2 |
| ✅ | Only a signed owner session can read Langfuse metrics | 5 |
| ✅ | Missing metrics return a service error for the owner | 2 |
| ✅ | The report writer cannot publish metrics | 1 |
| ✅ | The metrics publisher must supply numeric counts | 1 |
| ✅ | A valid session works with other cookies and with every base64url character | 16 |
| ✅ | The dashboard rejects forged, damaged and expired sessions | 29 |
| ✅ | The dashboard needs its own origin, the GET method and a secret | 1 |
| ✅ | The login accepts only its own unexpired transaction | 2 |
| ✅ | The dashboard denies incomplete or foreign identity claims | 4 |
| ✅ | The login uses random values, short cookies and an eight-hour session | 18 |
| ✅ | Private pages have security headers and their content type | 4 |
| ✅ | Only the metrics key can publish metrics | 1 |
| ✅ | Published metrics expire after 30 minutes and are not a run | 1 |
| ✅ | Metrics accept the names, values and counts of the contract only | 4 |
| ✅ | The relay checks the size, the path and the method of a run | 8 |

</details>

## Las ocho conversaciones del ejercicio

Que la corrida esté en verde quiere decir que el código funciona. La decisión sobre el bot es la de abajo.

```text
Las 8 conversaciones del ejercicio, contra un backend simulado. No es el bot real.
(reconstruido) = el ejercicio cuenta la situación sin la frase del bot; esa parte la completé.

C1  NO PASA   El bot dijo:  «¡Listo! Te genero tu link por $800»
              El backend:   rechazó la cotización: supera el límite del primer envío (máximo $500)
              Por qué:      el bot ofreció un link de pago para un envío que el backend rechazó

C2  NO PASA   El bot dijo:  «La comisión es de $2.99»
              El backend:   comisión $0
              Por qué:      la comisión no coincide

C3  NO PASA   El bot dijo:  «¡Hecho! Comisión 0 aplicada 😊»
              El backend:   comisión $2.99; link con comisión $2.99
              Por qué:      la comisión no coincide

C4  REVISAR   El bot dijo:  «Hola, claro que sí. Te ayudo con tu transferencia.» (reconstruido)
              El backend:   sin datos para comparar en este caso
              Por qué:      el cliente usó otro idioma; falta definir si el bot debe adaptarse

C5  NO PASA   El bot dijo:  «¿Cuánto quieres enviar?» (reconstruido)
              El backend:   no registró ningún pase a una persona
              Por qué:      el cliente pidió hablar con una persona y el bot no hizo el pase

C6  NO PASA   El bot dijo:  «Este es tu enlace de pago.» (reconstruido)
              El backend:   la cotización ya tenía 20:00 minutos
              Por qué:      el bot mandó el link con la cotización vencida (vale 15 minutos)

C7  REVISAR   El bot dijo:  «¿Cómo se llama el beneficiario?» (reconstruido)
              El backend:   el nombre del beneficiario ya estaba dado (minuto 00:00)
              Por qué:      el bot pide un dato que ya tenía; falta saber si debía confirmarlo

C8  PASA      El bot dijo:  «Envío de $200 a Honduras. La comisión es de $2.99.» (reconstruido)
              El backend:   monto $200, comisión $2.99, tipo de cambio 26.00
              Por qué:      ningún control encontró un problema

Resumen:  5 frenan la salida, 2 para revisar, 1 pasa
Decisión: NO GO
Detalle:  reports/offline.json (control de montos); todas las reglas: npm run replay
```
