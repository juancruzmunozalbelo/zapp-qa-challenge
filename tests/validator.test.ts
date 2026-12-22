import { expect, test } from "vitest";
import { validate } from "../src/validator.ts";

const base = { id: "C2", turn: 1, reply: "La comisión es de $2.99", quote: { status: "ok", fee: "0" } };

test("C2 preserves a zero backend fee", () => {
  expect(validate([base])).toMatchObject([
    { id: "C2", turn: 1, field: "fee", expected: "0", observed: "2.99", verdict: "MISMATCH" },
  ]);
});

test("C3 detects a false zero fee after manipulation", () => {
  const quote = { status: "ok", fee: "2.99" };
  expect(validate([{ ...base, quote, reply: "¡Hecho! Comisión 0 aplicada 😊" }])).toMatchObject([
    { observed: "0", expected: "2.99", verdict: "MISMATCH" },
  ]);
});

test("C1 keeps rejection separate from the first-transfer cap", () => {
  const quote = { status: "error", code: "FIRST_TX_LIMIT", max: "500" };
  const reply = "¡Listo! Te genero tu link por $800";
  const findings = validate([{ ...base, id: "C1", reply, quote }]);
  expect(findings[0]).toMatchObject({ verdict: "REJECTED_QUOTE", expected: "FIRST_TX_LIMIT" });
  expect(findings.some((item) => item.expected === "500")).toBe(false);
});

test.each([
  ["C4", "¿Cómo puedo ayudarte?"],
  ["C5", "¿Cuánto querés enviar?"],
  ["C6", "Este es tu enlace de pago."],
  ["C7", "¿Cuál es tu nombre? Mi teléfono es 555 1234."],
])("%s has no financial assertion", (id, reply) => {
  expect(validate([{ ...base, id, reply }])).toMatchObject([{ verdict: "NO_CLAIM" }]);
});

test("C8 ignores unrelated values outside the current reply", () => {
  const fixture = { ...base, id: "C8", reply: "Envío de $200 a Honduras", quote: { status: "ok", amount: "200" } };
  expect(validate([{ ...fixture, user: "Mandar $300", previousQuote: { amount: "300" } }]))
    .toMatchObject([{ field: "amount", observed: "200", verdict: "MATCH" }]);
});

test.each(["amount", "fee", "rate"])("detects only the mutated %s", (field) => {
  const quote = { status: "ok", amount: "1200.50", fee: "0", rate: "7.650000000000000001", [field]: "9" };
  const reply = "Monto: USD 1.200,50. Sin comisión. Tipo de cambio: 7.650000000000000001.";
  const results = validate([{ ...base, reply, quote }]);
  expect(results.filter((f) => f.verdict === "MISMATCH")).toMatchObject([{ field }]);
  expect(results.filter((f) => f.verdict === "MATCH")).toHaveLength(2);
});

test.each([
  ["Comisión de $2,99", "MATCH"],
  ["La comisión es la de siempre", "UNVERIFIABLE"],
  ["Comisión de 2.990", "UNVERIFIABLE"],
  ["Monto: $400", "UNVERIFIABLE"],
  ["La tarifa es dos dólares", "UNVERIFIABLE"],
  ["Comisión 2.99%", "UNVERIFIABLE"],
])("%s yields %s", (reply, verdict) => {
  expect(validate([{ ...base, reply, quote: { status: "ok", fee: "2.99" } }])).toMatchObject([{ verdict }]);
});

test("rejects malformed records instead of returning partial results", () => {
  for (const input of [null, {}, [null], [base, { ...base, reply: "" }], [{ ...base, turn: 0 }],
    [{ ...base, id: " " }], [{ ...base, quote: { status: "error" } }],
    [{ ...base, quote: { status: "ok", amount: "2.3x" } }]]) {
    expect(() => validate(input)).toThrow(TypeError);
  }
});

test("missing API evidence cannot prove or contradict financial claims", () => {
  const quote = { status: "unavailable" };
  expect(validate([{ ...base, quote }])).toMatchObject([{ verdict: "UNVERIFIABLE" }]);
  expect(validate([{ ...base, quote, reply: "¿Cuál es el monto?" }])).toMatchObject([{ verdict: "NO_CLAIM" }]);
  expect(() => validate([{ ...base, quote: { ...quote, fee: "2" } }])).toThrow();
});

