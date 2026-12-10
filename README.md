# AAA Tech

A visual reference of 42 game development and 3D rendering techniques. Every card is a continuously looping, procedurally generated Three.js scene inside a 16:10 slot — no images, no video — with a one-line definition and a copyable AI prompt.

- Live: https://aaa-tech.vercel.app
- Data: https://aaa-tech.vercel.app/data.json
- Agents: https://aaa-tech.vercel.app/llms.txt

## Stack

React 18, TypeScript, Vite, Three.js, Framer Motion, Phosphor Icons. No CSS framework: the layout uses the CSS variables in `src/styles.css`.

## Rendering model

One `WebGLRenderer` covers the viewport. Each card registers its own scene and camera with `src/three/host.ts`, and the single animation loop paints every visible slot with `setScissor` / `setViewport`, gated by `IntersectionObserver`, so the page never exceeds one WebGL context. The lightbox mounts one additional short-lived renderer and disposes it on close.

Scenes are pure functions of time (`update(t, dt)`) in `src/three/scenes*.ts`, registered by concept id in `src/three/registry.ts`. A slot's scene is created lazily the first time it is visible.

## Static output

- `scripts/gen-static.mjs` writes `public/data.json` (all 42 concepts with `url`) and `public/llms.txt`.
- `scripts/prerender.mjs` renders the React tree to HTML and injects it into `dist/index.html`, so every concept exists as an `<article data-card-id="…">` before JavaScript runs. The client hydrates it.

## URL parameters

- `?category=` — `3D & rendering`, `Game feel`, `Physics & gameplay`, `Optimization & architecture`
- `?q=` — text search over titles, definitions and prompts
- `?card=` — open one concept in the lightbox

## Development

```bash
npm install
npm run dev
npm run build    # typecheck, build, generate data.json + llms.txt, prerender
npm run preview
```
