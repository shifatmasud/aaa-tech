import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";

export const C = {
  bg: 0xf4f4f6,
  surface: 0xeaeaef,
  surfaceDeep: 0xdedee5,
  ink: 0x0a0a0a,
  secondary: 0x525258,
  tertiary: 0x8a8a91,
  light: 0xcfcfd6,
  accent: 0xc83214,
  white: 0xffffff
} as const;

/** warm ink from Shifat's cost-of-design outline shader (#332B29) */
export const OUTLINE_INK = 0x332b29;
export const ACCENT_RGB: [number, number, number] = [200 / 255, 50 / 255, 20 / 255];

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const sat = (v: number) => clamp(v);
export const smooth = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - sat(t), 3);
export const easeInCubic = (t: number) => Math.pow(sat(t), 3);
export const easeOutBack = (t: number) => {
  const x = sat(t);
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** stable pseudo random in [0,1) from an integer */
export function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** smooth 1D value noise, period p */
export function noise1(x: number, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash(i * 7.13 + seed * 31.7);
  const b = hash((i + 1) * 7.13 + seed * 31.7);
  return lerp(a, b, smooth(f));
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flatColour = (color: number) => color === C.accent;

const materialCache = new Map<string, THREE.Material>();

/**
 * cost-of-design toon ramp: three crisp steps (90 / 170 / 255) sampled with
 * NearestFilter, so shading lands as clean cel bands, never a muddy gradient.
 */
const toonRamp = (() => {
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  const texture = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
})();

/** flat unlit ink used for line work */
export const inkMaterial = new THREE.MeshBasicMaterial({ color: OUTLINE_INK, toneMapped: false });

/**
 * Materials. The accent #C83214 is a rule of its own: it is always unlit
 * (MeshBasicMaterial, toneMapped false) and can never be shaded by a light,
 * a normal, fog or tone mapping. Neutral forms are lit with the crisp toon
 * ramp from Shifat's cost-of-design scene.
 */
export function mat(
  color: number,
  opts: {
    basic?: boolean;
    opacity?: number;
    transparent?: boolean;
    flat?: boolean;
    side?: THREE.Side;
    own?: boolean;
  } = {}
) {
  const unlit = opts.basic || flatColour(color);
  const key = `${color}-${unlit ? 1 : 0}-${opts.opacity ?? 1}-${opts.side ?? 0}`;
  if (!opts.own) {
    const cached = materialCache.get(key);
    if (cached) return cached;
  }
  let material: THREE.Material;
  if (unlit) {
    material = new THREE.MeshBasicMaterial({
      color,
      transparent: (opts.opacity ?? 1) < 1 || !!opts.transparent,
      opacity: opts.opacity ?? 1,
      depthWrite: (opts.opacity ?? 1) >= 1,
      side: opts.side ?? THREE.FrontSide
    });
  } else {
    material = new THREE.MeshToonMaterial({
      color,
      gradientMap: toonRamp,
      transparent: (opts.opacity ?? 1) < 1 || !!opts.transparent,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide
    });
  }
  material.toneMapped = false;
  if (!opts.own) materialCache.set(key, material);
  return material;
}

export function lineMat(color: number, opacity = 1) {
  const key = `line-${color}-${opacity}`;
  const cached = materialCache.get(key);
  if (cached) return cached;
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity
  });
  material.toneMapped = false;
  materialCache.set(key, material);
  return material;
}

export function pointMat(color: number, size = 0.08, opacity = 1) {
  const key = `point-${color}-${size}-${opacity}`;
  const cached = materialCache.get(key);
  if (cached) return cached;
  const material = new THREE.PointsMaterial({
    color,
    size,
    transparent: opacity < 1,
    opacity,
    sizeAttenuation: true,
    depthWrite: false
  });
  material.toneMapped = false;
  materialCache.set(key, material);
  return material;
}

/** exact cost-of-design stage lighting: ambient 1.3 + one key at (-3, 6, 5) */
export function lightStage(scene: THREE.Scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 1.3));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 6, 5);
  scene.add(key);
}

/** Shared studio: flat paper sky and the cost-of-design lighting. */
export function studio(opts: {
  fov?: number;
  pos?: [number, number, number];
  look?: [number, number, number];
  bg?: number;
  lights?: boolean;
  ortho?: { w: number; h: number; y?: number };
} = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.bg ?? C.bg);
  let camera: THREE.Camera;
  if (opts.ortho) {
    const { w, h, y = 1.3 } = opts.ortho;
    const orthographic = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 200);
    orthographic.position.set(0, y, 40);
    orthographic.lookAt(0, y, 0);
    camera = orthographic;
  } else {
    const perspective = new THREE.PerspectiveCamera(opts.fov ?? 30, 1.6, 0.1, 160);
    perspective.position.set(...(opts.pos ?? [0, 3.6, 9.4]));
    perspective.lookAt(new THREE.Vector3(...(opts.look ?? [0, 0.5, 0])));
    camera = perspective;
  }
  if (opts.lights !== false) lightStage(scene);
  return { scene, camera };
}

