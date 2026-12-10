import * as THREE from "three";
import type { Demo } from "./host";
import { C, createDemo, grid, ground, line, lineMat, mat, sphere, studio, wireBox } from "./stage";

function arrow(direction: THREE.Vector3, length: number, color: number, thickness = 0.024) {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(thickness, thickness, length * 0.78, 10), mat(color));
  shaft.position.y = length * 0.39;
  group.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(thickness * 3.4, length * 0.22, 12), mat(color));
  head.position.y = length * 0.89;
  group.add(head);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  return group;
}

/* ------------------------------------------------------------------ */
/* Local vs world space                                                */
/* ------------------------------------------------------------------ */
function localWorldSpace(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.8, 7.4], look: [0, 1.2, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.35 });

  const worldAxes = new THREE.Group();
  worldAxes.add(arrow(new THREE.Vector3(1, 0, 0), 2.5, C.ink, 0.026));
  worldAxes.add(arrow(new THREE.Vector3(0, 1, 0), 2.5, C.secondary, 0.026));
  worldAxes.add(arrow(new THREE.Vector3(0, 0, 1), 2.5, C.accent, 0.026));
  scene.add(worldAxes);

  const originDot = sphere(0.1, C.ink);
  originDot.position.y = 0.03;
  scene.add(originDot);

  const object = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), mat(C.white));
  body.position.y = 0.5;
  object.add(body);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 1.0, 1.0)),
    lineMat(C.ink, 0.35)
  );
  edges.position.y = 0.5;
  object.add(edges);

  const localAxes = new THREE.Group();
  localAxes.add(arrow(new THREE.Vector3(1, 0, 0), 1.2, C.ink, 0.016));
  localAxes.add(arrow(new THREE.Vector3(0, 1, 0), 1.2, C.secondary, 0.016));
  localAxes.add(arrow(new THREE.Vector3(0, 0, 1), 1.2, C.accent, 0.016));
  object.add(localAxes);
  scene.add(object);

  const pivotDot = sphere(0.09, C.accent);
  scene.add(pivotDot);
  const vectorLine = line([[0, 0, 0], [0, 0, 0]], C.accent, 0.45);
  scene.add(vectorLine);

  const update = (t: number) => {
    const radius = 2.1;
    const angle = t * 0.42;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.65;
    const y = 0.35 + Math.sin(t * 0.7) * 0.15;
    object.position.set(x, y, z);
    object.rotation.y = t * 1.1;
    object.rotation.x = Math.sin(t * 0.55) * 0.18;

    pivotDot.position.set(x, y, z);
    const attr = vectorLine.geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.setXYZ(0, 0, 0.05, 0);
    attr.setXYZ(1, x, y + 0.03, z);
    attr.needsUpdate = true;
    vectorLine.geometry.computeBoundingSphere();
    localAxes.visible = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* View, clip & NDC space                                              */
/* ------------------------------------------------------------------ */
function viewClipSpace(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.7, 7.4], look: [0, 1.35, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);
  ground(scene, { color: C.surface });

  const apex = new THREE.Vector3(-3.5, 1.45, 1.5);
  const farX = -0.9;
  const far = {
    tl: new THREE.Vector3(farX, 2.65, -0.1),
    tr: new THREE.Vector3(farX, 2.65, 2.6),
    bl: new THREE.Vector3(farX, 0.25, -0.1),
    br: new THREE.Vector3(farX, 0.25, 2.6)
  };
  const frustum = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      apex,
      far.tl,
      apex,
      far.tr,
      apex,
      far.bl,
      apex,
      far.br,
      far.tl,
      far.tr,
      far.tr,
      far.br,
      far.br,
      far.bl,
      far.bl,
      far.tl
    ]),
    lineMat(C.accent, 0.7)
  );
  scene.add(frustum);
  const apexDot = sphere(0.1, C.accent);
  apexDot.position.copy(apex);
  scene.add(apexDot);

  const cubeCenter = new THREE.Vector3(2.15, 1.45, 0.9);
  const cubeSize = 2.1;
  const cube = wireBox(cubeSize, cubeSize, cubeSize, C.ink, 0.85);
  cube.position.copy(cubeCenter);
  scene.add(cube);

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const dot = sphere(0.055, C.accent);
        dot.position.set(
          cubeCenter.x + (sx * cubeSize) / 2,
          cubeCenter.y + (sy * cubeSize) / 2,
          cubeCenter.z + (sz * cubeSize) / 2
        );
        scene.add(dot);
      }
    }
  }

  scene.add(line([[far.tl.x, far.tl.y, far.tl.z], [cubeCenter.x - 1.05, cubeCenter.y + 1.05, cubeCenter.z - 1.05]], C.light, 0.9));
  scene.add(line([[far.br.x, far.br.y, far.br.z], [cubeCenter.x - 1.05, cubeCenter.y - 1.05, cubeCenter.z + 1.05]], C.light, 0.9));

  const travelling = sphere(0.13, C.accent);
  const projected = sphere(0.13, C.ink);
  scene.add(travelling, projected);

  const update = (t: number) => {
    const p = (Math.sin(t * 0.45) + 1) / 2;
    const x = THREE.MathUtils.lerp(apex.x, farX - 0.02, p);
    const targetY = THREE.MathUtils.lerp(0.25, 2.65, 0.3 + Math.sin(t * 0.6) * 0.25 + p * 0.1);
    const targetZ = THREE.MathUtils.lerp(-0.1, 2.6, 0.4 + Math.cos(t * 0.4) * 0.25);
    const y = THREE.MathUtils.lerp(apex.y, targetY, p);
    const z = THREE.MathUtils.lerp(apex.z, targetZ, p);
    travelling.position.set(x, y, z);

    const ndcX = (z - 1.25) / 1.4;
    const ndcY = (y - 1.45) / 1.15;
    projected.position.set(
      cubeCenter.x + ndcX * (cubeSize / 2 - 0.15),
      cubeCenter.y + ndcY * (cubeSize / 2 - 0.15),
      cubeCenter.z + cubeSize / 2 + 0.02
    );

    cube.rotation.y = Math.sin(t * 0.18) * 0.08;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* Screen & viewport space                                             */
/* ------------------------------------------------------------------ */
function screenSpace(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.7, 7.8], look: [0, 1.35, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);

  const cubeGroup = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), mat(C.white));
  cubeGroup.add(cube);
  const cubeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.25, 1.25, 1.25)),
    lineMat(C.ink, 0.7)
  );
  cubeGroup.add(cubeEdges);
  cubeGroup.position.set(-2.55, 1.75, 1.0);
  scene.add(cubeGroup);

  const planeW = 4.0;
  const planeH = 2.5;
  const cols = 26;
  const rows = 16;
  const px = planeW / cols;
  const py = planeH / rows;

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), mat(C.white, { basic: true }));
  plane.position.set(2.0, 1.55, 0.2);
  plane.rotation.y = -0.2;
  scene.add(plane);

  const pixels = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(px * 0.84, py * 0.84),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    cols * rows
  );
  pixels.position.copy(plane.position);
  pixels.position.z += 0.01;
  pixels.rotation.copy(plane.rotation);
  scene.add(pixels);

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(planeW, planeH)),
    lineMat(C.ink, 0.35)
  );
  frame.position.copy(pixels.position);
  frame.rotation.copy(plane.rotation);
  frame.position.z += 0.004;
  scene.add(frame);

  scene.add(line([[-1.9, 1.9, 1.05], [0.0, 1.7, 0.35]], C.light, 0.8));

  const dummy = new THREE.Object3D();
  const base = new THREE.Color(C.surface);
  const accent = new THREE.Color(C.accent);

  const update = (t: number) => {
    cube.rotation.set(t * 0.5, t * 0.75, t * 0.2);
    cubeEdges.rotation.copy(cube.rotation);

    const vertices: { x: number; y: number }[] = [];
    for (const sx of [-0.62, 0.62]) {
      for (const sy of [-0.62, 0.62]) {
        for (const sz of [-0.62, 0.62]) {
          const v = new THREE.Vector3(sx, sy, sz).applyEuler(cube.rotation);
          vertices.push({ x: v.x * 1.5, y: v.y * 0.95 });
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

    cubeGroup.position.y = 1.75 + Math.sin(t * 0.9) * 0.05;
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = (mesh as unknown as { material?: THREE.Material }).material;
        material?.dispose();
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
  const { scene, camera } = studio({ pos: [0, 2.7, 7.2], look: [0, 1.25, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const R = 1.4;
  const r = 0.5;
  const torusGeo = new THREE.TorusGeometry(R, r, 28, 72);
  const torus = new THREE.Mesh(torusGeo, mat(C.white));
  torus.rotation.x = -Math.PI / 2;
  torus.position.y = 1.15;
  scene.add(torus);
  const torusWire = new THREE.LineSegments(new THREE.WireframeGeometry(torusGeo), lineMat(C.ink, 0.14));
  torusWire.rotation.copy(torus.rotation);
  torusWire.position.copy(torus.position);
  scene.add(torusWire);

  const triad = new THREE.Group();
  triad.add(arrow(new THREE.Vector3(1, 0, 0), 1.15, C.ink, 0.022));
  triad.add(arrow(new THREE.Vector3(0, 0, 1), 1.15, C.secondary, 0.022));
  triad.add(arrow(new THREE.Vector3(0, 1, 0), 1.15, C.accent, 0.022));
  scene.add(triad);

  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    mat(C.accent, { basic: true, opacity: 0.14, side: THREE.DoubleSide })
  );
  scene.add(patch);
  const patchEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.95, 0.95)),
    lineMat(C.accent, 0.55)
  );
  scene.add(patchEdge);

  const point = sphere(0.1, C.accent);
  scene.add(point);

  const tArrow = triad.children[0] as THREE.Group;
  const bArrow = triad.children[1] as THREE.Group;
  const nArrow = triad.children[2] as THREE.Group;

  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const update = (t: number) => {
    const u = t * 0.42;
    const v = 1.2 + Math.sin(t * 0.33) * 0.85;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);

    const local = new THREE.Vector3((R + r * cosV) * cosU, r * sinV, (R + r * cosV) * sinU);
    const world = local.clone();
    world.applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    world.y += torus.position.y;

    normal.set(cosV * cosU, sinV, cosV * sinU).normalize();
    tangent.set(-sinU, 0, cosU).normalize();
    bitangent.copy(normal).cross(tangent).normalize();

    point.position.copy(world);
    triad.position.copy(world);
    tArrow.quaternion.setFromUnitVectors(up, tangent);
    bArrow.quaternion.setFromUnitVectors(up, bitangent);
    nArrow.quaternion.setFromUnitVectors(up, normal);

    const basis = new THREE.Matrix4().makeBasis(tangent, bitangent, normal);
    patch.position.copy(world).addScaledVector(normal, 0.02);
    patch.quaternion.setFromRotationMatrix(basis);
    patchEdge.position.copy(patch.position);
    patchEdge.quaternion.copy(patch.quaternion);

    torus.rotation.z = Math.sin(t * 0.15) * 0.1;
    torusWire.rotation.z = torus.rotation.z;
  };

  return createDemo(scene, camera, update);
}

export const scenesSpace: Record<string, () => Demo> = {
  "local-world-space": localWorldSpace,
  "view-clip-ndc-space": viewClipSpace,
  "screen-viewport-space": screenSpace,
  "tangent-space-tbn": tangentSpace
};
