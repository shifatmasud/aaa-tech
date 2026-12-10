import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";

/**
 * Colorful Clutter-Free Toon Studio Toy Diorama Palette
 * Matched 1:1 to the tactile cel-shaded toy diorama art direction:
 * serene pale-sky backdrop, warm cream plinths, crisp ink outlines,
 * and joyful cobalt / coral / emerald / marigold / turquoise toy props.
 */
export const C = {
  bg: 0xd4e4ee,
  cream: 0xf2e8d5,
  surface: 0xe9dec8,
  surfaceDeep: 0xd5c7ad,
  stone: 0xe3d6bf,
  ink: 0x262c38,
  secondary: 0x5c6d80,
  tertiary: 0x8ea0b2,
  light: 0xb7cad8,
  shadowSky: 0x99b3c4,
  accent: 0xe6534b,
  coral: 0xe6534b,
  accentWarm: 0xf59256,
  accentSoft: 0xf9c6b8,
  cobalt: 0x3f78cb,
  cobaltLight: 0x76a8ec,
  teal: 0x3ec4bc,
  tealLight: 0x94ebe4,
  emerald: 0x4ca96e,
  mint: 0x7acc92,
  gold: 0xf5b83d,
  amber: 0xffe073,
  wood: 0x7b5241,
  lavender: 0x8b7ad6,
  white: 0xfbf7ef
} as const;

/** Crisp dark slate-ink contour outline (#262C38) */
export const OUTLINE_INK = 0x262c38;
export const ACCENT_RGB: [number, number, number] = [230 / 255, 83 / 255, 75 / 255];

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

const materialCache = new Map<string, THREE.Material>();

/**
 * Crisp 3-step studio toy cel-shading ramp sampled with NearestFilter:
 * clean shadow band (146), bright midtone (214), and sunlit highlight (255).
 */
const toonRamp = (() => {
  const data = new Uint8Array([146, 146, 146, 255, 214, 214, 214, 255, 255, 255, 255, 255]);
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
 * Materials. Solid 3D toy forms use crisp 3-step MeshToonMaterial (including
 * coral, cobalt, emerald, gold, and teal) so every prop has tactile cel bands.
 * Emissive beams, sparks, rings, and HUD planes pass `{ basic: true }`.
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
  const unlit = !!opts.basic;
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

/** Crisp studio toon lighting: gentle cool-white ambient + directional sun key from upper-left */
export function lightStage(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xf6fbff, 0xbfd0dc, 1.35));
  const key = new THREE.DirectionalLight(0xfffaf0, 2.05);
  key.position.set(-4.2, 7.2, 5.0);
  scene.add(key);
}

/** Shared studio: serene pale-sky backdrop and crisp toon lighting. */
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

/** The card's design aspect (16:10). Every scene is framed for this. */
export const CARD_ASPECT = 1.6;

/** Every solid prop rests at or above this world height (the slab's top face). */
export const FLOOR_Y = 0;

/** The design ortho window stored on the camera so resizes preserve it. */
export type CameraFrame = { halfW: number; halfH: number; w: number; h: number; aspect: number };

/**
 * Axonometric (orthographic) studio camera aimed at a point.
 * The design window is stored on `camera.userData.frame` so both resize hosts
 * preserve the aspect instead of stretching the frustum.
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
  camera.userData.frame = { halfW: w / 2, halfH: h / 2, w, h, aspect: w / h } satisfies CameraFrame;
  lightStage(scene);
  return { scene, camera };
}

/** Flat backdrop plane for grounding a scene. */
export function floor(scene: THREE.Scene, opts: { y?: number; color?: number; size?: number } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(opts.size ?? 80, opts.size ?? 80),
    mat(opts.color ?? C.cream, { basic: true })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = opts.y ?? -0.001;
  scene.add(mesh);
  return mesh;
}

/**
 * Graphic flat-edged cel contact shadow pulled slightly toward camera so it never z-fights.
 */
