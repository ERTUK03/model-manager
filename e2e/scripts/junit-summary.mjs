// Tworzy zwięzłe podsumowanie wyników testów (Markdown) z pliku JUnit XML.
// W CI trafia do karty Summary przebiegu: node scripts/junit-summary.mjs >> "$GITHUB_STEP_SUMMARY"
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.resolve(here, "../test-results/junit.xml");

if (!fs.existsSync(file)) {
  console.log("### Testy API i E2E\n\nBrak pliku z wynikami (testy nie zostały uruchomione albo zakończyły się wcześniej).");
  process.exit(0);
}

const xml = fs.readFileSync(file, "utf8");
const decode = (text) =>
  text.replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

const cases = [...xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)].map((match) => {
  const attributes = match[1];
  const body = match[2] ?? "";
  const attribute = (name) => decode(attributes.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "");
  return {
    name: attribute("name"),
    suite: attribute("classname"),
    seconds: Number(attribute("time")) || 0,
    failed: /<failure\b/.test(body),
    skipped: /<skipped\b/.test(body),
  };
});

const failed = cases.filter((c) => c.failed);
const skipped = cases.filter((c) => c.skipped);
const passed = cases.length - failed.length - skipped.length;
const seconds = cases.reduce((sum, c) => sum + c.seconds, 0).toFixed(1);

const lines = [
  "### Testy API i E2E (Playwright)",
  "",
  `${failed.length === 0 ? "Wszystkie testy zakończone powodzeniem." : `**Nieudane testy: ${failed.length}**`}`,
  "",
  "| Wynik | Liczba |",
  "|---|---|",
  `| Zaliczone | ${passed} |`,
  `| Nieudane | ${failed.length} |`,
  `| Pominięte | ${skipped.length} |`,
  `| Czas wykonania testów | ${seconds} s |`,
];
if (failed.length > 0) {
  lines.push("", "**Nieudane testy:**", "", ...failed.map((c) => `- ${c.suite}: ${c.name}`));
  lines.push("", "Szczegóły (zrzuty ekranu, nagrania, ślady): artefakty `playwright-report` i `playwright-wyniki-testow` w dolnej części strony przebiegu.");
}
console.log(lines.join("\n"));
