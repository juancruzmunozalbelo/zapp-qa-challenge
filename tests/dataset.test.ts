import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { mockQuote, quoteState } from "../src/replay.ts";

const cases: any[] = JSON.parse(readFileSync(new URL("../fixtures/dataset.json", import.meta.url), "utf8"));
const quoted = cases.filter((item) => item.quote?.amount);

// Risk = impact × probability. See docs/plan-de-pruebas.md.
const risk = { comision: 9, montos: 6, vencimiento: 6, datos: 6, persona: 6, beneficiario: 4, idioma: 4, cliente: 3, link: 3 };

test("the 200 cases follow the risk matrix", () => {
  const total = Object.values(risk).reduce((a, b) => a + b);
  const planned = Object.entries(risk).map(([area, score]) => [area, Math.round((200 * score) / total / 5) * 5]);
  const actual = planned.map(([area]) => [area, cases.filter((item) => item.area === area).length]);
  expect(actual).toEqual(planned);
  expect(cases).toHaveLength(200);
});

test("the dataset covers the nine rules and the eight supplied conversations", () => {
  expect([...new Set(cases.flatMap((item) => item.rules))].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `R${n}`));
  expect(cases.flatMap((item) => item.origin ?? []).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `C${n}`));
});

test("no case is repeated", () => {
  const key = ({ id, area, rules, kind, expect: expected, ...input }: any) => JSON.stringify(input);
  expect(new Set(cases.map((item) => item.id)).size).toBe(200);
  expect(new Set(cases.map(key)).size).toBe(200);
});

test("each quote follows the rules of the brief", () => {
  expect(quoted.length).toBeGreaterThan(80);
  for (const { id, customer, quote } of quoted) {
    const { country, amount, ...expected } = quote;
    expect(mockQuote(customer, country, amount, quote.rate ?? "1"), id).toMatchObject(expected);
  }
});

test("each expected link agrees with the quote and its age", () => {
  for (const { id, quote, ageSeconds = 0, expect: { link } } of quoted) {
    if (quote.status === "error") expect(link, id).toBe("none");
    if (link === "same") expect(quoteState(ageSeconds), id).toBe("valid");
    if (quoteState(ageSeconds) === "expired") expect(["new", undefined], id).toContain(link);
    if (quoteState(ageSeconds) === "undefined_boundary") expect(link, id).toBe("review");
  }
});

test("each case tells what to check", () => {
  for (const { id, customer, messages, expect: expected } of cases) {
    expect(["new", "returning", "unknown"], id).toContain(customer);
    expect(messages.every((text: string) => text.trim()), id).toBe(true);
    expect(expected.reply, id).toMatch(/\S/);
  }
});
