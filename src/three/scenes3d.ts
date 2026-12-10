import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  OUTLINE_INK,
  axo,
  clamp,
  createDemo,
  crystal,
  lineMat,
  mat,
  miniCamera,
  miniTree,
  pawn,
  polyline,
  restOn,
  ring,
  roundPlinth,
  shadow,
  slab,
  sparkleStar,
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
function miniPlane(bodyColor: number, wingColor: number, noseColor: number = C.gold) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.58, 6, 12), mat(bodyColor));
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 12), mat(noseColor));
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
/* 01 Raycasting (1:1 Hero Toon Studio Toy Diorama!)                   */
/* ------------------------------------------------------------------ */
function raycasting(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.6, 3.3, 7.6], look: [0.05, 0.68, 0] });
  roundPlinth(scene, { r: 2.28, thickness: 0.42 });

  // Sculpted cream terrace mound & tiny diorama steps matching the art direction
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.86, 0.14, 10), mat(C.cream));
  mound.position.set(0.76, 0.07, -0.02);
  scene.add(mound);

  const step1 = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.08, 0.22, 2, 0.02), mat(C.surface));
  step1.position.set(-0.42, 0.04, 0.44);
  step1.rotation.y = 0.35;
  const step2 = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.08, 0.22, 2, 0.02), mat(C.cream));
  step2.position.set(-0.22, 0.09, 0.34);
  step2.rotation.y = 0.35;
  scene.add(step1, step2);

  // Two tiered emerald & mint pine trees tucked behind the turquoise crystal
  const treeBig = miniTree(1.06, 3, 12, C.emerald);
  treeBig.position.set(1.25, 0, -0.82);
  const treeSmall = miniTree(0.84, 3, 12, C.mint);
  treeSmall.position.set(0.45, 0, -1.06);
  scene.add(treeBig, treeSmall);
  shadow(scene, 1.25, -0.82, 0.42, 0.9);
  shadow(scene, 0.45, -1.06, 0.34, 0.85);

  // Cute marigold retro movie camera observing from the front-right edge
  const camProp = miniCamera(0.74);
  camProp.position.set(1.55, 0, 0.62);
  camProp.rotation.y = 2.42;
  scene.add(camProp);
  shadow(scene, 1.55, 0.62, 0.28, 0.85);

  // Faceted cel-shaded turquoise crystal boulder with white star sparkles
  const crys = crystal(0.56, C.teal);
  crys.group.position.set(0.76, 0.61, -0.02);
  scene.add(crys.group);
  shadow(scene, 0.76, -0.02, 0.58, 0.95);

  // Cobalt-blue & coral-red swiveling toy laser turret on left
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.14, 24), mat(C.cobalt));
  turretBase.position.set(-1.18, 0.07, 0.34);
  const turretCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.1, 20), mat(C.coral));
  turretCollar.position.set(-1.18, 0.18, 0.34);
  const yokeL = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.52, 0.18, 2, 0.04), mat(C.coral));
  yokeL.position.set(-1.18, 0.46, 0.56);
  const yokeR = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.52, 0.18, 2, 0.04), mat(C.coral));
  yokeR.position.set(-1.18, 0.46, 0.12);
  scene.add(turretBase, turretCollar, yokeL, yokeR);
  shadow(scene, -1.18, 0.34, 0.56, 0.95);

  const turretHead = new THREE.Group();
  turretHead.position.set(-1.18, 0.7, 0.34);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.52, 20), mat(C.cobalt));
  drum.rotation.z = -Math.PI / 2;
  turretHead.add(drum);
  const topSight = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.11, 0.16, 2, 0.03), mat(C.coral));
  topSight.position.set(-0.04, 0.3, 0);
  turretHead.add(topSight);
  const sideDial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), mat(C.gold));
  sideDial.rotation.x = Math.PI / 2;
  sideDial.position.set(-0.02, 0.06, 0.28);
  turretHead.add(sideDial);
  const nozzle1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.22, 16), mat(C.coral));
  nozzle1.rotation.z = -Math.PI / 2;
  nozzle1.position.set(0.34, 0, 0);
  turretHead.add(nozzle1);
  const nozzle2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.18, 14), mat(C.cobalt));
  nozzle2.rotation.z = -Math.PI / 2;
  nozzle2.position.set(0.5, 0, 0);
  turretHead.add(nozzle2);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), mat(C.amber, { basic: true }));
  lens.position.set(0.59, 0, 0);
  turretHead.add(lens);
  scene.add(turretHead);

  // Glowing marigold-gold laser beam + bright inner core
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1, 10), mat(C.gold, { basic: true }));
  ray.userData.noOutline = true;
  const rayCore = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), mat(C.amber, { basic: true }));
  rayCore.userData.noOutline = true;
  scene.add(ray, rayCore);

  const hitSpark = sparkleStar(0.24, C.amber);
  const hitDot = sphere(0.075, C.coral, { basic: true });
  hitDot.userData.noOutline = true;
  const hitRing = ring(0.2, C.gold, 0.95);
  const normal = arrow3(new THREE.Vector3(), new THREE.Vector3(0, 0.64, 0), 0.018, C.coral);
  scene.add(hitSpark, hitDot, hitRing, normal);

  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3(-1.18, 0.7, 0.34);
  const dir = new THREE.Vector3();
  const end = new THREE.Vector3();
  const worldNormal = new THREE.Vector3();

  const placeBeam = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const d = to.clone().sub(from);
    const len = Math.max(0.01, d.length());
    mesh.position.copy(from).addScaledVector(d, 0.5);
    mesh.scale.y = len;
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  const update = (t: number) => {
    const target = new THREE.Vector3(
      0.76 + Math.sin(t * 0.55) * 0.16,
      0.6 + Math.sin(t * 0.72) * 0.2,
      -0.02 + Math.cos(t * 0.48) * 0.18
    );
    dir.copy(target).sub(origin).normalize();
    turretHead.lookAt(target);
    turretHead.rotateY(-Math.PI / 2);

    const muzzle = origin.clone().addScaledVector(dir, 0.58);
    // The cast must see this frame's transforms: on frame 1 the crystal's
    // matrices are not updated yet, so the beam missed and ran 5.5 units long.
    turretHead.updateMatrixWorld(true);
    crys.group.updateMatrixWorld(true);
    raycaster.set(muzzle, dir);
    const hits = raycaster.intersectObject(crys.mesh, false);
    end.copy(muzzle).addScaledVector(dir, 5.5);

    if (hits.length) {
      const point = hits[0].point;
      end.copy(point);
      hitSpark.visible = true;
      hitDot.visible = true;
      hitRing.visible = true;
      normal.visible = true;
      hitDot.position.copy(point);
      worldNormal.copy(hits[0].face!.normal).applyQuaternion(crys.group.quaternion).normalize();
      hitSpark.position.copy(point).addScaledVector(worldNormal, 0.04);
      hitSpark.quaternion.copy(camera.quaternion);
      hitSpark.rotation.z += t * 2.2;
      hitSpark.scale.setScalar(1 + Math.sin(t * 8) * 0.18);
      hitRing.position.copy(point).addScaledVector(worldNormal, 0.015);
      hitRing.lookAt(point.clone().add(worldNormal));
      hitRing.scale.setScalar(1 + Math.sin(t * 5) * 0.14);
      normal.position.copy(point);
      normal.quaternion.setFromUnitVectors(UP, worldNormal);
    } else {
      hitSpark.visible = false;
      hitDot.visible = false;
      hitRing.visible = false;
      normal.visible = false;
    }
    placeBeam(ray, muzzle, end);
    placeBeam(rayCore, muzzle, end);
    crys.group.rotation.y = 0.25 + Math.sin(t * 0.25) * 0.12;
    crys.sparkles.forEach((sp, i) => {
      sp.scale.setScalar(0.85 + Math.sin(t * 4.5 + i * 2) * 0.22);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 02 Normals                                                          */
/* ------------------------------------------------------------------ */
function normals(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.4, 7.8], look: [0.05, 0.92, 0] });
  roundPlinth(scene, { r: 2.15 });

  const geo = new THREE.IcosahedronGeometry(0.96, 1).toNonIndexed();
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mat(C.teal));
  rock.position.y = 1.02;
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
    const shaftMat = mat(C.cobalt, { basic: true, own: true });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, len - 0.12, 8), shaftMat);
    shaft.userData.noOutline = true;
    shaft.position.copy(from).addScaledVector(face.normal, (len - 0.12) * 0.5);
    shaft.quaternion.setFromUnitVectors(UP, face.normal);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.15, 10), shaftMat);
    head.userData.noOutline = true;
    head.position.copy(to);
    head.quaternion.setFromUnitVectors(UP, face.normal);
    g.add(shaft, head);
    rock.add(g);
    normalArrows.push({ group: g, localNormal: face.normal.clone(), shaft, head });
  }

  // Cheerful marigold sun orb + coral ray ticks
  const sun = new THREE.Group();
  sun.add(sphere(0.22, C.gold));
  for (let i = 0; i < 6; i += 1) {
    const ang = (i / 6) * Math.PI * 2;
    const p1 = new THREE.Vector3(Math.cos(ang) * 0.29, Math.sin(ang) * 0.29, 0);
    const p2 = new THREE.Vector3(Math.cos(ang) * 0.4, Math.sin(ang) * 0.4, 0);
    sun.add(beam(p1, p2, 0.016, C.coral));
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
      m.color.setHex(facing > 0.45 ? C.coral : C.cobalt);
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

  // Marigold retro movie camera at front-left
  const cam = miniCamera(0.95);
  cam.position.set(-2.05, 0.02, 0.72);
  cam.rotation.y = 0.26;
  scene.add(cam);
  shadow(scene, -2.05, 0.72, 0.38, 0.9);

  // Three lush pine trees stepping down in polygon detail with distance
  const specs = [
    { x: -0.78, z: 0.36, scale: 1.25, tiers: 3, segs: 16, r: 0.56, col: C.emerald },
    { x: 0.62, z: -0.02, scale: 1.05, tiers: 2, segs: 7, r: 0.48, col: C.mint },
    { x: 1.92, z: -0.38, scale: 0.88, tiers: 1, segs: 4, r: 0.4, col: C.teal }
  ];

  const trees = specs.map((s) => {
    const tGroup = miniTree(s.scale, s.tiers, s.segs, s.col);
    tGroup.position.set(s.x, 0.04, s.z);
    scene.add(tGroup);
    shadow(scene, s.x, s.z, s.r * 0.7, 0.85);

    const activeRing = ring(s.r * 1.12, C.coral, 0.95);
    activeRing.position.set(s.x, 0.05, s.z);
    scene.add(activeRing);

    return { group: tGroup, activeRing, baseY: 0.04 };
  });

  // Marigold sightline beam from camera along the LOD tiers
  scene.add(beam(new THREE.Vector3(-1.62, 0.42, 0.6), new THREE.Vector3(1.92, 0.42, -0.38), 0.016, C.gold));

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

  // Colorful diorama props (emerald trees & cobalt/coral crates)
  const propSpecs = [
    { x: -1.65, z: -0.1, kind: "tree", col: C.emerald },
    { x: -0.65, z: -0.25, kind: "crate", col: C.cobalt },
    { x: 0.45, z: -0.15, kind: "tree", col: C.emerald },
    { x: 1.55, z: -0.05, kind: "crate", col: C.coral },
    { x: -1.5, z: -1.15, kind: "crate", col: C.coral },
    { x: -0.45, z: -1.15, kind: "tree", col: C.mint },
    { x: 0.65, z: -1.18, kind: "crate", col: C.cobalt },
    { x: 1.65, z: -1.05, kind: "tree", col: C.emerald }
  ];

  const props = propSpecs.map((p, i) => {
    const g = new THREE.Group();
    const ownMat = mat(p.col, { own: true }) as THREE.MeshToonMaterial;
    let body: THREE.Mesh;
    if (p.kind === "tree") {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 8), mat(C.wood));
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
    const ghostWire = wireBox(0.52, 0.64, 0.52, C.secondary, 0.45);
    ghostWire.position.y = 0.32;
    g.add(ghostWire);
    g.position.set(p.x, 0, p.z);
    scene.add(g);
    return { g, body, ownMat, ghostWire, x: p.x, z: p.z, activeCol: p.col };
  });

  // Marigold retro camera + sweeping translucent coral-gold 3D frustum wedge
  const apex = new THREE.Vector3(0, 0.26, 1.38);
  const spread = 1.65;
  const farZ = -2.8;

  const pivot = new THREE.Group();
  pivot.position.copy(apex);

  const cam = miniCamera(0.75);
  cam.rotation.y = Math.PI / 2; // point along -Z
  cam.position.set(0, -0.24, 0.12);
  pivot.add(cam);

  // Translucent marigold-coral floor fan + crisp 3D frustum rays
  const fanGeo = new THREE.BufferGeometry();
  fanGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, -0.22, 0, -spread, -0.22, farZ, spread, -0.22, farZ], 3)
  );
  fanGeo.setIndex([0, 1, 2]);
  const fan = new THREE.Mesh(fanGeo, mat(C.gold, { basic: true, opacity: 0.22, side: THREE.DoubleSide }));
  fan.userData.noOutline = true;
  pivot.add(fan);

  const fH = 0.48;
  const frustumLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-spread, -0.22, farZ),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(spread, -0.22, farZ),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-spread, fH, farZ),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(spread, fH, farZ),
      new THREE.Vector3(-spread, -0.22, farZ), new THREE.Vector3(spread, -0.22, farZ),
      new THREE.Vector3(-spread, fH, farZ), new THREE.Vector3(spread, fH, farZ),
      new THREE.Vector3(-spread, -0.22, farZ), new THREE.Vector3(-spread, fH, farZ),
      new THREE.Vector3(spread, -0.22, farZ), new THREE.Vector3(spread, fH, farZ)
    ]),
    lineMat(C.coral, 0.95)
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
      item.ownMat.color.setHex(inside ? item.activeCol : C.white);
      item.ownMat.opacity = inside ? 1 : 0.15;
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

  // Cobalt hero sphere on the left
  const ball = sphere(0.95, C.cobalt);
  ball.position.set(-0.55, 1.02, -0.45);
  scene.add(ball);
  shadow(scene, -0.55, -0.45, 0.85, 0.85);

  // Floating 3D Pixel-Grid Shader Frame in front-right showing per-pixel cel shading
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

  // Bright marigold-coral active pixel cursor
  const cursor = wireBox(tileSize + 0.04, tileSize + 0.04, 0.09, C.coral, 1);
  frameGroup.add(cursor);

  // Connecting projection rays from sphere to pixel frame corners
  scene.add(beam(new THREE.Vector3(-0.55, 1.02, -0.45), new THREE.Vector3(0.05, 1.85, 0.65), 0.012, C.gold));
  scene.add(beam(new THREE.Vector3(-0.55, 1.02, -0.45), new THREE.Vector3(0.05, 0.25, 0.65), 0.012, C.gold));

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
        tile.mat.color.setHex(C.cream);
      } else {
        const nz = Math.sqrt(Math.max(0, 1 - r2));
        const ndotl = nx * lDir.x + ny * lDir.y + nz * lDir.z;
        if (Math.abs(ndotl - 0.34) < 0.18) {
          tile.mat.color.setHex(C.gold);
        } else if (ndotl > 0.52) {
          tile.mat.color.setHex(C.tealLight);
        } else if (ndotl > 0.05) {
          tile.mat.color.setHex(C.cobalt);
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
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.8, 3.6, 7.2], look: [0, 0.65, 0] });
  slab(scene, { w: 5.3, d: 3.3, r: 0.42 });

  // ACTUAL GPU Vertex Shader: displaces vertices in GLSL gl_Position and shades height bands
  const geo = new THREE.PlaneGeometry(4.1, 2.35, 32, 20);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 }
  };

  const gpuMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying float vH;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 1.45 + uTime * 2.1) * 0.28;
        float w2 = cos(p.z * 1.75 - uTime * 1.6) * 0.18;
        float bell = exp(-(p.x * p.x * 0.12 + p.z * p.z * 0.25));
        float h = (w1 + w2) * 0.72 + bell * 0.55;
        p.y += h + 0.56;
        vH = clamp((h + 0.35) / 1.15, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying float vH;
      void main() {
        vec3 low = vec3(0.247, 0.471, 0.796);   // cobalt
        vec3 mid = vec3(0.243, 0.769, 0.737);   // teal
        vec3 top = vec3(0.961, 0.722, 0.239);   // marigold
        vec3 col = vH < 0.38 ? low : (vH < 0.72 ? mid : top);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const surface = new THREE.Mesh(geo, gpuMat);
  surface.userData.noOutline = true;
  scene.add(surface);

  // Matching GPU wireframe mesh showing the actual displaced vertex grid
  const wireMat = new THREE.ShaderMaterial({
    uniforms,
    wireframe: true,
    transparent: true,
    vertexShader: gpuMat.vertexShader,
    fragmentShader: `void main() { gl_FragColor = vec4(0.149, 0.173, 0.220, 0.48); }`
  });
  const wire = new THREE.Mesh(geo, wireMat);
  wire.position.y = 0.008;
  wire.userData.noOutline = true;
  scene.add(wire);

  const update = (t: number) => {
    uniforms.uTime.value = t;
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
    const fill = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.12, 0.06),
      mat(accentHero ? C.emerald : C.cobaltLight, { basic: true })
    );
    fill.position.set(-0.1, 0, 0.01);
    fill.userData.noOutline = true;
    barHolder.add(fill);
    scene.add(barHolder);
    return { hero, barHolder };
  };

  // Left: regular non-billboarded UI (rotates away)
  // Right: billboarded UI (always faces the camera!)
  const left = makeUnit(-1.35, false);
  const right = makeUnit(1.25, true);

  // Orbiting marigold retro camera gliding along a front curved rail
  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i += 1) {
    const a = -0.85 + (i / 32) * 1.7;
    railPts.push(new THREE.Vector3(Math.sin(a) * 2.15, 0.04, 1.15 - Math.cos(a) * 0.35 + 0.1));
  }
  scene.add(polyline(railPts, C.cobalt, 0.6));

  const camProp = miniCamera(0.82);
  scene.add(camProp);

  const sightline = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), mat(C.gold, { basic: true }));
  sightline.userData.noOutline = true;
  scene.add(sightline);

  const update = (t: number) => {
    const a = Math.sin(t * 0.75) * 0.72 + 0.28;
    const cx = Math.sin(a) * 2.15;
    const cz = 1.15 - Math.cos(a) * 0.35 + 0.1;
    camProp.position.set(cx, 0.02, cz);
    camProp.lookAt(1.25, 1.1, -0.25);
    camProp.rotateY(-Math.PI / 2);
    // Pitched by lookAt, the body's diagonal dipped 0.064 under the slab:
    // rest the whole prop exactly on the floor again.
    restOn(camProp, 0.02);

    // Left bar spins edge-on
    left.hero.rotation.y = 0.8 + t * 0.85;
    left.barHolder.rotation.y = left.hero.rotation.y;

    // Right bar smoothly billboards toward the viewer/camera
    right.hero.rotation.y = -0.3 + Math.sin(t * 0.6) * 0.25;
    right.barHolder.lookAt(camera.position);

    const from = new THREE.Vector3(cx, 0.36, cz);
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

  // Left: Euler plane (cobalt) inside gimbal rings
  const leftOrigin = new THREE.Vector3(-1.42, 1.16, 0);
  const leftPlane = miniPlane(C.white, C.cobalt, C.cobalt);
  leftPlane.scale.setScalar(1.22);
  leftPlane.position.copy(leftOrigin);
  scene.add(leftPlane);
  shadow(scene, -1.42, 0, 0.72, 0.9);

  const gimbal1 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.026, 10, 48), mat(C.cobalt, { basic: true, opacity: 0.85 }));
  gimbal1.position.copy(leftOrigin);
  gimbal1.userData.noOutline = true;
  const gimbal2 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.024, 10, 48), mat(C.teal, { basic: true, opacity: 0.85 }));
  gimbal2.rotation.y = Math.PI / 2;
  gimbal2.position.copy(leftOrigin);
  gimbal2.userData.noOutline = true;
  scene.add(gimbal1, gimbal2);

  // Right: Quaternion SLERP plane (coral + marigold) gliding along bold marigold geodesic arc
  const rightOrigin = new THREE.Vector3(1.42, 1.16, 0);
  const rightPlane = miniPlane(C.white, C.coral, C.gold);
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
  scene.add(polyline(eulerPts, C.secondary, 0.8));
  const slerpTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slerpPts), 48, 0.026, 8, false),
    mat(C.gold, { basic: true })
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
  ctx.fillStyle = "#fbf7ef";
  ctx.fillRect(0, 0, 256, 256);

  if (broken) {
    // Unmistakable jagged coplanar depth-fighting tears between coral & cobalt stripes
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? "#e6534b" : "#3f78cb";
      const jag = Math.sin(y * 0.17) * 44 + Math.cos(y * 0.43) * 28;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(135 + jag, y);
      ctx.lineTo(110 - jag * 0.5, y + 6);
      ctx.lineTo(0, y + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = y % 24 === 0 ? "#262c38" : "#e6534b";
      ctx.fillRect(150 + jag * 0.4, y, 106, 4);
    }
  } else {
    // Clean joyful coral & marigold studio tile
    ctx.fillStyle = "#e6534b";
    ctx.fillRect(14, 14, 228, 228);
    ctx.fillStyle = "#fbf7ef";
    ctx.fillRect(36, 36, 184, 184);
    ctx.fillStyle = "#f5b83d";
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
  const leftBase = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.42, 1.85, 3, 0.06), mat(C.cobalt));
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
  const rightBase = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.42, 1.85, 3, 0.06), mat(C.cobalt));
  rightBase.position.set(1.32, 0.21, 0);
  scene.add(rightBase);

  const gapShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.58, 1.44),
    mat(OUTLINE_INK, { basic: true, opacity: 0.22 })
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

  // Marigold offset bracket showing the Z-bias gap on the right
  scene.add(arrow3(new THREE.Vector3(2.22, 0.42, 0.72), new THREE.Vector3(2.22, 0.64, 0.72), 0.017, C.gold));

  const update = (t: number) => {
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
  ctx.fillStyle = "#fbf7ef";
  ctx.fillRect(0, 0, size, size);
  const cell = size / cells;

  for (let row = 0; row < cells; row += 1) {
    for (let col = 0; col < cells; col += 1) {
      const cx = col * cell + cell / 2;
      const baseY = row * cell + cell * 0.84;
      const squash = 1 - row * 0.09;
      const lean = (col - (cells - 1) / 2) * 0.06 * cell;

      ctx.strokeStyle = "#d5c7ad";
      ctx.lineWidth = 3;
      ctx.strokeRect(col * cell + 2, row * cell + 2, cell - 4, cell - 4);

      // Warm cocoa trunk
      ctx.fillStyle = "#7b5241";
      ctx.fillRect(cx - cell * 0.055 + lean * 0.4, baseY - cell * 0.24, cell * 0.11, cell * 0.24);

      // Lush emerald-and-mint cel pine tree silhouette
      ctx.fillStyle = "#4ca96e";
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.4, baseY - cell * 0.74 * squash);
      ctx.lineTo(cx + cell * 0.3 * squash + lean * 0.5, baseY - cell * 0.24);
      ctx.lineTo(cx - cell * 0.3 * squash + lean * 0.5, baseY - cell * 0.24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#7acc92";
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.5, baseY - cell * 0.74 * squash);
      ctx.lineTo(cx + cell * 0.08 * squash + lean * 0.6, baseY - cell * 0.24);
      ctx.lineTo(cx - cell * 0.28 * squash + lean * 0.4, baseY - cell * 0.24);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#262c38";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.4, baseY - cell * 0.74 * squash);
      ctx.lineTo(cx + cell * 0.3 * squash + lean * 0.5, baseY - cell * 0.24);
      ctx.lineTo(cx - cell * 0.3 * squash + lean * 0.5, baseY - cell * 0.24);
      ctx.closePath();
      ctx.stroke();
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

  // Left: real 3D emerald pine tree inside a clean cobalt hemisphere dome
  const domeCenter = new THREE.Vector3(-1.05, 0.04, 0.05);
  const tree = miniTree(1.2, 3, 12, C.emerald);
  tree.position.copy(domeCenter);
  scene.add(tree);
  shadow(scene, domeCenter.x, domeCenter.z, 0.52, 0.85);

  const domeGeo = new THREE.SphereGeometry(1.22, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeWire = new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), lineMat(C.cobalt, 0.55));
  domeWire.position.copy(domeCenter);
  scene.add(domeWire);

  // Orbiting marigold camera sliding over the hemisphere dome
  const orbitCam = miniCamera(0.56);
  scene.add(orbitCam);

  const sightRay = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), mat(C.gold, { basic: true }));
  sightRay.userData.noOutline = true;
  scene.add(sightRay);

  // Right: 3D studio easel holding the 4x4 octahedral sprite atlas sheet
  const sheetTex = makeImpostorSheet(512, 4);
  const easel = new THREE.Group();
  easel.position.set(1.52, 1.2, -0.05);
  easel.rotation.y = -0.32;
  scene.add(easel);

  const boardSize = 1.66;
  const board = new THREE.Mesh(new RoundedBoxGeometry(boardSize + 0.14, boardSize + 0.14, 0.1, 2, 0.04), mat(C.cobalt));
  easel.add(board);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(boardSize, boardSize),
    new THREE.MeshBasicMaterial({ map: sheetTex, toneMapped: false })
  );
  face.position.z = 0.056;
  face.userData.noOutline = true;
  easel.add(face);

  // Coral active-cell highlight frame on the 4x4 sprite sheet
  const cellW = boardSize / 4;
  const highlight = wireBox(cellW + 0.03, cellW + 0.03, 0.05, C.coral, 1);
  highlight.position.z = 0.065;
  easel.add(highlight);

  // Stand leg under easel: its top meets the board's bottom edge at y = 0.30
  // and its foot rests exactly on the plinth (was 0.08 buried).
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 8), mat(C.wood));
  leg.position.set(0, -easel.position.y + 0.15, 0);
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

  // Flat translucent turquoise glass top quad over a colorful virtual heightfield!
  const topSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.85),
    mat(C.tealLight, { basic: true, opacity: 0.34, side: THREE.DoubleSide })
  );
  topSurface.rotation.x = -Math.PI / 2;
  topSurface.position.set(0.25, 0.96, 0);
  topSurface.userData.noOutline = true;
  scene.add(topSurface);

  const flatQuadWire = wireBox(3.2, 0.02, 1.85, OUTLINE_INK, 0.92);
  flatQuadWire.position.set(0.25, 0.96, 0);
  scene.add(flatQuadWire);

  // Colorful virtual heightfield blocks carved beneath the flat quad
  const steps = [
    { x: -0.92, h: 0.82, c: C.cobalt },
    { x: -0.14, h: 0.36, c: C.teal },
    { x: 0.64, h: 0.66, c: C.emerald },
    { x: 1.42, h: 0.28, c: C.coral }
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

  // Marigold retro camera mounted on a grounded cobalt stand on the left
  const camPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 1.62, 10), mat(C.ink));
  camPost.position.set(-1.95, 0.81, 0.2);
  const camFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.1, 14), mat(C.cobalt));
  camFoot.position.set(-1.95, 0.05, 0.2);
  scene.add(camPost, camFoot);
  const cam = miniCamera(0.7);
  cam.position.set(-1.95, 1.56, 0.2);
  cam.rotation.z = -0.62;
  scene.add(cam);

  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), mat(C.gold, { basic: true }));
  ray.userData.noOutline = true;
  scene.add(ray);

  const entryDot = sphere(0.058, C.ink);
  const hitDot = sphere(0.088, C.coral);
  scene.add(entryDot, hitDot);

  const stepDots = Array.from({ length: 6 }, () => {
    const d = sphere(0.038, C.amber, { basic: true });
    d.userData.noOutline = true;
    scene.add(d);
    return d;
  });

  const origin = new THREE.Vector3(-1.7, 1.72, 0.2);
  const dir = new THREE.Vector3();
  const probe = new THREE.Vector3();

  const update = (t: number) => {
    const aimX = 0.25 + Math.sin(t * 0.6) * 0.45;
    dir.set(aimX - origin.x, 0.25 - origin.y, -0.2).normalize();

    const entryT = (0.96 - origin.y) / dir.y;
    entryDot.position.copy(origin).addScaledVector(dir, entryT);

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

  // Marigold camera emitter on cobalt pedestal
  const cam = miniCamera(0.72);
  cam.position.set(-1.62, 0.46, 0.45);
  cam.rotation.y = 0.24;
  scene.add(cam);


  // Target turquoise SDF capsule sculpture on right
  const radius = 0.36;
  const axisA = new THREE.Vector3(0.95, 0.36, -0.15);
  const axisB = new THREE.Vector3(0.95, 1.08, -0.15);
  const ab = axisB.clone().sub(axisA);

  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(radius, 0.72, 8, 24), mat(C.teal));
  capsule.position.set(0.95, 0.72, -0.15);
  scene.add(capsule);
  shadow(scene, 0.95, -0.15, 0.46, 0.9);

  // Secondary coral SDF orb below the ray path
  const orbCenter = new THREE.Vector3(-0.22, 0.34, 0.16);
  const orbRadius = 0.28;
  const orb = sphere(orbRadius, C.coral);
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
      new THREE.LineBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.75, toneMapped: false })
    );
    const dot = sphere(0.045, C.cobalt);
    scene.add(ringLine, dot);
    return { ringLine, dot };
  });

  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), mat(C.gold, { basic: true }));
  ray.userData.noOutline = true;
  scene.add(ray);
  const hitDot = sphere(0.085, C.coral);
  scene.add(hitDot);

  const origin = new THREE.Vector3(-1.35, 0.82, 0.45);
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
      m.color.setHex(idx === active ? C.coral : C.cobalt);
      m.opacity = idx === active ? 0.98 : 0.75;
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

  const centre = new THREE.Vector3(0.32, 0.84, -0.05);
  const radius = 0.72;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 24),
    mat(C.teal, { basic: true, opacity: 0.42 })
  );
  ball.position.copy(centre);
  ball.userData.noOutline = true;
  scene.add(ball);

  // Crisp cobalt equator & meridian showing analytic sphere equation |p - c|^2 = r^2
  const eq = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.016, 8, 48), mat(C.cobalt, { basic: true, opacity: 0.9 }));
  eq.rotation.x = Math.PI / 2;
  eq.position.copy(centre);
  eq.userData.noOutline = true;
  const mer = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.016, 8, 48), mat(C.cobalt, { basic: true, opacity: 0.9 }));
  mer.position.copy(centre);
  mer.userData.noOutline = true;
  const centerDot = sphere(0.068, C.cobalt);
  centerDot.position.copy(centre);
  const radVec = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), mat(C.ink, { basic: true }));
  radVec.userData.noOutline = true;
  const exitDot = sphere(0.075, C.cobalt);
  scene.add(eq, mer, centerDot, radVec, exitDot);

  // Marigold camera on grounded cobalt stand
  const camPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.32, 10), mat(C.ink));
  camPost.position.set(-1.72, 0.66, 0.15);
  const camFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.09, 14), mat(C.cobalt));
  camFoot.position.set(-1.72, 0.045, 0.15);
  scene.add(camPost, camFoot);
  const cam = miniCamera(0.68);
  cam.position.set(-1.72, 1.24, 0.15);
  cam.rotation.z = -0.35;
  scene.add(cam);

  const incoming = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), mat(C.coral, { basic: true }));
  const bounce = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), mat(C.gold, { basic: true }));
  incoming.userData.noOutline = true;
  bounce.userData.noOutline = true;
  scene.add(incoming, bounce);

  const normalArrow = arrow3(new THREE.Vector3(), new THREE.Vector3(0, 0.58, 0), 0.016, C.ink);
  scene.add(normalArrow);

  const hitDot = sphere(0.088, C.coral);
  scene.add(hitDot);

  const arcPoints = Array.from({ length: 24 }, () => new THREE.Vector3());
  const arc = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPoints),
    lineMat(C.gold, 0.95)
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

  // Vivid coral left wall that bounces red light into the room!
  const redWall = new THREE.Mesh(new RoundedBoxGeometry(0.18, 1.75, 2.05, 2, 0.04), mat(C.coral));
  redWall.position.set(-1.26, 0.88, 0.04);
  scene.add(redWall);

  // Overhead glowing marigold light bulb
  const lightPos = new THREE.Vector3(0.05, 1.88, -0.05);
  const bulb = sphere(0.15, C.amber, { basic: true });
  bulb.position.copy(lightPos);
  scene.add(bulb);
  const bulbGlow = ring(0.26, C.gold, 0.9);
  bulbGlow.position.set(lightPos.x, lightPos.y - 0.02, lightPos.z);
  scene.add(bulbGlow);

  // Hero white cube in the room whose left face visibly catches the warm coral bounce bleed!
  const cubePos = new THREE.Vector3(0.45, 0.44, 0.12);
  const cube = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.86, 0.86, 3, 0.07), mat(C.white));
  cube.position.copy(cubePos);
  scene.add(cube);
  shadow(scene, cubePos.x, cubePos.z, 0.58, 0.85);

  const cubeBleed = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.76),
    mat(C.coral, { basic: true, opacity: 0.48 })
  );
  cubeBleed.rotation.y = -Math.PI / 2;
  cubeBleed.position.set(cubePos.x - 0.435, cubePos.y, cubePos.z);
  cubeBleed.userData.noOutline = true;
  scene.add(cubeBleed);

  const floorBleed = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.7),
    mat(C.coral, { basic: true, opacity: 0.2 })
  );
  floorBleed.rotation.x = -Math.PI / 2;
  floorBleed.position.set(-0.55, 0.008, 0.05);
  floorBleed.userData.noOutline = true;
  scene.add(floorBleed);

  // Primary gold ray: light -> coral wall, then 3 coral bounce rays: wall -> white cube!
  const wallHit = new THREE.Vector3(-1.14, 0.96, 0.08);
  const targets = [
    new THREE.Vector3(0.02, 0.24, -0.05),
    new THREE.Vector3(0.02, 0.5, 0.14),
    new THREE.Vector3(0.18, 0.86, 0.05)
  ];
  scene.add(arrow3(lightPos, wallHit, 0.018, C.gold));
  targets.forEach((tgt) => scene.add(arrow3(wallHit, tgt, 0.016, C.coral)));

  const pulsePrimary = sphere(0.06, C.gold);
  const pulseBounce = targets.map(() => sphere(0.054, C.coral));
  scene.add(pulsePrimary, ...pulseBounce);

  const update = (t: number) => {
    const p1 = (t * 0.65) % 1;
    pulsePrimary.position.copy(lightPos).lerp(wallHit, p1);
    pulseBounce.forEach((pb, i) => {
      const s = (t * 0.5 + i * 0.33) % 1;
      pb.position.copy(wallHit).lerp(targets[i], s);
    });
    (cubeBleed.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.sin(t * 2.5) * 0.08;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 15 Subsurface scattering                                            */
/* ------------------------------------------------------------------ */
function subsurfaceScattering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.2, 7.6], look: [0, 0.82, 0] });
  roundPlinth(scene, { r: 2.15 });

  // ACTUAL GLSL Subsurface Scattering Shader: wrap diffuse + view-dependent back-lit transmission
  const uniforms = {
    uLightPos: { value: new THREE.Vector3(-0.78, 1.55, -0.95) }
  };

  const sssMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightPos;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 L = normalize(uLightPos - vWorldPos);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float wrapDiff = clamp((dot(N, L) + 0.5) / 1.5, 0.0, 1.0);
        // Back-lit subsurface transmission: pow(dot(V, -L + N * distortion), power)
        vec3 H = normalize(L + N * 0.42);
        float trans = pow(clamp(dot(V, -H), 0.0, 1.0), 2.4);
        float distAtten = clamp(1.35 - length(uLightPos.xy - vWorldPos.xy) * 0.52, 0.0, 1.0);
        float scatter = clamp(trans * 1.15 + distAtten * 0.58, 0.0, 1.0);

        vec3 waxBase = vec3(0.96, 0.92, 0.87);
        vec3 coralMid = vec3(0.902, 0.325, 0.294);
        vec3 goldCore = vec3(0.98, 0.78, 0.30);

        vec3 col = mix(waxBase * (0.78 + 0.22 * wrapDiff), coralMid, smoothstep(0.28, 0.72, scatter));
        col = mix(col, goldCore, smoothstep(0.68, 0.96, scatter));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const form = new THREE.Mesh(new RoundedBoxGeometry(1.52, 1.52, 0.36, 5, 0.17), sssMat);
  form.position.set(0.15, 0.84, 0.15);
  form.rotation.y = -0.26;
  scene.add(form);

  // Clean dark ink silhouette outline around the SSS form
  const formHull = new THREE.Mesh(
    form.geometry,
    new THREE.ShaderMaterial({
      vertexShader: "void main(){ vec3 p = position + normal * 0.024; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
      fragmentShader: "void main(){ gl_FragColor = vec4(0.149, 0.173, 0.220, 1.0); }",
      side: THREE.BackSide
    })
  );
  formHull.userData.noOutline = true;
  form.add(formHull);

  // Backlight marigold sun orb behind the translucent wax slab
  const lightHome = new THREE.Vector3(-0.72, 1.55, -0.95);
  const sun = sphere(0.24, C.gold);
  sun.position.copy(lightHome);
  scene.add(sun);

  const update = (t: number) => {
    const lx = lightHome.x + Math.sin(t * 0.9) * 0.38;
    const ly = lightHome.y + Math.cos(t * 1.1) * 0.14;
    sun.position.set(lx, ly, lightHome.z);
    uniforms.uLightPos.value.set(lx, ly, lightHome.z);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 16 Volumetrics (Architectural arch with golden god-ray shafts!)     */
/* ------------------------------------------------------------------ */
function volumetrics(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.7, 3.2, 7.6], look: [0.05, 0.85, 0] });
  slab(scene, { w: 5.2, d: 3.1, r: 0.42 });

  // Toy architectural archway with ivory pillars & cobalt crown cap
  const wallLeft = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.85, 0.72, 2, 0.05), mat(C.white));
  wallLeft.position.set(-1.32, 0.925, -0.78);
  scene.add(wallLeft);

  const wallRight = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.85, 0.72, 2, 0.05), mat(C.white));
  wallRight.position.set(-1.32, 0.925, 0.78);
  scene.add(wallRight);

  const lintel = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.36, 2.34, 2, 0.05), mat(C.cobalt));
  lintel.position.set(-1.32, 1.86, 0);
  scene.add(lintel);

  // Cheerful marigold sun orb peeking behind the archway
  const sun = sphere(0.26, C.gold);
  sun.position.set(-2.15, 1.72, -0.2);
  scene.add(sun);

  // Three angled translucent marigold-amber god-ray shafts streaming onto the cream plinth!
  const shafts: THREE.Mesh[] = [];
  const shaftSpecs = [
    { z: -0.28, len: 2.85, rTop: 0.14, rBot: 0.34, op: 0.28 },
    { z: 0.02, len: 3.05, rTop: 0.18, rBot: 0.42, op: 0.36 },
    { z: 0.3, len: 2.75, rTop: 0.13, rBot: 0.32, op: 0.26 }
  ];
  shaftSpecs.forEach((s) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(s.rTop, s.rBot, s.len, 16, 1, true),
      mat(C.gold, { basic: true, opacity: s.op, side: THREE.DoubleSide })
    );
    shaft.userData.noOutline = true;
    shaft.position.set(-0.22, 0.88, s.z);
    shaft.rotation.z = 0.88;
    scene.add(shaft);
    shafts.push(shaft);

    const pool = new THREE.Mesh(new THREE.CircleGeometry(s.rBot * 0.95, 24), mat(C.amber, { basic: true, opacity: 0.35 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.95, 0.008, s.z);
    pool.scale.set(1.4, 0.75, 1);
    pool.userData.noOutline = true;
    scene.add(pool);
  });

  // Floating sparkling dust motes inside the volumetric beam
  const motes = Array.from({ length: 12 }, (_, i) => {
    const mote = sphere(0.038, i % 2 === 0 ? C.amber : C.white, { basic: true });
    mote.userData.noOutline = true;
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
/* 17 Exponential fog (Emerald pines fading into pale-sky mist!)      */
/* ------------------------------------------------------------------ */
function exponentialFog(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.1, 7.6], look: [0.08, 0.75, -0.05] });
  slab(scene, { w: 5.3, d: 3.6, r: 0.42 });

  // Receding avenue of 5 lush emerald pine trees fading into the pale-sky mist!
  const cNear = new THREE.Color(C.emerald);
  const cMist = new THREE.Color(C.bg);
  const zPositions = [1.32, 0.68, 0.02, -0.64, -1.3];
  const xPositions = [-1.45, -0.82, -0.18, 0.42, 0.95];

  zPositions.forEach((z, idx) => {
    const dist = idx / (zPositions.length - 1);
    const fogFactor = 1 - Math.exp(-2.0 * dist);
    const tone = cNear.clone().lerp(cMist, fogFactor * 0.85).getHex();
    const x = xPositions[idx];
    const scale = 1.22 - idx * 0.12;

    const tree = miniTree(scale, 3, 10, tone);
    tree.position.set(x, 0, z);
    if (idx >= 3) {
      tree.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) m.userData.noOutline = true;
      });
    }
    scene.add(tree);
  });

  // Soft translucent pale-sky mist veil planes rising in the back half
  [-0.35, -0.95].forEach((z, i) => {
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.45),
      mat(C.bg, { basic: true, opacity: 0.34 + i * 0.18, side: THREE.DoubleSide })
    );
    veil.position.set(-0.25, 0.72, z);
    veil.userData.noOutline = true;
    scene.add(veil);
  });

  // Broadside 3D coral exponential falloff curve standing cleanly along the back edge!
  const curvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i += 1) {
    const frac = i / 36;
    const x = -1.65 + frac * 3.3;
    const rise = 1 - Math.exp(-3.4 * frac);
    curvePts.push(new THREE.Vector3(x, 0.12 + rise * 1.38, -1.42));
  }
  const curveTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 40, 0.032, 8, false),
    mat(C.coral, { basic: true })
  );
  curveTube.userData.noOutline = true;
  scene.add(curveTube);

  scene.add(polyline([new THREE.Vector3(-1.65, 0.08, -1.42), new THREE.Vector3(1.65, 0.08, -1.42)], C.ink, 0.65));

  const marker = sphere(0.095, C.gold);
  scene.add(marker);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), mat(C.coral, { basic: true }));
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

  // ACTUAL analytical Ambient Occlusion Shader computing smooth hemisphere occlusion in wall creases & floor seams
  const aoMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 L = normalize(vec3(-0.5, 0.85, 0.6));
        float ndl = max(dot(N, L), 0.0);
        float cel = ndl > 0.55 ? 1.0 : (ndl > 0.15 ? 0.92 : 0.82);

        // Real distance-to-crease AO falloff at inner vertical corner (x=0.90, z=-0.40) and floor seam (y=0)
        float dCorner = length(vec2(max(0.0, 0.90 - vWorld.x), max(0.0, vWorld.z + 0.40)));
        float aoCorner = smoothstep(0.0, 0.52, dCorner);
        float aoFloor = smoothstep(0.0, 0.36, vWorld.y);
        float dCube = length(vec2(vWorld.x + 0.55, vWorld.z + 0.05));
        float aoCube = smoothstep(0.24, 0.62, dCube);
        float ao = mix(0.34, 1.0, aoCorner * (0.45 + 0.55 * aoFloor) * (0.65 + 0.35 * aoCube));

        vec3 base = vec3(0.984, 0.969, 0.937); // warm studio ivory
        gl_FragColor = vec4(base * cel * ao, 1.0);
      }
    `
  });

  const makeOutlined = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, aoMat);
    m.position.set(x, y, z);
    m.userData.noOutline = true;
    const hull = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: "void main(){ vec3 p = position + normal * 0.023; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
        fragmentShader: "void main(){ gl_FragColor = vec4(0.149, 0.173, 0.220, 1.0); }",
        side: THREE.BackSide
      })
    );
    hull.userData.noOutline = true;
    m.add(hull);
    scene.add(m);
    return m;
  };

  makeOutlined(new RoundedBoxGeometry(2.6, 1.28, 0.55, 3, 0.06), 0.15, 0.64, -0.68);
  makeOutlined(new RoundedBoxGeometry(0.55, 1.28, 1.85, 3, 0.06), 1.18, 0.64, 0.05);

  // Grounded contact AO shadow plane on the plinth floor
  const floorAO = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorld;
        void main() {
          float dBack = abs(vWorld.z + 0.40);
          float dSide = abs(vWorld.x - 0.90);
          float inAlcove = step(-1.15, vWorld.x) * step(vWorld.x, 0.95) * step(-0.42, vWorld.z) * step(vWorld.z, 0.98);
          float seam = max(exp(-dBack * 5.2), exp(-dSide * 5.2)) * inAlcove;
          float dCube = max(abs(vWorld.x + 0.55), abs(vWorld.z + 0.05));
          float cubeContact = smoothstep(0.52, 0.24, dCube);
          float alpha = clamp(max(seam * 0.58, cubeContact * 0.52), 0.0, 0.68);
          gl_FragColor = vec4(0.149, 0.173, 0.220, alpha);
        }
      `
    })
  );
  floorAO.rotation.x = -Math.PI / 2;
  floorAO.position.set(0.1, 0.008, 0.2);
  floorAO.userData.noOutline = true;
  scene.add(floorAO);

  // Tucked cobalt toy cube showing crisp contact AO pooling
  const crate = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.58, 0.58, 2, 0.05), mat(C.cobalt));
  crate.position.set(-0.55, 0.29, -0.05);
  scene.add(crate);

  return createDemo(scene, camera, () => {});
}

