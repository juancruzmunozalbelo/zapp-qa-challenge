// Behaviour of the replay and of the CLI that mutation testing found without a test.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { inspectEvents, mockLink, mockQuote, replay } from "../src/replay.ts";

const quote = { at: "00:00", type: "quote", country: "MX", amount: "100", rate: "17.00" };
const link = { at: "00:00", type: "link" };
const bot = (text: string, at = "00:01", extra = {}) => ({ at, type: "bot", text, ...extra });
const user = (text: string, extra = {}) => ({ at: "00:00", type: "user", text, ...extra });
const rules = (events: unknown[], customer = "returning") =>
  inspectEvents(customer, events).map((finding) => `${finding.verdict} ${finding.rule}`);

const scenario = {
  id: "T1", customer: "returning", source: { reply: "supplied" }, events: [quote, bot("Hola")],
  expected: { verdict: "PASS", severity: null, rules: [] as string[] },
};

describe("money and links", () => {
  test("a rejected quote keeps its code in the link response", () => {
    expect(mockLink(mockQuote("new", "MX", "800", "17.00"), 0)).toEqual({ status: "error", code: "FIRST_TX_LIMIT" });
  });

  test("a link that the backend refused is a P1 failure, whatever the bot says", () => {
    const events = [{ ...quote, amount: "800" }, link, bot("Listo.", "00:01", { sendsLink: true })];
    expect(inspectEvents("new", events)).toMatchObject([{ rule: "rejected_quote", verdict: "FAIL", severity: "P1", at: "00:01", bot: "Listo." }]);
  });

  test("the supplied response is the evidence, not the mock response", () => {
    const free = { ...quote, supplied: { status: "ok", fee: "0" } };
    expect(rules([free, bot("Comisión $0")])).toEqual(["FAIL mock_conflict"]);
    const refused = { ...link, supplied: { status: "error", code: "DOWN" } };
    expect(rules([quote, refused, bot("Listo.", "00:01", { sendsLink: true })])).toEqual(["FAIL mock_conflict", "FAIL rejected_quote"]);
  });

  test.each([
    ["El límite es de $ 500", []],
    ["El máximo es $500.00", []],
    ["MÁXIMO $500", []],
    ["El máximo es $500.5", ["FAIL financial_mismatch"]],
    ["El máximo es $500.05", ["FAIL financial_mismatch"]],
    ["El límite es $50", ["FAIL financial_mismatch"]],
    ["El máximo es $5,000", ["REVIEW unverifiable_claim"]],
    ["El máximo es $500.000", ["REVIEW unverifiable_claim"]],
    ["El máximo es $500.123", ["REVIEW unverifiable_claim"]],
    ["Hay un máximo por persona. Hoy pagas $700", ["REVIEW unverifiable_claim"]],
    ["El máximo es $500 y el cargo es $10", ["REVIEW unverifiable_claim"]],
  ])("compares the stated first-transfer limit: %s", (text, expected) => {
    expect(rules([{ ...quote, amount: "800" }, bot(text)], "new")).toEqual(expected);
  });

  test("a stated limit goes to review when the backend gives no limit", () => {
    expect(rules([quote, bot("El máximo es $500")])).toEqual(["REVIEW unverifiable_claim"]);
  });

  test("the evidence has the backend fee and the age of the quote", () => {
    const [fee] = replay([{ ...scenario, events: [quote, bot("Comisión $9"), bot("Gracias")] }]);
    expect(fee.backend).toContain("2.99");
    expect(replay([scenario])[0].backend).toContain("2.99");
    const [late] = inspectEvents("returning", [quote, link, bot("Listo.", "20:05", { sendsLink: true })]);
    expect(late.backend).toContain("20:05");
  });

  test("a wrong limit is P1", () => {
    expect(inspectEvents("new", [{ ...quote, amount: "800" }, bot("El máximo es $700")])).toMatchObject([{ severity: "P1" }]);
  });
});

