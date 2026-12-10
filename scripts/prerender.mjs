// Pre-renders the page into dist/index.html so the HTML itself carries the full
// semantic structure (article[data-card-id] for all 35 concepts) for crawlers
// and AI agents that do not run JavaScript. The client hydrates it in place.
import { build } from "vite";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const ssrDir = join(root, ".ssr");

await build({
  root,
  logLevel: "warn",
  build: {
    ssr: join(root, "src", "entry-server.tsx"),
    outDir: ssrDir,
    emptyOutDir: true,
    minify: false,
    rollupOptions: { output: { entryFileNames: "entry-server.js" } }
  }
});

const { render } = await import(pathToFileURL(join(ssrDir, "entry-server.js")).href);
const markup = render();

const indexPath = join(root, "dist", "index.html");
const html = readFileSync(indexPath, "utf8");
const marker = '<div id="root"></div>';
if (!html.includes(marker)) {
  throw new Error("prerender: root mount point not found in dist/index.html");
}
writeFileSync(indexPath, html.replace(marker, `<div id="root">${markup}</div>`));
rmSync(ssrDir, { recursive: true, force: true });

const expected = JSON.parse(readFileSync(join(root, "src/data/concepts.json"), "utf8")).length;
const cards = (markup.match(/data-card-id=/g) || []).length;
console.log(`[prerender] dist/index.html carries ${markup.length.toLocaleString()} characters, ${cards} card articles`);
if (cards !== expected) {
  throw new Error(`prerender: expected ${expected} cards, found ${cards}`);
}