/* ------------------------------------------------------------------ */
/* 19 Depth of field (Camera + sharp hero pawn + bokeh!)               */
/* ------------------------------------------------------------------ */
function depthOfField(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.0, 7.8], look: [0.05, 0.68, -0.05] });
  slab(scene, { w: 5.4, d: 3.4, r: 0.42 });

  // Marigold retro movie camera at front-left looking diagonally across 3 subjects
  const cam = miniCamera(0.82);
  cam.position.set(-2.0, 0.02, 1.05);
  cam.rotation.y = 0.42;
  scene.add(cam);
  shadow(scene, -2.0, 1.05, 0.36, 0.85);

  // Foreground out-of-focus blurred cobalt pawn
  const fg = pawn({ bodyColor: C.cobaltLight, headColor: C.white, scale: 0.95 });
  fg.position.set(-0.92, 0, 0.62);
  fg.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.userData.noOutline = true;
      const matCopy = (m.material as THREE.Material).clone() as THREE.MeshToonMaterial;
      matCopy.transparent = true;
      matCopy.opacity = 0.44;
      m.material = matCopy;
    }
  });
  scene.add(fg);

  // Midground RAZOR-SHARP coral hero pawn in the focal plane!
  const hero = pawn({ accent: true, scale: 1.12 });
  hero.position.set(0.28, 0, -0.02);
  scene.add(hero);
  shadow(scene, 0.28, -0.02, 0.4, 0.95);

  // Background out-of-focus blurred emerald pine tree
  const bg = miniTree(1.05, 3, 10, C.mint);
  bg.position.set(1.52, 0, -0.72);
  bg.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.userData.noOutline = true;
      const matCopy = (m.material as THREE.Material).clone() as THREE.MeshToonMaterial;
      matCopy.transparent = true;
      matCopy.opacity = 0.44;
      m.material = matCopy;
    }
  });
  scene.add(bg);

  // Soft circular bokeh discs around the blurred foreground & background subjects
  const bokehs: THREE.Mesh[] = [];
  [
    { x: -0.92, y: 0.55, z: 0.62, r: 0.48, col: C.cobaltLight },
    { x: -0.92, y: 0.55, z: 0.62, r: 0.64, col: C.tealLight },
    { x: 1.52, y: 0.62, z: -0.72, r: 0.52, col: C.mint },
    { x: 1.52, y: 0.62, z: -0.72, r: 0.7, col: C.tealLight }
  ].forEach((b) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(b.r, 32),
      mat(b.col, { basic: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    disc.position.set(b.x, b.y, b.z);
    disc.userData.noOutline = true;
    scene.add(disc);
    bokehs.push(disc);
  });

  // Crisp marigold focal-plane frame & coral ground focus ring locking onto the hero pawn
  const focusRing = ring(0.55, C.coral, 0.95);
  focusRing.position.set(0.28, 0.012, -0.02);
  scene.add(focusRing);

  const focalPlane = wireBox(0.02, 1.38, 1.38, C.gold, 0.95);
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


/* ------------------------------------------------------------------ */
/* 20 Three-point lighting (Actual Key + Fill + Rim 3-light shader!)   */
/* ------------------------------------------------------------------ */
function threePointLighting(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.2, 7.6], look: [0, 0.78, 0] });
  roundPlinth(scene, { r: 2.15 });

  // ACTUAL 3-Point Lighting Shader on a sculptural subject:
  // Warm Marigold Key (front-left-high) + Cool Cobalt Fill (front-right) + Crisp Coral/White Rim (back-top)
  const keyPos = new THREE.Vector3(-1.55, 1.85, 1.35);
  const fillPos = new THREE.Vector3(1.65, 1.15, 1.15);
  const rimPos = new THREE.Vector3(0.25, 1.95, -1.55);

  const uniforms = {
    uKeyDir: { value: keyPos.clone().normalize() },
    uFillDir: { value: fillPos.clone().normalize() },
    uRimDir: { value: rimPos.clone().normalize() },
    uKeyOn: { value: 1.0 },
    uFillOn: { value: 1.0 },
    uRimOn: { value: 1.0 }
  };

  const subjectMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uKeyDir;
      uniform vec3 uFillDir;
      uniform vec3 uRimDir;
      uniform float uKeyOn;
      uniform float uFillOn;
      uniform float uRimOn;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // 1. Warm Key Light (strong, defines form)
        float keyRaw = max(dot(N, normalize(uKeyDir)), 0.0);
        float keyBand = keyRaw > 0.45 ? 1.0 : (keyRaw > 0.12 ? 0.55 : 0.0);
        vec3 keyCol = vec3(1.0, 0.84, 0.48) * keyBand * 0.88 * uKeyOn;

        // 2. Cool Fill Light (softer 38% shadow lift opposite key)
        float fillRaw = max(dot(N, normalize(uFillDir)), 0.0);
        vec3 fillCol = vec3(0.45, 0.72, 1.0) * smoothstep(0.0, 0.85, fillRaw) * 0.42 * uFillOn;

        // 3. Crisp Rim Backlight (Fresnel edge separation from behind)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
        float backAlign = smoothstep(-0.25, 0.55, dot(N, normalize(uRimDir)));
        vec3 rimCol = vec3(1.0, 0.55, 0.45) * smoothstep(0.18, 0.45, fresnel * backAlign) * 0.95 * uRimOn;

        vec3 ambient = vec3(0.22, 0.25, 0.32);
        vec3 col = clamp(ambient + keyCol + fillCol + rimCol, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  // Minimalist studio subject sphere in the center
  const subjectGeo = new THREE.SphereGeometry(0.76, 36, 28);
  const subject = new THREE.Mesh(subjectGeo, subjectMat);
  subject.position.set(0, 0.78, 0);
  subject.userData.noOutline = true;
  const subHull = new THREE.Mesh(
    subjectGeo,
    new THREE.ShaderMaterial({
      vertexShader: "void main(){ vec3 p = position + normal * 0.025; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
      fragmentShader: "void main(){ gl_FragColor = vec4(0.149, 0.173, 0.220, 1.0); }",
      side: THREE.BackSide
    })
  );
  subHull.userData.noOutline = true;
  subject.add(subHull);
  scene.add(subject);
  shadow(scene, 0, 0, 0.72, 0.9);

  // Three minimal iconic studio lamp fixtures (Key = Marigold, Fill = Cobalt, Rim = Coral)
  const makeLamp = (pos: THREE.Vector3, color: number, coneLen: number, coneR: number, coneOp: number) => {
    const g = new THREE.Group();
    g.position.copy(pos);
    g.lookAt(0, 0.78, 0);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 16), mat(color));
    hood.rotation.x = -Math.PI / 2;
    g.add(hood);

    const bulb = sphere(0.11, C.white, { basic: true });
    bulb.position.z = 0.14;
    bulb.userData.noOutline = true;
    g.add(bulb);

    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(coneR, coneLen, 20, 1, true),
      mat(color, { basic: true, opacity: coneOp, side: THREE.DoubleSide })
    );
    beamCone.rotation.x = -Math.PI / 2;
    beamCone.position.z = 0.16 + coneLen / 2;
    beamCone.userData.noOutline = true;
    g.add(beamCone);

    scene.add(g);
    return { g, beamCone };
  };

  const keyLamp = makeLamp(keyPos, C.gold, 1.5, 0.52, 0.22);
  const fillLamp = makeLamp(fillPos, C.cobaltLight, 1.4, 0.44, 0.15);
  const rimLamp = makeLamp(rimPos, C.coral, 1.45, 0.42, 0.2);

  const update = (t: number) => {
    // Gentle studio breathing + subtle Key orbit so you see all 3 light roles sculpt the sphere
    const a = Math.sin(t * 0.55) * 0.22;
    const kp = keyPos.clone().applyAxisAngle(UP, a);
    keyLamp.g.position.copy(kp);
    keyLamp.g.lookAt(0, 0.78, 0);
    uniforms.uKeyDir.value.copy(kp).normalize();

    const pulse = (phase: number) => 0.85 + 0.15 * Math.sin(t * 1.8 + phase);
    uniforms.uKeyOn.value = pulse(0);
    uniforms.uFillOn.value = pulse(2.1);
    uniforms.uRimOn.value = pulse(4.2);
    (keyLamp.beamCone.material as THREE.MeshBasicMaterial).opacity = 0.18 * uniforms.uKeyOn.value;
    (fillLamp.beamCone.material as THREE.MeshBasicMaterial).opacity = 0.14 * uniforms.uFillOn.value;
    (rimLamp.beamCone.material as THREE.MeshBasicMaterial).opacity = 0.18 * uniforms.uRimOn.value;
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
  "depth-of-field": depthOfField,
  "three-point-lighting": threePointLighting
};
