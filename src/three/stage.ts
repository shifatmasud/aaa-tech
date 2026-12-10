import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";

export const C = {
  bg: 0xf4f4f6,
  surface: 0xeaeaef,
  surfaceDeep: 0xd6d6df,
  stone: 0xe2e2ea,
  ink: 0x1e1a19,
  secondary: 0x525258,
  tertiary: 0x8a8a91,
  light: 0xcfcfd6,
  accent: 0xc83214,
  accentSoft: 0xf2b5a7,
  accentWarm: 0xe8735a,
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
 * cost-of-design toon ramp: three crisp steps (135 / 198 / 255) sampled with
 * NearestFilter, so shading lands as clean cel bands with high readability.
 */
const toonRamp = (() => {
  const data = new Uint8Array([140, 140, 140, 255, 204, 204, 204, 255, 255, 255, 255, 255]);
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

/** exact cost-of-design stage lighting: ambient + crisp key light */
export function lightStage(scene: THREE.Scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.25);
  key.position.set(-3.5, 6.5, 5.2);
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
 * Flat shadow from cost-of-design: an ink disc at 12% opacity, pulled toward
 * the camera in depth so it never fights the surface it sits on.
 */
export function shadow(scene: THREE.Object3D, x = 0, z = 0, radius = 1, opacity = 1) {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 40),
    new THREE.MeshBasicMaterial({
      color: OUTLINE_INK,
      transparent: true,
      opacity: 0.12 * opacity,
      depthWrite: false,
      toneMapped: false
    })
  );
  (mesh.material as THREE.MeshBasicMaterial).polygonOffset = true;
  (mesh.material as THREE.MeshBasicMaterial).polygonOffsetFactor = -1;
  (mesh.material as THREE.MeshBasicMaterial).polygonOffsetUnits = -4;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.005, z);
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

/**
 * Clean rounded studio slab built from a rounded box, exactly like the
 * cost-of-design plinth: crisp top, ink outline, flat shadow underneath.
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

/** Circular ceramic diorama plinth (Monument Valley / Dieter Rams studio toy feel) */
export function roundPlinth(
  scene: THREE.Object3D,
  opts: { r?: number; thickness?: number; y?: number; color?: number } = {}
) {
  const r = opts.r ?? 2.15;
  const thickness = opts.thickness ?? 0.28;
  const y = opts.y ?? 0;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.02, thickness, 48),
    mat(opts.color ?? C.white)
  );
  mesh.position.y = y - thickness / 2;
  scene.add(mesh);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.92, r * 0.95, 48),
    mat(C.surfaceDeep, { basic: true, opacity: 0.7 })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = y + 0.003;
  scene.add(rim);

  const sh = shadow(scene, 0.16, 0.22, r * 1.03, 1.05);
  sh.position.y = y - thickness - 0.006;
  return mesh;
}

/** Cute articulated miniature game hero pawn (origin at feet y = 0) */
export function pawn(opts: {
  bodyColor?: number;
  headColor?: number;
  accent?: boolean;
  scale?: number;
  facing?: number;
} = {}) {
  const group = new THREE.Group();
  const s = opts.scale ?? 1;
  const bodyColor = opts.bodyColor ?? (opts.accent ? C.accent : C.white);
  const headColor = opts.headColor ?? C.white;

  // Rounded capsule torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.19 * s, 0.32 * s, 6, 16),
    mat(bodyColor)
  );
  torso.position.y = 0.36 * s;
  group.add(torso);

  // Little feet base
  const feet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17 * s, 0.21 * s, 0.1 * s, 16),
    mat(C.stone)
  );
  feet.position.y = 0.05 * s;
  group.add(feet);

  // Expressive head with crisp ink visor eyes
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.19 * s, 18, 14),
    mat(headColor)
  );
  head.position.y = 0.8 * s;
  group.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.028 * s, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, mat(C.ink, { basic: true }));
  leftEye.position.set(0.15 * s, 0.82 * s, 0.065 * s);
  const rightEye = new THREE.Mesh(eyeGeo, mat(C.ink, { basic: true }));
  rightEye.position.set(0.15 * s, 0.82 * s, -0.065 * s);
  group.add(leftEye, rightEye);

  // Optional vermilion headband/scarf collar so white bodies never disappear
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.145 * s, 0.032 * s, 8, 20),
    mat(opts.accent ? C.ink : C.accent, { basic: true })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.62 * s;
  group.add(collar);

  if (opts.facing) group.rotation.y = opts.facing;
  return group;
}