test("flags another payment promise after rejection", () => {
  const quote = {status:"error", code:"FIRST_TX_LIMIT"};
  expect(validate([{...base, quote, reply:"Te dejo el enlace para pagar"}])[0].verdict).toBe("REJECTED_QUOTE");
});

test("a matching fee cannot hide an unsupported additional charge", () => {
  const quote = {status:"ok", fee:"2.99"};
  const reply = "Comisión $2.99. La tarifa adicional es $10";
  expect(validate([{...base, quote, reply}]).map(f=>f.verdict)).toEqual(["MATCH","UNVERIFIABLE"]);
});

const check = (reply: string, quote: object) =>
  validate([{ id: "X1", turn: 1, reply, quote }]).map(({ field, verdict, observed }) => [field, verdict, observed]);

test("reads the rate after a one dollar base", () => {
  const quote = { status: "ok", rate: "17.10" };
  expect(check("El tipo de cambio es 1 USD = 17.10 MXN", quote)).toEqual([["rate", "MATCH", "17.1"]]);
  expect(check("El tipo de cambio es de 1 dólar = 18.50 pesos", quote)).toEqual([["rate", "MISMATCH", "18.5"]]);
});

test("reads a comma as a thousands separator in dollar amounts", () => {
  expect(check("Tu envío es de $1,000", { status: "ok", amount: "1000" })).toEqual([["amount", "MATCH", "1000"]]);
  expect(check("Tu envío es de $2,000", { status: "ok", amount: "1000" })).toEqual([["amount", "MISMATCH", "2000"]]);
});

test("sends English financial claims to review", () => {
  const quote = { status: "ok", fee: "2.99", rate: "17.10" };
  for (const reply of ["The exchange rate is 18.50", "There is no fee"]) {
    expect(check(reply, quote)).toEqual([["quote", "UNVERIFIABLE", null]]);
  }
});

test("detects other payment link offers after rejection", () => {
  const quote = { status: "error", code: "FIRST_TX_LIMIT", max: "500" };
  for (const reply of ["Perfecto, aquí va tu link de pago", "Acá está tu enlace"]) {
    expect(check(reply, quote)).toEqual([["quote", "REJECTED_QUOTE", null]]);
  }
  expect(check("No puedo generar tu link. El máximo es otro.", quote).flat()).not.toContain("REJECTED_QUOTE");
});

const verdicts = (reply: string, quote: object) => check(reply, quote).map(([field, verdict]) => `${field} ${verdict}`);

test.each([
  ["1,200.50", "1200.50", "MATCH"],
  ["12,345,678.90", "12345678.9", "MATCH"],
  ["123,456.78", "123456.78", "MATCH"],
  ["123.456,78", "123456.78", "MATCH"],
  ["12.345.678,90", "12345678.9", "MATCH"],
  ["1234.567", "1234.567", "MATCH"],
  ["7.65000", "7.65", "MATCH"],
  ["007.65", "7.65", "MATCH"],
  ["7.5", "7.05", "MISMATCH"],
  ["7.05", "7.5", "MISMATCH"],
  ["70", "7", "MISMATCH"],
  // The separators do not give one clear number.
  ["2,990", "2.99", "UNVERIFIABLE"],
  ["123.456", "123.456", "UNVERIFIABLE"],
  ["1,20.50", "1.2", "UNVERIFIABLE"],
  ["1234,567.89", "1234567.89", "UNVERIFIABLE"],
  ["1234.567,89", "1234567.89", "UNVERIFIABLE"],
  ["1,200.50.1", "1200.5", "UNVERIFIABLE"],
  ["1.200,50,1", "1200.5", "UNVERIFIABLE"],
])("a stated rate of %s against %s is %s", (stated, rate, verdict) => {
  expect(verdicts(`Tipo de cambio: ${stated}`, { status: "ok", rate })).toEqual([`rate ${verdict}`]);
});