export function shadow(scene: THREE.Object3D, x = 0, z = 0, radius = 1, opacity = 1, skyCast = false) {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 44),
    new THREE.MeshBasicMaterial({
      color: skyCast ? C.shadowSky : 0xb5a68e,
      transparent: true,
      opacity: (skyCast ? 0.56 : 0.34) * opacity,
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
  mesh.userData.isShadow = true;
  scene.add(mesh);
  return mesh;
}

/**
 * Warm cream chamfered designer-toy plinth slab with crisp ink outline,
 * subtle inner carved terrace trim, and graphic flat sky-slate shadow underneath.
 * Objects sit at y = 0 on its top face.
 */
export function slab(
  scene: THREE.Object3D,
  opts: { w?: number; d?: number; r?: number; thickness?: number; y?: number; color?: number; shadow?: boolean } = {}
) {
  const w = opts.w ?? 5.2;
  const d = opts.d ?? 3.2;
  const thickness = opts.thickness ?? 0.34;
  const radius = Math.min(opts.r ?? 0.14, thickness / 2 - 0.01);
  const y = opts.y ?? 0;
  const baseColor = opts.color === C.white || opts.color === undefined ? C.cream : opts.color;
  const geometry = new RoundedBoxGeometry(w, thickness, d, 3, Math.max(0.03, radius));
  const mesh = new THREE.Mesh(geometry, mat(baseColor));
  mesh.position.y = y - thickness / 2;
  mesh.userData.isBase = true;
  mesh.userData.slab = { kind: "slab" as const, w, d, thickness, topY: y };
  scene.add(mesh);

  if (opts.shadow !== false) {
    const shadowMesh = shadow(scene, 0.26, 0.32, Math.max(w, d) * 0.53, 1, true);
    shadowMesh.position.y = y - thickness - 0.008;
    shadowMesh.scale.set(1, Math.max(0.56, (d / w) * 1.02), 1);
  }
  return mesh;
}

/**
 * Thick circular warm-cream studio diorama plinth with crisp ink outline,
 * subtle inner sculpted contour ring, and graphic flat sky-blue cast shadow.
 */
export function roundPlinth(
  scene: THREE.Object3D,
  opts: { r?: number; thickness?: number; y?: number; color?: number } = {}
) {
  const r = opts.r ?? 2.15;
  const thickness = opts.thickness ?? 0.38;
  const y = opts.y ?? 0;
  const baseColor = opts.color === C.white || opts.color === undefined ? C.cream : opts.color;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.015, thickness, 52),
    mat(baseColor)
  );
  mesh.position.y = y - thickness / 2;
  mesh.userData.isBase = true;
  mesh.userData.slab = { kind: "plinth" as const, r, thickness, topY: y };
  scene.add(mesh);

  // Graphic flat blue-slate cast shadow offset down-right
  const sh = shadow(scene, 0.28, 0.34, r * 1.03, 1.05, true);
  sh.position.y = y - thickness - 0.008;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Framing, floor contract and the lightweight toy-collision helpers    */
/* ------------------------------------------------------------------ */

let sceneLabel = "";
/** Labels the next card built, so dev warnings name the card. */
export function setSceneLabel(id: string) {
  sceneLabel = id;
}

/**
 * Fits the card frame to what the scene actually draws, so nothing is cut at
 * a frame edge. Measures the projected NDC bounds of every visible solid
 * (base shadow included) across the animation, then pulls `camera.zoom` back
 * until the largest extent sits at `margin` (0.92 = a 4 % safety gutter).
 * One traverse per sample, bounding boxes only: cheap and called once per card.
 */