/**
 * Axonometric (orthographic) studio camera aimed at a point. The frame is
 * exactly `w` x `h` world units, so compositions can keep a generous margin.
 */
export function axo(opts: {
  w?: number;
  h?: number;
  pos?: [number, number, number];
  look?: [number, number, number];
  near?: number;
  far?: number;
} = {}) {
  const w = opts.w ?? 6.4;
  const h = opts.h ?? 4;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  const camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, opts.near ?? 0.1, opts.far ?? 200);
  camera.position.set(...(opts.pos ?? [0, 4.2, 9]));
  camera.lookAt(new THREE.Vector3(...(opts.look ?? [0, 0.7, 0])));
  lightStage(scene);
  return { scene, camera };
}

/** Flat backdrop plane (slightly deeper than paper) for grounding a scene. */
export function floor(scene: THREE.Scene, opts: { y?: number; color?: number; size?: number } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(opts.size ?? 80, opts.size ?? 80),
    mat(opts.color ?? C.surface, { basic: true })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = opts.y ?? -0.001;
  scene.add(mesh);
  return mesh;
}

/**
 * Flat shadow from cost-of-design: an ink disc at 10% opacity, pulled toward
 * the camera in depth so it never fights the surface it sits on.
 */
export function shadow(scene: THREE.Object3D, x = 0, z = 0, radius = 1, opacity = 1) {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 40),
    new THREE.MeshBasicMaterial({
      color: OUTLINE_INK,
      transparent: true,
      opacity: 0.1 * opacity,
      depthWrite: false,
      toneMapped: false
    })
  );
  (mesh.material as THREE.MeshBasicMaterial).polygonOffset = true;
  (mesh.material as THREE.MeshBasicMaterial).polygonOffsetFactor = -1;
  (mesh.material as THREE.MeshBasicMaterial).polygonOffsetUnits = -4;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.004, z);
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

/**
 * Clean rounded studio slab built from a rounded box, exactly like the
 * cost-of-design plinth: white top, ink outline, flat shadow underneath.
 * Objects sit at y = 0 on its top face.
 */
export function slab(
  scene: THREE.Object3D,
  opts: { w?: number; d?: number; r?: number; thickness?: number; y?: number; color?: number; shadow?: boolean } = {}
) {
  const w = opts.w ?? 5.2;
  const d = opts.d ?? 3.2;
  const thickness = opts.thickness ?? 0.28;
  const radius = Math.min(opts.r ?? 0.12, thickness / 2 - 0.01);
  const y = opts.y ?? 0;
  const geometry = new RoundedBoxGeometry(w, thickness, d, 3, Math.max(0.02, radius));
  const mesh = new THREE.Mesh(geometry, mat(opts.color ?? C.white));
  mesh.position.y = y - thickness / 2;
  scene.add(mesh);

  if (opts.shadow !== false) {
    const shadowMesh = shadow(scene, 0.16, 0.26, Math.max(w, d) * 0.52, 1);
    shadowMesh.position.y = y - thickness - 0.006;
    shadowMesh.scale.set(1, Math.max(0.55, (d / w) * 1.02), 1);
    shadowMesh.rotation.z = 0;
  }
  return mesh;
}

const OUTLINE_GEOMETRIES = new Set([
  "BoxGeometry",
  "SphereGeometry",
  "ConeGeometry",
  "CylinderGeometry",
  "IcosahedronGeometry",
  "TorusGeometry",
  "DodecahedronGeometry",
  "RoundedBoxGeometry",
  "CapsuleGeometry",
  "TorusKnotGeometry"
]);

const outlineBase = new THREE.ShaderMaterial({
  uniforms: { w: { value: 0.03 } },
  vertexShader:
    "uniform float w; void main(){ vec3 p = position + normal * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
  fragmentShader: "void main(){ gl_FragColor = vec4(0.2, 0.169, 0.161, 1.0); }",
  side: THREE.BackSide
});

const outlineVariants = new Map<number, THREE.ShaderMaterial>();
function outlineFor(width: number) {
  const key = Math.round(width * 2000);
  let material = outlineVariants.get(key);
  if (!material) {
    material = outlineBase.clone();
    material.uniforms.w.value = width;
    outlineVariants.set(key, material);
  }
  return material;
}

/**
 * Inverted-hull ink outlines on every solid lit or accent form, using the
 * vertex-offset outline shader from cost-of-design. Lines, points and
 * instanced meshes are left alone.
 */
