import * as THREE from "three";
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

export function mat(
  color: number,
  opts: { basic?: boolean; opacity?: number; transparent?: boolean; flat?: boolean; side?: THREE.Side } = {}
) {
  const key = `${color}-${opts.basic ? 1 : 0}-${opts.opacity ?? 1}-${opts.flat ? 1 : 0}-${opts.side ?? 0}`;
  const cached = materialCache.get(key);
  if (cached) return cached;
  let material: THREE.Material;
  if (opts.basic) {
    material = new THREE.MeshBasicMaterial({
      color,
      transparent: (opts.opacity ?? 1) < 1 || !!opts.transparent,
      opacity: opts.opacity ?? 1,
      depthWrite: (opts.opacity ?? 1) >= 1,
      side: opts.side ?? THREE.FrontSide
    });
  } else {
    material = new THREE.MeshLambertMaterial({
      color,
      transparent: (opts.opacity ?? 1) < 1 || !!opts.transparent,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide
    });
  }
  materialCache.set(key, material);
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
  materialCache.set(key, material);
  return material;
}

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
    const orthographic = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 100);
    orthographic.position.set(0, y, 10);
    orthographic.lookAt(0, y, 0);
    camera = orthographic;
  } else {
    const perspective = new THREE.PerspectiveCamera(opts.fov ?? 30, 1.6, 0.1, 120);
    perspective.position.set(...(opts.pos ?? [0, 3.6, 9.4]));
    perspective.lookAt(new THREE.Vector3(...(opts.look ?? [0, 0.5, 0])));
    camera = perspective;
  }

  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9c9d2, 1.6);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-4, 7, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55);
  fill.position.set(5, 3, -4);
  scene.add(fill);
  return { scene, camera };
}

export function ground(scene: THREE.Scene, opts: { y?: number; color?: number; size?: number } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(opts.size ?? 60, opts.size ?? 60),
    mat(opts.color ?? C.surface, { basic: true })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = opts.y ?? 0;
  scene.add(mesh);
  return mesh;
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
  opts: { basic?: boolean; opacity?: number; basicFlat?: boolean } = {}
) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, { basic: opts.basic, opacity: opts.opacity }));
}

export function bar(len: number, thick: number, color: number, depth = thick) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, thick, depth), mat(color, { basic: true }));
  return mesh;
}

export function sphere(r: number, color: number, opts: { basic?: boolean; opacity?: number; seg?: number } = {}) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(r, opts.seg ?? 20, opts.seg ?? 16),
    mat(color, { basic: opts.basic, opacity: opts.opacity })
  );
}

export function disc(r: number, color: number, opacity = 1) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 48), mat(color, { basic: true, opacity }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function ring(r: number, color: number, opacity = 1) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.86, r, 56),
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
    const arr = new Float32Array(count * 3);
    lineObj.geometry.setAttribute("position", new THREE.BufferAttribute(arr, 3));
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

const constructionHelper = {
  make() {
    return new THREE.Object3D();
  }
};
export { constructionHelper };

export function createDemo(
  scene: THREE.Scene,
  camera: THREE.Camera,
  update: (t: number, dt: number) => void
): Demo {
  return {
    scene,
    camera,
    update,
    dispose() {
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const materials = (mesh as unknown as { material?: THREE.Material | THREE.Material[] }).material;
        if (Array.isArray(materials)) {
          for (const material of materials) {
            if ((material as THREE.MeshBasicMaterial).map) {
              (material as THREE.MeshBasicMaterial).map?.dispose();
            }
            material.dispose();
          }
        } else if (materials) {
          if ((materials as THREE.MeshBasicMaterial).map) {
            (materials as THREE.MeshBasicMaterial).map?.dispose();
          }
          materials.dispose();
        }
      });
    }
  };
}
