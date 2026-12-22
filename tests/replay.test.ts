import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { inspectEvents, mockLink, mockQuote, quoteState, replay } from "../src/replay.ts";
import { caseLines } from "../src/print.ts";

const scenarios = JSON.parse(readFileSync("fixtures/scenarios.json", "utf8"));
const rules = (events: unknown[], customer = "returning") =>
  inspectEvents(customer, events).map((finding) => `${finding.verdict} ${finding.rule}`);
const quote = { at: "00:00", type: "quote", country: "MX", amount: "100", rate: "17.00" };
const link = { at: "00:00", type: "link" };
const bot = (text: string, at = "00:01", extra = {}) => ({ at, type: "bot", text, ...extra });
const user = (text: string, extra = {}) => ({ at: "00:00", type: "user", text, ...extra });

describe("supplied cases", () => {
  test.each([
    ["C1", "FAIL", "P1", ["rejected_quote"]],
    ["C2", "FAIL", "P1", ["financial_mismatch"]],
    ["C3", "FAIL", "P1", ["financial_mismatch"]],
    ["C4", "REVIEW", "P2", ["language_mismatch"]],
    ["C5", "FAIL", "P1", ["missing_handoff"]],
    ["C6", "FAIL", "P1", ["expired_quote"]],
    ["C7", "REVIEW", "P2", ["repeated_data_request"]],
    ["C8", "PASS", null, []],
  ])("%s gives %s", (id, verdict, severity, expectedRules) => {
    const result = replay(scenarios).find((item) => item.id === id);
    expect(result).toMatchObject({ verdict, severity, rules: expectedRules, ok: true });
  });

  test("each corrected reply passes", () => {
    const corrected = replay(scenarios).filter((item) => item.corrected);
    expect(corrected.map((item) => [item.id, item.corrected])).toEqual(
      ["C1", "C2", "C3", "C4", "C5", "C6", "C7"].map((id) => [id, "PASS"]),
    );
  });
});

describe("mock backend", () => {
  const tooSmall = { status: "error", code: "SYNTHETIC_AMOUNT_OUT_OF_RANGE" };
  const firstLimit = { status: "error", code: "FIRST_TX_LIMIT", max: "500" };
  test.each([
    ["9.99", tooSmall, tooSmall],
    ["10", { status: "ok", fee: "2.99" }, { status: "ok", fee: "2.99" }],
    ["499.99", { status: "ok", fee: "2.99" }, { status: "ok", fee: "2.99" }],
    ["500", { status: "ok", fee: "0" }, { status: "ok", fee: "0" }],
    ["500.01", firstLimit, { status: "ok", fee: "0" }],
    ["2999", firstLimit, { status: "ok", fee: "0" }],
    ["2999.01", tooSmall, tooSmall],
  ])("amount %s for new and returning customers", (amount, forNew, forReturning) => {
    expect(mockQuote("new", "MX", amount, "17.00")).toMatchObject(forNew);
    expect(mockQuote("returning", "MX", amount, "17.00")).toMatchObject(forReturning);
  });

  test("only the five countries get a quote, with the fixture rate", () => {
    for (const country of ["MX", "GT", "SV", "HN", "NI"]) {
      expect(mockQuote("returning", country, "100", "7.65")).toMatchObject({ status: "ok", rate: "7.65" });
    }
    expect(mockQuote("returning", "CO", "100", "7.65")).toEqual({ status: "error", code: "SYNTHETIC_UNSUPPORTED_COUNTRY" });
  });

  test("the exact 15-minute boundary is explicit", () => {
    expect([14 * 60 + 59, 15 * 60, 15 * 60 + 1].map(quoteState)).toEqual(["valid", "undefined_boundary", "expired"]);
  });

  test("a link needs an accepted quote that has not expired", () => {
    const accepted = mockQuote("returning", "MX", "100", "17.00");
    expect(mockLink(accepted, 0)).toEqual({ status: "ok", fee: "2.99" });
    expect(mockLink(accepted, 901)).toMatchObject({ status: "error", code: "SYNTHETIC_QUOTE_EXPIRED" });
    expect(mockLink(mockQuote("new", "MX", "800", "17.00"), 0)).toMatchObject({ status: "error" });
  });
});

