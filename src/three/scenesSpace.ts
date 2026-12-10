import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  OUTLINE_INK,
  axo,
  createDemo,
  lineMat,
  mat,
  miniCamera,
  miniCar,
  polyline,
  roundPlinth,
  shadow,
  slab,
  sphere,
  wireBox
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

function arrow(direction: THREE.Vector3, length: number, color: number, thickness = 0.024) {
  const group = new THREE.Group();
  const dir = direction.clone().normalize();
  const shaftLength = Math.max(0.001, length - 0.16);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(thickness, thickness, shaftLength, 10), mat(color, { basic: true }));
  shaft.userData.noOutline = true;
  shaft.position.y = shaftLength / 2;
  group.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(thickness * 3.1, 0.16, 12), mat(color, { basic: true }));
  head.userData.noOutline = true;
  head.position.y = shaftLength + 0.08;
  group.add(head);
  group.quaternion.setFromUnitVectors(UP, dir);
  return group;
}

/* ------------------------------------------------------------------ */
/* Local vs world space                                                */
/* ------------------------------------------------------------------ */
function localWorldSpace(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.4, 7.6], look: [0, 0.72, 0] });
  roundPlinth(scene, { r: 2.25 });

  // Fixed World Origin compass pedestal at center
  const originHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.1, 16), mat(C.ink));
  originHub.position.y = 0.05;
  scene.add(originHub);
  scene.add(arrow(new THREE.Vector3(1, 0, 0), 1.65, C.ink, 0.026));
  scene.add(arrow(new THREE.Vector3(0, 1, 0), 1.55, C.secondary, 0.026));
  scene.add(arrow(new THREE.Vector3(0, 0, 1), 1.65, C.accent, 0.026));

  // Circular road track on plinth
  const trackPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    trackPts.push(new THREE.Vector3(Math.cos(a) * 1.42, 0.015, Math.sin(a) * 1.12));
  }
  scene.add(polyline(trackPts, C.secondary, 0.5));

  // Moving toy car carrying its own rotating local coordinate axes!
  const localObj = new THREE.Group();
  const car = miniCar(C.accent, 1.08);
  localObj.add(car);
  const localAxes = new THREE.Group();
  localAxes.position.y = 0.36;
  localAxes.add(arrow(new THREE.Vector3(1, 0, 0), 0.78, C.accent, 0.02));
  localAxes.add(arrow(new THREE.Vector3(0, 1, 0), 0.72, C.secondary, 0.02));
  localAxes.add(arrow(new THREE.Vector3(0, 0, 1), 0.78, C.ink, 0.02));
  localObj.add(localAxes);
  scene.add(localObj);

  const carShadow = shadow(scene, 0, 0, 0.42, 0.85);

  const update = (t: number) => {
    const angle = -0.35 + t * 0.55;
    const x = Math.cos(angle) * 1.42;
    const z = Math.sin(angle) * 1.12;
    const dx = -Math.sin(angle) * 1.42;
    const dz = Math.cos(angle) * 1.12;
    localObj.position.set(x, 0.02, z);
    localObj.rotation.y = Math.atan2(-dz, dx);
    carShadow.position.set(x, 0.008, z);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* View, clip & NDC space                                              */
/* ------------------------------------------------------------------ */
function viewClipSpace(): Demo {
  const { scene, camera } = axo({ w: 6.6, h: 4.1, pos: [1.4, 3.1, 8.0], look: [0.05, 0.85, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  // Left: miniature camera projecting a 3D frustum pyramid around a toy gem
  const apex = new THREE.Vector3(-2.15, 0.88, 0.08);
  const cam = miniCamera(0.85);
  cam.position.set(-2.22, 0.7, 0.08);
  scene.add(cam);
  const camStand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 0.7, 10), mat(C.stone));
  camStand.position.set(-2.22, 0.35, 0.08);
  scene.add(camStand);

  const nearX = -1.55;
  const farX = -0.35;
  const nH = 0.28;
  const nD = 0.28;
  const fH = 0.72;
  const fD = 0.68;
  const nPts = [
    new THREE.Vector3(nearX, apex.y + nH, apex.z - nD),
    new THREE.Vector3(nearX, apex.y + nH, apex.z + nD),
    new THREE.Vector3(nearX, apex.y - nH, apex.z + nD),
    new THREE.Vector3(nearX, apex.y - nH, apex.z - nD)
  ];
  const fPts = [
    new THREE.Vector3(farX, apex.y + fH, apex.z - fD),
    new THREE.Vector3(farX, apex.y + fH, apex.z + fD),
    new THREE.Vector3(farX, apex.y - fH, apex.z + fD),
    new THREE.Vector3(farX, apex.y - fH, apex.z - fD)
  ];

  const frustumVerts: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    frustumVerts.push(nPts[i], nPts[j], fPts[i], fPts[j], nPts[i], fPts[i]);
  }
  const frustum = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(frustumVerts), lineMat(C.accent, 0.92));
  scene.add(frustum);

  const worldGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat(C.accent));
  scene.add(worldGem);

  // Center transformation arrow
  const xformArrow = arrow(new THREE.Vector3(1, 0, 0), 0.72, C.ink, 0.024);
  xformArrow.position.set(-0.1, 0.88, 0.08);
  scene.add(xformArrow);

  // Right: Grounded NDC unit cube [-1, 1]^3 sitting on a stone plinth block
  const ndcCenter = new THREE.Vector3(1.52, 0.92, 0.08);
  const ndcPad = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.14, 1.56, 2, 0.04), mat(C.stone));
  ndcPad.position.set(ndcCenter.x, 0.07, ndcCenter.z);
  scene.add(ndcPad);

  const ndcSize = 1.32;
  const ndcGlass = new THREE.Mesh(
    new THREE.BoxGeometry(ndcSize, ndcSize, ndcSize),
    mat(C.white, { basic: true, opacity: 0.25 })
  );
  ndcGlass.position.copy(ndcCenter);
  ndcGlass.userData.noOutline = true;
  scene.add(ndcGlass);

  const ndcWire = wireBox(ndcSize, ndcSize, ndcSize, OUTLINE_INK, 0.85);
  ndcWire.position.copy(ndcCenter);
  scene.add(ndcWire);

  const ndcGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mat(C.accent));
  scene.add(ndcGem);

  const update = (t: number) => {
    const u = (Math.sin(t * 0.9) + 1) / 2;
    const v = Math.sin(t * 0.7) * 0.45;
    const w = Math.cos(t * 0.6) * 0.45;

    const wx = THREE.MathUtils.lerp(nearX + 0.18, farX - 0.15, u);
    const halfY = THREE.MathUtils.lerp(nH, fH, u) * 0.72;
    const halfZ = THREE.MathUtils.lerp(nD, fD, u) * 0.72;
    worldGem.position.set(wx, apex.y + v * halfY, apex.z + w * halfZ);
    worldGem.rotation.y = t * 1.1;

    ndcGem.position.set(
      ndcCenter.x + (u - 0.5) * (ndcSize * 0.72),
      ndcCenter.y + v * (ndcSize * 0.36),
      ndcCenter.z + w * (ndcSize * 0.36)
    );
    ndcGem.rotation.y = t * 1.1;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* Screen & viewport space                                             */
/* ------------------------------------------------------------------ */
function screenSpace(): Demo {
  const { scene, camera } = axo({ w: 6.6, h: 4.1, pos: [0.8, 3.0, 8.2], look: [0, 0.92, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  // Left: rotating 3D studio cube on a small turntable (well inside frame!)
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.16, 24), mat(C.stone));
  table.position.set(-1.45, 0.08, 0.1);
  scene.add(table);

  const cubeGroup = new THREE.Group();
  const cube = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.86, 0.86, 2, 0.06), mat(C.white));
  cubeGroup.add(cube);
  cubeGroup.position.set(-1.45, 0.98, 0.1);
  scene.add(cubeGroup);
  shadow(scene, -1.45, 0.1, 0.55, 0.85);

  // Right: 3D Studio Monitor displaying the rasterized pixel viewport
  const monitor = new THREE.Group();
  monitor.position.set(1.18, 1.08, -0.05);
  monitor.rotation.y = -0.22;
  scene.add(monitor);

  const planeW = 2.55;
  const planeH = 1.65;
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(planeW + 0.24, planeH + 0.24, 0.16, 3, 0.06), mat(C.ink));
  monitor.add(bezel);

  const standNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.36, 10), mat(C.stone));
  standNeck.position.set(0, -planeH / 2 - 0.18, -0.02);
  monitor.add(standNeck);
  const standFoot = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.08, 0.55, 2, 0.03), mat(C.stone));
  standFoot.position.set(0, -planeH / 2 - 0.36, 0);
  monitor.add(standFoot);

  const screenBack = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), mat(C.white, { basic: true }));
  screenBack.position.z = 0.085;
  screenBack.userData.noOutline = true;
  monitor.add(screenBack);

  const cols = 12;
  const rows = 8;
  const px = planeW / cols;
  const py = planeH / rows;

  const pixels = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(px * 0.84, py * 0.84),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    cols * rows
  );
  pixels.position.z = 0.092;
  monitor.add(pixels);

  // Projection arrow from 3D object to 2D pixel monitor
  const projArrow = arrow(new THREE.Vector3(1, 0, 0), 0.72, C.accent, 0.024);
  projArrow.position.set(-0.75, 1.0, 0.1);
  scene.add(projArrow);

  const dummy = new THREE.Object3D();
  const base = new THREE.Color(C.surface);
  const accent = new THREE.Color(C.accent);

  const update = (t: number) => {
    cube.rotation.set(0.45 + t * 0.45, 0.65 + t * 0.65, t * 0.18);

    const vertices: { x: number; y: number }[] = [];
    for (const sx of [-0.43, 0.43]) {
      for (const sy of [-0.43, 0.43]) {
        for (const sz of [-0.43, 0.43]) {
          const v = new THREE.Vector3(sx, sy, sz).applyEuler(cube.rotation);
          vertices.push({ x: v.x * 1.45, y: v.y * 1.15 });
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
    cubeGroup.position.y = 0.98 + Math.sin(t * 1.1) * 0.05;
  };

  return createDemo(scene, camera, update);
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
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.4, 7.6], look: [0, 0.72, 0] });
  roundPlinth(scene, { r: 2.15 });

  const R = 1.05;
  const r = 0.36;
  const torus = new THREE.Mesh(new THREE.TorusGeometry(R, r, 24, 56), mat(C.white));
  torus.rotation.x = -Math.PI / 2;
  torus.position.y = 0.52;
  scene.add(torus);
  shadow(scene, 0, 0, 1.38, 0.85);

  const triad = new THREE.Group();
  const tArrow = arrow(new THREE.Vector3(0, 1, 0), 1.15, C.ink, 0.025);
  const bArrow = arrow(new THREE.Vector3(0, 1, 0), 1.15, C.secondary, 0.025);
  const nArrow = arrow(new THREE.Vector3(0, 1, 0), 1.25, C.accent, 0.028);
  const hub = sphere(0.08, C.accent);
  triad.add(tArrow, bArrow, nArrow, hub);
  scene.add(triad);

  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.86),
    mat(C.accent, { basic: true, opacity: 0.22, side: THREE.DoubleSide })
  );
  patch.userData.noOutline = true;
  scene.add(patch);
  const patchEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.86, 0.86)),
    lineMat(C.accent, 0.92)
  );
  scene.add(patchEdge);

  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();

  const update = (t: number) => {
    const u = 0.4 + t * 0.45;
    const v = 1.15 + Math.sin(t * 0.42) * 0.55;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);

    const world = new THREE.Vector3((R + r * cosV) * cosU, r * sinV + torus.position.y, (R + r * cosV) * sinU);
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
  };

  return createDemo(scene, camera, update);
}

export const scenesSpace: Record<string, () => Demo> = {
  "local-world-space": localWorldSpace,
  "view-clip-ndc-space": viewClipSpace,
  "screen-viewport-space": screenSpace,
  "tangent-space-tbn": tangentSpace
};
