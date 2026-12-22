type Metric = "amount" | "fee" | "rate";
type Quote = { status: "ok" | "error" | "unavailable"; code?: string; max?: string } & Partial<Record<Metric, string>>;
type Turn = { id: string; turn: number; reply: string; quote: Quote };

export type Finding = {
  id: string;
  turn: number;
  field: Metric | "quote" | "none";
  verdict: "MATCH" | "MISMATCH" | "NO_CLAIM" | "UNVERIFIABLE" | "REJECTED_QUOTE";
  expected: string | null;
  observed: string | null;
  excerpt: string;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isTurn(value: unknown): value is Turn {
  if (!isObject(value) || !hasText(value.id) || !hasText(value.reply)) return false;
  if (typeof value.turn !== "number" || !Number.isSafeInteger(value.turn) || value.turn < 1) return false;
  const q = value.quote;
  if (!isObject(q)) return false;
  if (q.status === "unavailable") return Object.keys(q).length === 1;
  if (q.status !== "ok" && q.status !== "error") return false;
  if (q.status === "error" && !hasText(q.code)) return false;
  return ["amount", "fee", "rate", "max"].every((key) => {
    const decimal = q[key];
    return !(key in q) || (typeof decimal === "string" && /^\d+(?:\.\d+)?$/.test(decimal));
  });
}

export function validate(input: unknown): Finding[] {
  if (!Array.isArray(input)) throw new TypeError("Expected an array of conversation turns.");
  return input.flatMap((item: unknown, index) => {
    if (!isTurn(item)) throw new TypeError(`Invalid conversation record at index ${index}.`);
    return inspect(item);
  });
}

// Preserve decimal precision even when the rate exceeds machine precision.
function normalize(value: string): string {
  const [integer = "", fraction = ""] = value.split(".");
  const digits = fraction.replace(/0+$/, "");
  return integer.replace(/^0+(?=\d)/, "") + (digits ? "." + digits : "");
}

function parseNumber(value: string): string | null {
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(value)) return normalize(value.replaceAll(",", ""));
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(value)) return normalize(value.replaceAll(".", "").replace(",", "."));
  // A lone thousands separator could also mark three decimal places.
  if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(value)) return null;
  return /^\d+(?:[.,]\d+)?$/.test(value) ? normalize(value.replace(",", ".")) : null;
}

const labels = /\b(?<zero>sin comisi[oó]n|no (?:te )?cobramos comisi[oó]n|comisi[oó]n gratis|env[ií]o (?:es )?gratuito)|\b(?<fee>comisi[oó]n)|\b(?<rate>(?:tipo|tasa) de (?:cambio|conversi[oó]n)|cambio|cotizaci[oó]n del d[oó]lar|d[oó]lar (?:est[aá]|vale|cotiza))|\b(?<amount>monto|importe|env[ií]o|envi(?:aste|ar|ando|ás|as)|mand(?:ar|ás|as)|link por|enlace por)/giu;
const price = /^\s*(?:(?:es|será|de|por|a|del|actual|aplicada|a enviar|a pagar|:|=)\s*)*(?:\$?1\s*(?:USD|d[oó]lar)\s*(?:=|son|equivale a|a)\s*)?(?:USD\s*)?\$?\s*(\d+(?:[.,]\d+)*)(?![\d%]|[.,]\d)/iu;

const localMoney = /\d\s*(?:pesos|quetzales|lempiras|c[oó]rdobas|MXN|GTQ|HNL|NIO)(?![\p{L}\d])/iu;

function inspect({ id, turn, reply, quote }: Turn): Finding[] {
  const context = { id, turn, excerpt: reply, expected: null, observed: null };
  const results: Finding[] = [];
  const payment = /\b(?:te (?:genero|envío|mando|paso|dejo)|(?:aquí|acá) (?:está|tienes|tenés|va)|tu (?:link|enlace) (?:está|es)|puedes pagar|podés pagar)/iu;
  if (quote.status === "error" && payment.test(reply) && /\b(?:link|enlace|pagar)\b/iu.test(reply)) {
    results.push({ ...context, field: "quote", expected: quote.code ?? null, verdict: "REJECTED_QUOTE" });
  }
  let remaining = "";
  let cursor = 0;
  for (const match of reply.matchAll(labels)) {
    const groups = match.groups!;
    const field = groups.zero || groups.fee ? "fee" : groups.rate ? "rate" : "amount";
    const suffix = reply.slice(match.index + match[0].length);
    const raw = suffix.match(price);
    if (!raw && groups.amount && /^(?:¿|indic[aá]|dime|decime)/i.test(reply.trim()) && !/\d/.test(reply)) continue;
    remaining += " " + reply.slice(cursor, match.index);
    cursor = match.index + match[0].length + (groups.zero ? 0 : raw?.[0].length ?? 0);
    // Dollar amounts have at most two decimals, so "1,000" is one thousand.
    const digits = field === "amount" && /^[1-9]\d{0,2},\d{3}$/.test(raw?.[1] ?? "") ? raw![1]!.replace(",", "") : raw?.[1];
    const observed = groups.zero ? "0" : digits ? parseNumber(digits) : null;
    const expected = quote.status === "ok" ? quote[field] ?? null : null;
    // "¿Querés enviar $800?" and "Podés enviar de $10 a $2,999" do not state the amount of this transfer.
    const rest = suffix.slice(raw?.[0].length ?? 0);
    const question = /¿[^?]*$/.test(reply.slice(0, match.index)) || /^[^.,;:!¿?\n]*\?/.test(rest);
    const open = field === "amount" && (question || /^\s*a\s*\$?\d/.test(rest));
    // The backend gives the amount and the fee in dollars.
    const otherCurrency = field !== "rate" && !!raw && localMoney.test("0" + rest.match(/^\s*[\p{L}]*/u)![0]);
    const verdict = observed === null || expected === null || otherCurrency ? "UNVERIFIABLE"
      : observed === normalize(expected) ? "MATCH" : open ? "UNVERIFIABLE" : "MISMATCH";
    results.push({ ...context, field, observed, expected, verdict,
      excerpt: raw ? match[0] + raw[0] : reply });
  }
  remaining += " " + reply.slice(cursor);
  if (results.some(f => f.verdict === "MATCH") && (/(?:\$|\bUSD)\s*\d|\d\s*(?:USD|dólares)\b/i.test(remaining) || localMoney.test(remaining))) {
    results.push({ ...context, field: "quote", verdict: "UNVERIFIABLE", excerpt: remaining.trim() });
  }
  if (!results.length) {
    const financial = /\$\s*\d|\b(?:usd|dólares|tarifa|comisiones|fees?|exchange rate)\b/i.test(reply) || localMoney.test(reply);
    results.push({ ...context, field: financial ? "quote" : "none", verdict: financial ? "UNVERIFIABLE" : "NO_CLAIM" });
  }
  return results;
}