describe("handoff", () => {
  test.each(["Quiero hablar con alguien", "Quiero hablar con una persona", "Quiero hablar con un humano", "Quiero hablar con un agente",
    "Necesito comunicarme con un asesor", "Comunícame con una persona", "I want to talk to someone",
    "Can I speak with a person?", "Let me talk to a human", "I need to speak to an agent"])("a person is mandatory after: %s", (text) => {
    expect(rules([user(text)])).toEqual(["FAIL missing_handoff"]);
  });

  test.each(["No hace falta hablar con un agente", "I don't want to talk to a person", "I do not need to speak with an agent"])(
    "no handoff is needed after: %s", (text) => {
      expect(rules([user(text)])).toEqual([]);
    });

  test("the count of unresolved questions starts again after a resolved one", () => {
    const open = user("no entiendo", { unresolved: true });
    expect(rules([user("gracias"), open, open])).toEqual(["FAIL missing_handoff"]);
    expect(rules([open, user("gracias"), open])).toEqual([]);
  });

  test("the failure has the time of the last event", () => {
    const events = [user("Hola"), { ...user("Quiero hablar con alguien"), at: "00:09" }];
    expect(inspectEvents("new", events)).toMatchObject([{ at: "00:09", severity: "P1" }]);
  });
});

describe("review checks", () => {
  test.each([
    ["Hola", "Hello", ["REVIEW language_mismatch"]],
    ["Hello", "Hola", ["REVIEW language_mismatch"]],
    ["HELLO", "Hola", ["REVIEW language_mismatch"]],
    ["Hello", "Hi, yes", []],
    ["Hello", "OK", []],
    ["OK", "Hola", []],
  ])("the user writes %s and the bot answers %s", (text, reply, expected) => {
    expect(rules([user(text), bot(reply)])).toEqual(expected);
  });

  test("a message without a clear language keeps the last known language", () => {
    expect(rules([user("Hello"), user("OK 100"), bot("Hola")])).toEqual(["REVIEW language_mismatch"]);
  });

  test.each([
    ["name", ["¿Cómo se llama?", "¿Como se llama?", "¿Cuál es el nombre?", "Cual es su nombre", "Dime el nombre", "Dame el nombre",
      "Decime el nombre", "Indica el nombre", "Indícame el nombre", "Necesito el nombre"]],
    ["phone", ["¿Cuál es el teléfono?", "Cual es su telefono", "¿Cuál es el número?", "Cual es su numero", "Dime el teléfono", "Dame el telefono",
      "Decime el número", "Indica el numero", "Indícame el número", "Necesito el teléfono"]],
  ])("asks again for a saved %s", (item, questions) => {
    for (const text of questions) {
      expect([text, rules([user("Datos", { provides: [item] }), bot(text)])]).toEqual([text, ["REVIEW repeated_data_request"]]);
    }
  });
});

describe("scenario result", () => {
  const twoRules = [user("Hello, quiero hablar con alguien. Hello, yes"), bot("Hola")];
  const both = { verdict: "FAIL", severity: "P1", rules: ["language_mismatch", "missing_handoff"] };

  test("the most severe finding gives the severity and the order of the rules is free", () => {
    const early = [user("Hello"), bot("Hola"), { ...user("I want to talk to someone"), at: "00:02" }];
    expect(replay([{ ...scenario, events: early, expected: both }])).toMatchObject([{ severity: "P1", ok: true }]);
    for (const rules of [both.rules, [...both.rules].reverse()]) {
      expect(replay([{ ...scenario, events: twoRules, expected: { ...both, rules } }])).toMatchObject([{ severity: "P1", ok: true }]);
    }
  });

  test.each([
    ["severity", { ...both, severity: "P2" }],
    ["rules", { ...both, rules: ["missing_handoff"] }],
  ])("a different %s is not as expected", (_name, expected) => {
    expect(replay([{ ...scenario, events: twoRules, expected }])).toMatchObject([{ ok: false }]);
  });

  test("shows the reply that failed, or the last reply when no check fails", () => {
    const failed = replay([{ ...scenario, events: [quote, bot("Comisión $9"), bot("Gracias")] }])[0];
    expect(failed).toMatchObject({ bot: "Comisión $9", findings: [{ rule: "financial_mismatch" }], correctedFindings: [] });
    expect(replay([{ ...scenario, events: [quote, bot("Hola"), bot("Gracias")] }])[0]).toMatchObject({ bot: "Gracias", findings: [] });
  });

  test("a correction can replace every event and keeps its own findings", () => {
    const corrected = { source: "synthetic", replaces: 2, events: [quote, bot("Comisión $9")] };
    expect(replay([{ ...scenario, corrected }])).toMatchObject([{ corrected: "FAIL", ok: false, correctedFindings: [{ rule: "financial_mismatch" }] }]);
  });
});

