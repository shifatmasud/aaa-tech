import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  OUTLINE_INK,
  axo,
  clamp,
  createDemo,
  lineMat,
  mat,
  miniCamera,
  miniTree,
  pawn,
  polyline,
  ring,
  roundPlinth,
  shadow,
  slab,
  sphere,
  wireBox
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

/** thin unlit rod between two points (reads crisply at thumbnail size) */
function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const dir = b.clone().sub(a);
  const len = Math.max(0.0001, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat(color, { basic: true }));
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  return mesh;
}

function arrow3(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const group = new THREE.Group();
  const dir = b.clone().sub(a);
  const len = dir.length();
  const shaftEnd = a.clone().addScaledVector(dir.clone().normalize(), Math.max(0, len - 0.16));
  group.add(beam(a, shaftEnd, radius, color));
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 3.2, 0.17, 10), mat(color, { basic: true }));
  head.position.copy(b);
  head.quaternion.setFromUnitVectors(UP, dir.normalize());
  group.add(head);
  return group;
}

/** stylized miniature toy airplane pointing along +X */
function miniPlane(bodyColor: number, wingColor: number) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.58, 6, 12), mat(bodyColor));
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 12), mat(wingColor));
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 0.44;
  g.add(nose);
  const wings = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.045, 0.96, 2, 0.02), mat(wingColor));
  wings.position.set(0.04, 0, 0);
  g.add(wings);
  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.04, 0.42, 2, 0.015), mat(bodyColor));
  tail.position.set(-0.34, 0.02, 0);
  g.add(tail);
  const fin = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.22, 0.04, 2, 0.015), mat(wingColor));
  fin.position.set(-0.32, 0.14, 0);
  g.add(fin);
  return g;
}