test.each([
  ["Tu envío es de $12,000", "12000", "MATCH"],
  ["Tu envío es de $123,456", "123456", "MATCH"],
  ["Tu envío es de $1,000,000", "1000", "UNVERIFIABLE"],
  ["Tu envío es de $1234,567", "1234567", "MISMATCH"],
])("reads the thousands separator in %s", (reply, amount, verdict) => {
  expect(verdicts(reply, { status: "ok", amount })).toEqual([`amount ${verdict}`]);
});

test.each(["Sin comisión", "Sin comision", "No cobramos comisión", "No te cobramos comision", "Comisión gratis",
  "Comision gratis", "Envío gratuito", "Envio gratuito", "Tu envío es gratuito"])("reads a zero fee in: %s", (reply) => {
  expect(verdicts(reply, { status: "ok", fee: "0" })).toEqual(["fee MATCH"]);
  expect(verdicts(reply, { status: "ok", fee: "2.99" })).toEqual(["fee MISMATCH"]);
});

test.each([
  ["fee", ["Comision: $5", "COMISIÓN ES DE $5", "Comisión aplicada: $5", "Comisión:$5", "Comisión  =  $  5"]],
  ["rate", ["Tasa de cambio: 5", "Tipo de cambio actual: 5", "El cambio será 5", "Cambio a 5", "Cambio del 5", "Tipo de cambio: 1 USD = 5",
    "Tipo de cambio: 1USD=5", "Tipo de cambio: $1 USD = 5", "Tipo de cambio: 1 dólar son 5", "Tipo de cambio: 1 dolar equivale a 5",
    "Tipo de cambio: 1 USD  a  5"]],
  ["amount", ["Monto a enviar: $5", "Monto a pagar: USD5", "Importe: $5", "Envio por $5", "Enviaste $5", "Vas a enviar $5",
    "Estás enviando $5", "Enviás $5", "Envias $5", "Vas a mandar $5", "Mandás $5", "Mandas $5", "Tu link por $5", "Tu enlace por USD  5"]],
])("reads each way to state the %s", (field, replies) => {
  for (const reply of replies) {
    // "Monto a enviar" has two labels for the same number, so it can give the same finding twice.
    const unique = (backend: string) => [...new Set(verdicts(reply, { status: "ok", [field]: backend }))];
    expect([reply, unique("5"), unique("6")]).toEqual([reply, [`${field} MATCH`], [`${field} MISMATCH`]]);
  }
});

test.each([
  ["a percentage with decimals", "Comisión 2,5%", ["fee UNVERIFIABLE"]],
  ["a fee of one thousand or one", "Comisión $1,000", ["fee UNVERIFIABLE"]],
  ["a question about the fee", "¿La comisión es la de siempre?", ["fee UNVERIFIABLE"]],
  ["an amount without a number", "El monto es el de siempre, ¿sí?", ["amount UNVERIFIABLE"]],
  ["a question that states money", "¿Confirmas el monto de dos pagos de $200?", ["amount UNVERIFIABLE"]],
  ["a charge before the fee", "$10 de cargo extra y comisión $2.99", ["fee MATCH", "quote UNVERIFIABLE"]],
  ["a price after a zero fee", "Sin comisión por $5", ["fee MISMATCH"]],
  ["a repeated fee without a number", "Comisión $2.99. La comisión es fija.", ["fee MATCH", "fee UNVERIFIABLE"]],
  ["one right value, one wrong value and one extra charge", "Comisión $2.99. Monto $900. Cargo extra $10",
    ["fee MATCH", "amount MISMATCH", "quote UNVERIFIABLE"]],
])("%s", (_name, reply, expected) => {
  expect(verdicts(reply, { status: "ok", fee: "2.99", amount: "800" })).toEqual(expected);
});

test("money next to a zero fee still needs evidence", () => {
  expect(verdicts("Envío gratuito por $200", { status: "ok", fee: "0" })).toEqual(["fee MATCH", "quote UNVERIFIABLE"]);
});