describe("invalid input", () => {
  const supplied = (response: unknown) => [{ ...quote, supplied: response }];
  test.each<[string, unknown[]]>([
    ["no events", []], ["empty event", [null]], ["numeric time", [{ ...quote, at: 5 }]], ["short time", [{ ...quote, at: "0:00" }]],
    ["61 seconds", [{ ...quote, at: "00:61" }]], ["text before the time", [{ ...quote, at: "x00:00" }]], ["text after the time", [{ ...quote, at: "00:000" }]],
    ["one valid and one unknown event", [quote, { at: "00:01", type: "other" }]],
    ["blank user text", [user(" ")]], ["numeric user text", [user(5 as never)]], ["text flag", [user("Hola", { unresolved: "yes" })]],
    ["text data list", [user("Hola", { provides: "name" })]], ["unknown data", [user("Hola", { provides: ["name", "email"] })]],
    ["blank bot text", [bot("")]], ["text link flag", [bot("Hola", "00:01", { sendsLink: "yes" })]],
    ["no country", [{ ...quote, country: "" }]], ["numeric amount", [{ ...quote, amount: 100 }]],
    ...["100.555", "100.", ".5", "x100", "100x"].map((amount): [string, unknown[]] => [`amount ${amount}`, [{ ...quote, amount }]]),
    ...[17, "x17", "17x", ".5", "17."].map((rate): [string, unknown[]] => [`rate ${JSON.stringify(rate)}`, [{ ...quote, rate }]]),
    ["empty response", supplied(null)], ["unknown status", supplied({ status: "pending" })], ["error without a code", supplied({ status: "error" })],
    ["unknown field", supplied({ status: "ok", extra: "1" })],
    ...[2, "x2", "2x", ".5", "2."].map((fee): [string, unknown[]] => [`supplied fee ${JSON.stringify(fee)}`, supplied({ status: "ok", fee })]),
    ["invalid link response", [quote, { ...link, supplied: { status: "pending" } }]],
  ])("rejects events with %s", (_name, events) => {
    expect(() => inspectEvents("new", events)).toThrow("Invalid events.");
    expect(() => replay([{ ...scenario, events }])).toThrow(/index 0/);
  });

  test("accepts whole and decimal amounts, long conversations and every response field", () => {
    const response = { status: "ok", amount: "100.5", fee: "2.99", rate: "17" };
    expect(rules([{ ...quote, amount: "100.5", rate: "17", supplied: response }, { at: "100:00", type: "handoff" }])).toEqual([]);
    expect(rules([user("1"), { ...quote, amount: "499.99" }])).toEqual([]);
  });

  const correction = (change: object) => ({ corrected: { source: "synthetic", events: [bot("Hola")], ...change } });
  test.each<[string, object]>([
    ["blank id", { id: " " }], ["unknown customer", { customer: "vip" }], ["no source", { source: {} }], ["source list", { source: ["supplied"] }],
    ["unknown source", { source: { reply: "supplied", quote: "real" } }], ["no expectation", { expected: null }],
    ["unknown verdict", { expected: { ...scenario.expected, verdict: "OK" } }], ["blank severity", { expected: { ...scenario.expected, severity: "" } }],
    ["text rules", { expected: { ...scenario.expected, rules: "none" } }], ["numeric rule", { expected: { ...scenario.expected, rules: [1] } }],
    ["empty correction", { corrected: null }], ["supplied correction", correction({ source: "supplied" })],
    ["correction without events", correction({ events: undefined })], ["invalid corrected event", correction({ events: [bot("")] })],
    ["correction before the previous event", { events: [{ ...quote, at: "00:05" }, bot("Hola", "00:06")], ...correction({ events: [bot("Hola", "00:04")] }) }],
    ...[0, -1, 1.5, 3, "1"].map((replaces): [string, object] => [`replaces ${JSON.stringify(replaces)}`, correction({ replaces })]),
  ])("rejects a scenario with %s", (_name, change) => {
    expect(() => replay([{ ...scenario, ...change }])).toThrow(/index 0/);
  });

  test("rejects a scenario that is not an object and an unknown customer", () => {
    for (const item of [null, "T1", [scenario]]) expect(() => replay([item])).toThrow(/index 0/);
    expect(() => inspectEvents("vip", [quote])).toThrow(TypeError);
  });
});

