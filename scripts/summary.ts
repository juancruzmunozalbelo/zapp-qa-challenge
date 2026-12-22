// Print the summary that GitHub Actions shows on the page of each run.
// Usage: node scripts/summary.ts reports/tests.json coverage/coverage-summary.json reports/demo.txt
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

const [testFile = "", coverageFile = "", demoFile = ""] = process.argv.slice(2);
const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf8") : undefined);

const TOPICS: Record<string, string> = {
  "tests/specs.test.ts": "Las especificaciones coinciden con los 200 casos",
  "tests/dataset.test.ts": "Los 200 casos respetan las reglas y la matriz de riesgo",
  "tests/validator.test.ts": "Validador de montos, comisión y tipo de cambio",
  "tests/replay.test.ts": "Simulación: topes, vencimiento, link y pase",
  "tests/cli.test.ts": "Comandos y reporte",
  "tests/mutation-gaps.test.ts": "Límites que encontró el mutation testing",
  "tests/dashboard.test.ts": "El dashboard coincide con los resultados del juez",
  "judge/judge.test.ts": "Juez: qué recibe y qué respuestas acepta",
  "judge/calibration.test.ts": "Juez: cálculo de aciertos",
  "judge/calibrate.test.ts": "Juez: corrida de calibración",
  "deploy/langfuse.test.ts": "Extra: envío a Langfuse",
  "deploy/sync.test.ts": "Extra: importación de reportes",
  "deploy/worker.test.mjs": "Extra: acceso al visor privado",
};
const cell = (text: string) => text.replace(/\s+/g, " ").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("|", "\\|");

const out = ["## Corrida de los tests", ""];
const report = read(testFile);
if (!report) out.push("Los tests no llegaron a correr. El paso que falló está en el registro de la corrida.");
else {
  const { success, numPassedTests, numTotalTests, testResults } = JSON.parse(report);
  const files = testResults
    .map((file: any) => ({ ...file, path: relative(process.cwd(), file.name) }))
    .sort((a: any, b: any) => Object.keys(TOPICS).indexOf(a.path) - Object.keys(TOPICS).indexOf(b.path));
  out.push(`${success ? "✅" : "❌"} **Pasan ${numPassedTests} de ${numTotalTests} tests.**`, "");
  const coverage = read(coverageFile);
  if (coverage) {
    const { lines, branches } = JSON.parse(coverage).total;
    out.push(`Cobertura del código: ${lines.pct}% de las líneas y ${branches.pct}% de las ramas.`, "");
  }
  out.push("| | Qué se prueba | Archivo | Pasan |", "| --- | --- | --- | ---: |");
  for (const { path, status, assertionResults: tests } of files) {
    const passed = tests.filter((item: any) => item.status === "passed").length;
    out.push(`| ${status === "passed" ? "✅" : "❌"} | ${TOPICS[path] ?? ""} | \`${path}\` | ${passed} de ${tests.length} |`);
  }
  const failed = files.flatMap((file: any) =>
    file.assertionResults.filter((item: any) => item.status === "failed").map((item: any) => `- \`${file.path}\`: ${cell(item.fullName)}`));
  if (failed.length) out.push("", "### Los que fallaron", "", ...failed);
  out.push("", "<details><summary>Ver los tests uno por uno</summary>", "");
  for (const { path, assertionResults: tests } of files) {
    out.push(`**${path}**`, "", "| | Test | ms |", "| --- | --- | ---: |");
    for (const item of tests) {
      const mark = item.status === "passed" ? "✅" : item.status === "failed" ? "❌" : "➖";
      out.push(`| ${mark} | ${cell(item.fullName)} | ${Math.round(item.duration ?? 0)} |`);
    }
    out.push("");
  }
  out.push("</details>");
}
const demo = read(demoFile);
if (demo) {
  out.push("", "## Las ocho conversaciones del ejercicio", "",
    "Que la corrida esté en verde quiere decir que el código funciona. La decisión sobre el bot es la de abajo.", "",
    "```text", demo.slice(Math.max(0, demo.indexOf("Las 8"))).trim(), "```");
}
console.log(out.join("\n"));
