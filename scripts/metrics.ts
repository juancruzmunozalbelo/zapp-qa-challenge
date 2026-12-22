// Write the measured data into dashboard.html. CI runs this after the tests.
// Usage: node scripts/metrics.ts reports/tests.json coverage/coverage-summary.json
import { readFileSync, writeFileSync } from "node:fs";
import { relative } from "node:path";

const [testFile, coverageFile] = process.argv.slice(2);
if (!testFile || !coverageFile) throw new Error("Supply the test report and the coverage summary.");
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const name = (path: string) => relative(process.cwd(), path);

const page = readFileSync("dashboard.html", "utf8");
const block = /^const data=(.*);$/m;
const current = JSON.parse(page.match(block)![1]!);

const { total, ...files } = read(coverageFile);
const tests = read(testFile).testResults.map((file: any) => [
  name(file.name),
  file.assertionResults.filter((item: any) => item.status === "passed").length,
  file.assertionResults.length,
]);

const reports = [
  ["calibration-dev-v1", "Ajuste · v1.0"],
  ["calibration-dev", "Ajuste · v1.1"],
  ["calibration-holdout", "Validación · 1"],
  ["repeat", "Validación · 2"],
].map(([file, label]) => ({ file, label, report: read(`judge/results/${file}.json`) }));

async function history() {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository } = process.env;
  if (!token || !repository) return current.ci; // A local run keeps the stored history.
  const response = await fetch(`https://api.github.com/repos/${repository}/actions/workflows/qa.yml/runs?status=completed&per_page=60`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
  const { workflow_runs: runs } = (await response.json()) as any;
  return runs
    .map((run: any) => [
      run.run_number,
      run.created_at,
      Math.round((Date.parse(run.updated_at) - Date.parse(run.run_started_at)) / 1000),
      run.event,
      run.conclusion,
    ])
    .sort((a: any, b: any) => a[0] - b[0]);
}

const data = {
  ...current,
  measuredAt: new Date().toISOString(),
  tests,
  coverage: Object.entries<any>(files).map(([file, item]) => [name(file), item.lines.pct, item.branches.pct]),
  total: [total.lines.pct, total.branches.pct],
  ci: await history(),
  runs: reports.map(({ file, label, report }) => ({
    file, label, at: report.generatedAt, model: report.model, prompt: report.hashes.handoff.slice(0, 8),
  })),
  log: reports.flatMap(({ report }, run) =>
    report.results.flatMap((item: any) =>
      ["general", "handoff"].map((prompt) => {
        const { verdict, reason, usage } = item[prompt];
        return [run, item.id, prompt, item.expected, verdict, usage.prompt_tokens, usage.completion_tokens, reason];
      }),
    ),
  ),
};
const json = JSON.stringify(data).replaceAll("</", "<\\/");
writeFileSync("dashboard.html", page.replace(block, () => `const data=${json};`));
console.log(`Tests: ${tests.length} files. Lines: ${data.total[0]}%. CI runs: ${data.ci.length}. Evaluations: ${data.log.length}.`);
