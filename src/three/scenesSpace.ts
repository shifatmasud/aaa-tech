import * as THREE from "three";
import type { Demo } from "./host";
import { C, axo, createDemo, lineMat, mat, slab, sphere } from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

function arrow(direction: THREE.Vector3, length: number, color: number, thickness = 0.022) {
  const group = new THREE.Group();
  const dir = direction.clone().normalize();
  const shaftLength = Math.max(0.001, length - 0.16);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(thickness, thickness, shaftLength, 10), mat(color, { basic: true }));
  shaft.position.y = shaftLength / 2;
  group.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(thickness * 3.2, 0.16, 12), mat(color, { basic: true }));
  head.position.y = shaftLength + 0.08;
  group.add(head);
  group.quaternion.setFromUnitVectors(UP, dir);
  return group;
}

/* ------------------------------------------------------------------ */
/* Local vs world space                                                */
/* ------------------------------------------------------------------ */
function localWorldSpace(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 3.1, 8.4], look: [0, 0.9, 0] });

  slab(scene, { w: 4.9, d: 3.0, r: 0.45 });

  scene.add(arrow(new THREE.Vector3(1, 0, 0), 1.9, C.ink, 0.028));
  scene.add(arrow(new THREE.Vector3(0, 1, 0), 1.7, C.secondary, 0.028));
  scene.add(arrow(new THREE.Vector3(0, 0, 1), 1.9, C.accent, 0.028));

  const object = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), mat(C.white));
  body.position.y = 0.35;
  object.add(body);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 0.7, 0.7)),
    lineMat(C.ink, 0.3)
  );
  edges.position.y = 0.35;
  object.add(edges);
  object.add(arrow(new THREE.Vector3(1, 0, 0), 0.8, C.ink, 0.018));
  object.add(arrow(new THREE.Vector3(0, 1, 0), 0.8, C.secondary, 0.018));
  object.add(arrow(new THREE.Vector3(0, 0, 1), 0.8, C.accent, 0.018));
  scene.add(object);

  const update = (t: number) => {
    const angle = t * 0.4;
    const x = Math.cos(angle) * 1.45;
    const z = Math.sin(angle) * 1.05;
    object.position.set(x, 0.2 + Math.sin(t * 0.7) * 0.06, z);
    object.rotation.y = t * 0.9;
    object.rotation.x = Math.sin(t * 0.55) * 0.12;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* View, clip & NDC space                                              */
/* ------------------------------------------------------------------ */
function viewClipSpace(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.6, 2.8, 8.6], look: [0, 1.05, 0] });

  const apex = new THREE.Vector3(-2.6, 1.05, 0.9);
  const farX = -0.35;
  const tl = new THREE.Vector3(farX, 2.15, -0.35);
  const tr = new THREE.Vector3(farX, 2.15, 2.15);
  const bl = new THREE.Vector3(farX, 0.05, -0.35);
  const br = new THREE.Vector3(farX, 0.05, 2.15);
  const frustum = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      apex,
      tl,
      apex,
      tr,
      apex,
      bl,
      apex,
      br,
      tl,
      tr,
      tr,
      br,
      br,
      bl,
      bl,
      tl
    ]),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.75, toneMapped: false })
  );
  scene.add(frustum);
  const apexDot = sphere(0.07, C.accent);
  apexDot.position.copy(apex);
  scene.add(apexDot);

  const cubeCenter = new THREE.Vector3(1.65, 1.1, 0.9);
  const cubeSize = 1.7;
  const cube = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.85, toneMapped: false })
  );
  cube.position.copy(cubeCenter);
  scene.add(cube);

  const travelling = sphere(0.1, C.accent);
  const projected = sphere(0.08, C.ink);
  scene.add(travelling, projected);

  const update = (t: number) => {
    const p = (Math.sin(t * 0.45) + 1) / 2;
    const y = THREE.MathUtils.lerp(0.4, 1.75, 0.5 + Math.sin(t * 0.6) * 0.3);
    const z = THREE.MathUtils.lerp(0.1, 1.7, 0.5 + Math.cos(t * 0.4) * 0.3);
    travelling.position.set(THREE.MathUtils.lerp(apex.x, farX, p), THREE.MathUtils.lerp(apex.y, y, p), THREE.MathUtils.lerp(apex.z, z, p));

    const ndcY = (y - 1.1) / 1.05;
    const ndcZ = (z - 0.9) / 1.05;
    projected.position.set(
      cubeCenter.x + cubeSize / 2 + 0.02,
      cubeCenter.y + ndcY * (cubeSize / 2 - 0.08),
      cubeCenter.z + ndcZ * (cubeSize / 2 - 0.08)
    );

    cube.rotation.y = Math.sin(t * 0.16) * 0.06;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* Screen & viewport space                                             */
/* ------------------------------------------------------------------ */
function screenSpace(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 2.9, 8.4], look: [0, 1.35, 0] });

  const cubeGroup = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), mat(C.white));
  cubeGroup.add(cube);
  const cubeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.05, 1.05, 1.05)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.65, toneMapped: false })
  );
  cubeGroup.add(cubeEdges);
  cubeGroup.position.set(-2.3, 1.55, 0.6);
  scene.add(cubeGroup);

  const planeW = 3.5;
  const planeH = 2.2;
  const cols = 14;
  const rows = 9;
  const px = planeW / cols;
  const py = planeH / rows;

  const planePos = new THREE.Vector3(1.55, 1.35, 0.1);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), mat(C.white, { basic: true }));
  plane.position.copy(planePos);
  plane.rotation.y = -0.14;
  scene.add(plane);

  const pixels = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(px * 0.82, py * 0.82),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    cols * rows
  );
  pixels.position.copy(planePos);
  pixels.position.z += 0.01;
  pixels.rotation.copy(plane.rotation);
  scene.add(pixels);

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(planeW, planeH)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.35, toneMapped: false })
  );
  frame.position.copy(pixels.position);
  frame.rotation.copy(plane.rotation);
  frame.position.z += 0.004;
  scene.add(frame);

  const dummy = new THREE.Object3D();
  const base = new THREE.Color(C.surface);
  const accent = new THREE.Color(C.accent);

  const update = (t: number) => {
    cube.rotation.set(t * 0.45, t * 0.65, t * 0.15);
    cubeEdges.rotation.copy(cube.rotation);

    const vertices: { x: number; y: number }[] = [];
    for (const sx of [-0.52, 0.52]) {
      for (const sy of [-0.52, 0.52]) {
        for (const sz of [-0.52, 0.52]) {
          const v = new THREE.Vector3(sx, sy, sz).applyEuler(cube.rotation);
          vertices.push({ x: v.x * 1.55, y: v.y * 1.0 });
        }
      }
    }
    const hull = convexHull(vertices);

    let index = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const localX = -planeW / 2 + (c + 0.5) * px;
        const localY = -planeH / 2 + (r + 0.5) * py;
        const inside = pointInPolygon(localX, localY, hull);
        dummy.position.set(localX, localY, 0);
        dummy.updateMatrix();
        pixels.setMatrixAt(index, dummy.matrix);
        pixels.setColorAt(index, inside ? accent : base);
        index += 1;
      }
    }
    pixels.instanceMatrix.needsUpdate = true;
    if (pixels.instanceColor) pixels.instanceColor.needsUpdate = true;

    cubeGroup.position.y = 1.55 + Math.sin(t * 0.8) * 0.03;
  };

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