/* ------------------------------------------------------------------ */
/* 01 Raycasting                                                       */
/* ------------------------------------------------------------------ */
function raycasting(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.6, 3.3, 7.6], look: [0.05, 0.65, 0] });
  roundPlinth(scene, { r: 2.25 });

  // Target crystal boulder + small studio crate
  const rockGeo = new THREE.IcosahedronGeometry(0.86, 1).toNonIndexed();
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, mat(C.white));
  rock.position.set(0.92, 0.84, -0.2);
  rock.rotation.set(0.15, 0.5, 0.05);
  scene.add(rock);
  shadow(scene, 0.92, -0.2, 0.82, 0.9);

  const crate = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.46, 0.46, 2, 0.05), mat(C.stone));
  crate.position.set(0.32, 0.23, 0.82);
  crate.rotation.y = 0.35;
  scene.add(crate);

  // Cute swiveling laser turret on left
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.22, 16), mat(C.stone));
  turretBase.position.set(-1.35, 0.11, 0.55);
  scene.add(turretBase);

  const turretHead = new THREE.Group();
  turretHead.position.set(-1.35, 0.42, 0.55);
  const headBody = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.3, 0.34, 3, 0.06), mat(C.ink));
  turretHead.add(headBody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.34, 12), mat(C.white));
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(0.28, 0, 0);
  turretHead.add(barrel);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), mat(C.accent, { basic: true }));
  lens.position.set(0.46, 0, 0);
  turretHead.add(lens);
  scene.add(turretHead);

  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), mat(C.accent, { basic: true }));
  ray.userData.noOutline = true;
  scene.add(ray);

  const hit = sphere(0.085, C.accent);
  scene.add(hit);
  const hitRing = ring(0.22, C.accent, 0.95);
  scene.add(hitRing);
  const hitRingOuter = ring(0.36, C.accent, 0.45);
  scene.add(hitRingOuter);
  const normal = arrow3(new THREE.Vector3(), new THREE.Vector3(0, 0.72, 0), 0.018, C.ink);
  scene.add(normal);

  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3(-1.35, 0.42, 0.55);
  const dir = new THREE.Vector3();
  const end = new THREE.Vector3();
  const worldNormal = new THREE.Vector3();

  const placeRay = (from: THREE.Vector3, to: THREE.Vector3) => {
    const d = to.clone().sub(from);
    const len = Math.max(0.01, d.length());
    ray.position.copy(from).addScaledVector(d, 0.5);
    ray.scale.y = len;
    ray.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  const update = (t: number) => {
    const target = new THREE.Vector3(
      0.92 + Math.sin(t * 0.55) * 0.35,
      0.88 + Math.sin(t * 0.72) * 0.36,
      -0.2 + Math.cos(t * 0.48) * 0.32
    );
    dir.copy(target).sub(origin).normalize();
    turretHead.lookAt(target);
    turretHead.rotateY(-Math.PI / 2);

    const muzzle = origin.clone().addScaledVector(dir, 0.46);
    raycaster.set(muzzle, dir);
    const hits = raycaster.intersectObject(rock, false);
    end.copy(muzzle).addScaledVector(dir, 6);

    if (hits.length) {
      const point = hits[0].point;
      end.copy(point);
      hit.visible = true;
      hitRing.visible = true;
      hitRingOuter.visible = true;
      normal.visible = true;
      hit.position.copy(point);
      worldNormal.copy(hits[0].face!.normal).applyQuaternion(rock.quaternion).normalize();
      hitRing.position.copy(point).addScaledVector(worldNormal, 0.014);
      hitRing.lookAt(point.clone().add(worldNormal));
      hitRingOuter.position.copy(point).addScaledVector(worldNormal, 0.01);
      hitRingOuter.lookAt(point.clone().add(worldNormal));
      normal.position.copy(point);
      normal.quaternion.setFromUnitVectors(UP, worldNormal);
      const pulse = 1 + Math.sin(t * 5) * 0.14;
      hitRing.scale.setScalar(pulse);
      hitRingOuter.scale.setScalar(1 + Math.sin(t * 5 - 0.8) * 0.18);
    } else {
      hit.visible = false;
      hitRing.visible = false;
      hitRingOuter.visible = false;
      normal.visible = false;
    }
    placeRay(muzzle, end);
    rock.rotation.y = 0.5 + Math.sin(t * 0.15) * 0.12;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 02 Normals                                                          */
/* ------------------------------------------------------------------ */
function normals(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.4, 7.8], look: [0.05, 0.92, 0] });
  roundPlinth(scene, { r: 2.15 });

  // Pedestal collar under the faceted crystal
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.8, 0.22, 24), mat(C.stone));
  stand.position.y = 0.11;
  scene.add(stand);

  const geo = new THREE.IcosahedronGeometry(0.96, 1).toNonIndexed();
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mat(C.white));
  rock.position.y = 1.12;
  scene.add(rock);

  // Pick evenly distributed visible facets and attach crisp normal arrows
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const candidates: { centre: THREE.Vector3; normal: THREE.Vector3 }[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    centre.copy(a).add(b).add(c).divideScalar(3);
    nrm.copy(c).sub(b).cross(a.clone().sub(b)).normalize();
    if (nrm.dot(centre) < 0) nrm.negate();
    if (nrm.z > 0.08 || nrm.y > 0.45) candidates.push({ centre: centre.clone(), normal: nrm.clone() });
  }
  candidates.sort((m, n) => n.normal.y - m.normal.y);
  const picked: typeof candidates = [];
  const step = Math.max(1, Math.floor(candidates.length / 9));
  for (let i = 0; i < candidates.length && picked.length < 9; i += step) {
    picked.push(candidates[i]);
  }

  const normalArrows: { group: THREE.Group; localNormal: THREE.Vector3; shaft: THREE.Mesh; head: THREE.Mesh }[] = [];
  for (const face of picked) {
    const from = face.centre.clone().multiplyScalar(0.99);
    const to = face.centre.clone().addScaledVector(face.normal, 0.56);
    const dir = to.clone().sub(from);
    const len = dir.length();
    const g = new THREE.Group();
    const shaftMat = mat(C.ink, { basic: true, own: true });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, len - 0.12, 8), shaftMat);
    shaft.userData.noOutline = true;
    shaft.position.copy(from).addScaledVector(face.normal, (len - 0.12) * 0.5);
    shaft.quaternion.setFromUnitVectors(UP, face.normal);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.14, 10), shaftMat);
    head.userData.noOutline = true;
    head.position.copy(to);
    head.quaternion.setFromUnitVectors(UP, face.normal);
    g.add(shaft, head);
    rock.add(g);
    normalArrows.push({ group: g, localNormal: face.normal.clone(), shaft, head });
  }

  // Miniature vermilion sun orb + short ray ticks
  const sun = new THREE.Group();
  sun.add(sphere(0.2, C.accent));
  for (let i = 0; i < 6; i += 1) {
    const ang = (i / 6) * Math.PI * 2;
    const p1 = new THREE.Vector3(Math.cos(ang) * 0.27, Math.sin(ang) * 0.27, 0);
    const p2 = new THREE.Vector3(Math.cos(ang) * 0.38, Math.sin(ang) * 0.38, 0);
    sun.add(beam(p1, p2, 0.014, C.accent));
  }
  scene.add(sun);

  const worldNormal = new THREE.Vector3();
  const toLight = new THREE.Vector3();

  const update = (t: number) => {
    rock.rotation.y = 0.35 + t * 0.22;
    rock.rotation.x = Math.sin(t * 0.4) * 0.06;
    sun.position.set(1.75 + Math.sin(t * 0.7) * 0.18, 2.02 + Math.cos(t * 0.7) * 0.12, 0.75);
    sun.lookAt(camera.position);

    toLight.copy(sun.position).sub(rock.position).normalize();
    normalArrows.forEach((item) => {
      worldNormal.copy(item.localNormal).applyQuaternion(rock.quaternion).normalize();
      const facing = worldNormal.dot(toLight);
      const m = item.shaft.material as THREE.MeshBasicMaterial;
      m.color.setHex(facing > 0.45 ? C.accent : C.ink);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 03 Level of detail                                                  */
/* ------------------------------------------------------------------ */
function levelOfDetail(): Demo {
  const { scene, camera } = axo({ w: 6.6, h: 4.1, pos: [2.2, 3.5, 7.6], look: [0.05, 0.72, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  // Stone pathway receding from camera to horizon
  const path = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.04, 0.9, 2, 0.02), mat(C.stone));
  path.position.set(0.15, 0.02, 0.1);
  path.rotation.y = 0.24;
  scene.add(path);

  // Miniature camera at front-left
  const cam = miniCamera(1.0);
  cam.position.set(-2.05, 0.05, 0.72);
  cam.rotation.y = 0.26;
  scene.add(cam);
  shadow(scene, -2.05, 0.72, 0.38, 0.9);

  // Three pine trees stepping down in polygon detail with distance
  const specs = [
    { x: -0.78, z: 0.36, scale: 1.25, tiers: 3, segs: 16, r: 0.56 },
    { x: 0.62, z: -0.02, scale: 1.05, tiers: 2, segs: 7, r: 0.48 },
    { x: 1.92, z: -0.38, scale: 0.88, tiers: 1, segs: 4, r: 0.4 }
  ];

  const trees = specs.map((s, idx) => {
    const tGroup = miniTree(s.scale, s.tiers, s.segs, idx === 0 ? C.white : idx === 1 ? C.stone : C.surfaceDeep);
    tGroup.position.set(s.x, 0.04, s.z);
    scene.add(tGroup);
    shadow(scene, s.x, s.z, s.r * 0.7, 0.85);

    const baseRing = ring(s.r, C.secondary, 0.45);
    baseRing.position.set(s.x, 0.045, s.z);
    scene.add(baseRing);

    const activeRing = ring(s.r * 1.12, C.accent, 0.95);
    activeRing.position.set(s.x, 0.05, s.z);
    scene.add(activeRing);

    return { group: tGroup, activeRing, baseY: 0.04 };
  });

  // Dashed sightline beam from camera along the LOD tiers
  scene.add(beam(new THREE.Vector3(-1.62, 0.25, 0.6), new THREE.Vector3(1.92, 0.25, -0.38), 0.012, C.accent));

  const update = (t: number) => {
    const active = Math.floor(t / 2.0) % 3;
    trees.forEach((tr, i) => {
      const isAct = i === active;
      tr.activeRing.visible = isAct;
      tr.activeRing.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
      tr.group.position.y = tr.baseY + (isAct ? Math.abs(Math.sin(t * 3.5)) * 0.08 : 0);
      tr.group.rotation.y = t * (isAct ? 0.55 : 0.16) + i * 0.8;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 04 Frustum culling                                                  */
/* ------------------------------------------------------------------ */
function frustumCulling(): Demo {
  const { scene, camera } = axo({ w: 6.6, h: 4.1, pos: [2.4, 4.1, 7.2], look: [0, 0.35, -0.05] });
  slab(scene, { w: 5.4, d: 3.6, r: 0.44 });

  // Diorama props (trees & crates) scattered across the plinth
  const propSpecs = [
    { x: -1.65, z: -0.1, kind: "tree" },
    { x: -0.65, z: -0.25, kind: "crate" },
    { x: 0.45, z: -0.15, kind: "tree" },
    { x: 1.55, z: -0.05, kind: "crate" },
    { x: -1.5, z: -1.15, kind: "crate" },
    { x: -0.45, z: -1.15, kind: "tree" },
    { x: 0.65, z: -1.18, kind: "crate" },
    { x: 1.65, z: -1.05, kind: "tree" }
  ];

  const props = propSpecs.map((p, i) => {
    const g = new THREE.Group();
    const ownMat = mat(C.white, { own: true }) as THREE.MeshToonMaterial;
    let body: THREE.Mesh;
    if (p.kind === "tree") {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 8), mat(C.ink));
      trunk.position.y = 0.12;
      g.add(trunk);
      body = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 10), ownMat);
      body.position.y = 0.56;
      g.add(body);
    } else {
      const h = i % 2 === 0 ? 0.58 : 0.46;
      body = new THREE.Mesh(new RoundedBoxGeometry(0.5, h, 0.5, 2, 0.06), ownMat);
      body.position.y = h / 2;
      g.add(body);
    }
    const ghostWire = wireBox(0.52, 0.64, 0.52, C.secondary, 0.35);
    ghostWire.position.y = 0.32;
    g.add(ghostWire);
    g.position.set(p.x, 0, p.z);
    scene.add(g);
    return { g, body, ownMat, ghostWire, x: p.x, z: p.z };
  });

  // Miniature camera + sweeping translucent 3D frustum wedge
  const apex = new THREE.Vector3(0, 0.22, 1.38);
  const spread = 1.65;
  const farZ = -2.8;

  const pivot = new THREE.Group();
  pivot.position.copy(apex);

  const cam = miniCamera(0.82);
  cam.rotation.y = Math.PI / 2; // point along -Z
  cam.position.set(0, -0.18, 0.12);
  pivot.add(cam);

  // Translucent vermilion floor fan + 3D frustum rays
  const fanGeo = new THREE.BufferGeometry();
  fanGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, -0.16, 0, -spread, -0.16, farZ, spread, -0.16, farZ], 3)
  );
  fanGeo.setIndex([0, 1, 2]);
  const fan = new THREE.Mesh(fanGeo, mat(C.accent, { basic: true, opacity: 0.13, side: THREE.DoubleSide }));
  fan.userData.noOutline = true;
  pivot.add(fan);

  const fH = 0.48;
  const frustumLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-spread, -0.16, farZ),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(spread, -0.16, farZ),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-spread, fH, farZ),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(spread, fH, farZ),
      new THREE.Vector3(-spread, -0.16, farZ), new THREE.Vector3(spread, -0.16, farZ),
      new THREE.Vector3(-spread, fH, farZ), new THREE.Vector3(spread, fH, farZ),
      new THREE.Vector3(-spread, -0.16, farZ), new THREE.Vector3(-spread, fH, farZ),
      new THREE.Vector3(spread, -0.16, farZ), new THREE.Vector3(spread, fH, farZ)
    ]),
    lineMat(C.accent, 0.92)
  );
  pivot.add(frustumLines);
  scene.add(pivot);

  const insideTest = (x: number, z: number, angle: number) => {
    const dx = x - apex.x;
    const dz = z - apex.z;
    const localX = dx * Math.cos(angle) - dz * Math.sin(angle);
    const localZ = dx * Math.sin(angle) + dz * Math.cos(angle);
    if (localZ > -0.1 || localZ < farZ) return false;
    const p = localZ / farZ;
    return Math.abs(localX) < spread * p + 0.18;
  };

  const update = (t: number) => {
    const angle = Math.sin(t * 0.5) * 0.48;
    pivot.rotation.y = angle;
    props.forEach((item) => {
      const inside = insideTest(item.x, item.z, angle);
      item.ownMat.color.setHex(inside ? C.stone : C.white);
      item.ownMat.opacity = inside ? 1 : 0.14;
      item.ownMat.transparent = !inside;
      item.ownMat.depthWrite = inside;
      item.body.userData.noOutline = !inside;
      item.ghostWire.visible = !inside;
      item.g.scale.setScalar(inside ? 1.08 : 0.88);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 05 Fragment shader                                                  */
/* ------------------------------------------------------------------ */
function fragmentShader(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.6, 3.0, 7.6], look: [0.05, 0.92, 0] });
  roundPlinth(scene, { r: 2.15 });

  // 3D hero ceramic sphere on a small pedestal in the back
  const ball = sphere(0.95, C.white);
  ball.position.set(-0.55, 1.02, -0.45);
  scene.add(ball);
  shadow(scene, -0.55, -0.45, 0.85, 0.85);

  // Floating 3D Pixel-Grid Shader Frame in front-right showing per-pixel coloring
  const frameGroup = new THREE.Group();
  frameGroup.position.set(0.88, 1.06, 0.65);
  frameGroup.rotation.y = -0.22;
  scene.add(frameGroup);

  const bezel = new THREE.Mesh(new RoundedBoxGeometry(1.72, 1.72, 0.14, 3, 0.06), mat(C.ink));
  frameGroup.add(bezel);

  const gridN = 6;
  const tileSize = 0.23;
  const gap = 0.02;
  const start = -((gridN - 1) * (tileSize + gap)) / 2;
  const tiles: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; gx: number; gy: number }[] = [];

  for (let gy = 0; gy < gridN; gy += 1) {
    for (let gx = 0; gx < gridN; gx += 1) {
      const m = mat(C.white, { basic: true, own: true }) as THREE.MeshBasicMaterial;
      const tile = new THREE.Mesh(new THREE.BoxGeometry(tileSize, tileSize, 0.05), m);
      tile.userData.noOutline = true;
      tile.position.set(start + gx * (tileSize + gap), start + gy * (tileSize + gap), 0.075);
      frameGroup.add(tile);
      tiles.push({ mesh: tile, mat: m, gx, gy });
    }
  }

  // Glowing vermilion active pixel cursor
  const cursor = wireBox(tileSize + 0.04, tileSize + 0.04, 0.09, C.accent, 1);
  frameGroup.add(cursor);

  // Connecting projection rays from sphere to pixel frame corners
  scene.add(beam(new THREE.Vector3(-0.55, 1.02, -0.45), new THREE.Vector3(0.05, 1.85, 0.65), 0.01, C.secondary));
  scene.add(beam(new THREE.Vector3(-0.55, 1.02, -0.45), new THREE.Vector3(0.05, 0.25, 0.65), 0.01, C.secondary));

  const update = (t: number) => {
    const lx = Math.cos(t * 0.7) * 0.75;
    const ly = 0.55;
    const lz = Math.sin(t * 0.7) * 0.45 + 0.6;
    const lDir = new THREE.Vector3(lx, ly, lz).normalize();
    const activeIdx = Math.floor(t * 8) % tiles.length;

    tiles.forEach((tile, idx) => {
      const nx = ((tile.gx + 0.5) / gridN) * 2 - 1;
      const ny = ((tile.gy + 0.5) / gridN) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      if (r2 > 0.96) {
        tile.mat.color.setHex(C.surfaceDeep);
      } else {
        const nz = Math.sqrt(Math.max(0, 1 - r2));
        const ndotl = nx * lDir.x + ny * lDir.y + nz * lDir.z;
        if (Math.abs(ndotl - 0.34) < 0.18) {
          tile.mat.color.setHex(C.accent);
        } else if (ndotl > 0.52) {
          tile.mat.color.setHex(C.white);
        } else if (ndotl > 0.05) {
          tile.mat.color.setHex(C.stone);
        } else {
          tile.mat.color.setHex(C.ink);
        }
      }
      if (idx === activeIdx) {
        cursor.position.set(tile.mesh.position.x, tile.mesh.position.y, 0.09);
        tile.mesh.position.z = 0.11;
      } else {
        tile.mesh.position.z = 0.075;
      }
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 06 Vertex shader                                                    */
/* ------------------------------------------------------------------ */
function vertexShader(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.8, 3.8, 7.2], look: [0, 0.78, 0] });
  slab(scene, { w: 5.0, d: 3.3, r: 0.42 });

  // Reference flat wireframe base on the plinth
  const baseFrame = wireBox(4.0, 0.02, 2.5, C.secondary, 0.45);
  baseFrame.position.y = 0.03;
  scene.add(baseFrame);

  const cols = 14;
  const rows = 9;
  const W = 4.0;
  const D = 2.5;
  const geo = new THREE.PlaneGeometry(W, D, cols, rows);
  geo.rotateX(-Math.PI / 2);

  // Vertex-colored mesh so crests tint vermilion-warm & troughs read crisp stone
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const meshMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  const surface = new THREE.Mesh(geo, meshMat);
  surface.position.y = 0.82;
  surface.userData.noOutline = true;
  scene.add(surface);

  // Crisp ink wireframe overlay showing the displaced vertex grid!
  const wireMat = new THREE.MeshBasicMaterial({
    color: OUTLINE_INK,
    wireframe: true,
    transparent: true,
    opacity: 0.52,
    toneMapped: false
  });
  const wireMesh = new THREE.Mesh(geo, wireMat);
  wireMesh.position.y = 0.832;
  wireMesh.userData.noOutline = true;
  scene.add(wireMesh);

  // Six vertical displacement arrows showing vertices lifted off the flat plane
  const sampleCoords: [number, number][] = [
    [-1.4, -0.6],
    [0.0, -0.6],
    [1.4, -0.6],
    [-1.0, 0.65],
    [0.45, 0.65],
    [1.45, 0.55]
  ];
  const stems = sampleCoords.map(([x, z]) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), mat(C.accent, { basic: true }));
    stem.userData.noOutline = true;
    const dot = sphere(0.065, C.accent);
    scene.add(stem, dot);
    return { x, z, stem, dot };
  });

  const cTrough = new THREE.Color(C.stone);
  const cMid = new THREE.Color(C.white);
  const cCrest = new THREE.Color(C.accentSoft);
  const tmpColor = new THREE.Color();

  const waveH = (x: number, z: number, t: number) =>
    Math.sin(x * 1.45 + t * 1.6) * 0.34 + Math.cos(z * 1.9 - t * 1.2) * 0.22;

  const update = (t: number) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = waveH(x, z, t);
      pos.setY(i, y);
      const n = clamp((y + 0.52) / 1.04, 0, 1);
      if (n < 0.55) {
        tmpColor.copy(cTrough).lerp(cMid, n / 0.55);
      } else {
        tmpColor.copy(cMid).lerp(cCrest, (n - 0.55) / 0.45);
      }
      col.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;

    stems.forEach((s) => {
      const yTop = 0.82 + waveH(s.x, s.z, t);
      s.dot.position.set(s.x, yTop + 0.04, s.z);
      const len = Math.max(0.05, yTop - 0.03);
      s.stem.position.set(s.x, 0.03 + len / 2, s.z);
      s.stem.scale.y = len;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 07 Billboarding                                                     */
/* ------------------------------------------------------------------ */
function billboarding(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.1, 7.6], look: [0, 0.82, 0] });
  slab(scene, { w: 5.2, d: 3.1, r: 0.42 });

  const makeUnit = (x: number, accentHero: boolean) => {
    const hero = pawn({ accent: accentHero, scale: 1.05 });
    hero.position.set(x, 0, -0.25);
    scene.add(hero);
    shadow(scene, x, -0.25, 0.36, 0.9);

    const barHolder = new THREE.Group();
    barHolder.position.set(x, 1.38, -0.25);
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.24, 0.05, 2, 0.02), mat(C.ink));
    barHolder.add(back);
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.06), mat(accentHero ? C.accent : C.stone, { basic: true }));
    fill.position.set(-0.1, 0, 0.01);
    fill.userData.noOutline = true;
    barHolder.add(fill);
    scene.add(barHolder);
    return { hero, barHolder };
  };

  // Left: regular non-billboarded UI (rotates away, hard to read)
  // Right: billboarded UI (always faces the orbiting mini-camera!)
  const left = makeUnit(-1.35, false);
  const right = makeUnit(1.25, true);

  // Orbiting mini-camera gliding along a front curved rail
  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i += 1) {
    const a = -0.85 + (i / 32) * 1.7;
    railPts.push(new THREE.Vector3(Math.sin(a) * 2.15, 0.04, 1.15 - Math.cos(a) * 0.35 + 0.1));
  }
  scene.add(polyline(railPts, C.secondary, 0.55));

  const camProp = miniCamera(0.85);
  scene.add(camProp);

  const sightline = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6), mat(C.accent, { basic: true }));
  sightline.userData.noOutline = true;
  scene.add(sightline);

  const update = (t: number) => {
    const a = Math.sin(t * 0.75) * 0.72 + 0.28;
    const cx = Math.sin(a) * 2.15;
    const cz = 1.15 - Math.cos(a) * 0.35 + 0.1;
    camProp.position.set(cx, 0.16, cz);
    camProp.lookAt(1.25, 1.1, -0.25);
    camProp.rotateY(-Math.PI / 2);

    // Left bar spins edge-on (unreadable!)
    left.hero.rotation.y = 0.8 + t * 0.85;
    left.barHolder.rotation.y = left.hero.rotation.y;

    // Right bar smoothly billboards toward the viewer/camera
    right.hero.rotation.y = -0.3 + Math.sin(t * 0.6) * 0.25;
    right.barHolder.lookAt(camera.position);

    const from = new THREE.Vector3(cx, 0.32, cz);
    const to = new THREE.Vector3(1.25, 1.38, -0.25);
    const d = to.clone().sub(from);
    sightline.position.copy(from).addScaledVector(d, 0.5);
    sightline.scale.y = d.length();
    sightline.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 08 Quaternions                                                      */
/* ------------------------------------------------------------------ */
function quaternions(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [0.4, 3.0, 8.0], look: [0, 0.92, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  const start = new THREE.Quaternion();
  const end = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.36, (135 * Math.PI) / 180, Math.PI * 0.18));

  // Left: Euler plane inside ink gimbal rings (wobbly detour)
  const leftOrigin = new THREE.Vector3(-1.42, 1.16, 0);
  const leftPlane = miniPlane(C.white, C.ink);
  leftPlane.scale.setScalar(1.22);
  leftPlane.position.copy(leftOrigin);
  scene.add(leftPlane);
  shadow(scene, -1.42, 0, 0.72, 0.9);

  // Bold 3D ink gimbal rings around left plane showing Euler gimbal entanglement
  const gimbal1 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.026, 10, 48), mat(C.ink, { basic: true, opacity: 0.85 }));
  gimbal1.position.copy(leftOrigin);
  gimbal1.userData.noOutline = true;
  const gimbal2 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.024, 10, 48), mat(C.secondary, { basic: true, opacity: 0.8 }));
  gimbal2.rotation.y = Math.PI / 2;
  gimbal2.position.copy(leftOrigin);
  gimbal2.userData.noOutline = true;
  scene.add(gimbal1, gimbal2);

  // Right: Quaternion SLERP plane gliding smoothly along bold vermilion geodesic arc
  const rightOrigin = new THREE.Vector3(1.42, 1.16, 0);
  const rightPlane = miniPlane(C.white, C.accent);
  rightPlane.scale.setScalar(1.22);
  rightPlane.position.copy(rightOrigin);
  scene.add(rightPlane);
  shadow(scene, 1.42, 0, 0.62, 0.85);

  const tipOffset = new THREE.Vector3(0.68, 0, 0);
  const sample = (slerp: boolean, count = 64) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= count; i += 1) {
      const s = i / count;
      const q = new THREE.Quaternion();
      if (slerp) {
        q.copy(start).slerp(end, s);
      } else {
        const e = new THREE.Euler().setFromQuaternion(end);
        q.setFromEuler(new THREE.Euler(e.x * s, e.y * s * 2.35, e.z * s));
      }
      pts.push(tipOffset.clone().applyQuaternion(q));
    }
    return pts;
  };

  const eulerPts = sample(false).map((p) => p.add(leftOrigin));
  const slerpPts = sample(true).map((p) => p.add(rightOrigin));
  scene.add(polyline(eulerPts, C.secondary, 0.75));
  // Thick vermilion tube for the SLERP shortest arc
  const slerpTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slerpPts), 48, 0.022, 8, false),
    mat(C.accent, { basic: true })
  );
  slerpTube.userData.noOutline = true;
  scene.add(slerpTube);

  const update = (t: number) => {
    const cycle = 4.0;
    const p = ((t + 1.4) % cycle) / cycle;
    const turn = clamp((p - 0.12) / 0.62);
    const eased = turn * turn * (3 - 2 * turn);

    const e = new THREE.Euler().setFromQuaternion(end);
    const qEuler = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.x * eased, e.y * eased * 2.35, e.z * eased));
    const qSlerp = start.clone().slerp(end, eased);

    leftPlane.quaternion.copy(qEuler);
    rightPlane.quaternion.copy(qSlerp);
    gimbal1.rotation.z = eased * 1.4;
    gimbal2.rotation.x = eased * 1.8;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 09 Z-fighting                                                       */
