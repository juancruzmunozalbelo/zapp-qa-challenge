import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const cases: any[] = JSON.parse(readFileSync(new URL("../fixtures/dataset.json", import.meta.url), "utf8"));

test("the written specification has the same cases as the dataset", () => {
  const text = readFileSync(new URL("../docs/especificaciones.md", import.meta.url), "utf8");
  const rows = text.split("\n").filter((line) => /^\| [A-Z]{3}-\d\d/.test(line));
  expect(rows).toHaveLength(cases.length);
  for (const [i, { id, messages, expect: expected }] of cases.entries()) {
    const row = rows.find((line) => line.startsWith(`| ${id}`))!.replaceAll("&lt;", "<");
    for (const part of [...messages, expected.reply]) expect(row, `${id} ${i}`).toContain(part);
  }
});