export function addInkOutlines(scene: THREE.Object3D, width = 0.028) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    meshes.push(mesh);
  });

  for (const mesh of meshes) {
    const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
    if (!geometry) continue;
    const material = mesh.material as THREE.Material | THREE.Material[];
    if (Array.isArray(material) || !material) continue;
    const isToon = (material as THREE.MeshToonMaterial).isMeshToonMaterial === true;
    const isAccent =
      material.type === "MeshBasicMaterial" && (material as THREE.MeshBasicMaterial).color.getHex() === C.accent;
    if (!isToon && !isAccent) continue;
    if (material.transparent && material.opacity < 0.9) continue;
    if (!OUTLINE_GEOMETRIES.has(geometry.type)) continue;

    const scale = mesh.scale;
    const maxScale = Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z), 0.001);
    const hull = new THREE.Mesh(geometry, outlineFor((isAccent ? width * 0.85 : width) / maxScale));
    hull.renderOrder = -1;
    hull.raycast = () => {};
    mesh.add(hull);
  }
}

export function grid(
  scene: THREE.Scene,
  opts: { size?: number; divisions?: number; y?: number; color?: number; opacity?: number } = {}
) {
  const size = opts.size ?? 12;
  const divisions = opts.divisions ?? 12;
  const points: THREE.Vector3[] = [];
  const step = size / divisions;
  for (let i = 0; i <= divisions; i += 1) {
    const p = -size / 2 + i * step;
    points.push(new THREE.Vector3(p, 0, -size / 2), new THREE.Vector3(p, 0, size / 2));
    points.push(new THREE.Vector3(-size / 2, 0, p), new THREE.Vector3(size / 2, 0, p));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const lines = new THREE.LineSegments(geo, lineMat(opts.color ?? C.light, opts.opacity ?? 0.55));
  lines.position.y = opts.y ?? 0.002;
  scene.add(lines);
  return lines;
}

export function box(
  w: number,
  h: number,
  d: number,
  color: number,
  opts: { basic?: boolean; opacity?: number } = {}
) {
  const radius = Math.max(0.02, Math.min(w, h, d) * 0.16);
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), mat(color, { basic: opts.basic, opacity: opts.opacity }));
}

export function bar(len: number, thick: number, color: number, depth = thick) {
  return new THREE.Mesh(new THREE.BoxGeometry(len, thick, depth), mat(color, { basic: true }));
}

export function sphere(r: number, color: number, opts: { basic?: boolean; opacity?: number; seg?: number } = {}) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(r, opts.seg ?? 28, opts.seg ?? 20),
    mat(color, { basic: opts.basic, opacity: opts.opacity })
  );
}

export function disc(r: number, color: number, opacity = 1) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 56), mat(color, { basic: true }));
  if (opacity < 1) {
    (mesh.material as THREE.MeshBasicMaterial).transparent = true;
    (mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
    (mesh.material as THREE.MeshBasicMaterial).depthWrite = false;
  }
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function ring(r: number, color: number, opacity = 1) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.9, r, 72),
    mat(color, { basic: true, opacity, side: THREE.DoubleSide })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function wireBox(w: number, h: number, d: number, color: number, opacity = 1) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat(color, opacity));
  geo.dispose();
  return edges;
}

export function polyline(points: THREE.Vector3[], color: number, opacity = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  return new THREE.Line(geo, lineMat(color, opacity));
}

export function line(points: Array<[number, number, number]>, color: number, opacity = 1) {
  return polyline(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), color, opacity);
}

export function setLine(lineObj: THREE.Line, points: Array<[number, number, number]>) {
  const attr = lineObj.geometry.getAttribute("position") as THREE.BufferAttribute;
  const count = Math.max(points.length, attr.count);
  if (attr.count !== count) {
    lineObj.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  }
  const position = lineObj.geometry.getAttribute("position") as THREE.BufferAttribute;
  points.forEach((p, i) => position.setXYZ(i, p[0], p[1], p[2]));
  for (let i = points.length; i < count; i += 1) position.setXYZ(i, 0, -999, 0);
  position.needsUpdate = true;
  lineObj.geometry.computeBoundingSphere();
}

export function dotRadius(mesh: THREE.Mesh, r: number) {
  mesh.scale.setScalar(r);
}

export function createDemo(
  scene: THREE.Scene,
  camera: THREE.Camera,
  update: (t: number, dt: number) => void
): Demo {
  addInkOutlines(scene);
  return {
    scene,
    camera,
    update,
    dispose() {
      // Geometries are per-demo. Materials and outline materials are cached and
      // shared between cards, so they are left alone.
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
      });
    }
  };
}
