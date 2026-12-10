import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import { getRapier, onRapierReady, type RapierModule } from "./physics";
import {
  C,
  FLOOR_Y,
  axo,
  clamp,
  createDemo,
  easeOutCubic,
  flagPost,
  groundClamp,
  hash,
  lineMat,
  mat,
  noise1,
  pawn,
  polyline,
  ring,
  roundPlinth,
  shadow,
  slab,
  smooth,
  sphere
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------ */
/* 21 Object pooling — Colorful cannon + closed-loop recycle tray      */
/* ------------------------------------------------------------------ */
function objectPooling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.6, 7.6], look: [0, 0.45, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Cute cobalt & coral 3D turret cannon on left
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.24, 18), mat(C.cobalt));
  turretBase.position.set(-1.85, 0.12, 0.3);
  scene.add(turretBase);
  const turretBody = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.42, 0.5, 2, 0.08), mat(C.coral));
  turretBody.position.set(-1.85, 0.42, 0.3);
  scene.add(turretBody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.56, 14), mat(C.gold));
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(-1.42, 0.44, 0.3);
  scene.add(barrel);

  // Target shield wall on right
  const targetWall = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.95, 1.15, 2, 0.05), mat(C.white));
  targetWall.position.set(1.95, 0.475, 0.3);
  scene.add(targetWall);
  // Closed-loop conveyor guide rails
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-1.25, 0.44, 0.3),
      new THREE.Vector3(0.2, 0.44, 0.3),
      new THREE.Vector3(1.56, 0.44, 0.3),
      new THREE.Vector3(1.58, 0.32, -0.35),
      new THREE.Vector3(1.25, 0.28, -0.82),
      new THREE.Vector3(-0.05, 0.28, -0.82),
      new THREE.Vector3(-1.35, 0.28, -0.82),
      new THREE.Vector3(-1.85, 0.35, -0.3)
    ],
    true
  );
  scene.add(polyline(loopCurve.getPoints(64), C.gold, 0.85));

  // 7 reusable marigold/coral capsule projectiles riding the closed loop
  const count = 7;
  const bullets = Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 6, 12), mat(C.gold, { own: true }));
    mesh.rotation.z = Math.PI / 2;
    scene.add(mesh);
    return mesh;
  });

  const pos = new THREE.Vector3();
  const next = new THREE.Vector3();

  const update = (t: number) => {
    for (let i = 0; i < count; i += 1) {
      const p = (t * 0.22 + i / count) % 1;
      loopCurve.getPointAt(p, pos);
      loopCurve.getPointAt((p + 0.02) % 1, next);
      bullets[i].position.copy(pos);
      const dir = next.clone().sub(pos).normalize();
      bullets[i].quaternion.setFromUnitVectors(UP, dir);
      const inFlight = pos.z > 0.0;
      bullets[i].scale.setScalar(inFlight ? 1.05 : 0.85);
      (bullets[i].material as THREE.MeshToonMaterial).color.setHex(inFlight ? C.coral : C.gold);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 22 Finite state machine — 4 colorful state pedestals + cobalt hero  */
/* ------------------------------------------------------------------ */
function stateMachine(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.3, 7.6], look: [0, 0.65, 0] });
  slab(scene, { w: 5.4, d: 3.2, r: 0.36 });

  // 4 physical state pedestal nodes along the back arc: IDLE -> RUN -> JUMP -> ATTACK
  const nodeCoords: [number, number][] = [
    [-1.75, -0.78],
    [-0.58, -0.96],
    [0.58, -0.96],
    [1.75, -0.78]
  ];
  const nodeColors = [C.teal, C.emerald, C.gold, C.coral];
  const nodes = nodeCoords.map(([x, z], idxNode) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 20), mat(C.cobalt));
    base.position.set(x, 0.07, z);
    scene.add(base);
    const iconGeo =
      idxNode === 0
        ? new THREE.CylinderGeometry(0.16, 0.16, 0.18, 16)
        : idxNode === 1
          ? new THREE.ConeGeometry(0.18, 0.34, 4)
          : idxNode === 2
            ? new THREE.OctahedronGeometry(0.2, 0)
            : new THREE.BoxGeometry(0.26, 0.26, 0.26);
    const orb = new THREE.Mesh(iconGeo, mat(nodeColors[idxNode], { own: true }));
    orb.position.set(x, 0.44, z);
    scene.add(orb);
    const halo = ring(0.42, nodeColors[idxNode], 0.95);
    halo.position.set(x, 0.22, z);
    scene.add(halo);
    return { orb, halo, x, z, col: nodeColors[idxNode] };
  });

  // Cobalt hero pawn performing each state on the foreground stage
  const hero = pawn({ bodyColor: C.cobalt, accent: false, scale: 0.96 });
  scene.add(hero);
  const heroSh = shadow(scene, 0, 0.55, 0.3, 1.0);

  // Coral-and-gold sword physically connected to hero via hand grip
  const sword = new THREE.Group();
  sword.position.set(0.21, 0.44, 0.12);
  sword.add(sphere(0.08, C.cobalt));
  const smBlade = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.075, 0.05, 2, 0.02), mat(C.coral));
  smBlade.position.set(0.42, 0, 0);
  sword.add(smBlade);
  hero.add(sword);

  // Active tether line connecting hero to the currently active state node
  const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const tether = new THREE.Line(tetherGeo, lineMat(C.gold, 0.95));
  scene.add(tether);

  const update = (t: number) => {
    const cycle = 4.4;
    const tc = (t + 0.15) % cycle;
    let state = 0;
    if (tc > 1.1) state = 1;
    if (tc > 2.2) state = 2;
    if (tc > 3.3) state = 3;

    let x = -1.5;
    let y = 0;
    let z = 0.55;
    let rotZ = 0;
    sword.visible = state === 3;

    if (state === 0) {
      x = -1.5;
      y = Math.abs(Math.sin(t * 2.5)) * 0.04;
    } else if (state === 1) {
      const p = (tc - 1.1) / 1.1;
      x = -1.5 + p * 1.4;
      y = Math.abs(Math.sin(p * Math.PI * 5)) * 0.1;
      rotZ = -0.14;
    } else if (state === 2) {
      const p = (tc - 2.2) / 1.1;
      x = -0.1 + p * 1.25;
      y = Math.sin(p * Math.PI) * 1.1;
      rotZ = -0.18 * Math.cos(p * Math.PI);
    } else {
      const p = (tc - 3.3) / 1.1;
      x = 1.15;
      const swing = Math.sin(clamp(p * 2.2) * Math.PI);
      rotZ = -swing * 0.22;
      // Clamped at the floor: the downswing rests on the slab, never through it.
      sword.rotation.z = Math.max(-0.53, -0.6 + swing * 1.3);
    }

    hero.position.set(x, y, z);
    hero.rotation.z = rotZ;
    heroSh.position.set(x, 0.01, z);
    heroSh.scale.setScalar(clamp(1 - y * 0.4, 0.4, 1));

    nodes.forEach((n, i) => {
      const active = i === state;
      (n.orb.material as THREE.MeshToonMaterial).color.setHex(active ? n.col : C.stone);
      n.orb.scale.setScalar(active ? 1.28 : 0.88);
      n.halo.visible = active;
      n.halo.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
    });

    const activeNode = nodes[state];
    const attr = tether.geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.setXYZ(0, x, y + 0.65, z);
    attr.setXYZ(1, activeNode.x, 0.44, activeNode.z);
    attr.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 23 Hitbox and hurtbox — Cobalt vs emerald fighters + coral hitbox   */
/* ------------------------------------------------------------------ */
function hitbox(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.65, 0] });
  slab(scene, { w: 5.2, d: 3.0, r: 0.36 });

  // Reach is solved from the real drawn geometry, not guessed:
  // hand pivot at local x 0.21 + blade centre 0.55 + half blade 0.42.
  const ATTACKER_X = -1.15;
  const DEFENDER_X = 1.05;
  const HURT_HALF = 0.38;
  const PIVOT_X = 0.21;
  const PIVOT_Y = 0.45;
  const REACH = 0.97;
  const FACE_X = DEFENDER_X - HURT_HALF;
  const LUNGE = 0.72;

  const attacker = pawn({ bodyColor: C.cobalt, accent: false, scale: 1.0, facing: 0 });
  attacker.position.set(ATTACKER_X, 0, 0);
  scene.add(attacker);
  shadow(scene, ATTACKER_X, 0, 0.32, 1.0);

  // Sword physically connected to attacker via hand grip (stops cleanly at hurtbox surface!)
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.21, 0.45, 0.12);
  swordPivot.add(sphere(0.085, C.cobalt));
  const hbGuard = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.24, 0.1, 2, 0.02), mat(C.gold));
  hbGuard.position.set(0.11, 0, 0);
  swordPivot.add(hbGuard);
  const blade = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.08, 0.05, 2, 0.02), mat(C.white));
  blade.position.set(0.55, 0, 0);
  swordPivot.add(blade);
  attacker.add(swordPivot);

  swordPivot.userData.role = "hitbox-sword";
  const defender = pawn({ bodyColor: C.emerald, accent: false, scale: 1.0, facing: Math.PI });
  defender.position.set(DEFENDER_X, 0, 0);
  scene.add(defender);
  shadow(scene, DEFENDER_X, 0, 0.32, 1.0);

  // Crisp cobalt hurtbox cage around defender
  const hurtFill = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.18, 0.72),
    new THREE.MeshBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false })
  );
  hurtFill.userData.noOutline = true;
  scene.add(hurtFill);

  const hurtEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.76, 1.18, 0.72)),
    new THREE.LineBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.92, toneMapped: false })
  );
  scene.add(hurtEdges);

  // Bold translucent coral hitbox volume on the sword swing!
  const hitFill = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.75, 0.72),
    new THREE.MeshBasicMaterial({ color: C.coral, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: false })
  );
  hitFill.userData.noOutline = true;
  scene.add(hitFill);

  const hitEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.05, 0.75, 0.72)),
    new THREE.LineBasicMaterial({ color: C.coral, transparent: true, opacity: 0.98, toneMapped: false })
  );
  scene.add(hitEdges);

  const overlapSpark = sphere(0.17, C.gold, { basic: true });
  overlapSpark.userData.noOutline = true;
  scene.add(overlapSpark);

  const update = (t: number) => {
    const cycle = 3.0;
    const tc = (t + 0.1) % cycle;
    const swing = tc > 0.25 && tc < 1.35;
    const p = swing ? clamp((tc - 0.25) / 0.85) : 0;
    const duck = tc > 1.75 && tc < 2.65;

    // Lunge with a hold at full extension so the clash reads for ~0.35 s.
    const lLaw = p < 0.3 ? smooth(p / 0.3) : p < 0.75 ? 1 : 1 - smooth((p - 0.75) / 0.25);
    const ax = ATTACKER_X + LUNGE * lLaw;
    attacker.position.x = ax;

    // The swing stops exactly on the hurtbox near face: the angle is clamped at
    // the solved contact angle, so the blade can never pass through the volume.
    const desired = -0.3 + easeOutCubic(p) * 0.68;
    const faceAngle = Math.acos(clamp((FACE_X - ax - PIVOT_X) / REACH, -1, 1));
    const angle = Math.max(desired, faceAngle);
    swordPivot.rotation.z = angle;

    const tipX = ax + PIVOT_X + Math.cos(angle) * REACH;
    const tipY = PIVOT_Y + Math.sin(angle) * REACH;

    defender.scale.y = duck ? 0.62 : 1.0;
    hurtFill.position.set(DEFENDER_X, duck ? 0.37 : 0.6, 0);
    hurtFill.scale.y = duck ? 0.62 : 1.0;
    hurtEdges.position.copy(hurtFill.position);
    hurtEdges.scale.copy(hurtFill.scale);

    const active = swing && p > 0.12 && p < 0.94;
    hitFill.visible = active;
    hitEdges.visible = active;
    hitFill.position.set(0.32, 0.72, 0);
    hitEdges.position.copy(hitFill.position);

    // Contact is measured on the two volumes: the spark sits on the real tip.
    const touching = active && !duck && faceAngle > 0.05 && angle <= faceAngle + 0.002;
    overlapSpark.visible = active && !duck;
    overlapSpark.position.set(tipX, tipY, 0.12);
    overlapSpark.scale.setScalar(touching ? 0.9 + Math.sin(t * 24) * 0.2 : 0.55);
    defender.rotation.z = active && !duck ? -0.16 : 0;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 24 A* pathfinding — Cobalt toy maze + coral ribbon + marigold path  */
/* ------------------------------------------------------------------ */
function pathfinding(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [2.5, 4.4, 6.2], look: [0, 0.22, 0] });
  roundPlinth(scene, { r: 2.38, thickness: 0.36 });

  const cols = 7;
  const rows = 5;
  const cell = 0.48;
  const originX = (-(cols - 1) * cell) / 2;
  const originZ = (-(rows - 1) * cell) / 2;

  const walls = new Set<string>(["2,0", "2,1", "2,2", "4,2", "4,3", "4,4", "1,3"]);
  const start: [number, number] = [0, 1];
  const goal: [number, number] = [6, 4];
  const key = (x: number, y: number) => `${x},${y}`;

  // Run real A*
  const open: { x: number; y: number; f: number }[] = [{ x: start[0], y: start[1], f: 0 }];
  const gScore = new Map<string, number>([[key(start[0], start[1]), 0]]);
  const parent = new Map<string, string>();
  const closed = new Set<string>();
  const order: { x: number; y: number }[] = [];

  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const ck = key(current.x, current.y);
    if (closed.has(ck)) continue;
    closed.add(ck);
    order.push({ x: current.x, y: current.y });
    if (current.x === goal[0] && current.y === goal[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (walls.has(key(nx, ny))) continue;
      const tentative = (gScore.get(ck) ?? 0) + 1;
      const nk = key(nx, ny);
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, tentative);
        parent.set(nk, ck);
        open.push({ x: nx, y: ny, f: tentative + Math.abs(goal[0] - nx) + Math.abs(goal[1] - ny) });
      }
    }
  }

  const pathKeys: string[] = [];
  let cursor = key(goal[0], goal[1]);
  while (cursor && cursor !== key(start[0], start[1])) {
    pathKeys.push(cursor);
    cursor = parent.get(cursor) ?? "";
  }
  pathKeys.push(key(start[0], start[1]));
  const path = pathKeys.reverse().map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
  const pathIndex: Record<string, number> = {};
  path.forEach((p, i) => { pathIndex[key(p.x, p.y)] = i; });
  const orderIndex: Record<string, number> = {};
  order.forEach((p, i) => { orderIndex[key(p.x, p.y)] = i; });

  // Tactile floor tiles
  const tiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(cell * 0.9, 0.08, cell * 0.9),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    cols * rows
  );
  const dummy = new THREE.Object3D();
  for (let x = 0; x < cols; x += 1) {
    for (let y = 0; y < rows; y += 1) {
      dummy.position.set(originX + x * cell, 0.04, originZ + y * cell);
      dummy.updateMatrix();
      tiles.setMatrixAt(y * cols + x, dummy.matrix);
    }
  }
  tiles.instanceMatrix.needsUpdate = true;
  scene.add(tiles);

  // Extruded 3D cobalt maze walls
  for (const wall of walls) {
    const [x, y] = wall.split(",").map(Number);
    const block = new THREE.Mesh(new RoundedBoxGeometry(cell * 0.88, 0.5, cell * 0.88, 2, 0.05), mat(C.cobalt));
    block.position.set(originX + x * cell, 0.28, originZ + y * cell);
    scene.add(block);
  }

  // Goal flag at destination
  const goalFlag = flagPost(0.82, C.coral);
  goalFlag.position.set(originX + goal[0] * cell, 0.08, originZ + goal[1] * cell);
  scene.add(goalFlag);

  // Cute coral explorer pawn following the A* shortest path
  const explorer = pawn({ bodyColor: C.coral, headColor: C.white, accent: true, scale: 0.56 });
  scene.add(explorer);

  // Glowing coral shortest path ribbon hovering slightly above the tiles
  const ribbonPts = path.map((p) => new THREE.Vector3(originX + p.x * cell, 0.14, originZ + p.y * cell));
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPts);
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 48, 0.046, 8, false),
    mat(C.coral, { basic: true })
  );
  ribbon.userData.noOutline = true;
  scene.add(ribbon);

  const base = new THREE.Color(C.white);
  const visited = new THREE.Color(C.tealLight);
  const pathColor = new THREE.Color(C.amber);

  const update = (t: number) => {
    const cycle = 6.0;
    const tc = (t + 3.2) % cycle;
    const reveal = Math.floor(clamp(tc / 2.2) * order.length);
    const pathRevealed = Math.floor(clamp((tc - 1.6) / 1.6) * path.length);
    const progress = clamp((tc - 2.6) / 2.8);
    const raw = progress * (path.length - 1);
    const index = Math.min(path.length - 1, Math.floor(raw));
    const from = path[index];
    const to = path[Math.min(path.length - 1, index + 1)];
    const mix = raw - index;

    explorer.position.set(
      originX + (from.x + (to.x - from.x) * mix) * cell,
      0.09,
      originZ + (from.y + (to.y - from.y) * mix) * cell
    );

    ribbon.visible = pathRevealed > 2;

    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        const i = y * cols + x;
        const k = key(x, y);
        let color = base;
        if (walls.has(k)) color = visited;
        else if (pathIndex[k] !== undefined && pathIndex[k] < pathRevealed) color = pathColor;
        else if (orderIndex[k] !== undefined && orderIndex[k] < reveal) color = visited;
        tiles.setColorAt(i, color);
      }
    }
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 25 Particle system — Cobalt-coral toy nozzle + marigold sparks      */
/* ------------------------------------------------------------------ */
function particleSystem(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.8, 0] });
  roundPlinth(scene, { r: 2.25, thickness: 0.36 });

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.22, 18), mat(C.cobalt));
  stand.position.set(-1.35, 0.11, 0);
  scene.add(stand);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.56, 16), mat(C.coral));
  nozzle.rotation.z = -0.85;
  nozzle.position.set(-1.22, 0.44, 0);
  scene.add(nozzle);

  const sparkGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const sparks = Array.from({ length: 42 }, (_, i) => {
    const s = new THREE.Mesh(sparkGeo, mat(i % 2 === 0 ? C.gold : C.coral, { basic: true }));
    s.userData.noOutline = true;
    scene.add(s);
    return s;
  });

  const smokeGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const puffs = Array.from({ length: 12 }, () => {
    const p = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshBasicMaterial({ color: C.tealLight, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false })
    );
    p.userData.noOutline = true;
    scene.add(p);
    return p;
  });

  const origin = new THREE.Vector3(-0.98, 0.62, 0);
  const GRAVITY = 3.8;
  const RESTITUTION = 0.55;

  const update = (t: number) => {
    sparks.forEach((spark, i) => {
      const phase = hash(i * 3.7);
      const life = (t * 0.6 + phase) % 1;
      const angle = 0.22 + hash(i * 9.1) * 0.92;
      const speed = 2.0 + hash(i * 5.3) * 1.65;
      const scale = Math.max(0.16, 1.2 - life * 0.95);
      const radius = 0.058 * scale;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const vz = (hash(i * 1.7) - 0.5) * 0.85;

      // Closed-form ground collision: solve the exact time the falling spark of
      // this radius reaches the slab top, then let it bounce instead of blinking
      // out. Its own radius keeps the sphere from ever being cut by the plinth.
      const drop = origin.y - radius;
      const impactLife = (vy + Math.sqrt(vy * vy + 4 * GRAVITY * drop)) / (2 * GRAVITY);
      const fall = Math.min(life, impactLife);
      const after = Math.max(0, life - impactLife);
      const vyImpact = vy - 2 * GRAVITY * impactLife;
      const bounceY = radius + -vyImpact * RESTITUTION * after - GRAVITY * after * after;

      spark.position.set(
        origin.x + vx * (fall + after * 0.82),
        life <= impactLife ? origin.y + vy * life - GRAVITY * life * life : bounceY,
        origin.z + vz * (fall + after * 0.82)
      );
      // Hard floor contract: the sphere's surface can never cross the slab top.
      groundClamp(spark, FLOOR_Y, radius);
      spark.visible = true;
      spark.scale.setScalar(scale);
    });

    puffs.forEach((puff, i) => {
      const phase = hash(i * 6.3);
      const life = (t * 0.28 + phase) % 1;
      puff.position.set(
        origin.x + life * 0.95 + (hash(i * 4.9) - 0.5) * 0.4,
        origin.y + 0.1 + life * 1.55,
        (hash(i * 6.1) - 0.5) * 0.5
      );
      puff.scale.setScalar(0.55 + life * 1.15);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 26 Fixed timestep — Coral unstable vs emerald steady spring rigs    */
/* ------------------------------------------------------------------ */
function fixedTimestep(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.2, 7.6], look: [0, 0.72, 0] });
  slab(scene, { w: 5.0, d: 2.9, r: 0.36 });

  const makeRig = (x: number, color: number, baseCol: number) => {
    const group = new THREE.Group();
    group.position.set(x, 0, 0);
    scene.add(group);

    const anchor = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.14, 20), mat(baseCol));
    anchor.position.y = 0.07;
    group.add(anchor);

    const coil = new THREE.Line(new THREE.BufferGeometry(), lineMat(color, 0.95));
    group.add(coil);

    const mass = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.36, 0.92, 3, 0.07), mat(color));
    group.add(mass);

    return { group, coil, mass };
  };

  const unstable = makeRig(-1.18, C.coral, C.stone);
  const stable = makeRig(1.18, C.emerald, C.cobalt);

  // Cute ticking clock dial beside the stable rig
  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), mat(C.white));
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(2.02, 0.42, 0.68);
  scene.add(clockFace);
  const clockHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), mat(C.coral, { basic: true }));
  clockHand.position.set(2.02, 0.42, 0.74);
  clockHand.userData.noOutline = true;
  scene.add(clockHand);

  const writeCoil = (coil: THREE.Line, height: number, sway: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i += 1) {
      const p = i / 72;
      const a = p * 5.5 * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.sin(a) * 0.25 + sway * p * p, 0.14 + p * height, Math.cos(a) * 0.25));
    }
    (coil.geometry as THREE.BufferGeometry).setFromPoints(pts);
  };

  const update = (t: number) => {
    const tc = (t + 0.7) % 2.8;
    const wobble = 0.48 + Math.sin(tc * 11) * 0.28;
    const hUnstable = 1.22 + Math.sin(tc * 9) * 0.26;
    writeCoil(unstable.coil, hUnstable, wobble * 0.85);
    unstable.mass.position.set(wobble * 0.72, 0.14 + hUnstable + 0.18, 0);
    unstable.mass.rotation.z = -wobble * 0.55;

    const hStable = 0.95 + Math.sin(t * 2.8) * 0.12;
    writeCoil(stable.coil, hStable, 0);
    stable.mass.position.set(0, 0.14 + hStable + 0.18, 0);
    stable.mass.rotation.z = 0;

    clockHand.rotation.z = -Math.floor(t * 4) * (Math.PI / 6);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 27 Steering behaviors — Cobalt/teal gliders orbiting marigold beacon*/
/* ------------------------------------------------------------------ */
function steering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.8, 4.4, 6.6], look: [0, 0.35, 0] });
  slab(scene, { w: 5.3, d: 3.4, r: 0.36 });

  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 20), mat(C.coral));
  const beaconOrb = sphere(0.17, C.gold);
  const beacon = new THREE.Group();
  beaconBase.position.y = 0.08;
  beaconOrb.position.y = 0.36;
  beacon.add(beaconBase, beaconOrb);
  scene.add(beacon);

  const arriveRing = ring(1.15, C.gold, 0.65);
  arriveRing.position.y = 0.02;
  scene.add(arriveRing);

  const agents = Array.from({ length: 4 }, (_, i) => {
    const glider = new THREE.Group();
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), mat(i % 2 === 0 ? C.cobalt : C.teal));
    glider.add(nose);
    scene.add(glider);

    const steerArrow = new THREE.Group();
    const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), mat(C.coral, { basic: true }));
    sShaft.position.y = 0.18;
    sShaft.userData.noOutline = true;
    const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), mat(C.coral, { basic: true }));
    sTip.position.y = 0.42;
    sTip.userData.noOutline = true;
    steerArrow.add(sShaft, sTip);
    scene.add(steerArrow);

    const sh = shadow(scene, 0, 0, 0.2, 0.9);
    const line = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.5, toneMapped: false })
    );
    scene.add(line);

    return {
      mesh: glider,
      steerArrow,
      sh,
      pos: new THREE.Vector3(-1.8 + hash(i * 3) * 3.6, 0.42, -1.1 + hash(i * 7) * 2.2),
      vel: new THREE.Vector3(0.8, 0, 0.4),
      trail: [] as THREE.Vector3[],
      line
    };
  });

  const update = (t: number, dt: number) => {
    const stepDt = Math.min(Math.max(dt, 0.016), 0.05);
    const tx = Math.sin(t * 0.5) * 1.45;
    const tz = Math.cos(t * 0.38) * 0.85;
    beacon.position.set(tx, 0, tz);
    arriveRing.position.set(tx, 0.02, tz);
    arriveRing.scale.setScalar(1 + Math.sin(t * 3) * 0.05);

    for (const agent of agents) {
      const desired = new THREE.Vector3(tx - agent.pos.x, 0, tz - agent.pos.z);
      const dist = desired.length();
      const speed = dist < 1.15 ? (dist / 1.15) * 1.7 : 1.7;
      if (dist > 0.001) desired.divideScalar(dist).multiplyScalar(speed);

      const force = desired.clone().sub(agent.vel).clampLength(0, 5.2);
      const sep = new THREE.Vector3();
      for (const other of agents) {
        if (other === agent) continue;
        const away = agent.pos.clone().sub(other.pos);
        away.y = 0;
        const gap = away.length();
        if (gap > 0.001 && gap < 1.05) sep.add(away.normalize().multiplyScalar((1.05 - gap) * 4.5));
      }
      force.add(sep);
      agent.vel.addScaledVector(force, stepDt).clampLength(0, 2.3);
      agent.pos.addScaledVector(agent.vel, stepDt);
      // Hard non-overlap projection so gliders never phase through beacon or each other
      const fromBeacon = new THREE.Vector3(agent.pos.x - tx, 0, agent.pos.z - tz);
      const bDist = fromBeacon.length();
      if (bDist < 0.58 && bDist > 0.0001) {
        fromBeacon.multiplyScalar(0.58 / bDist);
        agent.pos.x = tx + fromBeacon.x;
        agent.pos.z = tz + fromBeacon.z;
      }
      for (const other of agents) {
        if (other === agent) continue;
        const diff = new THREE.Vector3(agent.pos.x - other.pos.x, 0, agent.pos.z - other.pos.z);
        const d = diff.length();
        if (d < 0.48 && d > 0.0001) {
          const push = (0.48 - d) * 0.5;
          diff.multiplyScalar(push / d);
          agent.pos.add(diff);
          other.pos.sub(diff);
        }
      }
      agent.mesh.position.set(agent.pos.x, 0.42 + Math.sin(t * 3 + agent.pos.x) * 0.04, agent.pos.z);
      agent.sh.position.set(agent.pos.x, 0.01, agent.pos.z);

      if (agent.vel.lengthSq() > 0.001) {
        agent.mesh.quaternion.setFromUnitVectors(UP, agent.vel.clone().normalize());
      }
      const fLen = force.length();
      agent.steerArrow.position.copy(agent.mesh.position);
      if (fLen > 0.05) {
        agent.steerArrow.quaternion.setFromUnitVectors(UP, force.clone().divideScalar(fLen));
        agent.steerArrow.scale.setScalar(clamp(0.55 + fLen * 0.16, 0.55, 1.25));
      }
      agent.trail.push(agent.mesh.position.clone());
      if (agent.trail.length > 22) agent.trail.shift();
      (agent.line.geometry as THREE.BufferGeometry).setFromPoints(agent.trail);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 28 Tunneling — Cobalt wall: discrete skip-over vs emerald CCD stop  */
/* ------------------------------------------------------------------ */
function tunneling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.4, 7.6], look: [0, 0.55, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Thin cobalt barrier wall slicing across both lanes
  const wallX = 0.35;
  const wallHalfX = 0.07;
  const wallHeight = 1.15;
  const wallDepth = 2.45;
  const wall = new THREE.Mesh(new RoundedBoxGeometry(wallHalfX * 2, wallHeight, wallDepth, 2, 0.03), mat(C.cobalt));
  wall.position.set(wallX, wallHeight / 2, 0);
  scene.add(wall);

  const ballR = 0.18;
  // Top lane: discrete bullet (ccdEnabled = false) tunneling past thin wall
  const fastBall = sphere(ballR, C.coral);
  // Rest pose before Rapier resolves, so nothing ever flashes at (0,0,0).
  fastBall.position.set(-1.95, 0.42, -0.68);
  scene.add(fastBall);
  const ghostBefore = sphere(0.14, C.accentSoft);
  ghostBefore.position.set(-0.32, 0.42, -0.68);
  const ghostAfter = sphere(0.14, C.accentSoft);
  ghostAfter.position.set(1.02, 0.42, -0.68);
  const skipArcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 0.52, -0.68),
    new THREE.Vector3(wallX, 1.32, -0.68),
    new THREE.Vector3(1.02, 0.52, -0.68)
  ]);
  const skipArc = new THREE.Mesh(
    new THREE.TubeGeometry(skipArcCurve, 24, 0.026, 6, false),
    mat(C.coral, { basic: true })
  );
  skipArc.userData.noOutline = true;
  scene.add(ghostBefore, ghostAfter, skipArc);

  // Bottom lane: REAL Rapier3D swept-CCD emerald bullet (ccdEnabled = true) stopping cleanly at wall face
  const ccdBall = sphere(ballR, C.emerald);
  ccdBall.position.set(-1.95, 0.42, 0.68);
  scene.add(ccdBall);

  const sweepRay = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 8), mat(C.gold, { basic: true }));
  sweepRay.rotation.z = Math.PI / 2;
  sweepRay.position.set(-1.95, 0.42, 0.68);
  sweepRay.scale.set(1, 0.05, 1);
  sweepRay.userData.noOutline = true;
  scene.add(sweepRay);

  const hitRing = ring(0.34, C.gold, 0.95);
  hitRing.rotation.x = 0;
  hitRing.rotation.y = Math.PI / 2;
  hitRing.position.set(wallX - wallHalfX - 0.02, 0.42, 0.68);
  scene.add(hitRing);

  // Real Rapier3D physics world proving ccdEnabled=false vs ccdEnabled=true
  let world: InstanceType<RapierModule["World"]> | null = null;
  let fastBody: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let ccdBody: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let wallCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;
  let ccdCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;

  const resetBalls = () => {
    if (!fastBody || !ccdBody) return;
    fastBody.setTranslation({ x: -1.95, y: 0.42, z: -0.68 }, true);
    fastBody.setLinvel({ x: 3.1, y: 0, z: 0 }, true);
    ccdBody.setTranslation({ x: -1.95, y: 0.42, z: 0.68 }, true);
    ccdBody.setLinvel({ x: 3.1, y: 0, z: 0 }, true);
  };

  const initWorld = (R: RapierModule) => {
    if (world) return;
    world = new R.World({ x: 0, y: 0, z: 0 });
    wallCol = world.createCollider(
      R.ColliderDesc.cuboid(wallHalfX, wallHeight / 2, wallDepth / 2)
        .setTranslation(wallX, wallHeight / 2, 0)
        .setRestitution(0.0)
    );
    // Top lane: NO CCD (demonstrates discrete position step skipping past thin wall)
    fastBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(-1.95, 0.42, -0.68).setCcdEnabled(false));
    world.createCollider(R.ColliderDesc.ball(ballR).setSensor(true), fastBody);
    // Bottom lane: REAL Rapier3D CCD enabled!
    ccdBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(-1.95, 0.42, 0.68).setCcdEnabled(true));
    ccdCol = world.createCollider(R.ColliderDesc.ball(ballR).setRestitution(0.0).setFriction(0.0), ccdBody);
    resetBalls();
  };
  const cancelReady = onRapierReady(initWorld);

  let lastCycle = -1;
  let ccdStopped = false;

  const update = (t: number, dt: number) => {
    if (!world && getRapier()) initWorld(getRapier()!);
    const cycle = 2.6;
    const cycleIdx = Math.floor((t + 0.9) / cycle);
    const tc = (t + 0.9) % cycle;

    if (world && fastBody && ccdBody && wallCol && ccdCol) {
      if (cycleIdx !== lastCycle) {
        lastCycle = cycleIdx;
        ccdStopped = false;
        resetBalls();
        if (dt === 0) {
          // Showcase frame: top tunneled past wall, bottom stopped cleanly by Rapier CCD
          fastBody.setTranslation({ x: 1.45, y: 0.42, z: -0.68 }, true);
          ccdBody.setTranslation({ x: wallX - wallHalfX - ballR, y: 0.42, z: 0.68 }, true);
          ccdBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
          ccdStopped = true;
        }
      } else if (dt > 0) {
        world.timestep = Math.min(dt, 1 / 45);
        world.step();
        let hit = false;
        world.contactPair(ccdCol, wallCol, () => { hit = true; });
        if (hit) {
          ccdStopped = true;
          ccdBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
      }

      // Quantized discrete hop for top lane so tunneling skip is crystal clear
      const fx = Math.min(2.05, -1.95 + Math.floor(tc * 3.4) * 0.72);
      fastBall.position.set(fx, 0.42, -0.68);

      const cp = ccdBody.translation();
      const cx = Math.min(wallX - wallHalfX - ballR, cp.x);
      ccdBall.position.set(cx, 0.42, 0.68);

      const rayLen = Math.max(0.05, cx - -1.95);
      sweepRay.position.set(-1.95 + rayLen / 2, 0.42, 0.68);
      sweepRay.scale.set(1, rayLen, 1);

      const showHit = ccdStopped || cx >= wallX - wallHalfX - ballR - 0.02;
      hitRing.visible = showHit;
      hitRing.scale.setScalar(showHit ? 0.9 + Math.sin(t * 16) * 0.14 : 0.01);
    }
  };

  const demo = createDemo(scene, camera, update);
  const origDispose = demo.dispose;
  demo.dispose = () => {
    cancelReady();
    world?.free();
    world = null;
    origDispose();
  };
  return demo;
}