export function fitFrame(
  scene: THREE.Scene,
  camera: THREE.Camera,
  update?: (t: number, dt: number) => void,
  margin = 0.92
) {
  const ortho = camera as THREE.OrthographicCamera;
  const persp = camera as THREE.PerspectiveCamera;
  if (persp.isPerspectiveCamera) {
    persp.aspect = CARD_ASPECT;
    persp.zoom = 1;
  } else if (ortho.isOrthographicCamera) {
    ortho.zoom = 1;
  } else {
    return;
  }
  (persp.isPerspectiveCamera ? persp : ortho).updateProjectionMatrix();

  const meshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    if (!mesh.geometry?.attributes?.position) return;
    meshes.push(mesh);
  });
  if (!meshes.length) return;

  const corner = new THREE.Vector3();
  const projected = new THREE.Vector3();
  let extent = 0;
  const camera2 = camera;

  const measure = () => {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    for (const mesh of meshes) {
      let chainVisible = true;
      let node: THREE.Object3D | null = mesh;
      while (node) {
        if (!node.visible) {
          chainVisible = false;
          break;
        }
        node = node.parent;
      }
      if (!chainVisible) continue;
      const position = mesh.geometry!.getAttribute("position") as THREE.BufferAttribute | undefined;
      if (!position) continue;
      // Real vertices, not bbox corners: a rotated cylinder's box corner is far
      // outside the drawn circle, which would shrink every card needlessly.
      const stride = Math.max(1, Math.floor(position.count / 700));
      for (let i = 0; i < position.count; i += stride) {
        corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        projected.copy(corner).project(camera2);
        const ax = Math.abs(projected.x);
        const ay = Math.abs(projected.y);
        if (ax > extent) extent = ax;
        if (ay > extent) extent = ay;
      }
    }
  };

  const SAMPLES = 9;
  for (let i = 0; i < SAMPLES; i += 1) {
    const t = (i / (SAMPLES - 1)) * 6;
    if (update) {
      try {
        update(t, 0);
      } catch {
        /* scenes whose animation needs a physics world that is not ready yet */
      }
    }
    measure();
  }
  if (update) {
    try {
      update(0, 0);
    } catch {
      /* ignore */
    }
  }

  if (!Number.isFinite(extent) || extent <= 0.0001) return;
  const zoom = clamp(margin / extent, 0.5, 1);
  if (persp.isPerspectiveCamera) persp.zoom = zoom;
  else ortho.zoom = zoom;
  (persp.isPerspectiveCamera ? persp : ortho).updateProjectionMatrix();
  camera.userData.fit = { extent, zoom };
}

/**
 * The floor contract: no visible solid may sit below the slab's top face.
 * Returns every offending mesh (world-space lowest vertex) so both the dev
 * guard and the audit can report the exact card.
 */
export type SlabViolation = { mesh: string; y: number };

export function checkSlab(scene: THREE.Scene, limit = -0.005): SlabViolation[] {
  const out: SlabViolation[] = [];
  const box = new THREE.Box3();
  let index = 0;
  scene.updateMatrixWorld(true);
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    index += 1;
    if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    if (mesh.userData.isBase || mesh.userData.isShadow) return;
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (!material || Array.isArray(material)) {
      if (!Array.isArray(material)) return;
    }
    if (Array.isArray(material) ? material.some((m) => m.type === "ShaderMaterial") : material?.type === "ShaderMaterial") return;
    // Glows, light shafts, sparks and other translucent effects are drawn
    // through the base on purpose; the floor contract is about solid props.
    const transparent = Array.isArray(material) ? material[0]?.transparent : material?.transparent;
    const opacity = Array.isArray(material) ? material[0]?.opacity ?? 1 : material?.opacity ?? 1;
    if (transparent && opacity < 0.95) return;
    const geo = mesh.geometry as THREE.BufferGeometry | undefined;
    if (!geo?.attributes?.position) return;
    if (geo.type === "CircleGeometry" || geo.type === "RingGeometry" || geo.type === "PlaneGeometry") return;
    let chainVisible = true;
    let node: THREE.Object3D | null = mesh;
    while (node) {
      if (!node.visible) {
        chainVisible = false;
        break;
      }
      node = node.parent;
    }
    if (!chainVisible) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
    if (box.min.y < limit) {
      out.push({ mesh: `${geo.type}#${index}`, y: Math.round(box.min.y * 1000) / 1000 });
    }
  });
  return out;
}

/**
 * Lightweight toy collision for transform-driven cards (no physics engine):
 * keeps an object's origin at or above the floor, given its radius.
 */
export function groundClamp(obj: THREE.Object3D, minY = FLOOR_Y, radius = 0) {
  const floor = minY + radius;
  if (obj.position.y < floor) obj.position.y = floor;
  return obj;
}

/**
 * Circle-vs-circle XZ push-out: moves `pos` out of every obstacle it overlaps,
 * a few relaxation passes so corners resolve. Mutates and returns `pos`.
 */