/* ------------------------------------------------------------------ */
function makeZFightTexture(broken: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 256);

  if (broken) {
    // Unmistakable jagged coplanar depth-fighting tears between ink & vermilion stripes
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? "#c83214" : "#332b29";
      const jag = Math.sin(y * 0.17) * 44 + Math.cos(y * 0.43) * 28;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(135 + jag, y);
      ctx.lineTo(110 - jag * 0.5, y + 6);
      ctx.lineTo(0, y + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = y % 24 === 0 ? "#332b29" : "#c83214";
      ctx.fillRect(150 + jag * 0.4, y, 106, 4);
    }
  } else {
    // Clean vermilion studio tile with crisp inner border
    ctx.fillStyle = "#c83214";
    ctx.fillRect(14, 14, 228, 228);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(36, 36, 184, 184);
    ctx.fillStyle = "#c83214";
    ctx.fillRect(72, 72, 112, 112);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function zFighting(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [0.6, 3.2, 7.6], look: [0, 0.45, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  const brokenTex = makeZFightTexture(true);
  const cleanTex = makeZFightTexture(false);

  // Left block: coplanar surfaces fighting for the same Z depth
  const leftBase = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.42, 1.85, 3, 0.06), mat(C.stone));
  leftBase.position.set(-1.32, 0.21, 0);
  scene.add(leftBase);

  const leftTear = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 1.42),
    new THREE.MeshBasicMaterial({ map: brokenTex, toneMapped: false })
  );
  leftTear.rotation.x = -Math.PI / 2;
  leftTear.position.set(-1.32, 0.425, 0);
  leftTear.userData.noOutline = true;
  scene.add(leftTear);

  // Right block: cleanly lifted offset decal with crisp gap & shadow
  const rightBase = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.42, 1.85, 3, 0.06), mat(C.stone));
  rightBase.position.set(1.32, 0.21, 0);
  scene.add(rightBase);

  const gapShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.58, 1.44),
    mat(OUTLINE_INK, { basic: true, opacity: 0.16 })
  );
  gapShadow.rotation.x = -Math.PI / 2;
  gapShadow.position.set(1.32, 0.425, 0);
  gapShadow.userData.noOutline = true;
  scene.add(gapShadow);

  const rightPlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.06, 1.42),
    [
      mat(C.ink, { basic: true }),
      mat(C.ink, { basic: true }),
      new THREE.MeshBasicMaterial({ map: cleanTex, toneMapped: false }),
      mat(C.ink, { basic: true }),
      mat(C.ink, { basic: true }),
      mat(C.ink, { basic: true })
    ]
  );
  rightPlate.position.set(1.32, 0.62, 0);
  rightPlate.userData.noOutline = true;
  scene.add(rightPlate);

  // Little vermilion offset bracket showing the Z-bias gap on the right
  scene.add(arrow3(new THREE.Vector3(2.22, 0.42, 0.72), new THREE.Vector3(2.22, 0.64, 0.72), 0.015, C.accent));

  const update = (t: number) => {
    // Flicker left tear horizontally/rotationally to evoke live Z-buffer fighting
    const flick = Math.floor(t * 14) % 2;
    leftTear.rotation.z = flick === 0 ? 0 : Math.PI;
    leftTear.position.y = 0.425 + Math.sin(t * 30) * 0.004;
    rightPlate.position.y = 0.62 + Math.sin(t * 1.8) * 0.03;
  };

  const demo = createDemo(scene, camera, update);
  return {
    ...demo,
    dispose() {
      brokenTex.dispose();
      cleanTex.dispose();
      demo.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 10 Octahedral impostor                                              */
/* ------------------------------------------------------------------ */
function makeImpostorSheet(size = 512, cells = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  const cell = size / cells;

  for (let row = 0; row < cells; row += 1) {
    for (let col = 0; col < cells; col += 1) {
      const cx = col * cell + cell / 2;
      const baseY = row * cell + cell * 0.84;
      const squash = 1 - row * 0.09;
      const lean = (col - (cells - 1) / 2) * 0.06 * cell;

      ctx.strokeStyle = "#d6d6df";
      ctx.lineWidth = 3;
      ctx.strokeRect(col * cell + 2, row * cell + 2, cell - 4, cell - 4);

      // Trunk
      ctx.fillStyle = "#332b29";
      ctx.fillRect(cx - cell * 0.05 + lean * 0.4, baseY - cell * 0.24, cell * 0.1, cell * 0.24);

      // Layered cel tree silhouette
      ctx.fillStyle = "#525258";
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.4, baseY - cell * 0.74 * squash);
      ctx.lineTo(cx + cell * 0.3 * squash + lean * 0.5, baseY - cell * 0.24);
      ctx.lineTo(cx - cell * 0.3 * squash + lean * 0.5, baseY - cell * 0.24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#332b29";
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.6, baseY - cell * 0.74 * squash);
      ctx.lineTo(cx + cell * 0.14 * squash + lean * 0.6, baseY - cell * 0.24);
      ctx.lineTo(cx - cell * 0.26 * squash + lean * 0.4, baseY - cell * 0.24);
      ctx.closePath();
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function octahedralImpostor(): Demo {
  const { scene, camera } = axo({ w: 6.6, h: 4.1, pos: [1.0, 3.1, 8.0], look: [0.15, 0.92, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  // Left: real 3D miniature tree inside a clean faceted hemisphere dome
  const domeCenter = new THREE.Vector3(-1.05, 0.04, 0.05);
  const tree = miniTree(1.2, 2, 12, C.white);
  tree.position.copy(domeCenter);
  scene.add(tree);
  shadow(scene, domeCenter.x, domeCenter.z, 0.52, 0.85);

  const domeGeo = new THREE.SphereGeometry(1.22, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeWire = new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), lineMat(C.secondary, 0.45));
  domeWire.position.copy(domeCenter);
  scene.add(domeWire);

  // Orbiting mini-camera sliding over the hemisphere dome
  const orbitCam = miniCamera(0.62);
  scene.add(orbitCam);

  const sightRay = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), mat(C.accent, { basic: true }));
  sightRay.userData.noOutline = true;
  scene.add(sightRay);

  // Right: 3D studio easel holding the 4x4 octahedral sprite atlas sheet
  const sheetTex = makeImpostorSheet(512, 4);
  const easel = new THREE.Group();
  easel.position.set(1.52, 1.05, -0.05);
  easel.rotation.y = -0.32;
  scene.add(easel);

  const boardSize = 1.66;
  const board = new THREE.Mesh(new RoundedBoxGeometry(boardSize + 0.14, boardSize + 0.14, 0.1, 2, 0.04), mat(C.ink));
  easel.add(board);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(boardSize, boardSize),
    new THREE.MeshBasicMaterial({ map: sheetTex, toneMapped: false })
  );
  face.position.z = 0.056;
  face.userData.noOutline = true;
  easel.add(face);

  // Vermilion active-cell highlight frame on the 4x4 sprite sheet
  const cellW = boardSize / 4;
  const highlight = wireBox(cellW + 0.03, cellW + 0.03, 0.05, C.accent, 1);
  highlight.position.z = 0.065;
  easel.add(highlight);

  // Stand leg under easel
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 8), mat(C.stone));
  leg.position.set(0, -boardSize / 2 - 0.15, 0);
  easel.add(leg);

  const update = (t: number) => {
    const az = t * 0.65 + 0.6;
    const el = 0.45 + Math.sin(t * 0.45) * 0.25;
    const mx = domeCenter.x + Math.cos(az) * Math.cos(el) * 1.24;
    const my = domeCenter.y + Math.sin(el) * 1.24;
    const mz = domeCenter.z + Math.sin(az) * Math.cos(el) * 1.24;
    orbitCam.position.set(mx, my, mz);
    const target = new THREE.Vector3(domeCenter.x, domeCenter.y + 0.55, domeCenter.z);
    orbitCam.lookAt(target);
    orbitCam.rotateY(-Math.PI / 2);

    const d = target.clone().sub(orbitCam.position);
    sightRay.position.copy(orbitCam.position).addScaledVector(d, 0.5);
    sightRay.scale.y = d.length();
    sightRay.quaternion.setFromUnitVectors(UP, d.normalize());

    // Map azimuth/elevation to active cell in the 4x4 sheet
    const col = Math.floor((((az % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 4);
    const row = clamp(Math.floor((el / (Math.PI / 2)) * 4), 0, 3);
    highlight.position.set(-boardSize / 2 + (col + 0.5) * cellW, boardSize / 2 - (row + 0.5) * cellW, 0.07);
  };

  const demo = createDemo(scene, camera, update);
  return {
    ...demo,
    dispose() {
      sheetTex.dispose();
      demo.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 11 Parallax occlusion mapping                                       */
/* ------------------------------------------------------------------ */
function parallaxOcclusionMapping(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.1, 7.6], look: [0, 0.72, 0] });
  slab(scene, { w: 5.3, d: 3.1, r: 0.42 });

  // A completely FLAT thin top quad (true polygon) with a cutaway box beneath showing the fake virtual heightfield!
  const topSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.85),
    mat(C.white, { basic: true, opacity: 0.42, side: THREE.DoubleSide })
  );
  topSurface.rotation.x = -Math.PI / 2;
  topSurface.position.set(0.25, 0.96, 0);
  topSurface.userData.noOutline = true;
  scene.add(topSurface);

  const flatQuadWire = wireBox(3.2, 0.02, 1.85, OUTLINE_INK, 0.92);
  flatQuadWire.position.set(0.25, 0.96, 0);
  scene.add(flatQuadWire);

  // Virtual heightfield carved inside the recessed cutaway tray below the flat quad
  const steps = [
    { x: -0.92, h: 0.82, c: C.stone },
    { x: -0.14, h: 0.36, c: C.surfaceDeep },
    { x: 0.64, h: 0.66, c: C.stone },
    { x: 1.42, h: 0.28, c: C.surfaceDeep }
  ];
  const halfW = 0.38;
  steps.forEach((s) => {
    const block = new THREE.Mesh(new RoundedBoxGeometry(halfW * 2 - 0.04, s.h, 1.5, 2, 0.04), mat(s.c));
    block.position.set(s.x, s.h / 2, 0);
    scene.add(block);
  });

  const heightAt = (x: number) => {
    for (const s of steps) {
      if (Math.abs(x - s.x) <= halfW) return s.h;
    }
    return 0.08;
  };

  // Miniature camera mounted on a grounded stone tripod stand on the left
  const camPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 1.82, 10), mat(C.ink));
  camPost.position.set(-1.95, 0.91, 0.2);
  const camFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.1, 14), mat(C.stone));
  camFoot.position.set(-1.95, 0.05, 0.2);
  scene.add(camPost, camFoot);
  const cam = miniCamera(0.75);
  cam.position.set(-1.95, 1.88, 0.2);
  cam.rotation.z = -0.68;
  scene.add(cam);

  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), mat(C.accent, { basic: true }));
  ray.userData.noOutline = true;
  scene.add(ray);

  const entryDot = sphere(0.055, C.ink);
  const hitDot = sphere(0.085, C.accent);
  scene.add(entryDot, hitDot);

  const stepDots = Array.from({ length: 6 }, () => {
    const d = sphere(0.036, C.accent);
    scene.add(d);
    return d;
  });

  const origin = new THREE.Vector3(-1.72, 1.72, 0.2);
  const dir = new THREE.Vector3();
  const probe = new THREE.Vector3();

  const update = (t: number) => {
    const aimX = 0.25 + Math.sin(t * 0.6) * 0.45;
    dir.set(aimX - origin.x, 0.25 - origin.y, -0.2).normalize();

    // Entry point on flat top surface y = 0.96
    const entryT = (0.96 - origin.y) / dir.y;
    entryDot.position.copy(origin).addScaledVector(dir, entryT);

    // Raymarch down through virtual heightfield
    let hitT = 3.2;
    for (let i = 1; i <= 80; i += 1) {
      const d = entryT + i * 0.035;
      probe.copy(origin).addScaledVector(dir, d);
      if (probe.y <= heightAt(probe.x)) {
        hitT = d;
        break;
      }
    }

    ray.position.copy(origin).addScaledVector(dir, hitT / 2);
    ray.scale.y = hitT;
    ray.quaternion.setFromUnitVectors(UP, dir);
    hitDot.position.copy(origin).addScaledVector(dir, hitT);

    const span = hitT - entryT;
    stepDots.forEach((dot, idx) => {
      const f = (idx + 1) / (stepDots.length + 1);
      dot.position.copy(origin).addScaledVector(dir, entryT + span * f);
      dot.scale.setScalar(0.85 + Math.max(0, Math.sin(t * 5 - idx * 0.8)) * 0.45);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 12 Raymarching (SDF)                                                */
/* ------------------------------------------------------------------ */
function raymarching(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.3, 3.4, 7.8], look: [0.05, 0.72, 0] });
  roundPlinth(scene, { r: 2.2 });

  // Miniature camera emitter on left
  const cam = miniCamera(0.76);
  cam.position.set(-1.62, 0.72, 0.45);
  cam.rotation.y = 0.24;
  scene.add(cam);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.72, 10), mat(C.stone));
  stand.position.set(-1.62, 0.36, 0.45);
  scene.add(stand);

  // Target SDF capsule sculpture on right
  const radius = 0.36;
  const axisA = new THREE.Vector3(0.95, 0.36, -0.15);
  const axisB = new THREE.Vector3(0.95, 1.08, -0.15);
  const ab = axisB.clone().sub(axisA);

  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(radius, 0.72, 8, 24), mat(C.white));
  capsule.position.set(0.95, 0.72, -0.15);
  scene.add(capsule);
  shadow(scene, 0.95, -0.15, 0.46, 0.9);

  // Nearby secondary SDF orb below the ray path so sphere-tracing naturally takes 4-5 clear visible steps!
  const orbCenter = new THREE.Vector3(-0.22, 0.34, 0.16);
  const orbRadius = 0.28;
  const orb = sphere(orbRadius, C.stone);
  orb.position.copy(orbCenter);
  scene.add(orb);
  shadow(scene, orbCenter.x, orbCenter.z, 0.3, 0.85);

  const ap = new THREE.Vector3();
  const sdf = (p: THREE.Vector3) => {
    ap.copy(p).sub(axisA);
    const h = clamp(ap.dot(ab) / ab.lengthSq(), 0, 1);
    const dx = ap.x - ab.x * h;
    const dy = ap.y - ab.y * h;
    const dz = ap.z - ab.z * h;
    const dCap = Math.sqrt(dx * dx + dy * dy + dz * dz) - radius;
    const dOrb = p.distanceTo(orbCenter) - orbRadius;
    return Math.min(dCap, dOrb);
  };

  // Concentric billboard sphere-tracing rings + step center dots
  const circlePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 56; i += 1) {
    const a = (i / 56) * Math.PI * 2;
    circlePoints.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
  }
  const steps = Array.from({ length: 5 }, () => {
    const ringLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(circlePoints),
      new THREE.LineBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.7, toneMapped: false })
    );
    const dot = sphere(0.045, C.ink);
    scene.add(ringLine, dot);
    return { ringLine, dot };
  });

  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), mat(C.accent, { basic: true }));
  ray.userData.noOutline = true;
  scene.add(ray);
  const hitDot = sphere(0.08, C.accent);
  scene.add(hitDot);

  const origin = new THREE.Vector3(-1.35, 0.86, 0.45);
  const aim = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const walker = new THREE.Vector3();

  const update = (t: number) => {
    aim.set(0.95, 0.76 + Math.sin(t * 0.55) * 0.14, -0.15);
    dir.copy(aim).sub(origin).normalize();
    walker.copy(origin);
    const marched: { pos: THREE.Vector3; dist: number }[] = [];
    for (let i = 0; i < 16; i += 1) {
      const dist = sdf(walker);
      if (marched.length < steps.length) marched.push({ pos: walker.clone(), dist });
      if (dist < 0.02) break;
      walker.addScaledVector(dir, Math.max(dist, 0.04));
    }

    const travelled = Math.max(0.05, origin.distanceTo(walker));
    ray.position.copy(origin).addScaledVector(dir, travelled / 2);
    ray.scale.y = travelled;
    ray.quaternion.setFromUnitVectors(UP, dir);
    hitDot.position.copy(walker);
    hitDot.scale.setScalar(1 + Math.sin(t * 5) * 0.1);

    const active = Math.floor(t * 2.1) % steps.length;
    steps.forEach((s, idx) => {
      if (idx >= marched.length) {
        s.ringLine.visible = false;
        s.dot.visible = false;
        return;
      }
      s.ringLine.visible = true;
      s.dot.visible = true;
      s.ringLine.position.copy(marched[idx].pos);
      s.ringLine.quaternion.copy(camera.quaternion);
      const r = clamp(Math.abs(marched[idx].dist), 0.06, 0.85);
      s.ringLine.scale.setScalar(r);
      s.dot.position.copy(marched[idx].pos);
      const m = s.ringLine.material as THREE.LineBasicMaterial;
      m.color.setHex(idx === active ? C.accent : C.ink);
      m.opacity = idx === active ? 0.98 : 0.72;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 13 Software analytic raytracing                                     */
/* ------------------------------------------------------------------ */
function analyticRaytracing(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.3, 3.3, 7.8], look: [0.05, 0.72, 0] });
  roundPlinth(scene, { r: 2.2 });

  // Mirror sphere on a sleek stone collar
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 0.14, 24), mat(C.stone));
  stand.position.set(0.32, 0.07, -0.05);
  scene.add(stand);

  const centre = new THREE.Vector3(0.32, 0.84, -0.05);
  const radius = 0.72;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 24),
    mat(C.white, { basic: true, opacity: 0.42 })
  );
  ball.position.copy(centre);
  ball.userData.noOutline = true;
  scene.add(ball);

  // Crisp silhouette wireframe equator & meridian showing analytic sphere equation |p - c|^2 = r^2
  const eq = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.014, 8, 48), mat(C.ink, { basic: true, opacity: 0.85 }));
  eq.rotation.x = Math.PI / 2;
  eq.position.copy(centre);
  eq.userData.noOutline = true;
  const mer = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.014, 8, 48), mat(C.ink, { basic: true, opacity: 0.85 }));
  mer.position.copy(centre);
  mer.userData.noOutline = true;
  const centerDot = sphere(0.065, C.ink);
  centerDot.position.copy(centre);
  const radVec = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), mat(C.ink, { basic: true }));
  radVec.userData.noOutline = true;
  const exitDot = sphere(0.075, C.ink);
  scene.add(eq, mer, centerDot, radVec, exitDot);

  // Miniature camera emitter mounted on a grounded stone tripod post on the left
  const camPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.5, 10), mat(C.ink));
  camPost.position.set(-1.72, 0.75, 0.15);
  const camFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.09, 14), mat(C.stone));
  camFoot.position.set(-1.72, 0.045, 0.15);
  scene.add(camPost, camFoot);
  const cam = miniCamera(0.7);
  cam.position.set(-1.72, 1.56, 0.15);
  cam.rotation.z = -0.35;
  scene.add(cam);

  const incoming = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), mat(C.accent, { basic: true }));
  const bounce = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), mat(C.accent, { basic: true }));
  incoming.userData.noOutline = true;
  bounce.userData.noOutline = true;
  scene.add(incoming, bounce);

  const normalArrow = arrow3(new THREE.Vector3(), new THREE.Vector3(0, 0.58, 0), 0.015, C.ink);
  scene.add(normalArrow);

  const hitDot = sphere(0.085, C.accent);
  scene.add(hitDot);

  const arcPoints = Array.from({ length: 24 }, () => new THREE.Vector3());
  const arc = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPoints),
    lineMat(C.accent, 0.95)
  );
  scene.add(arc);

  const origin = new THREE.Vector3(-1.45, 1.48, 0.15);
  const aim = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const oc = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const reflected = new THREE.Vector3();
  const arcDir = new THREE.Vector3();

  const place = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const delta = to.clone().sub(from);
    const length = Math.max(0.02, delta.length());
    mesh.position.copy(from).addScaledVector(delta, 0.5);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(UP, delta.normalize());
  };

  const update = (t: number) => {
    aim.set(centre.x + 0.02, centre.y + 0.54 + Math.sin(t * 0.55) * 0.12, centre.z + 0.18);
    dir.copy(aim).sub(origin).normalize();

    oc.copy(origin).sub(centre);
    const b = oc.dot(dir);
    const c = oc.dot(oc) - radius * radius;
    const disc = b * b - c;
    if (disc <= 0) return;
    const distance = -b - Math.sqrt(disc);
    if (distance <= 0) return;

    hit.copy(origin).addScaledVector(dir, distance);
    normal.copy(hit).sub(centre).normalize();
    reflected.copy(dir).addScaledVector(normal, -2 * dir.dot(normal)).normalize();

    const exitDist = -b + Math.sqrt(disc);
    const exitPt = origin.clone().addScaledVector(dir, exitDist);
    exitDot.position.copy(exitPt);
    place(radVec, centre, hit);
    place(incoming, origin, hit);
    place(bounce, hit, hit.clone().addScaledVector(reflected, 1.15));
    normalArrow.position.copy(hit);
    normalArrow.quaternion.setFromUnitVectors(UP, normal);
    hitDot.position.copy(hit);
    hitDot.scale.setScalar(1 + Math.sin(t * 5) * 0.08);

    const from = dir.clone().multiplyScalar(-1);
    for (let i = 0; i < arcPoints.length; i += 1) {
      const s = i / (arcPoints.length - 1);
      arcDir.copy(from).lerp(reflected, s).normalize();
      arcPoints[i].copy(hit).addScaledVector(arcDir, 0.42);
    }
    const attr = arc.geometry.getAttribute("position") as THREE.BufferAttribute;
    arcPoints.forEach((p, idx) => attr.setXYZ(idx, p.x, p.y, p.z));
    attr.needsUpdate = true;
    arc.geometry.computeBoundingSphere();
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 14 Global illumination (Cornell Box color bleed!)                   */
/* ------------------------------------------------------------------ */
function globalIllumination(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.6, 3.2, 7.6], look: [0, 0.82, 0] });
  slab(scene, { w: 5.2, d: 3.2, r: 0.42 });

  // Open-front miniature Cornell Box corner
  const backWall = new THREE.Mesh(new RoundedBoxGeometry(2.85, 1.75, 0.16, 2, 0.04), mat(C.white));
  backWall.position.set(0.15, 0.88, -0.95);
  scene.add(backWall);

  // Vivid vermilion left wall that bounces red light into the room!
  const redWall = new THREE.Mesh(new RoundedBoxGeometry(0.18, 1.75, 2.05, 2, 0.04), mat(C.accent));
  redWall.position.set(-1.26, 0.88, 0.04);
  scene.add(redWall);

  // Overhead light fixture
  const lightPos = new THREE.Vector3(0.05, 1.88, -0.05);
  const bulb = sphere(0.13, C.white);
  bulb.position.copy(lightPos);
  scene.add(bulb);
  const bulbGlow = ring(0.24, C.accent, 0.85);
  bulbGlow.position.set(lightPos.x, lightPos.y - 0.02, lightPos.z);
  scene.add(bulbGlow);

  // Hero white cube in the room whose left face visibly catches the warm red bounce bleed!
  const cubePos = new THREE.Vector3(0.45, 0.44, 0.12);
  const cube = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.86, 0.86, 3, 0.07), mat(C.white));
  cube.position.copy(cubePos);
  scene.add(cube);
  shadow(scene, cubePos.x, cubePos.z, 0.58, 0.85);

  // Unmistakable warm vermilion color-bleed wash on the cube's left face + floor
  const cubeBleed = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.76),
    mat(C.accent, { basic: true, opacity: 0.45 })
  );
  cubeBleed.rotation.y = -Math.PI / 2;
  cubeBleed.position.set(cubePos.x - 0.435, cubePos.y, cubePos.z);
  cubeBleed.userData.noOutline = true;
  scene.add(cubeBleed);

  const floorBleed = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.7),
    mat(C.accent, { basic: true, opacity: 0.18 })
  );
  floorBleed.rotation.x = -Math.PI / 2;
  floorBleed.position.set(-0.55, 0.008, 0.05);
  floorBleed.userData.noOutline = true;
  scene.add(floorBleed);

  // Primary ray: light -> vermilion wall, then 3 bounce rays: wall -> white cube!
  const wallHit = new THREE.Vector3(-1.14, 0.96, 0.08);
  const targets = [
    new THREE.Vector3(0.02, 0.24, -0.05),
    new THREE.Vector3(0.02, 0.5, 0.14),
    new THREE.Vector3(0.18, 0.86, 0.05)
  ];
  scene.add(arrow3(lightPos, wallHit, 0.016, C.ink));
  targets.forEach((tgt) => scene.add(arrow3(wallHit, tgt, 0.015, C.accent)));

  const pulsePrimary = sphere(0.055, C.ink);
  const pulseBounce = targets.map(() => sphere(0.05, C.accent));
  scene.add(pulsePrimary, ...pulseBounce);

  const update = (t: number) => {
    const p1 = (t * 0.65) % 1;
    pulsePrimary.position.copy(lightPos).lerp(wallHit, p1);
    pulseBounce.forEach((pb, i) => {
      const s = (t * 0.5 + i * 0.33) % 1;
      pb.position.copy(wallHit).lerp(targets[i], s);
    });
    (cubeBleed.material as THREE.MeshBasicMaterial).opacity = 0.38 + Math.sin(t * 2.5) * 0.08;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 15 Subsurface scattering                                            */
/* ------------------------------------------------------------------ */
function subsurfaceScattering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.2, 7.6], look: [0, 0.82, 0] });
  roundPlinth(scene, { r: 2.15 });

  // Sculpted organic curved translucent alabaster shell/petal standing on a stone base
  const tilt = -0.28;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.16, 24), mat(C.stone));
  base.position.set(0.15, 0.08, 0.15);
  scene.add(base);

  const form = new THREE.Mesh(new RoundedBoxGeometry(1.48, 1.56, 0.34, 4, 0.16), mat(C.white));
  form.position.set(0.15, 0.92, 0.15);
  form.rotation.y = tilt;
  scene.add(form);

  const normal = new THREE.Vector3(Math.sin(tilt), 0, Math.cos(tilt));
  const front = form.position.clone().addScaledVector(normal, 0.185);
  const back = form.position.clone().addScaledVector(normal, -0.185);

  // Layered warm vermilion-to-peach subsurface bloom radiating through the thin core
  const outerBloom = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), mat(C.accentSoft, { basic: true, opacity: 0.45 }));
  outerBloom.scale.set(0.82, 1.12, 1);
  outerBloom.position.copy(front).addScaledVector(normal, 0.004);
  outerBloom.rotation.y = tilt;
  outerBloom.userData.noOutline = true;
  scene.add(outerBloom);

  const midBloom = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), mat(C.accentWarm, { basic: true, opacity: 0.65 }));
  midBloom.scale.set(0.78, 1.15, 1);
  midBloom.position.copy(front).addScaledVector(normal, 0.01);
  midBloom.rotation.y = tilt;
  midBloom.userData.noOutline = true;
  scene.add(midBloom);

  const innerCore = new THREE.Mesh(new THREE.CircleGeometry(0.22, 36), mat(C.accent, { basic: true, opacity: 0.92 }));
  innerCore.scale.set(0.75, 1.18, 1);
  innerCore.position.copy(front).addScaledVector(normal, 0.016);
  innerCore.rotation.y = tilt;
  innerCore.userData.noOutline = true;
  scene.add(innerCore);

  // Backlight vermilion sun orb behind the shell + incoming light rays
  const lightHome = new THREE.Vector3(-0.78, 1.62, -0.95);
  const sun = sphere(0.22, C.accent);
  sun.position.copy(lightHome);
  scene.add(sun);

  const ray1 = arrow3(lightHome, back.clone().add(new THREE.Vector3(0, 0.2, 0)), 0.016, C.accent);
  const ray2 = arrow3(lightHome, back.clone().add(new THREE.Vector3(-0.18, -0.15, 0)), 0.012, C.accent);
  scene.add(ray1, ray2);

  const update = (t: number) => {
    sun.position.y = lightHome.y + Math.sin(t * 1.4) * 0.06;
    sun.scale.setScalar(1 + Math.sin(t * 3.2) * 0.07);
    const pulse = 1 + Math.sin(t * 2.6) * 0.09;
    outerBloom.scale.set(0.82 * pulse, 1.12 * pulse, 1);
    midBloom.scale.set(0.78 * pulse, 1.15 * pulse, 1);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 16 Volumetrics (Architectural arch with angled god-ray shafts!)     */
/* ------------------------------------------------------------------ */
function volumetrics(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.7, 3.2, 7.6], look: [0.05, 0.85, 0] });
  slab(scene, { w: 5.2, d: 3.1, r: 0.42 });

  // Charming miniature architectural temple wall with tall window slit on left-back
  const wallLeft = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.85, 0.72, 2, 0.05), mat(C.white));
  wallLeft.position.set(-1.32, 0.925, -0.78);
  scene.add(wallLeft);

  const wallRight = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.85, 0.72, 2, 0.05), mat(C.white));
  wallRight.position.set(-1.32, 0.925, 0.78);
  scene.add(wallRight);

  const lintel = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.36, 2.32, 2, 0.05), mat(C.white));
  lintel.position.set(-1.32, 1.86, 0);
  scene.add(lintel);

  // Bright vermilion sun orb peeking behind the archway
  const sun = sphere(0.24, C.accent);
  sun.position.set(-2.15, 1.72, -0.2);
  scene.add(sun);

  // Three angled translucent vermilion god-ray shafts streaming through the arch onto the plinth!
  const shafts: THREE.Mesh[] = [];
  const shaftSpecs = [
    { z: -0.28, len: 2.85, rTop: 0.14, rBot: 0.34, op: 0.24 },
    { z: 0.02, len: 3.05, rTop: 0.18, rBot: 0.42, op: 0.3 },
    { z: 0.3, len: 2.75, rTop: 0.13, rBot: 0.32, op: 0.22 }
  ];
  shaftSpecs.forEach((s) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(s.rTop, s.rBot, s.len, 16, 1, true),
      mat(C.accent, { basic: true, opacity: s.op, side: THREE.DoubleSide })
    );
    shaft.userData.noOutline = true;
    shaft.position.set(-0.22, 0.88, s.z);
    shaft.rotation.z = 0.88;
    scene.add(shaft);
    shafts.push(shaft);

    // Warm light pool on the plinth floor where the shaft lands
    const pool = new THREE.Mesh(new THREE.CircleGeometry(s.rBot * 0.95, 24), mat(C.accent, { basic: true, opacity: 0.24 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.95, 0.008, s.z);
    pool.scale.set(1.4, 0.75, 1);
    pool.userData.noOutline = true;
    scene.add(pool);
  });

  // Floating dust motes sparkling inside the volumetric beam
  const motes = Array.from({ length: 12 }, (_, i) => {
    const mote = sphere(0.036, i % 2 === 0 ? C.accent : C.white);
    scene.add(mote);
    return {
      mesh: mote,
      baseX: -0.95 + (i / 11) * 2.15,
      baseY: 1.38 - (i / 11) * 1.15 + ((i % 3) - 1) * 0.14,
      baseZ: ((i % 5) - 2) * 0.18,
      phase: i * 1.1
    };
  });

  const update = (t: number) => {
    sun.scale.setScalar(1 + Math.sin(t * 2.8) * 0.06);
    shafts.forEach((sh, i) => {
      (sh.material as THREE.MeshBasicMaterial).opacity = shaftSpecs[i].op + Math.sin(t * 2.0 + i) * 0.04;
    });
    motes.forEach((m) => {
      m.mesh.position.set(
        m.baseX + Math.sin(t * 0.9 + m.phase) * 0.08,
        m.baseY + Math.cos(t * 1.2 + m.phase) * 0.07,
        m.baseZ
      );
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 17 Exponential fog (High-contrast ink-to-mist receding pines!)      */
/* ------------------------------------------------------------------ */
function exponentialFog(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.1, 7.6], look: [0.08, 0.75, -0.05] });
  slab(scene, { w: 5.3, d: 3.6, r: 0.42, color: C.white });

  // Receding avenue of 5 miniature pine trees fading from bold dark ink -> charcoal -> pale mist!
  const cNear = new THREE.Color(C.ink);
  const cMist = new THREE.Color(C.surface);
  const zPositions = [1.32, 0.68, 0.02, -0.64, -1.3];
  const xPositions = [-1.45, -0.82, -0.18, 0.42, 0.95];

  zPositions.forEach((z, idx) => {
    const dist = idx / (zPositions.length - 1);
    const fogFactor = 1 - Math.exp(-2.0 * dist);
    const tone = cNear.clone().lerp(cMist, fogFactor * 0.82).getHex();
    const x = xPositions[idx];
    const scale = 1.22 - idx * 0.12;

    const tree = miniTree(scale, 2, 10, tone);
    tree.position.set(x, 0, z);
    if (idx >= 3) {
      tree.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) m.userData.noOutline = true;
      });
    }
    scene.add(tree);
  });

  // Soft translucent mist veil planes rising in the back half
  [-0.35, -0.95].forEach((z, i) => {
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.45),
      mat(C.bg, { basic: true, opacity: 0.3 + i * 0.16, side: THREE.DoubleSide })
    );
    veil.position.set(-0.25, 0.72, z);
    veil.userData.noOutline = true;
    scene.add(veil);
  });

  // Broadside 3D vermilion exponential falloff curve standing cleanly along the back edge!
  const curvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i += 1) {
    const frac = i / 36;
    const x = -1.65 + frac * 3.3;
    const rise = 1 - Math.exp(-3.4 * frac);
    curvePts.push(new THREE.Vector3(x, 0.12 + rise * 1.38, -1.42));
  }
  const curveTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 40, 0.032, 8, false),
    mat(C.accent, { basic: true })
  );
  curveTube.userData.noOutline = true;
  scene.add(curveTube);

  scene.add(polyline([new THREE.Vector3(-1.65, 0.08, -1.42), new THREE.Vector3(1.65, 0.08, -1.42)], C.ink, 0.65));

  const marker = sphere(0.09, C.accent);
  scene.add(marker);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), mat(C.accent, { basic: true }));
  stem.userData.noOutline = true;
  scene.add(stem);

  const update = (t: number) => {
    const p = (t * 0.16 + 0.36) % 1;
    const x = -1.65 + p * 3.3;
    const rise = 1 - Math.exp(-3.4 * p);
    const y = 0.12 + rise * 1.38;
    marker.position.set(x, y, -1.42);
    const len = Math.max(0.04, y - 0.08);
    stem.position.set(x, 0.08 + len / 2, -1.42);
    stem.scale.y = len;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 18 Ambient occlusion                                                */
/* ------------------------------------------------------------------ */
function ambientOcclusion(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [-1.4, 3.3, 7.6], look: [0, 0.62, 0] });
  slab(scene, { w: 5.1, d: 3.3, r: 0.42 });

  // Open L-alcove facing the camera so the deep corner crease & floor contact shadow are 100% unobstructed
  const backWall = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.28, 0.55, 3, 0.06), mat(C.white));
  backWall.position.set(0.15, 0.64, -0.68);
  scene.add(backWall);

  const sideWall = new THREE.Mesh(new RoundedBoxGeometry(0.55, 1.28, 1.85, 3, 0.06), mat(C.white));
  sideWall.position.set(1.18, 0.64, 0.05);
  scene.add(sideWall);

  // Tucked companion cube in the corner showing crisp contact shadow pooling
  const crate = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.58, 0.58, 2, 0.05), mat(C.stone));
  crate.position.set(-0.55, 0.29, -0.05);
  scene.add(crate);

  // Rich 3-tier cel-shaded AO gradient in the inner vertical crease & along the floor seam
  const addAOStrip = (w: number, h: number, d: number, x: number, y: number, z: number, op: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(OUTLINE_INK, { basic: true, opacity: op }));
    m.position.set(x, y, z);
    m.userData.noOutline = true;
    scene.add(m);
  };
  addAOStrip(0.18, 1.26, 0.18, 0.86, 0.63, -0.36, 0.86);
  addAOStrip(0.38, 1.26, 0.38, 0.78, 0.63, -0.28, 0.34);
  addAOStrip(2.35, 0.09, 0.28, 0.05, 0.045, -0.34, 0.65);
  addAOStrip(0.28, 0.09, 1.55, 0.84, 0.045, 0.15, 0.65);
  addAOStrip(0.76, 0.06, 0.76, -0.55, 0.03, -0.05, 0.52);

  // Subtle breathing sky-light indicator above the open alcove
  const skyArc = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.018, 6, 32, Math.PI), mat(C.accent, { basic: true, opacity: 0.75 }));
  skyArc.position.set(0.1, 1.55, 0.1);
  skyArc.userData.noOutline = true;
  scene.add(skyArc);

  const update = (t: number) => {
    skyArc.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 19 Depth of field (Camera + sharp hero pawn + bokeh pawns!)         */
/* ------------------------------------------------------------------ */
function depthOfField(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.0, 7.8], look: [0.05, 0.68, -0.05] });
  slab(scene, { w: 5.4, d: 3.4, r: 0.42 });

  // Miniature camera at front-left looking diagonally across 3 pawns
  const cam = miniCamera(0.82);
  cam.position.set(-2.0, 0.12, 1.05);
  cam.rotation.y = 0.42;
  scene.add(cam);
  shadow(scene, -2.0, 1.05, 0.36, 0.85);

  // Foreground out-of-focus blurred pawn
  const fg = pawn({ bodyColor: C.stone, headColor: C.stone, scale: 0.95 });
  fg.position.set(-0.92, 0, 0.62);
  fg.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.userData.noOutline = true;
      const matCopy = (m.material as THREE.Material).clone() as THREE.MeshToonMaterial;
      matCopy.transparent = true;
      matCopy.opacity = 0.45;
      m.material = matCopy;
    }
  });
  scene.add(fg);

  // Midground RAZOR-SHARP hero pawn in the focal plane!
  const hero = pawn({ accent: true, scale: 1.12 });
  hero.position.set(0.28, 0, -0.02);
  scene.add(hero);
  shadow(scene, 0.28, -0.02, 0.4, 0.95);

  // Background out-of-focus blurred pine tree
  const bg = miniTree(1.05, 2, 10, C.stone);
  bg.position.set(1.52, 0, -0.72);
  bg.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.userData.noOutline = true;
      const matCopy = (m.material as THREE.Material).clone() as THREE.MeshToonMaterial;
      matCopy.transparent = true;
      matCopy.opacity = 0.42;
      m.material = matCopy;
    }
  });
  scene.add(bg);

  // Soft circular bokeh discs around the blurred foreground & background subjects
  const bokehs: THREE.Mesh[] = [];
  [
    { x: -0.92, y: 0.55, z: 0.62, r: 0.48 },
    { x: -0.92, y: 0.55, z: 0.62, r: 0.64 },
    { x: 1.52, y: 0.62, z: -0.72, r: 0.52 },
    { x: 1.52, y: 0.62, z: -0.72, r: 0.7 }
  ].forEach((b) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(b.r, 32),
      mat(C.secondary, { basic: true, opacity: 0.12, side: THREE.DoubleSide })
    );
    disc.position.set(b.x, b.y, b.z);
    disc.userData.noOutline = true;
    scene.add(disc);
    bokehs.push(disc);
  });

  // Crisp vermilion focal-plane frame & ground focus ring locking onto the hero pawn
  const focusRing = ring(0.55, C.accent, 0.95);
  focusRing.position.set(0.28, 0.012, -0.02);
  scene.add(focusRing);

  const focalPlane = wireBox(0.02, 1.38, 1.38, C.accent, 0.85);
  focalPlane.position.set(0.28, 0.72, -0.02);
  focalPlane.rotation.y = 0.42;
  scene.add(focalPlane);

  const update = (t: number) => {
    focusRing.scale.setScalar(1 + Math.sin(t * 2.5) * 0.06);
    hero.position.y = Math.abs(Math.sin(t * 2.2)) * 0.05;
    bokehs.forEach((b, i) => {
      b.quaternion.copy(camera.quaternion);
      b.scale.setScalar(1 + Math.sin(t * 1.6 + i) * 0.05);
    });
  };

  return createDemo(scene, camera, update);
}

export const scenes3d: Record<string, () => Demo> = {
  raycasting,
  normals,
  "level-of-detail": levelOfDetail,
  "frustum-culling": frustumCulling,
  "fragment-shader": fragmentShader,
  "vertex-shader": vertexShader,
  billboarding,
  quaternions,
  "z-fighting": zFighting,
  "octahedral-impostor": octahedralImpostor,
  "parallax-occlusion-mapping": parallaxOcclusionMapping,
  raymarching,
  "analytic-raytracing": analyticRaytracing,
  "global-illumination": globalIllumination,
  "subsurface-scattering": subsurfaceScattering,
  volumetrics,
  "exponential-fog": exponentialFog,
  "ambient-occlusion": ambientOcclusion,
  "depth-of-field": depthOfField
};
