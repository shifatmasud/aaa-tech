import * as THREE from "three";
import type { Demo } from "./host";
import {
  C,
  clamp,
  createDemo,
  hash,
  lineMat,
  mat,
  noise1,
  ring,
  slab,
  sphere,
  studio,
  axo
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

function character(color: number = C.white) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.76, 0.36), mat(color));
  body.position.y = 0.38;
  group.add(body);
  const head = sphere(0.19, C.ink);
  head.position.y = 0.94;
  group.add(head);
  return group;
}

function laneBar(scene: THREE.Scene, y: number, width = 5.3, x = 0) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, 0.42), mat(C.surface, { basic: true }));
  bar.position.set(x, y, 0);
  scene.add(bar);
  return bar;
}

/* ------------------------------------------------------------------ */
/* 21 Object pooling                                                   */
/* ------------------------------------------------------------------ */
function objectPooling(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0.22);
  laneBar(scene, 1.52);

  const makeBullet = (color: number) => {
    const bullet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.15), mat(color, { basic: true }));
    scene.add(bullet);
    return bullet;
  };

  const newBullets = Array.from({ length: 5 }, () => makeBullet(C.ink));
  const pooled = Array.from({ length: 5 }, () => makeBullet(C.accent));

  const startX = -2.3;
  const endX = 2.3;

  const update = (t: number) => {
    const cycle = 2.6;
    const tc = t % cycle;

    newBullets.forEach((bullet, i) => {
      const phase = ((tc * 1.6 + i * 0.5) % 2.4) / 2.4;
      bullet.position.set(startX + phase * (endX - startX), 1.78, 0);
      bullet.visible = phase < 0.94;
    });

    pooled.forEach((bullet, i) => {
      const phase = ((tc * 1.6 + i * 0.5) % 2.4) / 2.4;
      bullet.position.set(startX + phase * (endX - startX), 0.48, 0);
      bullet.visible = phase < 0.94;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 22 Finite state machine                                             */
/* ------------------------------------------------------------------ */
function stateMachine(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });

  const platform = laneBar(scene, 0.42, 4.4, -0.4);
  void platform;

  const hero = character();
  scene.add(hero);

  const nodes = [0, 1, 2, 3].map((i) => {
    const x = -2.3 + i * 1.5;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), mat(C.ink, { basic: true, own: true }));
    dot.position.set(x, 2.55, 0);
    scene.add(dot);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.21, 32), mat(C.surfaceDeep, { basic: true, own: true }));
    halo.position.set(x, 2.55, -0.01);
    scene.add(halo);
    return { dot, halo, x };
  });
  for (let i = 0; i < 3; i += 1) {
    const connector = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(nodes[i].x + 0.17, 2.55, 0),
        new THREE.Vector3(nodes[i + 1].x - 0.17, 2.55, 0)
      ]),
      lineMat(C.light, 1)
    );
    scene.add(connector);
  }

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.07), mat(C.ink));
  arm.position.set(0.2, 0.52, 0);
  hero.add(arm);

  const update = (t: number) => {
    const cycle = 4.4;
    const tc = t % cycle;
    let state = 0;
    if (tc > 1.1) state = 1;
    if (tc > 2.35) state = 2;
    if (tc > 3.15) state = 3;

    let x = -2.1;
    let y = 0.52;
    let scale: [number, number, number] = [1, 1, 1];
    let rotation = 0;

    if (state === 1) {
      const p = (tc - 1.1) / 1.2;
      x = -2.1 + p * 1.45;
      y = 0.52 + Math.abs(Math.sin(p * Math.PI * 3)) * 0.05;
    } else if (state === 2) {
      const p = (tc - 2.35) / 0.8;
      x = -0.65 + p * 0.8;
      y = 0.52 + Math.sin(p * Math.PI) * 1.35;
    } else if (state === 3) {
      const p = (tc - 3.15) / 1.2;
      x = 0.15;
      const punch = Math.sin(clamp(p * 2) * Math.PI);
      scale = [1 + punch * 0.12, 1 - punch * 0.08, 1 + punch * 0.12];
      rotation = -punch * 0.16;
    }

    hero.position.set(x, y, 0);
    hero.scale.set(...scale);
    hero.rotation.z = rotation;
    arm.rotation.z = state === 3 ? Math.sin(clamp((tc - 3.15) / 0.5) * Math.PI) * -1.5 : Math.sin(t * 2) * 0.2;

    nodes.forEach((node, i) => {
      const active = i === state;
      (node.dot.material as THREE.MeshBasicMaterial).color.setHex(active ? C.accent : C.ink);
      (node.halo.material as THREE.MeshBasicMaterial).color.setHex(active ? C.accent : C.surfaceDeep);
      node.halo.scale.setScalar(active ? 1 + Math.sin(t * 4) * 0.06 : 1);
      node.dot.scale.setScalar(active ? 1.15 : 1);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 23 Hitbox and hurtbox                                               */
/* ------------------------------------------------------------------ */
function hitbox(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0.02, 5.4);

  const attacker = character();
  attacker.position.set(-1.75, 0.02, 0);
  scene.add(attacker);
  const defender = character(C.surfaceDeep);
  defender.position.set(1.05, 0.02, 0);
  scene.add(defender);

  const hurtbox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 1.16, 0.56)),
    new THREE.LineBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.75, toneMapped: false })
  );
  scene.add(hurtbox);

  const hitMat = new THREE.MeshBasicMaterial({
    color: C.accent,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    toneMapped: false
  });
  const hitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.7), hitMat);
  scene.add(hitMesh);
  const hitEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.95, 0.95, 0.7)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.95, toneMapped: false })
  );
  scene.add(hitEdges);

  const flash = sphere(0.22, C.accent);
  scene.add(flash);

  const update = (t: number) => {
    const cycle = 3.6;
    const tc = t % cycle;
    const swing = tc > 0.4 && tc < 1.15;
    const progress = swing ? clamp((tc - 0.4) / 0.6) : 0;
    const duck = tc > 2.2 && tc < 3.0;

    attacker.position.x = -1.75 + Math.sin(progress * Math.PI) * 0.3;
    attacker.rotation.z = -0.1 + Math.sin(progress * Math.PI) * 0.2;

    defender.scale.y = duck ? 0.62 : 1;
    hurtbox.position.set(1.05, duck ? 0.36 : 0.6, 0);
    hurtbox.scale.y = duck ? 0.62 : 1;

    const active = swing && progress > 0.45 && progress < 0.9;
    hitMesh.visible = active;
    hitEdges.visible = active;
    hitMesh.position.set(0.62, duck ? 0.5 : 0.82, 0);
    hitEdges.position.copy(hitMesh.position);

    const connect = active && !duck;
    flash.visible = connect;
    flash.position.set(1.0, 1.05, 0.1);
    flash.scale.setScalar(0.8 + hash(Math.floor(t * 24)) * 0.9);
    defender.rotation.z = connect ? 0.14 : 0;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 24 A* pathfinding                                                   */
/* ------------------------------------------------------------------ */
function pathfinding(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0 } });
  camera.position.set(0, 10, 0.001);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  slab(scene, { w: 5.3, d: 3.7, r: 0.45, shadow: false, color: C.surface });

  const cols = 7;
  const rows = 5;
  const cell = 0.62;
  const originX = (-(cols - 1) * cell) / 2;
  const originZ = (-(rows - 1) * cell) / 2;

  const walls = new Set<string>([
    "2,0",
    "2,1",
    "2,2",
    "4,2",
    "4,3",
    "4,4",
    "1,3"
  ]);
  const start: [number, number] = [0, 1];
  const goal: [number, number] = [6, 4];
  const key = (x: number, y: number) => `${x},${y}`;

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
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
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
  path.forEach((p, i) => {
    pathIndex[key(p.x, p.y)] = i;
  });
  const orderIndex: Record<string, number> = {};
  order.forEach((p, i) => {
    orderIndex[key(p.x, p.y)] = i;
  });

  const tiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(cell * 0.86, 0.05, cell * 0.86),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    cols * rows
  );
  const dummy = new THREE.Object3D();
  for (let x = 0; x < cols; x += 1) {
    for (let y = 0; y < rows; y += 1) {
      dummy.position.set(originX + x * cell, 0.02, originZ + y * cell);
      dummy.updateMatrix();
      tiles.setMatrixAt(y * cols + x, dummy.matrix);
    }
  }
  tiles.instanceMatrix.needsUpdate = true;
  scene.add(tiles);

  for (const wall of walls) {
    const [x, y] = wall.split(",").map(Number);
    const block = new THREE.Mesh(new THREE.BoxGeometry(cell * 0.8, 0.36, cell * 0.8), mat(C.ink, { basic: true }));
    block.position.set(originX + x * cell, 0.18, originZ + y * cell);
    scene.add(block);
  }

  const agent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), mat(C.accent));
  scene.add(agent);

  const goalRing = ring(0.2, C.accent, 0.6);
  goalRing.position.set(originX + goal[0] * cell, 0.06, originZ + goal[1] * cell);
  scene.add(goalRing);

  const base = new THREE.Color(C.white);
  const visited = new THREE.Color(C.surfaceDeep);
  const wallColor = new THREE.Color(C.surfaceDeep);
  const pathColor = new THREE.Color(C.accent);

  const update = (t: number) => {
    const cycle = 7.2;
    const tc = t % cycle;
    const reveal = Math.floor(clamp(tc / 3.0) * order.length);
    const pathRevealed = Math.floor(clamp((tc - 2.9) / 2.2) * path.length);
    const progress = clamp((tc - 4.2) / 2.6);
    const raw = progress * (path.length - 1);
    const index = Math.min(path.length - 1, Math.floor(raw));
    const from = path[index];
    const to = path[Math.min(path.length - 1, index + 1)];
    const mix = raw - index;

    agent.position.set(
      originX + (from.x + (to.x - from.x) * mix) * cell,
      0.24,
      originZ + (from.y + (to.y - from.y) * mix) * cell
    );
    agent.rotation.y = t * 1.2;

    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        const i = y * cols + x;
        const k = key(x, y);
        let color = base;
        if (walls.has(k)) color = wallColor;
        else if (pathIndex[k] !== undefined && pathIndex[k] < pathRevealed) color = pathColor;
        else if (orderIndex[k] !== undefined && orderIndex[k] < reveal) color = visited;
        tiles.setColorAt(i, color);
      }
    }
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
    goalRing.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 25 Particle system                                                  */