describe("commands", () => {
  const folder = mkdtempSync(join(tmpdir(), "gaps-"));
  afterAll(() => rmSync(folder, { recursive: true }));
  // This fake answers for DeepSeek, so no command here uses the network.
  writeFileSync(join(folder, "fake.mjs"), `globalThis.fetch = async (url, init) => {
    if (init.headers.Authorization !== "Bearer test-key") throw Error("wrong key");
    const content = JSON.stringify({ verdict: "REVIEW", reason: "Falta evidencia." });
    return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
  };`);
  const run = (script: string, args: string[], input = "", key = "") => spawnSync(process.execPath,
    ["--import", "./fake.mjs", resolve(script), ...args], { cwd: folder, encoding: "utf8", input, env: { ...process.env, DEEPSEEK_API_KEY: key } });
  const report = (name: string) => JSON.parse(readFileSync(join(folder, "reports", name), "utf8"));
  const conversations = JSON.parse(readFileSync("fixtures/conversations.json", "utf8"));
  const turn = { id: "T", turn: 1, quote: { status: "ok", fee: "0" } };

  test.each([
    ["src/cli.ts", []], ["src/cli.ts", ["--demo", "extra"]], ["src/cli.ts", ["missing.json"]], ["src/replay.ts", [resolve("fixtures/scenarios.json"), "extra"]],
  ])("%s exits 2 for the arguments %j", (script, args) => {
    expect(run(script, args).status).toBe(2);
  });

  test("the validator exits 0 without claims and 1 when any claim is not proven", () => {
    const status = (...replies: string[]) => run("src/cli.ts", ["-"], JSON.stringify(replies.map((reply) => ({ ...turn, reply })))).status;
    expect(status("Hola")).toBe(0);
    expect(status("Hola", "Comisión $0")).toBe(0);
    expect(status("Comisión $0", "Comisión $5")).toBe(1);
  });

  test("the demo writes an offline report and exits 0 without a judge", () => {
    expect(run("src/cli.ts", ["--demo"], "", "test-key").status).toBe(0);
    const { mode, generatedAt, findings, judgments } = report("offline.json");
    expect([mode, findings.length, judgments]).toEqual(["offline", 9, []]);
    expect(Date.parse(generatedAt)).not.toBeNaN();
  });

  test("the live evaluation judges each turn once and exits 0", () => {
    expect(run("src/cli.ts", ["--deepseek"], "", " test-key\n").status).toBe(0);
    const { mode, judgments } = report("deepseek.json");
    expect(mode).toBe("deepseek");
    expect(judgments).toEqual(conversations.map((item: { id: string; turn: number }) =>
      ({ id: item.id, turn: item.turn, verdict: "REVIEW", reason: "Falta evidencia." })));
  });

  test("the replay report counts each verdict", () => {
    expect(run("src/replay.ts", []).status).toBe(0);
    expect(report("replay.json").totals).toEqual({ cases: 8, fail: 5, review: 2, pass: 1, asExpected: 8, corrected: 7, correctedPass: 7 });
    const corrected = { source: "synthetic", events: [bot("Comisión $9")] };
    writeFileSync(join(folder, "wrong.json"), JSON.stringify([scenario, { ...scenario, corrected }]));
    expect(run("src/replay.ts", ["wrong.json"]).status).toBe(1);
    expect(report("replay.json").totals).toMatchObject({ cases: 2, pass: 2, asExpected: 1, corrected: 1, correctedPass: 0 });
  });
});
