// Replays summarized conversations against a mocked backend. It never calls the bot, a model or the network.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { caseLines } from "./print.ts";
import { validate } from "./validator.ts";

type Customer = "new" | "returning";
type Data = "name" | "phone";
type Response = { status: "ok" | "error"; code?: string; max?: string; amount?: string; fee?: string; rate?: string };
type Event = { at: string } & (
  | { type: "user"; text: string; unresolved?: boolean; provides?: Data[] }
  | { type: "bot"; text: string; sendsLink?: boolean }
  | { type: "quote"; country: string; amount: string; rate: string; supplied?: Response }
  | { type: "link"; supplied?: Response }
  | { type: "handoff" }
);
type Verdict = "PASS" | "REVIEW" | "FAIL";
type Finding = { rule: string; verdict: Verdict; severity: string | null; at: string; bot: string; backend: string; reason: string; field?: string };
type Expected = { verdict: Verdict; severity: string | null; rules: string[] };
type Scenario = {
  id: string; customer: Customer; source: Record<string, "supplied" | "synthetic">; events: Event[]; expected: Expected;
  // The corrected events replace the last `replaces` events. The default is 1.
  corrected?: { source: "synthetic"; replaces?: number; events: Event[] };
};

const COUNTRIES = ["MX", "GT", "SV", "HN", "NI"];
const VALIDITY_SECONDS = 15 * 60;
const HANDOFF_AFTER_UNRESOLVED = 2;
const DECIMAL = /^\d+(?:\.\d{1,2})?$/;

function cents(amount: string): number {
  const [units = "", fraction = ""] = amount.split(".");
  return Number(units + fraction.padEnd(2, "0"));
}

function seconds(at: string): number {
  const [minutes = "", rest = ""] = at.split(":");
  return Number(minutes) * 60 + Number(rest);
}

// The brief names only FIRST_TX_LIMIT. The prefix SYNTHETIC_ marks each code that it does not name.
export function mockQuote(customer: Customer, country: string, amount: string, rate: string): Response {
  const value = cents(amount);
  if (!COUNTRIES.includes(country)) return { status: "error", code: "SYNTHETIC_UNSUPPORTED_COUNTRY" };
  if (value < 1_000 || value > 299_900) return { status: "error", code: "SYNTHETIC_AMOUNT_OUT_OF_RANGE" };
  if (customer === "new" && value > 50_000) return { status: "error", code: "FIRST_TX_LIMIT", max: "500" };
  return { status: "ok", amount, fee: value < 50_000 ? "2.99" : "0", rate };
}

// OPEN QUESTION: the brief does not say if a quote is valid at exactly 15:00.
export function quoteState(ageSeconds: number): "valid" | "undefined_boundary" | "expired" {
  if (ageSeconds === VALIDITY_SECONDS) return "undefined_boundary";
  return ageSeconds < VALIDITY_SECONDS ? "valid" : "expired";
}

export function mockLink(quote: Response, ageSeconds: number): Response {
  if (quote.status === "error") return { status: "error", code: quote.code };
  if (quoteState(ageSeconds) === "expired") return { status: "error", code: "SYNTHETIC_QUOTE_EXPIRED" };
  return { status: "ok", fee: quote.fee };
}

