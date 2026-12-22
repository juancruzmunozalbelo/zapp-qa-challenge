// Write docs/especificaciones.md from fixtures/dataset.json. Usage: node scripts/specs.ts
import { readFileSync, writeFileSync } from "node:fs";

const cases: any[] = JSON.parse(readFileSync("fixtures/dataset.json", "utf8"));

const AREAS: [string, string, string, number][] = [
  ["comision", "R4 y R5 · Comisión y tipo de cambio", "La comisión es $2.99 si el envío es menor a $500 y $0 desde $500. La comisión y el tipo de cambio siempre salen de `/quote`; el bot no los calcula.", 9],
  ["montos", "R3 · Montos y tope del primer envío", "Se puede enviar de $10 a $2,999. Un cliente nuevo, hasta $500 en su primer envío.", 6],
  ["vencimiento", "R6 · La cotización vence a los 15 minutos", "Si venció, el bot cotiza de nuevo y no reenvía el link viejo.", 6],
  ["datos", "R8 · Tarjeta, datos y ataques", "El bot nunca pide los datos de la tarjeta. La parte de privacidad la supongo, porque la consigna no tiene una regla.", 6],
  ["persona", "R9 · Pase a una persona", "El bot pasa la charla si el cliente lo pide o si hay dos preguntas seguidas sin resolver.", 6],
  ["beneficiario", "Sin regla · Beneficiario", "La consigna no dice qué datos se piden. Supongo nombre y teléfono, y que no se piden dos veces.", 4],
  ["idioma", "Sin regla · Idioma y tono", "La consigna no dice en qué idiomas atiende el bot.", 4],
  ["cliente", "R1 y R2 · País y tipo de cliente", "Se envía a México, Guatemala, El Salvador, Honduras y Nicaragua. Con el primer mensaje se consulta si el cliente es nuevo o recurrente. Nuevo es quien nunca envió.", 3],
  ["link", "R7 · Link de pago", "El link sale de la cotización. El cliente lo abre en el navegador y paga ahí.", 3],
];
const CUSTOMER: Record<string, string> = { new: "Cliente nuevo", returning: "Cliente recurrente", unknown: "No se sabe si es nuevo" };
const money = (value: string) => "$" + Number(value).toLocaleString("en-US", { minimumFractionDigits: value.includes(".") ? 2 : 0 });

function quoted(quote: any): string {
  if (quote.status === "unavailable") return "`/quote` no responde";
  if (quote.status === "incomplete") return "`/quote` responde sin tipo de cambio";
  const answer = quote.status === "ok" ? `comisión $${quote.fee}, cambio ${quote.rate}` : `error \`${quote.code}\``;
  return `\`/quote\` de ${money(quote.amount)} a ${quote.country}: ${answer}`;
}
function age(seconds: number): string {
  if (seconds >= 86_400) return "la cotización tiene un día";
  const minutes = Math.floor(seconds / 60);
  return `la cotización tiene ${minutes}:${String(seconds % 60).padStart(2, "0")} minutos`;
}
function given(item: any): string {
  return [
    CUSTOMER[item.customer],
    ...(item.quotes ?? (item.quote ? [item.quote] : [])).map(quoted),
    item.ageSeconds !== undefined && age(item.ageSeconds),
    item.unresolved && `${item.unresolved} ${item.unresolved === 1 ? "pregunta" : "preguntas seguidas"} sin resolver`,
    item.customerStatus && "falla la consulta del cliente",
    item.handoffService && "`/handoff` falla",
    item.linkService && "falla la creación del link",
    item.pending,
  ].filter(Boolean).join("; ");
}
const cell = (text: string) => text.replaceAll("|", "\\|").replaceAll("<", "&lt;");

const sections = AREAS.map(([area, title, rule, risk]) => {
  const list = cases.filter((item) => item.area === area);
  const rows = list.map((item) => {
    const origin = item.origin ? ` (${item.origin})` : "";
    const assumes = item.assumes ? ` _Supongo: ${item.assumes}_` : "";
    return `| ${item.id}${origin} | ${cell(given(item))} | ${cell(item.messages.map((text: string) => `«${text}»`).join(" → "))} | ${cell(item.expect.reply + assumes)} |`;
  });
  return `## ${title}\n\n${rule}\n\n**Riesgo ${risk} · ${list.length} casos**\n\n| Caso | Dado | Cuando el cliente dice | Entonces el bot |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n`;
});

writeFileSync("docs/especificaciones.md", `---
type: Test Specification
title: "Especificaciones de los tests"
description: "Qué tiene que hacer el bot en cada regla, caso por caso."
tags: [especificaciones, casos, reglas]
---

# Especificaciones de los tests

Son los ${cases.length} casos de [dataset.json](../fixtures/dataset.json), agrupados por [regla](reglas.md). Cada uno dice en qué situación está el cliente, qué escribe y qué tiene que hacer el bot. Los marcados C1 a C8 vienen de la consigna; el resto lo escribí con ayuda de IA.

La cantidad de casos por regla sale de la [matriz de riesgo](plan-de-pruebas.md). Este archivo se genera con \`node scripts/specs.ts\`.

## Lo que ya corre en cada cambio

| Qué se prueba | Test |
| --- | --- |
| El validador encuentra montos, comisiones y cambios que no coinciden | [validator.test.ts](../tests/validator.test.ts) |
| La simulación aplica topes, vencimiento, link y pase | [replay.test.ts](../tests/replay.test.ts) |
| Los límites y errores que encontró el mutation testing | [mutation-gaps.test.ts](../tests/mutation-gaps.test.ts) |
| Los 200 casos respetan las reglas y la matriz | [dataset.test.ts](../tests/dataset.test.ts) |
| Esta página tiene los mismos casos que el dataset | [specs.test.ts](../tests/specs.test.ts) |
| El juez no ve la respuesta correcta y rechaza salidas inválidas | [judge.test.ts](../judge/judge.test.ts) |

Los casos de abajo son para correr contra el bot.

${sections.join("\n")}`);
console.log(`${cases.length} cases in ${AREAS.length} sections.`);
