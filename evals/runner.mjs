import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractText, extractXml } from "../dist/parsers.js";

const here = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(join(here, "fixtures")).filter((f) => f.endsWith(".json")).sort();
let failures = 0;
let checked = 0;

for (const file of files) {
  const fixture = JSON.parse(readFileSync(join(here, "fixtures", file), "utf8"));
  const result = fixture.kind === "xml" ? extractXml(fixture.input) : extractText(fixture.input);
  const byKey = Object.fromEntries((result?.fields ?? []).map((f) => [f.key, f]));
  const problems = [];
  for (const [key, expected] of Object.entries(fixture.expected)) {
    checked += 1;
    if (byKey[key]?.value !== expected) {
      problems.push(`${key}: esperado "${expected}", veio "${byKey[key]?.value ?? "(ausente)"}"`);
    }
  }
  if (result?.needsReview !== fixture.needsReview) {
    problems.push(`needsReview: esperado ${fixture.needsReview}, veio ${result?.needsReview}`);
  }
  for (const key of fixture.reviewFields ?? []) {
    checked += 1;
    if (!byKey[key] || byKey[key].confidence >= 0.85) {
      problems.push(`${key} deveria estar em revisão (confiança ${byKey[key]?.confidence ?? "ausente"})`);
    }
  }
  if (problems.length > 0) {
    failures += 1;
    process.stdout.write(`FALHOU ${fixture.name}\n  ${problems.join("\n  ")}\n`);
  } else {
    process.stdout.write(`ok ${fixture.name} (${Object.keys(fixture.expected).length} campos ouro)\n`);
  }
}
process.stdout.write(`\nEvals: ${files.length - failures}/${files.length} casos, ${checked} conferências\n`);
process.exit(failures === 0 ? 0 : 1);