export function pushOutXZ(
  pos: { x: number; z: number },
  radius: number,
  obstacles: Array<{ x: number; z: number; r: number }>,
  passes = 3
) {
  for (let pass = 0; pass < passes; pass += 1) {
    let moved = false;
    for (const obstacle of obstacles) {
      const dx = pos.x - obstacle.x;
      const dz = pos.z - obstacle.z;
      const min = radius + obstacle.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.0001;
      const push = (min - d) / d;
      pos.x += dx * push;
      pos.z += dz * push;
      moved = true;
    }
    if (!moved) break;
  }
  return pos;
}

/** Translates an object so its lowest drawn vertex rests exactly on `y`. */
export function restOn(obj: THREE.Object3D, y = FLOOR_Y) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const material = mesh.material as THREE.Material | undefined;
    if (material && material.type === "ShaderMaterial") return; // ink hull, not the form
    const geo = mesh.geometry as THREE.BufferGeometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    part.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
    box.union(part);
  });
  if (Number.isFinite(box.min.y) && box.min.y !== 0) obj.position.y += y - box.min.y;
  return obj;
}

/** Crisp 4-point graphic cel-shaded star sparkle for crystals & laser impact */
export function sparkleStar(size = 0.14, color: number = C.white) {
  const s = new THREE.Shape();
  const inner = size * 0.26;
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? size : inner;
    const a = (i / 8) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(s),
    mat(color, { basic: true, side: THREE.DoubleSide })
  );
  mesh.userData.noOutline = true;
  return mesh;
}

/** Faceted cel-shaded turquoise crystal boulder with graphic white star sparkles */
export function crystal(radius = 0.72, color: number = C.teal) {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(radius, 1).toNonIndexed();
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mat(color));
  rock.scale.set(0.95, 1.08, 0.9);
  g.add(rock);

  // Bright aqua top facet highlight patch
  const glint = new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius * 0.42, 0),
    mat(C.tealLight, { basic: true, opacity: 0.72 })
  );
  glint.position.set(-radius * 0.2, radius * 0.34, radius * 0.46);
  glint.userData.noOutline = true;
  g.add(glint);

  // Two crisp 4-point white cel sparkles on the crystal face
  const sp1 = sparkleStar(radius * 0.24, C.white);
  sp1.position.set(-radius * 0.14, radius * 0.18, radius * 0.86);
  const sp2 = sparkleStar(radius * 0.15, C.white);
  sp2.position.set(radius * 0.34, -radius * 0.08, radius * 0.78);
  g.add(sp1, sp2);

  return { group: g, mesh: rock, sparkles: [sp1, sp2] };
}

/** Cute articulated colorful toy hero pawn (origin at feet y = 0) */
export function pawn(opts: {
  bodyColor?: number;
  headColor?: number;
  accent?: boolean;
  scale?: number;
  facing?: number;
} = {}) {
  const group = new THREE.Group();
  const s = opts.scale ?? 1;
  const bodyColor = opts.bodyColor ?? (opts.accent ? C.coral : C.cobalt);
  const headColor = opts.headColor ?? C.white;

  // Sleek minimalist capsule torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.19 * s, 0.32 * s, 6, 16),
    mat(bodyColor)
  );
  torso.position.y = 0.352 * s;
  group.add(torso);

  // Clean spherical head with minimal ink eyes
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.185 * s, 18, 14),
    mat(headColor)
  );
  head.position.y = 0.74 * s;
  group.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.026 * s, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, mat(C.ink, { basic: true }));
  leftEye.position.set(0.15 * s, 0.76 * s, 0.062 * s);
  const rightEye = new THREE.Mesh(eyeGeo, mat(C.ink, { basic: true }));
  rightEye.position.set(0.15 * s, 0.76 * s, -0.062 * s);
  group.add(leftEye, rightEye);

  if (opts.facing) group.rotation.y = opts.facing;
  return group;
}

/**
 * Cheerful marigold-yellow retro movie camera with twin white film reels
 * and crisp white tripod legs (pointing along +X), matched 1:1 to art direction!
 */
