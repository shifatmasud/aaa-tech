import * as THREE from "three";
import type { Demo } from "./host";
import {
  C,
  clamp,
  createDemo,
  disc,
  grid,
  ground,
  hash,
  line,
  lineMat,
  mat,
  noise1,
  ring,
  sphere,
  studio
} from "./stage";

function character(color: number = C.white) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.5), mat(color));
  body.position.y = 0.425;
  group.add(body);
  const head = sphere(0.24, C.ink, { seg: 18 });
  head.position.y = 1.08;
  group.add(head);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.55), mat(C.surface, { basic: true }));
  foot.position.y = 0.025;
  group.add(foot);
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.57, 0.87, 0.52)),
    lineMat(C.ink, 0.28)
  );
  outline.position.y = 0.425;
  group.add(outline);
  return group;
}

/* ------------------------------------------------------------------ */
/* 20 Object pooling                                                   */
/* ------------------------------------------------------------------ */
function objectPooling(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.25 } });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.3 });

  const lane = (y: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.7), mat(C.surfaceDeep, { basic: true }));
    bar.position.set(0, y, 0);
    scene.add(bar);
  };
  lane(0.05);
  lane(1.55);

  const topBullets: THREE.Mesh[] = [];
  const bottomBullets: THREE.Mesh[] = [];
  const makeBullet = (color: number) => {
    const bullet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.18), mat(color, { basic: true }));
    scene.add(bullet);
    return bullet;
  };
  for (let i = 0; i < 7; i += 1) {
    topBullets.push(makeBullet(C.ink));
    bottomBullets.push(makeBullet(C.accent));
  }

  const stallPlate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 0.9), mat(C.accent, { basic: true, opacity: 0.2 }));
  stallPlate.position.set(0.8, 1.6, 0);
  scene.add(stallPlate);

  const slots = new THREE.Group();
  for (let i = 0; i < 14; i += 1) {
    const slot = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.26, 0.26)),
      lineMat(C.secondary, 0.55)
    );
    slot.rotation.x = -Math.PI / 2;
    slot.position.set(-3.1 + (i % 7) * 0.34, 0.06, -0.75 + Math.floor(i / 7) * 0.34);
    slots.add(slot);
  }
  scene.add(slots);

  const update = (t: number) => {
    const cycle = 3;
    const tc = t % cycle;
    const stalling = tc > 1.55 && tc < 1.95;
    const frozen = Math.min(tc, 1.55);
    const drift = tc > 1.95 ? tc - 1.95 : 0;

    topBullets.forEach((bullet, i) => {
      const phase = ((frozen + drift * 0.35) * 1.5 + i * 0.62) % 6.0;
      bullet.position.set(-2.2 + phase, 1.83, 0);
      bullet.visible = phase < 4.9;
    });
    bottomBullets.forEach((bullet, i) => {
      const phase = (tc * 1.5 + i * 0.62) % 6.0;
      bullet.position.set(-2.2 + phase, 0.33, 0);
      bullet.visible = phase < 4.9;
    });

    stallPlate.visible = stalling;
    slots.children.forEach((slot, i) => {
      const mesh = slot as THREE.LineSegments;
      const active = Math.floor(t * 8 + i) % 14 === 0;
      mesh.scale.setScalar(active ? 1.35 : 1);
      (mesh.material as THREE.LineBasicMaterial).color.setHex(active ? C.accent : C.secondary);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 21 Finite state machine                                             */
/* ------------------------------------------------------------------ */
function stateMachine(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.3 } });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const platform = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 1.4), mat(C.white));
  platform.position.set(-1.1, 0.5, 0);
  scene.add(platform);
  const platformEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(4.0, 0.24, 1.4)),
    lineMat(C.ink, 0.2)
  );
  platformEdge.position.copy(platform.position);
  scene.add(platformEdge);

  const hero = character();
  scene.add(hero);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.7, 0.09), mat(C.ink));
  arm.position.set(0.3, 0.52, 0);
  hero.add(arm);

  const nodePositions = [
    new THREE.Vector3(0.1, 2.2, 0),
    new THREE.Vector3(0.85, 2.5, 0),
    new THREE.Vector3(1.6, 2.5, 0),
    new THREE.Vector3(2.3, 2.2, 0)
  ];
  const nodes = nodePositions.map((position) => {
    const group = new THREE.Group();
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 32), mat(C.surfaceDeep, { basic: true }));
    group.add(halo);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), mat(C.ink, { basic: true }));
    dot.position.z = 0.01;
    group.add(dot);
    group.position.copy(position);
    scene.add(group);
    return { group, halo, dot };
  });
  for (let i = 0; i < nodePositions.length - 1; i += 1) {
    scene.add(
      line(
        [
          [nodePositions[i].x, nodePositions[i].y, -0.01],
          [nodePositions[i + 1].x, nodePositions[i + 1].y, -0.01]
        ],
        C.light,
        0.9
      )
    );
  }

  const update = (t: number) => {
    const cycle = 4.2;
    const tc = t % cycle;
    let state = 0;
    if (tc > 1.05) state = 1;
    if (tc > 2.2) state = 2;
    if (tc > 3.0) state = 3;

    let x = -2.0;
    let y = 0.62;
    let scale: [number, number, number] = [1, 1, 1];
    let rotation = 0;

    if (state === 1) {
      const p = (tc - 1.05) / 1.15;
      x = -2.0 + p * 1.3;
      y = 0.62 + Math.abs(Math.sin(p * Math.PI * 3)) * 0.07;
    } else if (state === 2) {
      const p = (tc - 2.2) / 0.8;
      x = -0.7 + p * 0.7;
      y = 0.62 + Math.sin(p * Math.PI) * 1.45;
    } else if (state === 3) {
      const p = (tc - 3.0) / 1.2;
      x = 0.0;
      const punch = Math.sin(clamp(p * 2) * Math.PI);
      scale = [1 + punch * 0.14, 1 - punch * 0.1, 1 + punch * 0.14];
      rotation = -punch * 0.2;
    }

    hero.position.set(x, y, 0);
    hero.scale.set(...scale);
    hero.rotation.z = rotation;
    arm.rotation.z =
      state === 3 ? Math.sin(clamp((tc - 3.0) / 0.45) * Math.PI) * -1.5 : Math.sin(t * 2) * 0.25;

    nodes.forEach((node, i) => {
      const active = i === state;
      node.halo.material = mat(active ? C.accent : C.surfaceDeep, { basic: true });
      node.dot.material = mat(active ? C.accent : C.ink, { basic: true });
      node.halo.scale.setScalar(active ? 1.15 + Math.sin(t * 4) * 0.05 : 1);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 22 Hitbox and hurtbox                                               */
/* ------------------------------------------------------------------ */
function hitbox(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.2 } });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const attacker = character();
  attacker.position.set(-1.6, 0.02, 0);
  scene.add(attacker);

  const defender = character(C.surface);
  defender.position.set(1.15, 0.02, -0.15);
  scene.add(defender);

  const hurtbox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.8, 1.35, 0.65)),
    lineMat(C.secondary, 0.7)
  );
  hurtbox.position.set(1.4, 0.68, -0.2);
  scene.add(hurtbox);

  const hitboxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.15, 0.8),
    mat(C.accent, { basic: true, opacity: 0.16, transparent: true })
  );
  scene.add(hitboxMesh);
  const hitboxEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15, 1.15, 0.8)),
    lineMat(C.accent, 0.95)
  );
  scene.add(hitboxEdge);

  const flash = sphere(0.32, C.accent);
  scene.add(flash);
  const swingArc = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.08, 32, 1, -0.9, 1.3),
    mat(C.accent, { basic: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  swingArc.rotation.x = -Math.PI / 2;
  scene.add(swingArc);

  const update = (t: number) => {
    const cycle = 3.4;
    const tc = t % cycle;
    const swingA = tc > 0.35 && tc < 1.1;
    const swingB = tc > 2.05 && tc < 2.8;
    const ducking = swingB;
    const swing = swingA || swingB;
    const progress = swingA
      ? clamp((tc - 0.35) / 0.55)
      : swingB
        ? clamp((tc - 2.05) / 0.55)
        : 0;

    attacker.rotation.z = -0.12 + Math.sin(progress * Math.PI) * 0.28;
    attacker.position.x = -1.6 + Math.sin(progress * Math.PI) * 0.35;
    swingArc.position.set(-1.05 + Math.sin(progress * Math.PI) * 0.25, 0.02, 0.1);
    swingArc.rotation.z = -0.5 + progress * 1.8;
    swingArc.visible = swing;

    defender.scale.y = ducking ? 0.6 : 1;
    hurtbox.scale.y = ducking ? 0.6 : 1;
    hurtbox.position.y = ducking ? 0.4 : 0.68;

    const active = swing && progress > 0.45 && progress < 0.9;
    hitboxMesh.visible = active;
    hitboxEdge.visible = active;
    hitboxMesh.position.set(0.55, ducking ? 0.55 : 0.9, -0.05);
    hitboxEdge.position.copy(hitboxMesh.position);

    const hit = active && !ducking;
    flash.visible = hit;
    flash.position.set(0.95, 1.2, 0.06);
    flash.scale.setScalar(0.7 + hash(Math.floor(t * 24)) * 1.1);
    defender.position.z = hit ? 0.08 : -0.15;
    defender.rotation.z = hit ? 0.16 : 0;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 23 A* pathfinding                                                   */
/* ------------------------------------------------------------------ */
function pathfinding(): Demo {
  const { scene, camera } = studio({ pos: [0, 5.0, 4.2], look: [0, 0, 0], fov: 32 });
  scene.background = new THREE.Color(C.bg);

  const cols = 9;
  const rows = 6;
  const cell = 0.5;
  const originX = (-(cols - 1) * cell) / 2;
  const originZ = (-(rows - 1) * cell) / 2;

  const walls = new Set<string>();
  const patterns: Array<[number, number][]> = [
    [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4]],
    [[5, 1], [5, 2], [5, 3], [5, 4]],
    [[1, 4], [2, 4], [3, 4]],
    [[7, 0], [7, 1], [7, 2]]
  ];
  for (const group of patterns) for (const [x, y] of group) walls.add(`${x},${y}`);

  const start: [number, number] = [0, 1];
  const goal: [number, number] = [8, 5];
  const key = (x: number, y: number) => `${x},${y}`;

  const open: { x: number; y: number; g: number; f: number }[] = [{ x: start[0], y: start[1], g: 0, f: 0 }];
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
        const h = Math.abs(goal[0] - nx) + Math.abs(goal[1] - ny);
        open.push({ x: nx, y: ny, g: tentative, f: tentative + h });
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

  const tiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(cell * 0.9, 0.06, cell * 0.9),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    cols * rows
  );
  const dummy = new THREE.Object3D();
  for (let x = 0; x < cols; x += 1) {
    for (let y = 0; y < rows; y += 1) {
      dummy.position.set(originX + x * cell, 0.03, originZ + y * cell);
      dummy.updateMatrix();
      tiles.setMatrixAt(y * cols + x, dummy.matrix);
    }
  }
  tiles.instanceMatrix.needsUpdate = true;
  scene.add(tiles);

  const agent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), mat(C.ink));
  scene.add(agent);
  const target = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 20), mat(C.ink));
  target.position.set(originX + goal[0] * cell, 0.17, originZ + goal[1] * cell);
  scene.add(target);

  for (const wall of walls) {
    const [x, y] = wall.split(",").map(Number);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(cell * 0.86, 0.46, cell * 0.86), mat(C.ink, { basic: true }));
    mesh.position.set(originX + x * cell, 0.23, originZ + y * cell);
    scene.add(mesh);
  }

  const baseColor = new THREE.Color(C.surface);
  const openColor = new THREE.Color(0xd9d9e0);
  const pathColor = new THREE.Color(C.accent);
  const wallColor = new THREE.Color(C.ink);

  const pathKeysSet: Record<string, number> = {};
  path.forEach((p, i) => {
    pathKeysSet[key(p.x, p.y)] = i;
  });
  const orderIndex: Record<string, number> = {};
  order.forEach((p, i) => {
    orderIndex[key(p.x, p.y)] = i;
  });

  const update = (t: number) => {
    const cycle = 7.5;
    const tc = t % cycle;
    const reveal = Math.floor(clamp(tc / 3.2) * order.length);
    const pathRevealed = Math.floor(clamp((tc - 3.1) / 2.4) * path.length);
    const agentProgress = clamp((tc - 4.4) / 2.6);
    const rawIndex = agentProgress * (path.length - 1);
    const agentIndex = Math.min(path.length - 1, Math.floor(rawIndex));
    const next = path[Math.min(path.length - 1, agentIndex + 1)];
    const mix = rawIndex - agentIndex;
    const a = path[agentIndex];
    agent.position.set(
      originX + (a.x + (next.x - a.x) * mix) * cell,
      0.3,
      originZ + (a.y + (next.y - a.y) * mix) * cell
    );
    agent.rotation.y = t * 1.2;

    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        const index = y * cols + x;
        const k = key(x, y);
        let color = baseColor;
        if (walls.has(k)) color = wallColor;
        else if (pathKeysSet[k] !== undefined && pathKeysSet[k] < pathRevealed) color = pathColor;
        else if (orderIndex[k] !== undefined && orderIndex[k] < reveal) color = openColor;
        tiles.setColorAt(index, color);
      }
    }
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 24 Particle system                                                  */
/* ------------------------------------------------------------------ */
function particleSystem(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.0, 7.0], look: [0, 1.15, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const emitter = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 4), mat(C.ink));
  emitter.rotation.z = -0.6;
  emitter.position.set(-1.9, 0.5, 0);
  scene.add(emitter);
  const base = disc(0.5, C.surfaceDeep, 0.8);
  base.position.set(-1.75, 0.004, 0);
  scene.add(base);

  const count = 90;
  const sparkPositions = new Float32Array(count * 3);
  const smokePositions = new Float32Array(count * 3);
  const sparks = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3)),
    new THREE.PointsMaterial({ color: C.accent, size: 0.085, transparent: true, opacity: 0.95 })
  );
  const smoke = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(smokePositions, 3)),
    new THREE.PointsMaterial({ color: C.tertiary, size: 0.18, transparent: true, opacity: 0.25 })
  );
  scene.add(sparks, smoke);

  const update = (t: number) => {
    const emit = new THREE.Vector3(-1.55, 0.62, 0);
    const sparkAttr = sparks.geometry.getAttribute("position") as THREE.BufferAttribute;
    const smokeAttr = smoke.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < count; i += 1) {
      const phase = hash(i * 3.7);
      const life = (t * 0.6 + phase) % 1;
      const angle = 0.15 + hash(i * 9.1) * 1.1;
      const speed = 2.0 + hash(i * 5.3) * 2.2;
      sparkAttr.setXYZ(
        i,
        emit.x + Math.cos(angle) * speed * life,
        emit.y + Math.sin(angle) * speed * life - 5.2 * life * life,
        (hash(i * 1.7) - 0.5) * 0.5
      );
      const smokeLife = (t * 0.24 + phase) % 1;
      smokeAttr.setXYZ(
        i,
        emit.x + (hash(i * 4.9) - 0.5) * 1.2 + smokeLife * 0.9,
        emit.y + smokeLife * 2.1,
        (hash(i * 6.1) - 0.5) * 0.7
      );
    }
    sparkAttr.needsUpdate = true;
    smokeAttr.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 25 Fixed timestep                                                   */