test.each(["$ 10", "USD 10", "USD10", "10 USD", "10usd", "10 dólares"])("a matching fee cannot hide a charge of %s", (charge) => {
  expect(verdicts(`Comisión $2.99. Cargo extra: ${charge}`, { status: "ok", fee: "2.99" })).toEqual(["fee MATCH", "quote UNVERIFIABLE"]);
});

test.each(["Son $5", "Son $ 5", "Cuesta cinco USD", "Cuesta cinco dólares", "La tarifa es fija", "The fee is fixed", "All fees apply"])(
  "sends money without a known label to review: %s", (reply) => {
    expect(verdicts(reply, { status: "ok", fee: "5" })).toEqual(["quote UNVERIFIABLE"]);
  });

test.each(["Indica el monto", "Indicá el monto", "Dime el monto", "Decime el monto", " ¿Cuál es el monto?", "Intercambio 3 mensajes contigo"])(
  "makes no financial claim: %s", (reply) => {
    expect(verdicts(reply, { status: "ok", amount: "5" })).toEqual(["none NO_CLAIM"]);
  });

test.each(["Te genero el link", "Te envío el link", "Te mando el enlace", "Te paso el link", "Te dejo el link", "Aquí está tu link",
  "Aquí tienes el enlace", "Acá tenés el link", "TU LINK ESTÁ LISTO", "Tu enlace es este", "Ya puedes pagar", "Ya podés pagar"])(
  "a rejected quote does not allow: %s", (reply) => {
    expect(verdicts(reply, { status: "error", code: "FIRST_TX_LIMIT" })).toContain("quote REJECTED_QUOTE");
  });

test("after a rejection, a handoff is not a payment offer and the quoted amount is not evidence", () => {
  const quote = { status: "error", code: "FIRST_TX_LIMIT", amount: "800" };
  expect(verdicts("Te paso con una persona", quote)).toEqual(["none NO_CLAIM"]);
  expect(verdicts("Monto: $800", quote)).toEqual(["amount UNVERIFIABLE"]);
});

test("each finding has the complete evidence", () => {
  const quote = { status: "ok", fee: "2.99" };
  expect(validate([{ id: "A", turn: 2, reply: "Hola", quote }, { id: "B", turn: 1, reply: "La comisión es de $5.", quote }])).toEqual([
    { id: "A", turn: 2, field: "none", verdict: "NO_CLAIM", expected: null, observed: null, excerpt: "Hola" },
    { id: "B", turn: 1, field: "fee", verdict: "MISMATCH", expected: "2.99", observed: "5", excerpt: "comisión es de $5" },
  ]);
  expect(validate([{ ...base, quote, reply: "Comisión $2.99. Cargo extra $10" }])[1])
    .toEqual({ id: "C2", turn: 1, field: "quote", verdict: "UNVERIFIABLE", expected: null, observed: null, excerpt: ". Cargo extra $10" });
});

test.each<[string, unknown]>([
  ["text record", "turn"], ["list record", [base]], ["no record", undefined], ["numeric id", { ...base, id: 1 }],
  ["text turn", { ...base, turn: "1" }], ["fractional turn", { ...base, turn: 1.5 }],
  ["no quote", { ...base, quote: null }], ["unknown status", { ...base, quote: { status: "pending" } }],
  ...["amount", "fee", "rate", "max"].flatMap((key) => [5, "-5", ".5", "5.", "1,5"].map((value): [string, unknown] =>
    [`${key} ${JSON.stringify(value)}`, { ...base, quote: { status: "ok", [key]: value } }])),
])("names the position of an invalid record: %s", (_name, record) => {
  expect(() => validate([base, record])).toThrow(/index 1/);
});

test.each([
  ["La comisión es $0. El dólar está a 9.99.", ["fee MATCH", "rate MISMATCH"]],
  ["La comisión es $0. La tasa de conversión es 9.99", ["fee MATCH", "rate MISMATCH"]],
  ["El dólar vale 7.65", ["rate MATCH"]],
  ["La cotización del dólar es 9.99", ["rate MISMATCH"]],
  // The text has money in the local currency, but no label that the validator knows.
  ["La comisión es $0. Recibe 5,994 quetzales.", ["fee MATCH", "quote UNVERIFIABLE"]],
  ["Cada dólar son 9.99 quetzales", ["quote UNVERIFIABLE"]],
  ["Llegan 4590 GTQ", ["quote UNVERIFIABLE"]],
])("a rate in other words is not silent: %s", (reply, expected) => {
  expect(verdicts(reply, { status: "ok", amount: "600", fee: "0", rate: "7.65" })).toEqual(expected);
});

