import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  axo,
  clamp,
  createDemo,
  flagPost,
  hash,
  lineMat,
  mat,
  miniTree,
  noise1,
  pawn,
  polyline,
  ring,
  roundPlinth,
  shadow,
  slab,
  sphere
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------ */
/* 21 Object pooling — 3D miniature cannon + closed-loop recycle tray  */
/* ------------------------------------------------------------------ */
function objectPooling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.6, 7.6], look: [0, 0.45, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Cute 3D turret cannon on left
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.24, 18), mat(C.stone));
  turretBase.position.set(-1.85, 0.12, 0.3);
  scene.add(turretBase);
  const turretBody = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.42, 0.5, 2, 0.08), mat(C.ink));
  turretBody.position.set(-1.85, 0.42, 0.3);
  scene.add(turretBody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.56, 14), mat(C.white));
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(-1.42, 0.44, 0.3);
  scene.add(barrel);

  // Target shield wall on right
  const targetWall = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.95, 1.15, 2, 0.05), mat(C.white));
  targetWall.position.set(1.95, 0.475, 0.3);
  scene.add(targetWall);
  const bullseye = ring(0.28, C.accent, 0.9);
  bullseye.rotation.x = 0;
  bullseye.rotation.y = -Math.PI / 2;
  bullseye.position.set(1.81, 0.46, 0.3);
  scene.add(bullseye);

  // Back recycle conveyor tray (the preallocated pool!)
  const poolTray = new THREE.Mesh(new RoundedBoxGeometry(3.7, 0.14, 0.72, 2, 0.04), mat(C.surfaceDeep));
  poolTray.position.set(0.05, 0.07, -0.82);
  scene.add(poolTray);

  // Closed-loop conveyor guide rails (shoot front -> loop back into pool tray!)
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-1.25, 0.44, 0.3),
      new THREE.Vector3(0.2, 0.44, 0.3),
      new THREE.Vector3(1.68, 0.44, 0.3),
      new THREE.Vector3(1.85, 0.32, -0.35),
      new THREE.Vector3(1.25, 0.28, -0.82),
      new THREE.Vector3(-0.05, 0.28, -0.82),
      new THREE.Vector3(-1.35, 0.28, -0.82),
      new THREE.Vector3(-1.85, 0.35, -0.3)
    ],
    true
  );
  scene.add(polyline(loopCurve.getPoints(64), C.accent, 0.65));

  // 7 reusable vermilion capsule projectiles riding the closed loop (never destroyed!)
  const count = 7;
  const bullets = Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 6, 12), mat(C.accent));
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
      // Slight scale dim while resting in the recycle tray
      const inFlight = pos.z > 0.0;
      bullets[i].scale.setScalar(inFlight ? 1.05 : 0.85);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 22 Finite state machine — 3D stage + 4 illuminated state pedestals  */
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
  const nodes = nodeCoords.map(([x, z]) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 20), mat(C.stone));
    base.position.set(x, 0.07, z);
    scene.add(base);
    const idxNode = nodeCoords.findIndex((c) => c[0] === x && c[1] === z);
    const iconGeo =
      idxNode === 0
        ? new THREE.CylinderGeometry(0.16, 0.16, 0.18, 16)
        : idxNode === 1
          ? new THREE.ConeGeometry(0.18, 0.34, 4)
          : idxNode === 2
            ? new THREE.OctahedronGeometry(0.2, 0)
            : new THREE.BoxGeometry(0.26, 0.26, 0.26);
    const orb = new THREE.Mesh(iconGeo, mat(C.white, { own: true }));
    orb.position.set(x, 0.44, z);
    scene.add(orb);
    const halo = ring(0.42, C.accent, 0.9);
    halo.position.set(x, 0.22, z);
    scene.add(halo);
    return { orb, halo, x, z };
  });

  // Wires connecting the 4 states in sequence
  for (let i = 0; i < 3; i += 1) {
    const a = nodeCoords[i];
    const b = nodeCoords[i + 1];
    scene.add(
      polyline([new THREE.Vector3(a[0], 0.44, a[1]), new THREE.Vector3(b[0], 0.44, b[1])], C.secondary, 0.65)
    );
  }

  // Hero pawn performing each state on the foreground stage
  const hero = pawn({ bodyColor: C.white, accent: false, scale: 0.96 });
  scene.add(hero);
  const heroSh = shadow(scene, 0, 0.55, 0.3, 1.0);

  // Little sword prop for Attack state
  const sword = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.08, 0.05, 2, 0.02), mat(C.accent));
  sword.position.set(0.48, 0.45, 0.12);
  hero.add(sword);

  // Active tether line connecting hero to the currently active state node
  const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const tether = new THREE.Line(tetherGeo, lineMat(C.accent, 0.85));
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
      sword.rotation.z = -0.6 + swing * 1.3;
    }

    hero.position.set(x, y, z);
    hero.rotation.z = rotZ;
    heroSh.position.set(x, 0.01, z);
    heroSh.scale.setScalar(clamp(1 - y * 0.4, 0.4, 1));

    nodes.forEach((n, i) => {
      const active = i === state;
      (n.orb.material as THREE.MeshToonMaterial).color.setHex(active ? C.accent : C.stone);
      n.orb.scale.setScalar(active ? 1.25 : 0.9);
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
/* 23 Hitbox and hurtbox — 3D fighters + bold red hitbox vs ink box    */
/* ------------------------------------------------------------------ */
function hitbox(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.65, 0] });
  slab(scene, { w: 5.2, d: 3.0, r: 0.36 });

  const attacker = pawn({ bodyColor: C.white, accent: false, scale: 1.0, facing: 0 });
  attacker.position.set(-1.15, 0, 0);
  scene.add(attacker);
  shadow(scene, -1.15, 0, 0.32, 1.0);

  // Sword held by attacker
  const swordPivot = new THREE.Group();
  swordPivot.position.set(-0.92, 0.56, 0.14);
  const blade = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.09, 0.06, 2, 0.02), mat(C.ink));
  blade.position.x = 0.58;
  swordPivot.add(blade);
  scene.add(swordPivot);

  const defender = pawn({ bodyColor: C.stone, accent: false, scale: 1.0, facing: Math.PI });
  defender.position.set(1.05, 0, 0);
  scene.add(defender);
  shadow(scene, 1.05, 0, 0.32, 1.0);

  // Crisp charcoal hurtbox cage around defender
  const hurtFill = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.18, 0.72),
    new THREE.MeshBasicMaterial({ color: C.ink, transparent: true, opacity: 0.08, depthWrite: false, toneMapped: false })
  );
  hurtFill.userData.noOutline = true;
  scene.add(hurtFill);

  const hurtEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.76, 1.18, 0.72)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.85, toneMapped: false })
  );
  scene.add(hurtEdges);

  // Bold translucent vermilion hitbox volume on the sword swing!
  const hitFill = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.75, 0.72),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.24, depthWrite: false, toneMapped: false })
  );
  hitFill.userData.noOutline = true;
  scene.add(hitFill);

  const hitEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.05, 0.75, 0.72)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.98, toneMapped: false })
  );
  scene.add(hitEdges);

  const overlapSpark = sphere(0.16, C.accent);
  scene.add(overlapSpark);

  const update = (t: number) => {
    const cycle = 3.0;
    const tc = (t + 0.1) % cycle;
    const swing = tc > 0.25 && tc < 1.35;
    const p = swing ? clamp((tc - 0.25) / 0.85) : 0;
    const duck = tc > 1.75 && tc < 2.65;

    const lunge = Math.sin(p * Math.PI);
    attacker.position.x = -1.15 + lunge * 0.32;
    swordPivot.position.x = -0.92 + lunge * 0.32;
    swordPivot.rotation.z = -0.7 + lunge * 1.05;

    defender.scale.y = duck ? 0.62 : 1.0;
    hurtFill.position.set(1.05, duck ? 0.37 : 0.6, 0);
    hurtFill.scale.y = duck ? 0.62 : 1.0;
    hurtEdges.position.copy(hurtFill.position);
    hurtEdges.scale.copy(hurtFill.scale);

    const active = swing && p > 0.12 && p < 0.94;
    hitFill.visible = active;
    hitEdges.visible = active;
    hitFill.position.set(0.32, 0.72, 0);
    hitEdges.position.copy(hitFill.position);

    const connect = active && !duck;
    overlapSpark.visible = connect;
    overlapSpark.position.set(0.75, 0.78, 0.22);
    overlapSpark.scale.setScalar(0.9 + Math.sin(t * 24) * 0.2);
    defender.rotation.z = connect ? -0.16 : 0;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 24 A* pathfinding — 3D isometric extruded maze + vermilion ribbon   */
/* ------------------------------------------------------------------ */
function pathfinding(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [2.5, 4.4, 6.2], look: [0, 0.22, 0] });
  roundPlinth(scene, { r: 2.38, thickness: 0.24 });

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

  // Extruded 3D architectural maze walls
  for (const wall of walls) {
    const [x, y] = wall.split(",").map(Number);
    const block = new THREE.Mesh(new RoundedBoxGeometry(cell * 0.88, 0.5, cell * 0.88, 2, 0.05), mat(C.ink));
    block.position.set(originX + x * cell, 0.28, originZ + y * cell);
    scene.add(block);
  }

  // Goal flag at destination
  const goalFlag = flagPost(0.82, C.accent);
  goalFlag.position.set(originX + goal[0] * cell, 0.08, originZ + goal[1] * cell);
  scene.add(goalFlag);

  // Cute explorer pawn following the A* shortest path
  const explorer = pawn({ bodyColor: C.accent, headColor: C.white, accent: true, scale: 0.56 });
  scene.add(explorer);

  // Glowing vermilion shortest path ribbon hovering slightly above the tiles
  const ribbonPts = path.map((p) => new THREE.Vector3(originX + p.x * cell, 0.14, originZ + p.y * cell));
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPts);
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 48, 0.045, 8, false),
    mat(C.accent, { basic: true })
  );
  ribbon.userData.noOutline = true;
  scene.add(ribbon);

  const base = new THREE.Color(C.white);
  const visited = new THREE.Color(C.surfaceDeep);
  const pathColor = new THREE.Color(C.accentSoft);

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
/* 25 Particle system — 3D miniature fountain/forge nozzle + sparks    */
/* ------------------------------------------------------------------ */
function particleSystem(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.8, 0] });
  roundPlinth(scene, { r: 2.25, thickness: 0.26 });

  // Miniature 3D angled emitter cannon on a swivel stand
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.22, 18), mat(C.stone));
  stand.position.set(-1.35, 0.11, 0);
  scene.add(stand);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.56, 16), mat(C.ink));
  nozzle.rotation.z = -0.85;
  nozzle.position.set(-1.22, 0.44, 0);
  scene.add(nozzle);

  // Subtle spread cone wireframe showing emitter spread angle
  const spreadCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.8, 1.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: C.accent, wireframe: true, transparent: true, opacity: 0.16, toneMapped: false })
  );
  spreadCone.rotation.z = -0.85;
  spreadCone.position.set(-0.55, 0.96, 0);
  spreadCone.userData.noOutline = true;
  scene.add(spreadCone);

  const sparkGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const sparks = Array.from({ length: 42 }, () => {
    const s = new THREE.Mesh(sparkGeo, mat(C.accent, { basic: true }));
    s.userData.noOutline = true;
    scene.add(s);
    return s;
  });

  const smokeGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const puffs = Array.from({ length: 12 }, () => {
    const p = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false })
    );
    p.userData.noOutline = true;
    scene.add(p);
    return p;
  });

  const origin = new THREE.Vector3(-0.98, 0.62, 0);

  const update = (t: number) => {
    sparks.forEach((spark, i) => {
      const phase = hash(i * 3.7);
      const life = (t * 0.6 + phase) % 1;
      const angle = 0.22 + hash(i * 9.1) * 0.92;
      const speed = 2.0 + hash(i * 5.3) * 1.65;
      spark.position.set(
        origin.x + Math.cos(angle) * speed * life,
        origin.y + Math.sin(angle) * speed * life - 3.8 * life * life,
        (hash(i * 1.7) - 0.5) * 0.85 * life
      );
      spark.visible = spark.position.y > 0.04;
      spark.scale.setScalar(Math.max(0.15, 1.2 - life * 0.95));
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
/* 26 Fixed timestep — 3D twin spring-mass rigs on studio plinth       */
/* ------------------------------------------------------------------ */
function fixedTimestep(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.2, 7.6], look: [0, 0.72, 0] });
  slab(scene, { w: 5.0, d: 2.9, r: 0.36 });

  const makeRig = (x: number, color: number) => {
    const group = new THREE.Group();
    group.position.set(x, 0, 0);
    scene.add(group);

    const anchor = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.14, 20), mat(C.stone));
    anchor.position.y = 0.07;
    group.add(anchor);

    const coil = new THREE.Line(new THREE.BufferGeometry(), lineMat(color, 0.95));
    group.add(coil);

    const mass = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.36, 0.92, 3, 0.07), mat(color));
    group.add(mass);

    return { group, coil, mass };
  };

  const unstable = makeRig(-1.18, C.accent);
  const stable = makeRig(1.18, C.ink);

  // Subtle ticking clock dial beside the stable rig
  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), mat(C.white));
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(2.02, 0.42, 0.68);
  scene.add(clockFace);
  const clockHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), mat(C.accent, { basic: true }));
  clockHand.position.set(2.02, 0.42, 0.74);
  clockHand.userData.noOutline = true;
  scene.add(clockHand);
  // Crisp clock tick marks on the dial
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.06, 0.02), mat(C.ink, { basic: true }));
    tick.position.set(2.02 + Math.sin(a) * 0.2, 0.42 + Math.cos(a) * 0.2, 0.74);
    tick.rotation.z = -a;
    tick.userData.noOutline = true;
    scene.add(tick);
  }
  // Warning tilt ring around the unstable left spring
  const warnRing = ring(0.72, C.accent, 0.85);
  warnRing.position.set(-1.18, 0.02, 0);
  scene.add(warnRing);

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
/* 27 Steering behaviors — 3D flocking paper planes orbiting a beacon  */
/* ------------------------------------------------------------------ */
function steering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.8, 4.4, 6.6], look: [0, 0.35, 0] });
  slab(scene, { w: 5.3, d: 3.4, r: 0.36, color: C.surface });

  // Glowing vermilion target beacon + arrival slowing ring
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 20), mat(C.accent));
  const beaconOrb = sphere(0.16, C.accent);
  const beacon = new THREE.Group();
  beaconBase.position.y = 0.08;
  beaconOrb.position.y = 0.36;
  beacon.add(beaconBase, beaconOrb);
  scene.add(beacon);

  const arriveRing = ring(1.15, C.accent, 0.45);
  arriveRing.position.y = 0.02;
  scene.add(arriveRing);

  // 6 cute 3D glider drones steering smoothly with curved trails
  const agents = Array.from({ length: 6 }, (_, i) => {
    const glider = new THREE.Group();
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), mat(C.stone));
    glider.add(nose);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 6), mat(C.ink));
    tail.position.y = -0.24;
    glider.add(tail);
    scene.add(glider);

    // Vermilion steering-force vector arrow showing the nudge toward the target beacon
    const steerArrow = new THREE.Group();
    const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), mat(C.accent, { basic: true }));
    sShaft.position.y = 0.18;
    sShaft.userData.noOutline = true;
    const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), mat(C.accent, { basic: true }));
    sTip.position.y = 0.42;
    sTip.userData.noOutline = true;
    steerArrow.add(sShaft, sTip);
    scene.add(steerArrow);

    const sh = shadow(scene, 0, 0, 0.2, 0.9);
    const line = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.45, toneMapped: false })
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
/* 28 Tunneling — 3D barrier wall: ghost skip-through vs swept bounce  */
/* ------------------------------------------------------------------ */
function tunneling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.4, 7.6], look: [0, 0.55, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Two parallel test tracks
  for (const z of [-0.68, 0.68]) {
    const lane = new THREE.Mesh(new RoundedBoxGeometry(4.7, 0.05, 0.72, 2, 0.02), mat(C.surfaceDeep, { basic: true }));
    lane.position.set(0, 0.025, z);
    lane.userData.noOutline = true;
    scene.add(lane);
  }

  // Thin crisp dark-ink barrier wall slicing across both lanes
  const wall = new THREE.Mesh(new RoundedBoxGeometry(0.14, 1.15, 2.45, 2, 0.03), mat(C.ink));
  wall.position.set(0.35, 0.575, 0);
  scene.add(wall);

  // Top lane: discrete bullet tunneling straight through the wall, leaving ghost frames
  const fastBall = sphere(0.18, C.secondary);
  scene.add(fastBall);
  const ghostBefore = sphere(0.16, C.stone);
  ghostBefore.position.set(-0.35, 0.42, -0.68);
  const ghostAfter = sphere(0.16, C.stone);
  ghostAfter.position.set(1.05, 0.42, -0.68);
  // Crisp vermilion jump arc leaping cleanly OVER the wall to show the skipped discrete step!
  const skipArcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 0.52, -0.68),
    new THREE.Vector3(0.35, 1.38, -0.68),
    new THREE.Vector3(1.05, 0.52, -0.68)
  ]);
  const skipArc = new THREE.Mesh(
    new THREE.TubeGeometry(skipArcCurve, 24, 0.024, 6, false),
    mat(C.accent, { basic: true })
  );
  skipArc.userData.noOutline = true;
  scene.add(ghostBefore, ghostAfter, skipArc);

  // Bottom lane: swept-ray CCD bullet stopping cleanly at the wall with impact burst
  const ccdBall = sphere(0.18, C.accent);
  scene.add(ccdBall);

  const sweepRay = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 8), mat(C.accent, { basic: true }));
  sweepRay.rotation.z = Math.PI / 2;
  sweepRay.userData.noOutline = true;
  scene.add(sweepRay);

  const hitRing = ring(0.34, C.accent, 0.95);
  hitRing.rotation.x = 0;
  hitRing.rotation.y = Math.PI / 2;
  hitRing.position.set(0.24, 0.42, 0.68);
  scene.add(hitRing);

  const update = (t: number) => {
    const tc = (t + 0.9) % 2.6;
    const rawX = -2.0 + tc * 2.55;

    // Discrete step teleports past x = 0.35
    const snapped = -2.0 + Math.floor(tc * 3.5) * 0.72;
    fastBall.position.set(Math.min(2.1, snapped), 0.42, -0.68);

    // Swept CCD stops at wall face (x = 0.1)
    const stopX = 0.08;
    const ccdX = Math.min(stopX, rawX);
    ccdBall.position.set(ccdX, 0.42, 0.68);

    const rayLen = Math.max(0.05, ccdX - -2.0);
    sweepRay.position.set(-2.0 + rayLen / 2, 0.42, 0.68);
    sweepRay.scale.set(1, rayLen, 1);

    const hit = ccdX >= stopX - 0.02;
    hitRing.visible = hit;
    hitRing.scale.setScalar(hit ? 0.9 + Math.sin(t * 16) * 0.14 : 0.01);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 29 Seeded noise — Twin matching 3D terraced terrain islands + dial  */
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
    tree: THREE.Group;
  };

  const buildIsland = (centerX: number): TerrainIsland => {
    const group = new THREE.Group();
    group.position.set(centerX, 0, 0.08);
    scene.add(group);

    // Frame base under each island
    const base = new THREE.Mesh(
      new RoundedBoxGeometry(cols * tileSize + 0.16, 0.1, rows * tileSize + 0.16, 2, 0.03),
      mat(C.ink)
    );
    base.position.y = 0.05;
    group.add(base);

    const columns: THREE.Mesh[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(tileSize * 0.92, 1, tileSize * 0.92), mat(C.white, { own: true }));
        col.position.set((c - (cols - 1) / 2) * tileSize, 0.5, (r - (rows - 1) / 2) * tileSize);
        // Keep crisp ink outlines on terrain blocks so stepped contours pop!
        group.add(col);
        columns.push(col);
      }
    }

    const tree = miniTree(0.45, 2, 8, C.accent);
    group.add(tree);
    return { group, columns, tree };
  };

  // Twin worlds generated from the EXACT same seed -> identical terrain!
  const leftIsland = buildIsland(-1.32);
  const rightIsland = buildIsland(1.32);

  // Central vermilion seed cube connecting both worlds
  const seedCube = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 2, 0.06), mat(C.accent));
  seedCube.position.set(0, 0.85, -0.78);
  scene.add(seedCube);

  scene.add(
    polyline([new THREE.Vector3(-1.32, 0.85, -0.78), new THREE.Vector3(1.32, 0.85, -0.78)], C.accent, 0.8)
  );

  const applyTerrain = (island: TerrainIsland, seed: number) => {
    let maxH = 0;
    let peakX = 0;
    let peakZ = 0;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        const nx = c * 0.45 + seed * 3.1;
        const nz = r * 0.45 + seed * 1.9;
        const h1 = noise1(nx + nz * 0.6, seed);
        const h2 = noise1(nx * 2.1 - nz * 1.4, seed + 7) * 0.45;
        const raw = clamp(0.18 + (h1 + h2) * 0.62, 0.16, 1.05);
        // Crisp stepped contour levels
        const h = Math.round(raw * 6) / 6;

        const mesh = island.columns[idx];
        mesh.scale.y = h;
        mesh.position.y = 0.1 + h / 2;
        const matCol = mesh.material as THREE.MeshToonMaterial;
        matCol.color.setHex(h > 0.72 ? C.white : h > 0.5 ? C.stone : h > 0.34 ? C.secondary : C.ink);

        if (h > maxH) {
          maxH = h;
          peakX = mesh.position.x;
          peakZ = mesh.position.z;
        }
      }
    }
    island.tree.position.set(peakX, 0.1 + maxH, peakZ);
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
