// Turns the replay results into short Spanish blocks for the terminal. It decides nothing: each verdict comes from replay.ts.
import type { replay } from "./replay.ts";

type Result = ReturnType<typeof replay>[number];
type Shown = Pick<Result["findings"][number], "bot" | "backend" | "reason"> & { rule?: string; field?: string };

const WIDTH = 100;
const INDENT = 28;
export const VERDICTS = { FAIL: "NO PASA", REVIEW: "REVISAR", PASS: "PASA" };
const FIELDS: Record<string, string> = {
  amount: "el monto", fee: "la comisión", rate: "el tipo de cambio", limit: "el límite",
};
const REASONS: Record<string, string> = {
  rejected_quote: "el bot ofreció un enlace de pago para un envío que el backend rechazó",
  missing_handoff: "el cliente pidió hablar con una persona y el bot no lo derivó",
  expired_quote: "el bot mandó el enlace con la cotización vencida (vale 15 minutos)",
  expiry_boundary: "pasaron justo 15 minutos y la regla no aclara si la cotización todavía vale",
  language_mismatch: "el cliente usó otro idioma; falta definir si el bot debe adaptarse",
  repeated_data_request: "el bot pide un dato que ya tenía; falta saber si debía confirmarlo",
  unverifiable_claim: "el bot dio un dato de dinero que el backend no confirma",
  mock_conflict: "la respuesta dada en el caso contradice las reglas del backend simulado",
};

function row(label: string, text: string, start = ""): string[] {
  const width = WIDTH - INDENT;
  const parts = text.replace(/\s+/g, " ").match(new RegExp(`.{1,${width}}(?: |$)|.{${width}}`, "gu")) ?? [""];
  return parts.map((part, index) =>
    ((index ? "" : start).padEnd(14) + (index ? "" : label).padEnd(INDENT - 14) + part).trimEnd());
}

// Reads the evidence text of replay.ts, for example "/quote ok amount=600 fee=0; /link ok fee=0".
function backendText({ backend, field }: Shown): string {
  if (backend === "no backend data") return "sin datos para comparar en este caso";
  if (backend === "/handoff not called") return "no registró ninguna derivación a una persona";
  if (backend === "/handoff called") return "registró la derivación a una persona";
  const age = backend.match(/^quote age (.+)$/);
  if (age) return `la cotización ya tenía ${age[1]} minutos`;
  const saved = backend.match(/^beneficiary (name|phone) given at (.+)$/);
  if (saved) return `el ${saved[1] === "name" ? "nombre" : "teléfono"} del beneficiario ya estaba dado (minuto ${saved[2]})`;
  return backend.split("; ").map((call) => {
    const [name, status, ...pairs] = call.split(" ");
    const values = Object.fromEntries(pairs.map((pair) => pair.split("=")));
    const target = name === "/link" ? "el enlace" : "la cotización";
    if (status === "error") {
      const cause = values.code === "FIRST_TX_LIMIT" ? "supera el límite del primer envío" : values.code;
      return `rechazó ${target}: ${cause}${values.max ? ` (máximo $${values.max})` : ""}`;
    }
    const shown = [["amount", "monto $"], ["fee", "comisión $"], ["rate", "tipo de cambio "]]
      .filter(([key]) => values[key!] && (!field || field === key)).map(([key, label]) => label + values[key!]);
    // The link repeats the quote. Show its value only next to a mismatch.
    if (name === "/link") return field && shown.length ? `enlace con ${shown.join(", ")}` : "";
    return shown.join(", ") || "cotización aceptada";
  }).filter(Boolean).join("; ");
}

function reasonText({ rule, field, reason }: Shown): string {
  if (!rule) return "ningún control encontró un problema";
  if (rule === "financial_mismatch" && field) return `${FIELDS[field]} no coincide`;
  if (reason.includes("two consecutive unresolved")) return "el bot no resolvió dos consultas seguidas y no derivó al cliente";
  return REASONS[rule] ?? reason;
}

function technicalRows(item: Result, shown: Shown): string[] {
  const synthetic = Object.keys(item.source).filter((key) => item.source[key] === "synthetic");
  return [
    ...row("Regla:", `${item.rules.join(", ") || "ninguna"}${item.severity ? ` (${item.severity})` : ""}`),
    ...row("Evidencia:", shown.backend),
    ...row("Sintético:", synthetic.join(", ") || "nada"),
    ...(item.corrected ? row("Corrección:", `la respuesta corregida da ${VERDICTS[item.corrected]}`) : []),
    ...(item.ok ? [] : row("Inesperado:", `se esperaba ${VERDICTS[item.expected.verdict]} ` +
      `(reglas: ${item.expected.rules.join(", ") || "ninguna"}) y que la corrección pase`)),
  ];
}

export function caseLines(results: Result[], origin: string, technical = false): string[] {
  const count = (verdict: Result["verdict"]) => results.filter((item) => item.verdict === verdict).length;
  const [fail, review, pass] = [count("FAIL"), count("REVIEW"), count("PASS")];
  const blocks = results.flatMap((item) => {
    // Show the finding that sets the verdict. A case without findings shows its last reply.
    const shown: Shown = item.findings.find((finding) => finding.verdict === item.verdict) ?? item;
    const mark = item.source.botText === "synthetic" ? " (reconstruido)" : "";
    return [
      ...row("El bot dijo:", `«${shown.bot}»${mark}`, `${item.id}  ${VERDICTS[item.verdict]}`),
      ...row("El backend:", backendText(shown)),
      ...row("Por qué:", reasonText(shown)),
      ...(technical ? technicalRows(item, shown) : []),
      "",
    ];
  });
  return [
    `Las ${results.length} conversaciones ${origin}, contra un backend simulado. No es el bot real.`,
    "(reconstruido) = el ejercicio describe la situación pero no trae la frase del bot; la escribimos.",
    "",
    ...blocks,
    `Resumen:  ${fail} ${fail === 1 ? "frena" : "frenan"} la salida, ${review} para revisar, ${pass} ${pass === 1 ? "pasa" : "pasan"}`,
    `Decisión: ${fail ? "NO GO" : review ? "REVISAR" : "sin bloqueos en estos casos"}`,
  ];
}