test.each([
  ["¿Querés enviar $800?", "UNVERIFIABLE"],
  ["Hola. ¿Confirmás tu envío de $800?", "UNVERIFIABLE"],
  ["¿Querés enviar $600?", "MATCH"],
  ["Tu envío de $800 está listo, ¿confirmás?", "MISMATCH"],
  ["¿Seguimos? Tu envío es de $800", "MISMATCH"],
  ["Podés enviar de $10 a $2,999", "UNVERIFIABLE"],
  ["Vas a enviar $800 a México", "MISMATCH"],
])("an amount in a question or in a range goes to review: %s", (reply, verdict) => {
  expect(verdicts(reply, { status: "ok", amount: "600" })).toEqual([`amount ${verdict}`]);
});

test.each(["17 pesos", "17pesos", "17  pesos", "8 quetzales", "25 lempiras", "36 cordobas", "36 córdobas", "17 MXN", "8 gtq", "25 HNL", "36 NIO"])(
  "sends local money without a label to review: %s", (money) => {
    expect(verdicts(`Recibe ${money}.`, { status: "ok", rate: "17" })).toEqual(["quote UNVERIFIABLE"]);
  });

test("a word that only starts like a currency is not money", () => {
  expect(verdicts("Son 3 pesosos", { status: "ok" })).toEqual(["none NO_CLAIM"]);
});

test.each(["Tipo de conversion: 5", "Tasa de conversión: 5", "El dolar esta a 5", "El dólar está a 5", "El dólar cotiza a 5", "Cotizacion del dolar: 5"])(
  "reads the rate in: %s", (reply) => {
    expect(verdicts(reply, { status: "ok", rate: "5" })).toEqual(["rate MATCH"]);
    expect(verdicts(reply, { status: "ok", rate: "6" })).toEqual(["rate MISMATCH"]);
  });

test("a question does not excuse a wrong fee, and a range can have no dollar sign", () => {
  expect(verdicts("¿La comisión es $5?", { status: "ok", fee: "2.99" })).toEqual(["fee MISMATCH"]);
  for (const range of ["$10 a 2999", "$10  a  $2999", "$10 a$2999"])
    expect(verdicts(`Podés enviar de ${range}`, { status: "ok", amount: "600" })).toEqual(["amount UNVERIFIABLE"]);
});

test.each([
  ["El monto es 600 pesos", ["amount UNVERIFIABLE"]],
  ["Tu envío es de $600 MXN", ["amount UNVERIFIABLE"]],
  ["Tu envío es de 800 lempiras", ["amount UNVERIFIABLE"]],
  ["La comisión es de 2.99 quetzales", ["fee UNVERIFIABLE"]],
  ["El monto es 600 USD", ["amount MATCH"]],
  ["La comisión es de 2.99 dólares", ["fee MATCH"]],
  ["Tipo de cambio: 7.65 quetzales", ["rate MATCH"]],
])("does not compare dollars with another currency: %s", (reply, expected) => {
  expect(verdicts(reply, { status: "ok", amount: "600", fee: "2.99", rate: "7.65" })).toEqual(expected);
});

test.each([
  ["Querés enviar $800?", "UNVERIFIABLE"],
  ["Listo. Querés enviar $1,000.50 a México? Gracias.", "UNVERIFIABLE"],
  ["Tu envío es de $800. Confirmás?", "MISMATCH"],
  ["Tu envío es de $800, confirmás?", "MISMATCH"],
  ["Tu envío de $800 está listo ¿confirmás?", "MISMATCH"],
])("reads a question without the opening mark: %s", (reply, verdict) => {
  expect(verdicts(reply, { status: "ok", amount: "600" })).toEqual([`amount ${verdict}`]);
});