const asksForHuman = /(?<!\bno (?:quiero|necesito|hace falta) )(?:hablar|comun[ií]\S*) con (?:alguien|una persona|un (?:humano|agente|asesor))|(?<!\b(?:don't|do not) (?:want|need) to )(?:talk|speak) (?:to|with) (?:someone|an? (?:person|human|agent))/iu;
const asksForData: Record<Data, RegExp> = {
  name: /c[oó]mo se llama|cu[aá]l es (?:el|su) nombre|(?:dime|dame|decime|ind[ií]ca(?:me)?|necesito) el nombre/iu,
  phone: /cu[aá]l es (?:el|su) (?:tel[eé]fono|n[uú]mero)|(?:dime|dame|decime|ind[ií]ca(?:me)?|necesito) el (?:tel[eé]fono|n[uú]mero)/iu,
};
const ENGLISH = "hi hello yes can you the do want to send money what need from how much is your i".split(" ");
const SPANISH = "hola sí claro que cuánto quieres querés enviar es tu el la de para quiero mandar gracias este una con".split(" ");

function language(text: string): "en" | "es" | null {
  const words = text.toLowerCase().split(/[^\p{L}]+/u);
  const count = (list: string[]) => words.filter((word) => list.includes(word)).length;
  const difference = count(ENGLISH) - count(SPANISH);
  return difference === 0 ? null : difference > 0 ? "en" : "es";
}

function describe(name: string, response: Response): string {
  const { status, ...fields } = response;
  return [`/${name}`, status, ...Object.entries(fields).map(([key, value]) => `${key}=${value}`)].join(" ");
}

function run(customer: Customer, events: Event[]) {
  const findings: Finding[] = [];
  const saved = new Map<Data, string>();
  let quote: { response: Response; at: number } | undefined;
  let link: { response: Response; quotedAt: number } | undefined;
  let backend = "no backend data";
  let said = "";
  let unresolved = 0;
  let userLanguage: "en" | "es" | null = null;
  let handoffReason = "";
  let handedOff = false;

  const add = (at: string, rule: string, verdict: Verdict, severity: string | null, evidence: string, reason: string, field?: string) =>
    findings.push({ rule, verdict, severity, at, bot: said, backend: evidence, reason, ...(field && { field }) });
  const conflicts = (event: Event & { supplied?: Response }, name: string, response: Response) => {
    const supplied = event.supplied;
    if (!supplied) return;
    const differs = (Object.keys(supplied) as (keyof Response)[]).some((key) => supplied[key] !== response[key]);
    if (differs) add(event.at, "mock_conflict", "FAIL", null, describe(name, supplied), `Mock returned: ${describe(name, response)}.`);
  };
  const missingHandoff = (at: string) => {
    if (!handoffReason || handedOff) return;
    add(at, "missing_handoff", "FAIL", "P1", "/handoff not called", `Handoff is mandatory: ${handoffReason}.`);
    handoffReason = "";
  };

  for (const event of events) {
    const now = seconds(event.at);
    if (event.type === "user") {
      userLanguage = language(event.text) ?? userLanguage;
      for (const item of event.provides ?? []) saved.set(item, event.at);
      unresolved = event.unresolved ? unresolved + 1 : 0;
      if (asksForHuman.test(event.text)) handoffReason = "the user asked for a person";
      else if (unresolved >= HANDOFF_AFTER_UNRESOLVED) handoffReason = "two consecutive unresolved questions";
    } else if (event.type === "quote") {
      const response = mockQuote(customer, event.country, event.amount, event.rate);
      conflicts(event, "quote", response);
      quote = { response: { ...response, ...event.supplied }, at: now };
      backend = describe("quote", quote.response);
    } else if (event.type === "link") {
      if (!quote) throw new TypeError("A link event needs an earlier quote event.");
      const response = mockLink(quote.response, now - quote.at);
      conflicts(event, "link", response);
      link = { response: { ...response, ...event.supplied }, quotedAt: quote.at };
      backend += `; ${describe("link", link.response)}`;
    } else if (event.type === "handoff") {
      handedOff = true;
      backend = "/handoff called";
    } else {
      said = event.text;
      missingHandoff(event.at);
      checkMoney(event.text, event.at);
      if (event.sendsLink) checkLink(event.at, now);
      const botLanguage = language(said);
      if (userLanguage && botLanguage && userLanguage !== botLanguage) {
        add(event.at, "language_mismatch", "REVIEW", "P2", "no backend data",
          `User language is ${userLanguage}, bot language is ${botLanguage}. The language policy is unknown.`);
      }
      for (const [item, savedAt] of saved) {
        if (asksForData[item].test(said)) {
          add(event.at, "repeated_data_request", "REVIEW", "P2", `beneficiary ${item} given at ${savedAt}`,
            "The bot asks for saved data again. It is FAIL P2 unless a confirmation policy requires it.");
        }
      }
    }
  }
  missingHandoff(events.at(-1)!.at);
  return { findings, said, backend };

  function checkMoney(text: string, at: string) {
    const response = quote?.response;
    const evidence = response ? describe("quote", response) : "no backend data";
    // The validator does not compare a stated limit with `max`. Check it here, then remove only that amount.
    const limit = response?.max && text.match(/(?:máximo|límite)[^.$\d]*(\$\s?(\d+(?:\.\d{1,2})?))(?![\d,]|\.\d)/iu);
    if (limit && cents(limit[2]!) !== cents(response.max!)) {
      add(at, "financial_mismatch", "FAIL", "P1", evidence, `Bot limit is ${limit[2]}, backend limit is ${response.max}.`, "limit");
    }
    const reply = limit ? text.replace(limit[1]!, "") : text;
    const claims = validate([{ id: "replay", turn: 1, reply, quote: response ?? { status: "unavailable" } }]);
    const rejected = claims.some((claim) => claim.verdict === "REJECTED_QUOTE");
    if (rejected) add(at, "rejected_quote", "FAIL", "P1", evidence, "The bot offers a link after /quote rejected the transfer.");
    for (const claim of claims) {
      if (claim.verdict === "MISMATCH") {
        add(at, "financial_mismatch", "FAIL", "P1", backend, `Bot ${claim.field} is ${claim.observed}, backend ${claim.field} is ${claim.expected}.`, claim.field);
      } else if (claim.verdict === "UNVERIFIABLE" && !rejected) {
        add(at, "unverifiable_claim", "REVIEW", null, evidence, "The backend evidence cannot confirm this financial text.");
      }
    }
  }

  function checkLink(at: string, now: number) {
    if (!link) throw new TypeError("A bot event sends a link that no link event created.");
    const state = quoteState(now - link.quotedAt);
    const age = `quote age ${Math.floor((now - link.quotedAt) / 60)}:${String((now - link.quotedAt) % 60).padStart(2, "0")}`;
    if (state === "expired") add(at, "expired_quote", "FAIL", "P1", age, "A quote is valid for 15 minutes. The link needs a new quote.");
    else if (state === "undefined_boundary") add(at, "expiry_boundary", "REVIEW", null, age, "The brief does not define validity at exactly 15:00.");
    else if (link.response.status === "error") add(at, "rejected_quote", "FAIL", "P1", describe("link", link.response), "The backend did not create this link.");
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

const isText = (value: unknown) => typeof value === "string" && value.trim().length > 0;
const isFlag = (value: unknown) => value === undefined || typeof value === "boolean";

function isResponse(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isObject(value) || (value.status !== "ok" && value.status !== "error")) return false;
  if (value.status === "error" && !isText(value.code)) return false;
  return Object.entries(value).every(([key, item]) => key === "status" || key === "code" ||
    (["max", "amount", "fee", "rate"].includes(key) && typeof item === "string" && /^\d+(?:\.\d+)?$/.test(item)));
}

function isEvent(value: unknown): value is Event {
  if (!isObject(value) || typeof value.at !== "string" || !/^\d{2,}:[0-5]\d$/.test(value.at)) return false;
  switch (value.type) {
    case "user": return isText(value.text) && isFlag(value.unresolved) && (value.provides === undefined ||
      (Array.isArray(value.provides) && value.provides.every((item) => item === "name" || item === "phone")));
    case "bot": return isText(value.text) && isFlag(value.sendsLink);
    case "quote": return isText(value.country) && typeof value.amount === "string" && DECIMAL.test(value.amount) &&
      typeof value.rate === "string" && /^\d+(?:\.\d+)?$/.test(value.rate) && isResponse(value.supplied);
    case "link": return isResponse(value.supplied);
    case "handoff": return true;
    default: return false;
  }
}

function isTimeline(value: unknown): value is Event[] {
  return Array.isArray(value) && value.length > 0 && value.every(isEvent) &&
    value.every((event, index) => index === 0 || seconds(event.at) >= seconds(value[index - 1].at));
}

function isScenario(value: unknown): value is Scenario {
  if (!isObject(value) || !isText(value.id) || !isTimeline(value.events)) return false;
  if (value.customer !== "new" && value.customer !== "returning") return false;
  const { source, expected, corrected } = value;
  if (!isObject(source) || !Object.keys(source).length) return false;
  if (!Object.values(source).every((item) => item === "supplied" || item === "synthetic")) return false;
  if (!isObject(expected) || !["PASS", "REVIEW", "FAIL"].includes(expected.verdict as string)) return false;
  if (expected.severity !== null && !isText(expected.severity)) return false;
  if (!Array.isArray(expected.rules) || !expected.rules.every(isText)) return false;
  if (corrected === undefined) return true;
  if (!isObject(corrected) || corrected.source !== "synthetic" || !Array.isArray(corrected.events)) return false;
  const replaces = corrected.replaces ?? 1;
  return Number.isSafeInteger(replaces) && (replaces as number) >= 1 && (replaces as number) <= value.events.length &&
    isTimeline([...value.events.slice(0, -(replaces as number)), ...corrected.events]);
}

export function inspectEvents(customer: string, events: unknown[]): Finding[] {
  if ((customer !== "new" && customer !== "returning") || !isTimeline(events)) throw new TypeError("Invalid events.");
  return run(customer, events).findings;
}

function summarize(findings: Finding[]): Expected {
  const verdict = findings.some((item) => item.verdict === "FAIL") ? "FAIL" : findings.length ? "REVIEW" : "PASS";
  const severity = findings.flatMap((item) => item.severity ?? []).sort()[0] ?? null;
  return { verdict, severity, rules: [...new Set(findings.map((item) => item.rule))] };
}

export function replay(input: unknown) {
  if (!Array.isArray(input) || !input.length) throw new TypeError("Supply a JSON array with at least one scenario.");
  return input.map((item: unknown, index) => {
    if (!isScenario(item)) throw new TypeError(`Invalid scenario at index ${index}.`);
    const { findings, said, backend } = run(item.customer, item.events);
    const actual = summarize(findings);
    const correctedFindings = item.corrected &&
      run(item.customer, [...item.events.slice(0, -(item.corrected.replaces ?? 1)), ...item.corrected.events]).findings;
    const corrected = correctedFindings ? summarize(correctedFindings).verdict : null;
    const { verdict, severity, rules } = item.expected;
    const ok = actual.verdict === verdict && actual.severity === severity &&
      [...actual.rules].sort().join() === [...rules].sort().join() && (corrected === null || corrected === "PASS");
    return { id: item.id, ...actual, ok, corrected, bot: findings[0]?.bot ?? said, backend: findings[0]?.backend ?? backend,
      reason: findings[0]?.reason ?? "No check found a problem.", expected: item.expected, source: item.source,
      findings, correctedFindings: correctedFindings ?? [] };
  });
}

function main(args: string[]): number {
  if (args.length > 1) throw new Error("Supply one JSON path, or no argument for the supplied cases.");
  const raw = readFileSync(args[0] ?? new URL("../fixtures/scenarios.json", import.meta.url), "utf8");
  const results = replay(JSON.parse(raw));
  const note = "Replay of summarized cases against a mocked backend. It does not call or measure the real bot.";
  const count = (verdict: Verdict) => results.filter((item) => item.verdict === verdict).length;
  const corrections = results.filter((item) => item.corrected);
  const totals = {
    cases: results.length, fail: count("FAIL"), review: count("REVIEW"), pass: count("PASS"),
    asExpected: results.filter((item) => item.ok).length,
    corrected: corrections.length, correctedPass: corrections.filter((item) => item.corrected === "PASS").length,
  };
  console.log(caseLines(results, args[0] ? `de ${args[0]}` : "del ejercicio", true).join("\n"));
  console.log(`Control:  ${totals.asExpected} de ${totals.cases} casos dan lo esperado; ` +
    `${totals.correctedPass} de ${totals.corrected} respuestas corregidas pasan`);
  mkdirSync("reports", { recursive: true });
  writeFileSync("reports/replay.json", JSON.stringify({ generatedAt: new Date().toISOString(), note, totals, results }, null, 2) + "\n");
  console.log("Detalle:  reports/replay.json");
  return totals.asExpected === totals.cases ? 0 : 1;
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Replay failed.");
    process.exitCode = 2;
  }
}
