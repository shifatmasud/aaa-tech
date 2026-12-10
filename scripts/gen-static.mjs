import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const SITE = "https://aaa-tech.vercel.app";
const concepts = JSON.parse(readFileSync(resolve(root, "src/data/concepts.json"), "utf8"));

const publicDir = resolve(root, "public");
mkdirSync(publicDir, { recursive: true });

const withUrl = concepts.map((concept) => ({
  id: concept.id,
  title: concept.title,
  subtitle: concept.subtitle,
  category: concept.category,
  definition: concept.definition,
  prompt: concept.prompt,
  url: `${SITE}/?card=${concept.id}`,
  ...(concept.source ? { source: concept.source } : {})
}));

writeFileSync(resolve(publicDir, "data.json"), JSON.stringify(withUrl, null, 2) + "\n");

const groups = [];
for (const concept of withUrl) {
  let group = groups.find((item) => item.category === concept.category);
  if (!group) groups.push((group = { category: concept.category, items: [] }));
  group.items.push(concept);
}

const lines = [
  "# AAA Tech",
  "",
  `> ${withUrl.length} game development and 3D rendering techniques. Each one is a live Three.js scene inside a 16:10 card, with a one-line definition and a copyable AI prompt.`,
  "",
  `- Site: ${SITE}`,
  `- All ${withUrl.length} entries as JSON: ${SITE}/data.json`,
  `- Every card in static HTML: ${SITE}/ (each concept is an \`<article data-card-id="...">\`)`,
  "",
  "## URL parameters",
  "",
  "- `?category=` filters the grid. Values: `3D & rendering`, `Game feel`, `Physics & gameplay`, `Optimization & architecture` (URL-encoded, e.g. `?category=Game%20feel`).",
  "- `?q=` runs a text search across titles, definitions and prompts, e.g. `?q=shadow`.",
  "- `?card=` opens one concept in the lightbox, e.g. `?card=raycasting`. Use the `url` field in `data.json`.",
  "",
  "## Concepts by category",
  ""
];

for (const group of groups) {
  lines.push(`### ${group.category} (${group.items.length})`, "");
  for (const concept of group.items) {
    lines.push(`#### ${concept.title}`);
    lines.push("");
    lines.push(`${concept.subtitle}. ${concept.definition}`);
    lines.push("");
    lines.push(`Open: ${concept.url}`);
    lines.push("");
    lines.push("Prompt:");
    lines.push("");
    lines.push("```text");
    lines.push(concept.prompt);
    lines.push("```");
    lines.push("");
  }
}

lines.push("## Notes", "");
lines.push(
  "Every card's visual is a continuously looping, procedurally generated Three.js scene drawn by one shared WebGLRenderer with scissor rectangles; no images or video are used.",
  ""
);

writeFileSync(resolve(publicDir, "llms.txt"), lines.join("\n"));
console.log(`generated data.json (${withUrl.length} entries) and llms.txt`);

// Keep the human-facing copy honest: the card count comes from concepts.json, so
// a stale number in index.html / README.md fails the build instead of shipping.
const count = withUrl.length;
const staleCopy = [];
for (const file of ["index.html", "README.md"]) {
  const text = readFileSync(resolve(root, file), "utf8");
  const numbers = [...text.matchAll(/\b(\d{2,3})\s+(?:game\s+dev|game\s+development|concepts)/g)].map((m) => Number(m[1]));
  for (const n of numbers) if (n !== count) staleCopy.push(`${file} says ${n}`);
}
if (staleCopy.length) {
  console.error(`error: card count is ${count} but ${staleCopy.join(", ")}. Update the copy.`);
  process.exit(1);
}