export function miniCamera(scale = 1) {
  const group = new THREE.Group();

  // Clean chunky marigold camera body resting directly on surface
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.42 * scale, 0.28 * scale, 0.28 * scale, 3, 0.055 * scale),
    mat(C.gold)
  );
  body.position.y = 0.16 * scale;
  group.add(body);

  // Twin white retro film reels on top
  const reelGeo = new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 0.06 * scale, 18);
  reelGeo.rotateX(Math.PI / 2);
  const reelA = new THREE.Mesh(reelGeo, mat(C.white));
  reelA.position.set(-0.1 * scale, 0.37 * scale, 0);
  const reelB = new THREE.Mesh(reelGeo, mat(C.white));
  reelB.position.set(0.1 * scale, 0.37 * scale, 0);
  group.add(reelA, reelB);

  // Front lens hood + aqua glass jewel
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08 * scale, 0.105 * scale, 0.15 * scale, 16),
    mat(C.gold)
  );
  lens.rotation.z = -Math.PI / 2;
  lens.position.set(0.26 * scale, 0.16 * scale, 0);
  group.add(lens);

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.052 * scale, 10, 10),
    mat(C.tealLight, { basic: true })
  );
  glass.position.set(0.33 * scale, 0.16 * scale, 0);
  group.add(glass);

  return group;
}

/** Stylized tiered sage-emerald & mint toy pine tree with warm cocoa trunk (origin y = 0) */
export function miniTree(scale = 1, tierCount = 3, segs = 12, color: number = C.emerald) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * scale, 0.08 * scale, 0.28 * scale, Math.max(5, Math.min(segs, 10))),
    mat(C.wood)
  );
  trunk.position.y = 0.14 * scale;
  group.add(trunk);

  const baseColor = color === C.white ? C.emerald : color;
  for (let i = 0; i < tierCount; i += 1) {
    const frac = i / Math.max(1, tierCount);
    const r = (0.38 - frac * 0.12) * scale;
    const h = (0.46 - frac * 0.06) * scale;
    const tierCol = baseColor === C.emerald && i === tierCount - 1 && tierCount > 1 ? C.mint : baseColor;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, segs), mat(tierCol));
    cone.position.y = (0.42 + i * 0.25) * scale;
    group.add(cone);
  }
  return group;
}

/** Miniature goal flag post (origin at base y = 0) */
export function flagPost(height = 0.95, flagColor: number = C.coral) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, height, 8),
    mat(C.ink, { basic: true })
  );
  pole.position.y = height / 2;
  group.add(pole);

  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0);
  pennantShape.lineTo(0.44, -0.11);
  pennantShape.lineTo(0, -0.25);
  pennantShape.closePath();
  const flag = new THREE.Mesh(
    new THREE.ShapeGeometry(pennantShape),
    mat(flagColor, { basic: true, side: THREE.DoubleSide })
  );
  flag.position.set(0.01, height - 0.02, 0);
  group.add(flag);

  const knob = sphere(0.044, C.gold);
  knob.position.y = height + 0.02;
  group.add(knob);
  return group;
}

/** Miniature toy racecar (points along +X, origin at bottom of wheels y = 0) */
export function miniCar(bodyColor: number = C.coral, scale = 1) {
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
  "TorusKnotGeometry",
  "ExtrudeGeometry"
]);

const outlineBase = new THREE.ShaderMaterial({
  uniforms: { w: { value: 0.024 } },
  vertexShader:
    "uniform float w; void main(){ vec3 p = position + normal * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
  fragmentShader: "void main(){ gl_FragColor = vec4(0.149, 0.173, 0.220, 1.0); }",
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
 * Crisp uniform dark-ink inverted-hull outlines on every solid toon toy form.
 */
export function addInkOutlines(scene: THREE.Object3D, width = 0.023) {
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
  // Fit the 16:10 card frame to what the scene actually draws (all 55 cards).
  fitFrame(scene, camera, update);
  // Dev-only floor contract guard: a loud list instead of a bug report later.
  if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) {
    const violations = checkSlab(scene);
    if (violations.length) {
      console.warn(
        `[slab] ${sceneLabel || "card"}: ${violations.length} mesh(es) below y=0 — ` +
          violations.map((v) => `${v.mesh} y=${v.y}`).join(", ")
      );
    }
  }
  return {
    scene,
    camera,
    update,
    dispose() {
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
      });
    }
  };
}