function convexHull(points: { x: number; y: number }[]) {
  const sorted = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: { x: number; y: number }[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: { x: number; y: number }[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function pointInPolygon(x: number, y: number, polygon: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/* ------------------------------------------------------------------ */
/* Tangent space (TBN)                                                 */
/* ------------------------------------------------------------------ */
function tangentSpace(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 3.4, 7.2], look: [0, 0.85, 0] });

  const R = 1.15;
  const r = 0.4;
  const torusGeo = new THREE.TorusGeometry(R, r, 24, 64);
  const torus = new THREE.Mesh(torusGeo, mat(C.white));
  torus.rotation.x = -Math.PI / 2;
  torus.position.y = 0.7;
  scene.add(torus);

  const triad = new THREE.Group();
  triad.add(arrow(new THREE.Vector3(1, 0, 0), 1.65, C.ink, 0.026));
  triad.add(arrow(new THREE.Vector3(0, 0, 1), 1.65, C.secondary, 0.026));
  triad.add(arrow(new THREE.Vector3(0, 1, 0), 1.65, C.accent, 0.026));
  scene.add(triad);

  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 1.0),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
  );
  scene.add(patch);
  const patchEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.0, 1.0)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.75, toneMapped: false })
  );
  scene.add(patchEdge);

  const tArrow = triad.children[0] as THREE.Group;
  const bArrow = triad.children[1] as THREE.Group;
  const nArrow = triad.children[2] as THREE.Group;

  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();

  const update = (t: number) => {
    const u = t * 0.4;
    const v = 1.2 + Math.sin(t * 0.32) * 0.7;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);

    const world = new THREE.Vector3((R + r * cosV) * cosU, r * sinV, (R + r * cosV) * sinU);
    world.applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    world.y += torus.position.y;

    normal.set(cosV * cosU, sinV, cosV * sinU).normalize();
    tangent.set(-sinU, 0, cosU).normalize();
    bitangent.copy(normal).cross(tangent).normalize();

    triad.position.copy(world);
    tArrow.quaternion.setFromUnitVectors(UP, tangent);
    bArrow.quaternion.setFromUnitVectors(UP, bitangent);
    nArrow.quaternion.setFromUnitVectors(UP, normal);

    const basis = new THREE.Matrix4().makeBasis(tangent, bitangent, normal);
    patch.position.copy(world).addScaledVector(normal, 0.02);
    patch.quaternion.setFromRotationMatrix(basis);
    patchEdge.position.copy(patch.position);
    patchEdge.quaternion.copy(patch.quaternion);

    torus.rotation.z = Math.sin(t * 0.14) * 0.06;
  };

  return createDemo(scene, camera, update);
}

export const scenesSpace: Record<string, () => Demo> = {
  "local-world-space": localWorldSpace,
  "view-clip-ndc-space": viewClipSpace,
  "screen-viewport-space": screenSpace,
  "tangent-space-tbn": tangentSpace
};