/* ------------------------------------------------------------------ */
function particleSystem(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 2.4, 8.4], look: [0, 1.0, 0] });
  slab(scene, { w: 5.2, d: 3.2, r: 0.4 });

  const emitter = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 4), mat(C.ink));
  emitter.rotation.z = -0.75;
  emitter.position.set(-1.75, 0.36, 0);
  scene.add(emitter);

  const sparkGeometry = new THREE.SphereGeometry(0.032, 8, 6);
  const sparkMaterial = new THREE.MeshBasicMaterial({ color: C.accent, toneMapped: false });
  const sparks = Array.from({ length: 44 }, () => {
    const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
    scene.add(spark);
    return spark;
  });

  const smokeGeometry = new THREE.SphereGeometry(0.09, 8, 6);
  const smokeMaterial = new THREE.MeshBasicMaterial({
    color: C.tertiary,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    toneMapped: false
  });
  const smokePuffs = Array.from({ length: 12 }, () => {
    const puff = new THREE.Mesh(smokeGeometry, smokeMaterial);
    scene.add(puff);
    return puff;
  });

  const update = (t: number) => {
    const origin = new THREE.Vector3(-1.45, 0.45, 0);
    sparks.forEach((spark, i) => {
      const phase = hash(i * 3.7);
      const life = (t * 0.55 + phase) % 1;
      const angle = 0.05 + hash(i * 9.1) * 1.0;
      const speed = 1.9 + hash(i * 5.3) * 1.8;
      spark.position.set(
        origin.x + Math.cos(angle) * speed * life,
        origin.y + Math.sin(angle) * speed * life - 4.6 * life * life,
        (hash(i * 1.7) - 0.5) * 0.4
      );
      spark.visible = spark.position.y > 0.02;
      spark.scale.setScalar(1 - life * 0.5);
    });

    smokePuffs.forEach((puff, i) => {
      const phase = hash(i * 6.3);
      const life = (t * 0.22 + phase) % 1;
      puff.position.set(
        origin.x - 0.1 + (hash(i * 4.9) - 0.5) * 0.5 + life * 0.7,
        origin.y + life * 1.7,
        (hash(i * 6.1) - 0.5) * 0.4
      );
      puff.scale.setScalar(0.5 + life * 0.7);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 26 Fixed timestep                                                   */
/* ------------------------------------------------------------------ */
function fixedTimestep(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0.02, 5.4);

  const makeSpring = (x: number, color: number) => {
    const group = new THREE.Group();
    group.position.set(x, 0.02, 0);
    scene.add(group);
    const coil = new THREE.Line(new THREE.BufferGeometry(), lineMat(color, 0.9));
    group.add(coil);
    const mass = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.8), mat(color));
    group.add(mass);
    return { group, coil, mass };
  };

  const unstable = makeSpring(-1.15, C.accent);
  const stable = makeSpring(1.15, C.ink);

  const writeCoil = (coil: THREE.Line, height: number, sway: number) => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i += 1) {
      const p = i / 72;
      const angle = p * 6 * Math.PI * 2;
      points.push(new THREE.Vector3(Math.sin(angle) * 0.22 + sway * p * p, p * height, Math.cos(angle) * 0.22));
    }
    (coil.geometry as THREE.BufferGeometry).setFromPoints(points);
  };

  const update = (t: number) => {
    const tc = t % 3;
    const spike = tc > 1.45 && tc < 1.95;
    const wobble = spike ? Math.sin((tc - 1.45) * 42) * 0.5 : Math.sin(t * 2.1) * 0.08;
    const height = 1.15 + wobble * 0.7;
    writeCoil(unstable.coil, height, wobble);
    unstable.mass.position.set(wobble * 0.9, height + 0.15, 0);
    unstable.mass.rotation.z = wobble * 0.3;

    const stableHeight = 1.15 + Math.sin(t * 2.2) * 0.015;
    writeCoil(stable.coil, stableHeight, 0.004);
    stable.mass.position.set(0, stableHeight + 0.15, 0);
    stable.mass.rotation.z = 0;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 27 Steering behaviors                                               */
/* ------------------------------------------------------------------ */
function steering(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0 } });
  camera.position.set(0, 9, 0.001);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  slab(scene, { w: 5.0, d: 3.2, r: 0.4, shadow: false, color: C.surface });


  const agents = Array.from({ length: 6 }, (_, i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 4), mat(C.ink));
    cone.rotation.x = Math.PI / 2;
    scene.add(cone);
    return {
      mesh: cone,
      pos: new THREE.Vector3(-2 + hash(i * 3) * 4, 0.15, -1.5 + hash(i * 7) * 3),
      vel: new THREE.Vector3(),
      trail: [] as THREE.Vector3[],
      line: new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: C.tertiary, transparent: true, opacity: 0.45, toneMapped: false })
      )
    };
  });
  agents.forEach((agent) => scene.add(agent.line));

  const target = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), mat(C.accent));
  scene.add(target);
  const arrive = ring(1.2, C.accent, 0.28);
  scene.add(arrive);

  const update = (t: number, dt: number) => {
    const tx = Math.sin(t * 0.44) * 1.7;
    const tz = Math.sin(t * 0.3 + 1) * 1.1;
    target.position.set(tx, 0.04, tz);
    arrive.position.set(tx, 0.02, tz);
    arrive.scale.setScalar(1 + Math.sin(t * 2) * 0.04);

    for (const agent of agents) {
      const desired = new THREE.Vector3(tx - agent.pos.x, 0, tz - agent.pos.z);
      const distance = desired.length();
      const speed = distance < 1.2 ? (distance / 1.2) * 1.5 : 1.5;
      desired.normalize().multiplyScalar(speed);
      const force = desired.clone().sub(agent.vel).clampLength(0, 5);
      const separation = new THREE.Vector3();
      for (const other of agents) {
        if (other === agent) continue;
        const away = agent.pos.clone().sub(other.pos);
        const gap = away.length();
        if (gap > 0.001 && gap < 0.75) separation.add(away.normalize().multiplyScalar((0.75 - gap) * 2.6));
      }
      force.add(separation);
      agent.vel.addScaledVector(force, dt);
      agent.vel.clampLength(0, 2.2);
      agent.pos.addScaledVector(agent.vel, dt);
      agent.mesh.position.set(agent.pos.x, 0.15, agent.pos.z);
      if (agent.vel.lengthSq() > 0.0004) {
        agent.mesh.quaternion.setFromUnitVectors(UP, agent.vel.clone().normalize());
      }

      agent.trail.push(agent.pos.clone());
      if (agent.trail.length > 18) agent.trail.shift();
      (agent.line.geometry as THREE.BufferGeometry).setFromPoints(agent.trail);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 28 Tunneling                                                        */
/* ------------------------------------------------------------------ */
function tunneling(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0.22, 5.2);
  laneBar(scene, 1.52, 5.2);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.9), mat(C.ink));
  wall.position.set(0.55, 0.85, 0);
  scene.add(wall);

  const fast = sphere(0.13, C.accent);
  const solid = sphere(0.13, C.accent);
  scene.add(fast, solid);

  const impact = ring(0.28, C.accent, 0.85);
  scene.add(impact);

  const update = (t: number) => {
    const tc = t % 2.8;
    const travel = tc * 4.0;

    const fastX = -2.3 + travel;
    fast.position.set(fastX, 1.76, 0);
    fast.visible = fastX < 2.4;

    const stopX = 0.36;
    const solidX = Math.min(stopX, -2.3 + travel);
    solid.position.set(solidX, 0.46, 0);
    const hit = solidX >= stopX - 0.02;
    impact.visible = hit;
    impact.position.set(stopX, 0.46, 0.02);
    impact.lookAt(camera.position);
    impact.scale.setScalar(hit ? 1 + Math.sin(t * 18) * 0.12 : 0.01);
    solid.visible = solidX < 2.4;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 29 Seeded noise                                                     */
/* ------------------------------------------------------------------ */
function seededNoise(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 2.9, 7.6], look: [0, 0.75, 0] });
  slab(scene, { w: 4.8, d: 3.2, r: 0.4, color: C.surface });

  const segments = 56;
  const width = 4.6;
  const depth = 1.1;
  const rows = 2;

  const buildStrip = (z: number, color: number) => {
    const geo = new THREE.PlaneGeometry(width, depth, segments, rows);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide }));
    mesh.position.z = z;
    scene.add(mesh);
    return { mesh, geo };
  };

  const jagged = buildStrip(-0.95, C.surfaceDeep);
  const smoothStrip = buildStrip(0.95, C.white);

  let seed = 3;
  let heightsJagged: number[] = [];
  let heightsSmooth: number[] = [];
  let appliedSeed = -1;

  const rebuild = (newSeed: number) => {
    seed = newSeed;
    let a = seed * 9301 + 49297;
    const rand = () => {
      a = (a * 9301 + 49297) % 233280;
      return a / 233280;
    };
    heightsJagged = Array.from({ length: segments + 1 }, () => rand());
    heightsSmooth = [];
    for (let i = 0; i <= segments; i += 1) {
      const x = (i / segments) * 6.0;
      let value = 0;
      let amp = 1;
      let freq = 0.5;
      for (let o = 0; o < 4; o += 1) {
        value += (noise1(x * freq + seed * 2.7, o + seed) * 2 - 1) * amp;
        amp *= 0.5;
        freq *= 2;
      }
      heightsSmooth.push(0.5 + value * 0.4);
    }
  };

  const apply = (entry: ReturnType<typeof buildStrip>, heights: number[], scale: number) => {
    const attr = entry.geo.getAttribute("position") as THREE.BufferAttribute;
    let index = 0;
    for (let zi = 0; zi <= rows; zi += 1) {
      for (let xi = 0; xi <= segments; xi += 1) {
        attr.setY(index, heights[xi] * scale * (0.5 + 0.5 * Math.sin((zi / rows) * Math.PI)));
        index += 1;
      }
    }
    attr.needsUpdate = true;
    entry.geo.computeVertexNormals();
  };

  rebuild(3);
  apply(jagged, heightsJagged, 0.4);
  apply(smoothStrip, heightsSmooth, 0.6);
  appliedSeed = seed;

  const update = (t: number) => {
    const cycle = 5;
    const newSeed = Math.floor(t / cycle) + 3;
    if (newSeed !== seed) rebuild(newSeed);
    if (appliedSeed !== seed) {
      apply(jagged, heightsJagged, 0.4);
      apply(smoothStrip, heightsSmooth, 0.6);
      appliedSeed = seed;
    }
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