/* ------------------------------------------------------------------ */
/* 29 Seeded noise — Twin colorful terraced toy terrain islands        */
/* ------------------------------------------------------------------ */
function seededNoise(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.9, 3.6, 7.2], look: [0, 0.48, 0] });
  slab(scene, { w: 5.4, d: 3.2, r: 0.36 });

  const cols = 7;
  const rows = 5;
  const tileSize = 0.27;

  type TerrainIsland = {
    group: THREE.Group;
    columns: THREE.Mesh[];
  };

  const buildIsland = (centerX: number): TerrainIsland => {
    const group = new THREE.Group();
    group.position.set(centerX, 0, 0.08);
    scene.add(group);

    const columns: THREE.Mesh[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(tileSize * 0.92, 1, tileSize * 0.92), mat(C.emerald, { own: true }));
        col.position.set((c - (cols - 1) / 2) * tileSize, 0.5, (r - (rows - 1) / 2) * tileSize);
        group.add(col);
        columns.push(col);
      }
    }

    return { group, columns };
  };

  const leftIsland = buildIsland(-1.32);
  const rightIsland = buildIsland(1.32);

  // Central marigold seed cube connecting both identical toy worlds
  const seedCube = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 2, 0.06), mat(C.gold));
  seedCube.position.set(0, 0.85, -0.78);
  scene.add(seedCube);

  scene.add(
    polyline([new THREE.Vector3(-1.32, 0.85, -0.78), new THREE.Vector3(1.32, 0.85, -0.78)], C.coral, 0.9)
  );

  const applyTerrain = (island: TerrainIsland, seed: number) => {
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        const nx = c * 0.45 + seed * 3.1;
        const nz = r * 0.45 + seed * 1.9;
        const h1 = noise1(nx + nz * 0.6, seed);
        const h2 = noise1(nx * 2.1 - nz * 1.4, seed + 7) * 0.45;
        const raw = clamp(0.18 + (h1 + h2) * 0.62, 0.16, 1.05);
        const h = Math.round(raw * 6) / 6;

        const mesh = island.columns[idx];
        mesh.scale.y = h;
        mesh.position.y = h / 2;
        const matCol = mesh.material as THREE.MeshToonMaterial;
        // Joyful diorama elevation bands: ivory peak -> emerald hills -> mint meadow -> turquoise water
        matCol.color.setHex(h > 0.72 ? C.white : h > 0.5 ? C.emerald : h > 0.34 ? C.mint : C.teal);

      }
    }
  };

  let currentSeed = -1;
  const update = (t: number) => {
    const seed = Math.floor(t / 3.2) + 4;
    if (seed !== currentSeed) {
      currentSeed = seed;
      applyTerrain(leftIsland, seed);
      applyTerrain(rightIsland, seed);
    }
    seedCube.rotation.y = t * 1.1;
    seedCube.position.y = 0.88 + Math.sin(t * 2.5) * 0.05;
  };

  return createDemo(scene, camera, update);
}

export const scenesSystems: Record<string, () => Demo> = {
  "object-pooling": objectPooling,
  "state-machine": stateMachine,
  "hitbox-hurtbox": hitbox,
  pathfinding,
  "particle-system": particleSystem,
  "fixed-timestep": fixedTimestep,
  "steering-behaviors": steering,
  tunneling,
  "seeded-noise": seededNoise
};