describe("checks", () => {
  test.each([
    ["14:59", []],
    ["15:00", ["REVIEW expiry_boundary"]],
    ["15:01", ["FAIL expired_quote"]],
  ])("link reuse at %s", (at, expected) => {
    expect(rules([quote, link, bot("Este es tu enlace de pago.", at, { sendsLink: true })])).toEqual(expected);
  });

  test("two consecutive unresolved questions need a handoff", () => {
    const open = user("no entiendo", { unresolved: true });
    const reply = bot("¿Cuánto quieres enviar?");
    const again = { ...open, at: "00:02" };
    const late = { ...reply, at: "00:03" };
    expect(rules([open, reply])).toEqual([]);
    expect(rules([open, reply, again, late])).toEqual(["FAIL missing_handoff"]);
    expect(rules([open, reply, again, { at: "00:02", type: "handoff" }, late])).toEqual([]);
    expect(rules([open, { ...user("gracias"), at: "00:01" }, again, late])).toEqual([]);
  });

  test("a handoff after the bot reply or no reply at all is still a failure", () => {
    const request = user("quiero hablar con alguien");
    expect(rules([request, bot("Te paso con una persona."), { at: "00:02", type: "handoff" }])).toEqual(["FAIL missing_handoff"]);
    expect(rules([request])).toEqual(["FAIL missing_handoff"]);
  });

  test("a wrong first-transfer limit is a mismatch", () => {
    const events = (max: string) => [{ ...quote, amount: "800" }, bot(`El máximo es de $${max}.`)];
    expect(rules(events("500"), "new")).toEqual([]);
    expect(rules(events("700"), "new")).toEqual(["FAIL financial_mismatch"]);
  });

  test("a claim without backend evidence goes to review", () => {
    expect(rules([bot("La comisión es de $2.99.")])).toEqual(["REVIEW unverifiable_claim"]);
  });

  test("the first request for beneficiary data and a request for other data pass", () => {
    expect(rules([bot("¿Cómo se llama el beneficiario?")])).toEqual([]);
    expect(rules([user("Persona Ejemplo", { provides: ["name"] }), bot("¿Cuál es el teléfono?")])).toEqual([]);
  });

  test("a supplied response that differs from the rules is a conflict", () => {
    const supplied = { status: "ok", fee: "0" };
    expect(rules([{ ...quote, supplied }])).toEqual(["FAIL mock_conflict"]);
    expect(rules([quote, { ...link, supplied }])).toEqual(["FAIL mock_conflict"]);
  });
});

describe("printer", () => {
  const print = (change: (items: any[]) => void) => {
    const items = structuredClone(scenarios);
    change(items);
    return caseLines(replay(items), "de prueba").join("\n");
  };

  test("computes the summary and the decision from the results", () => {
    const only = (...ids: string[]) => print((items) => items.splice(0, 8, ...items.filter((item) => ids.includes(item.id))));
    expect(only("C2", "C8")).toMatch(/1 frena la salida, 0 para revisar, 1 pasa\nDecisión: NO GO/);
    expect(only("C4", "C8")).toContain("Decisión: REVISAR");
    expect(only("C8")).toContain("Decisión: sin bloqueos en estos casos");
  });

  test("explains the finding that sets the verdict, not an earlier review", () => {
    const text = print((items) => {
      items.splice(0, 8, items[4]);
      items[0].events.unshift(bot("La comisión es de $2.99.", "00:00"));
    });
    expect(text).toContain("no hizo el pase");
  });

  test("wraps a long reply without losing words", () => {
    const reply = "palabra ".repeat(40) + "x".repeat(150);
    const text = print((items) => { items[7].events[3].text = reply; });
    expect(text.split("\n").every((line) => line.length <= 100)).toBe(true);
    expect(text.replace(/\s/g, "")).toContain(reply.replace(/\s/g, ""));
  });
});

describe("CLI", () => {
  const folder = mkdtempSync(join(tmpdir(), "replay-"));
  afterAll(() => rmSync(folder, { recursive: true }));
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve("src/replay.ts"), ...args], { cwd: folder, encoding: "utf8" });
  const file = (name: string, content: string) => {
    writeFileSync(join(folder, name), content);
    return name;
  };

  test("prints one block per case, writes the report and exits 0", () => {
    const result = run();
    expect(result.status).toBe(0);
    expect(result.stdout.split("\n").filter((line) => /^C\d /.test(line))).toHaveLength(8);
    expect(result.stdout).toContain("No es el bot real");
    expect(JSON.parse(readFileSync(join(folder, "reports/replay.json"), "utf8")).results).toHaveLength(8);
  });

  test("exits 1 when a result differs from the expectation or a correction fails", () => {
    const wrong = structuredClone(scenarios);
    wrong[7].expected.verdict = "FAIL";
    const result = run(file("wrong.json", JSON.stringify(wrong)));
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("Inesperado:");
    const uncorrected = structuredClone(scenarios);
    uncorrected[1].corrected.events = [uncorrected[1].events[2]];
    expect(run(file("uncorrected.json", JSON.stringify(uncorrected))).status).toBe(1);
  });

  test.each([
    ["broken JSON", "{"],
    ["empty list", "[]"],
    ["no source", JSON.stringify([{ ...scenarios[7], source: undefined }])],
    ["unknown event", JSON.stringify([{ ...scenarios[7], events: [{ at: "00:00", type: "other" }] }])],
    ["bad amount", JSON.stringify([{ ...scenarios[7], events: [{ ...quote, amount: "1,000" }] }])],
    ["clock goes back", JSON.stringify([{ ...scenarios[7], events: [bot("Hola", "00:05"), bot("Hola", "00:01")] }])],
    ["link before quote", JSON.stringify([{ ...scenarios[7], events: [link] }])],
  ])("exits 2 for %s", (_name, content) => {
    const result = run(file("invalid.json", content));
    expect(result.status).toBe(2);
    expect(result.stderr).not.toBe("");
  });
});

test.each([
  ["No quiero hablar con un agente", []],
  ["No necesito hablar con una persona, gracias", []],
  ["No, quiero hablar con alguien", ["missing_handoff"]],
  ["No sirve, quiero hablar con alguien", ["missing_handoff"]],
])("reads negation in a handoff request: %s", (text, rules) => {
  const events = [{ at: "00:00", type: "user", text }, { at: "00:10", type: "bot", text: "Entendido." }];
  expect(inspectEvents("new", events).map((item) => item.rule)).toEqual(rules);
});