/* ------------------------------------------------------------------ */
function fixedTimestep(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.15 } });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const makeCoil = (x: number, color: number) => {
    const group = new THREE.Group();
    const coil = new THREE.Line(new THREE.BufferGeometry(), lineMat(color, 0.9));
    group.add(coil);
    const mass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.4, 1.05), mat(color));
    group.add(mass);
    group.position.set(x, 0.05, 0);
    scene.add(group);
    return { group, coil, mass };
  };

  const unstable = makeCoil(-1.15, C.accent);
  const stable = makeCoil(1.15, C.ink);

  const writeCoil = (coil: THREE.Line, height: number, sway: number) => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 140; i += 1) {
      const p = i / 140;
      const angle = p * 8 * Math.PI * 2;
      points.push(new THREE.Vector3(Math.sin(angle) * 0.28 + sway * p * p, p * height, Math.cos(angle) * 0.28));
    }
    (coil.geometry as THREE.BufferGeometry).setFromPoints(points);
  };

  const update = (t: number) => {
    const cycle = 3;
    const tc = t % cycle;
    const spike = tc > 1.45 && tc < 1.95;
    const wobble = spike ? Math.sin((tc - 1.45) * 42) * 0.55 : Math.sin(t * 2.1) * 0.12;
    const height = 1.35 + wobble * 0.9;
    writeCoil(unstable.coil, height, wobble * 1.0);
    unstable.mass.position.set(wobble * 1.0, height + 0.2, 0);
    unstable.mass.rotation.z = wobble * 0.3;

    const stableHeight = 1.35 + Math.sin(t * 2.1) * 0.02;
    writeCoil(stable.coil, stableHeight, 0.01);
    stable.mass.position.set(0, stableHeight + 0.2, 0);
    stable.mass.rotation.z = 0;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 26 Steering behaviors                                               */
/* ------------------------------------------------------------------ */
function steering(): Demo {
  const { scene, camera } = studio({ pos: [0, 4.8, 4.8], look: [0, 0, 0], fov: 32 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.32 });

  const count = 8;
  const agents = Array.from({ length: count }, (_, i) => ({
    mesh: (() => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.5, 4),
        mat(i === 0 ? C.accent : C.ink)
      );
      cone.rotation.x = Math.PI / 2;
      scene.add(cone);
      return cone;
    })(),
    pos: new THREE.Vector3(-3 + hash(i * 3) * 6, 0.2, -2.4 + hash(i * 7) * 4.8),
    vel: new THREE.Vector3(),
    trail: [] as THREE.Vector3[],
    trailLine: new THREE.Line(new THREE.BufferGeometry(), lineMat(C.accent, 0.45))
  }));
  agents.forEach((agent) => {
    scene.add(agent.trailLine);
  });

  const target = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 24), mat(C.accent));
  scene.add(target);
  const arriveRing = ring(1.4, C.accent, 0.35);
  scene.add(arriveRing);

  const update = (t: number, dt: number) => {
    const tx = Math.sin(t * 0.45) * 1.8;
    const tz = Math.sin(t * 0.31 + 1) * 1.4;
    target.position.set(tx, 0.06, tz);
    arriveRing.position.set(tx, 0.08, tz);
    arriveRing.scale.setScalar(1 + Math.sin(t * 2) * 0.05);

    for (const agent of agents) {
      const desired = new THREE.Vector3(tx - agent.pos.x, 0, tz - agent.pos.z);
      const distance = desired.length();
      const speed = distance < 1.4 ? (distance / 1.4) * 2.0 : 2.0;
      desired.normalize().multiplyScalar(speed);
      const force = desired.clone().sub(agent.vel).clampLength(0, 6.5);
      const separation = new THREE.Vector3();
      for (const other of agents) {
        if (other === agent) continue;
        const away = agent.pos.clone().sub(other.pos);
        const gap = away.length();
        if (gap > 0.001 && gap < 0.9) separation.add(away.normalize().multiplyScalar((0.9 - gap) * 3.2));
      }
      force.add(separation);
      agent.vel.addScaledVector(force, dt);
      agent.vel.clampLength(0, 2.8);
      agent.pos.addScaledVector(agent.vel, dt);
      agent.mesh.position.set(agent.pos.x, 0.22, agent.pos.z);
      agent.mesh.rotation.z = -Math.atan2(agent.vel.z, agent.vel.x) - Math.PI / 2;

      agent.trail.push(agent.pos.clone());
      if (agent.trail.length > 26) agent.trail.shift();
      (agent.trailLine.geometry as THREE.BufferGeometry).setFromPoints(agent.trail);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 27 Tunneling                                                        */
/* ------------------------------------------------------------------ */
function tunneling(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.2 } });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.3 });

  const lane = (y: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.7), mat(C.surfaceDeep, { basic: true }));
    bar.position.set(0, y, 0);
    scene.add(bar);
  };
  lane(0.05);
  lane(1.7);

  for (const y of [1.15, 0.55]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.9), mat(C.ink));
    wall.position.set(0.7, y, 0);
    scene.add(wall);
  }
  const wallAccent = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.05, 0.94), mat(C.accent));
  wallAccent.position.set(0.7, 0.55, 0);
  wallAccent.visible = false;
  scene.add(wallAccent);

  const topBullet = sphere(0.16, C.accent);
  const bottomBullet = sphere(0.16, C.accent);
  scene.add(topBullet, bottomBullet);

  const dots = new THREE.Group();
  for (let i = 0; i < 9; i += 1) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), mat(C.secondary, { basic: true }));
    dot.position.set(-2.1 + i * 0.6, 1.7, 0.42);
    dots.add(dot);
  }
  scene.add(dots);

  const impact = ring(0.3, C.accent, 0.8);
  impact.rotation.x = 0;
  scene.add(impact);

  const update = (t: number) => {
    const cycle = 2.6;
    const tc = t % cycle;
    const travel = tc * 4.8;

    const topX = -2.2 + travel;
    topBullet.position.set(topX, 1.7, 0);
    topBullet.visible = topX < 2.4;

    const stopX = 0.42;
    const bottomX = Math.min(stopX, -2.2 + travel);
    bottomBullet.position.set(bottomX, 0.55, 0);
    const hit = bottomX >= stopX - 0.02;
    impact.visible = hit;
    impact.position.set(stopX, 0.55, 0.02);
    impact.lookAt(camera.position);
    impact.scale.setScalar(hit ? 1 + Math.sin(t * 18) * 0.18 : 0.01);
    wallAccent.visible = hit;
    bottomBullet.visible = bottomX < 2.4;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 28 Seeded noise                                                     */
/* ------------------------------------------------------------------ */
function seededNoise(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.6, 7.2], look: [0, 0.35, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);

  const segments = 64;
  const width = 5.6;
  const depth = 1.5;
  const rows = 3;

  const buildStrip = (z: number, color: number) => {
    const geo = new THREE.PlaneGeometry(width, depth, segments, rows);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide }));
    mesh.position.z = z;
    scene.add(mesh);
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(geo), lineMat(C.ink, 0.25));
    scene.add(wire);
    return { mesh, wire, geo };
  };

  const jagged = buildStrip(-1.35, C.surfaceDeep);
  const smoothStrip = buildStrip(1.35, C.white);
  const ghost = new THREE.Line(new THREE.BufferGeometry(), lineMat(C.secondary, 0.8));
  ghost.position.y = 0.02;
  scene.add(ghost);

  let seed = 3;
  let heightsJagged: number[] = [];
  let heightsSmooth: number[] = [];
  let ghostHeights: number[] | null = null;
  let appliedSeed = -1;

  const rebuild = (newSeed: number) => {
    seed = newSeed;
    let a = seed * 9301 + 49297;
    const rand = () => {
      a = (a * 9301 + 49297) % 233280;
      return a / 233280;
    };
    heightsJagged = Array.from({ length: segments + 1 }, () => rand() * 1.55);
    heightsSmooth = [];
    for (let i = 0; i <= segments; i += 1) {
      const x = (i / segments) * 7.0;
      let value = 0;
      let amp = 1;
      let freq = 0.5;
      for (let o = 0; o < 4; o += 1) {
        value += (noise1(x * freq + seed * 2.7, o + seed) * 2 - 1) * amp;
        amp *= 0.5;
        freq *= 2;
      }
      heightsSmooth.push(0.55 + value * 0.45);
    }
  };

  const applyHeights = (entry: ReturnType<typeof buildStrip>, heights: number[]) => {
    const attr = entry.geo.getAttribute("position") as THREE.BufferAttribute;
    let index = 0;
    for (let zi = 0; zi <= rows; zi += 1) {
      for (let xi = 0; xi <= segments; xi += 1) {
        const h = heights[xi] * (0.55 + 0.45 * Math.sin((zi / rows) * Math.PI));
        attr.setY(index, h);
        index += 1;
      }
    }
    attr.needsUpdate = true;
    entry.geo.computeVertexNormals();
    entry.wire.geometry.dispose();
    entry.wire.geometry = new THREE.WireframeGeometry(entry.geo);
  };

  rebuild(3);
  applyHeights(jagged, heightsJagged);
  applyHeights(smoothStrip, heightsSmooth);
  appliedSeed = seed;

  const update = (t: number) => {
    const cycle = 5;
    const tc = t % cycle;
    const newSeed = Math.floor(t / cycle) + 3;
    if (newSeed !== seed) {
      ghostHeights = heightsSmooth.slice();
      rebuild(newSeed);
    }
    if (appliedSeed !== seed) {
      applyHeights(jagged, heightsJagged);
      applyHeights(smoothStrip, heightsSmooth);
      appliedSeed = seed;
      const points: THREE.Vector3[] = [];
      if (ghostHeights) {
        ghostHeights.forEach((h, i) => {
          points.push(new THREE.Vector3((-i / segments) * width + width / 2, 0.03 + h * 0.6, 1.35 + 0.78));
        });
      }
      (ghost.geometry as THREE.BufferGeometry).setFromPoints(points);
    }

    jagged.mesh.position.x = 0;
    smoothStrip.mesh.position.x = 0;
    void tc;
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
