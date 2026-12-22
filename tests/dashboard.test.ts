import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { rubric } from "../judge/judge.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const data = JSON.parse(read("../dashboard.html").match(/^const data=(.*);$/m)![1]!);
const files = ["calibration-dev-v1", "calibration-dev", "calibration-holdout", "repeat"];
const reports = files.map((name) => JSON.parse(read(`../judge/results/${name}.json`)));

test("the dashboard log is equal to the stored judge results", () => {
  const rows = reports.flatMap((report, run) =>
    report.results.flatMap((item: any) =>
      ["general", "handoff"].map((prompt) => {
        const { verdict, reason, usage } = item[prompt];
        return [run, item.id, prompt, item.expected, verdict, usage.prompt_tokens, usage.completion_tokens, reason];
      }),
    ),
  );
  expect(data.log).toEqual(rows);
  expect(data.runs.map((run: any) => run.file)).toEqual(files);
});

test("the stored judge results belong to the current prompts and cases", () => {
  const sha = (text: string) => createHash("sha256").update(text).digest("hex");
  const cases = (split: string) => sha(JSON.stringify(JSON.parse(read(`../judge/cases/${split}.json`))));
  const [, dev, holdout, repeat] = reports.map((report) => report.hashes);
  const prompts = { general: sha(rubric), handoff: sha(read("../judge/prompt.md")) };

  expect(dev).toEqual({ ...prompts, dataset: cases("dev") });
  expect(holdout).toEqual({ ...prompts, dataset: cases("holdout") });
  expect(repeat).toEqual(holdout);
});