/** Stylized miniature cel-shaded camera prop pointing along +X */
export function miniCamera(scale = 1) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.46 * scale, 0.32 * scale, 0.34 * scale, 3, 0.06 * scale),
    mat(C.ink)
  );
  body.position.y = 0.18 * scale;
  group.add(body);

  const top = new THREE.Mesh(
    new RoundedBoxGeometry(0.2 * scale, 0.09 * scale, 0.22 * scale, 2, 0.03 * scale),
    mat(C.secondary)
  );
  top.position.set(-0.04 * scale, 0.36 * scale, 0);
  group.add(top);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095 * scale, 0.12 * scale, 0.18 * scale, 16),
    mat(C.white)
  );
  lens.rotation.z = -Math.PI / 2;
  lens.position.set(0.28 * scale, 0.19 * scale, 0);
  group.add(lens);

  const rec = new THREE.Mesh(
    new THREE.SphereGeometry(0.042 * scale, 10, 10),
    mat(C.accent, { basic: true })
  );
  rec.position.set(0.37 * scale, 0.19 * scale, 0);
  group.add(rec);

  return group;
}

/** Stylized miniature pine tree (origin at trunk base y = 0) */
export function miniTree(scale = 1, tierCount = 2, segs = 12, color: number = C.white) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055 * scale, 0.075 * scale, 0.26 * scale, Math.max(5, Math.min(segs, 10))),
    mat(C.ink)
  );
  trunk.position.y = 0.13 * scale;
  group.add(trunk);

  for (let i = 0; i < tierCount; i += 1) {
    const frac = i / Math.max(1, tierCount);
    const r = (0.34 - frac * 0.11) * scale;
    const h = (0.48 - frac * 0.07) * scale;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, segs), mat(color));
    cone.position.y = (0.42 + i * 0.27) * scale;
    group.add(cone);
  }
  return group;
}

/** Miniature goal flag post (origin at base y = 0) */
export function flagPost(height = 0.95, flagColor: number = C.accent) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.024, height, 8),
    mat(C.ink, { basic: true })
  );
  pole.position.y = height / 2;
  group.add(pole);

  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0);
  pennantShape.lineTo(0.42, -0.11);
  pennantShape.lineTo(0, -0.24);
  pennantShape.closePath();
  const flag = new THREE.Mesh(
    new THREE.ShapeGeometry(pennantShape),
    mat(flagColor, { basic: true, side: THREE.DoubleSide })
  );
  flag.position.set(0.01, height - 0.02, 0);
  group.add(flag);

  const knob = sphere(0.036, C.ink);
  knob.position.y = height + 0.02;
  group.add(knob);
  return group;
}

/** Miniature toy racecar (points along +X, origin at bottom of wheels y = 0) */
export function miniCar(bodyColor: number = C.accent, scale = 1) {
  const group = new THREE.Group();
  const chassis = new THREE.Mesh(
    new RoundedBoxGeometry(0.68 * scale, 0.2 * scale, 0.36 * scale, 2, 0.05 * scale),
    mat(bodyColor)
  );
  chassis.position.y = 0.16 * scale;
  group.add(chassis);

  const cabin = new THREE.Mesh(
    new RoundedBoxGeometry(0.34 * scale, 0.18 * scale, 0.28 * scale, 2, 0.05 * scale),
    mat(C.white)
  );
  cabin.position.set(-0.04 * scale, 0.31 * scale, 0);
  group.add(cabin);

  const wheelGeo = new THREE.CylinderGeometry(0.085 * scale, 0.085 * scale, 0.07 * scale, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelPositions: [number, number][] = [
    [-0.2 * scale, 0.18 * scale],
    [0.2 * scale, 0.18 * scale],
    [-0.2 * scale, -0.18 * scale],
    [0.2 * scale, -0.18 * scale]
  ];
  for (const [wx, wz] of wheelPositions) {
    const wheel = new THREE.Mesh(wheelGeo, mat(C.ink, { basic: true }));
    wheel.position.set(wx, 0.085 * scale, wz);
    group.add(wheel);
  }
  return group;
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
export function addInkOutlines(scene: THREE.Object3D, width = 0.026) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    if (mesh.userData?.noOutline) return;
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
    hull.userData.noOutline = true;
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
    new THREE.RingGeometry(r * 0.88, r, 72),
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
