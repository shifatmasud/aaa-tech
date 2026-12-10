import * as THREE from "three";
import type { Demo } from "./host";
import {
  C,
  clamp,
  createDemo,
  disc,
  easeOutBack,
  easeOutCubic,
  grid,
  ground,
  hash,
  lineMat,
  mat,
  noise1,
  polyline,
  ring,
  smooth,
  sphere,
  studio
} from "./stage";

/** small character: body + head, origin at the feet, ~1.3 units tall */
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

function ghostCharacter() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.85, 0.5),
    mat(C.tertiary, { basic: true, opacity: 0.22 })
  );
  body.position.y = 0.425;
  group.add(body);
  return group;
}

/* ------------------------------------------------------------------ */
/* 10 Delta time                                                       */
/* ------------------------------------------------------------------ */
function deltaTime(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.45 } });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.3 });

  const lane = (y: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.6), mat(C.surfaceDeep, { basic: true }));
    bar.position.set(0, y, 0);
    scene.add(bar);
  };
  lane(0.2);
  lane(1.62);

  const finish = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.9), mat(C.surfaceDeep, { basic: true }));
  finish.position.set(2.25, 1.3, 0);
  scene.add(finish);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), mat(C.ink));
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), mat(C.accent));
  scene.add(top, bottom);

  const startX = -2.15;
  const span = 4.3;
  const framesTotal = 60 * 3 + 14 * 3;

  const ticks = new THREE.Group();
  const tickMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i += 1) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), mat(C.ink, { basic: true, opacity: 0.4 }));
    ticks.add(tick);
    tickMeshes.push(tick);
  }
  scene.add(ticks);

  const update = (t: number) => {
    const cycle = 6;
    const tc = t % cycle;
    const slow = tc > 3;
    const frames = 60 * Math.min(tc, 3) + 14 * Math.max(0, tc - 3);
    const topX = startX + (frames / framesTotal) * span;
    const bottomX = startX + (tc / cycle) * span;
    top.position.set(topX, 2.06, 0);
    bottom.position.set(bottomX, 0.66, 0);
    top.rotation.y = t * 0.5;
    bottom.rotation.y = t * 0.5;

    tickMeshes.forEach((tick, i) => {
      const frameIndex = Math.floor(frames) - (tickMeshes.length - 1 - i) * (slow ? 1 : 3);
      tick.position.set(startX + (frameIndex / framesTotal) * span, 2.48, 0.42);
      tick.visible = frameIndex >= 0;
      tick.scale.setScalar(slow ? 1.5 : 0.85);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 11 Coyote time                                                      */
/* ------------------------------------------------------------------ */
function coyoteTime(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.25 } });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.3 });

  const floorY = 0.95;
  const left = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 1.4), mat(C.white));
  left.position.set(-1.35, floorY, 0);
  scene.add(left);
  const leftEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2.1, 0.3, 1.4)),
    lineMat(C.ink, 0.2)
  );
  leftEdge.position.copy(left.position);
  scene.add(leftEdge);
  const right = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 1.4), mat(C.white));
  right.position.set(1.25, floorY, 0);
  scene.add(right);
  const rightEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.9, 0.3, 1.4)),
    lineMat(C.ink, 0.2)
  );
  rightEdge.position.copy(right.position);
  scene.add(rightEdge);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 1.4), mat(C.accent, { basic: true }));
  edge.position.set(-0.30, floorY, 0);
  scene.add(edge);

  const jumper = character();
  scene.add(jumper);
  const faller = ghostCharacter();
  scene.add(faller);

  const arc = polyline([], C.accent, 0.55);
  scene.add(arc);

  const windowBar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.09), mat(C.accent, { basic: true }));
  windowBar.position.set(-0.08, floorY - 0.05, 0.55);
  scene.add(windowBar);

  const ledgeTime = 0.85;
  const jumpAt = ledgeTime + 0.11;
  const speed = 1.75;
  const startX = -2.2;

  const jumpPoint = (tj: number) => ({
    x: startX + speed * (jumpAt + tj),
    y: floorY + 0.16 + 3.8 * tj - 12 * tj * tj
  });

  const update = (t: number) => {
    const cycle = 4.4;
    const tc = t % cycle;

    const runX = startX + speed * tc;
    const jumperY = tc < jumpAt ? floorY + 0.16 : Math.max(floorY + 0.16, jumpPoint(tc - jumpAt).y);
    jumper.position.set(Math.min(2.2, runX), jumperY, 0);
    jumper.rotation.z = tc > jumpAt && tc < jumpAt + 0.9 ? -0.18 : 0;
    jumper.visible = runX < 2.25;

    const fallX = startX + speed * tc;
    const afterEdge = tc - ledgeTime;
    const fallY =
      afterEdge > 0 ? floorY + 0.16 - 4.9 * afterEdge * afterEdge * 1.25 : floorY + 0.16;
    faller.position.set(fallX, fallY, -0.55);
    faller.rotation.z = afterEdge > 0 ? -0.3 : 0;
    faller.visible = runX < 2.25;

    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 26; i += 1) {
      const tj = (i / 26) * 0.85;
      const p = jumpPoint(tj);
      if (p.y >= floorY + 0.16) points.push(new THREE.Vector3(p.x, p.y, 0.02));
    }
    (arc.geometry as THREE.BufferGeometry).setFromPoints(points);

    const remaining = clamp(1 - (tc - ledgeTime) / 0.11);
    windowBar.visible = remaining > 0;
    windowBar.scale.x = 0.4 + remaining * 0.6;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 12 Easing                                                           */
/* ------------------------------------------------------------------ */
function easing(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.3 } });
  scene.background = new THREE.Color(C.bg);

  const rows = [
    { y: 2.25, fn: (p: number) => p, color: C.tertiary },
    { y: 1.25, fn: easeOutCubic, color: C.ink },
    { y: 0.25, fn: easeOutBack, color: C.accent }
  ];
  const startX = -0.85;
  const endX = 2.15;
  const squares: THREE.Mesh[] = [];

  for (const row of rows) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i += 1) {
      const p = i / 40;
      points.push(new THREE.Vector3(startX + p * (endX - startX), row.y + 0.28 + row.fn(p) * 0.62, 0.3));
    }
    scene.add(polyline(points, row.color, row.color === C.tertiary ? 0.6 : 0.9));

    const plot: THREE.Vector3[] = [];
    for (let i = 0; i <= 30; i += 1) {
      const p = i / 30;
      plot.push(new THREE.Vector3(-2.3 + p * 1.2, row.y - 0.28 + row.fn(p) * 0.72, 0.3));
    }
    scene.add(polyline(plot, row.color, row.color === C.tertiary ? 0.7 : 1));
    scene.add(
      new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.02, 0.02), mat(C.light, { basic: true })).translateY(row.y - 0.32)
    );

    const square = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), mat(row.color));
    squares.push(square);
    scene.add(square);
  }

  const update = (t: number) => {
    const cycle = 2.5;
    const p = (t % cycle) / cycle;
    const move = p < 0.7 ? smooth(p / 0.7) : 1;
    rows.forEach((row, i) => {
      const eased = row.fn(move);
      squares[i].position.set(startX + eased * (endX - startX), row.y + 0.5 + eased * 0.62, 0.3);
      squares[i].rotation.y = t * 0.7;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 13 Screen shake                                                     */
/* ------------------------------------------------------------------ */
function screenShake(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.2, 7.2], look: [0, 1.0, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.32 });

  const tower = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.0 - i * 0.16, 0.42, 1.0 - i * 0.16), mat(C.white));
    block.position.y = 0.21 + i * 0.44;
    block.rotation.y = i * 0.2;
    tower.add(block);
  }
  tower.position.set(0.5, 0, -0.3);
  scene.add(tower);

  const ball = sphere(0.5, C.accent);
  ball.position.set(-1.9, 0.5, 0.5);
  scene.add(ball);

  const traumaBar = new THREE.Group();
  traumaBar.add(
    new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.03), mat(C.ink, { basic: true, opacity: 0.22 }))
  );
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.03), mat(C.accent, { basic: true }));
  fill.position.z = 0.001;
  traumaBar.add(fill);
  traumaBar.position.set(-0.35, -0.36, -1.5);
  camera.add(traumaBar);
  scene.add(camera);

  const base = camera.position.clone();

  const update = (t: number) => {
    const tc = t % 2.8;
    const hits = [0.45, 1.55];
    let trauma = 0;
    for (const hit of hits) {
      const dt = tc - hit;
      if (dt >= 0) trauma = Math.max(trauma, 0.85 - dt * 1.05);
    }
    trauma = clamp(trauma);
    const power = trauma * trauma;
    camera.position.set(
      base.x + 0.3 * power * (noise1(tc * 22, 1) - 0.5) * 2,
      base.y + 0.22 * power * (noise1(tc * 19, 2) - 0.5) * 2,
      base.z
    );
    camera.rotation.z = 0.03 * power * (noise1(tc * 17, 3) - 0.5) * 2;
    fill.scale.x = Math.max(0.001, trauma);
    fill.position.x = -0.35 * (1 - trauma);
    fill.visible = trauma > 0.02;
    ball.position.set(-1.9, 0.5 + Math.max(0, Math.sin(tc * 6)) * 0.3 * power, 0.5);
    tower.rotation.z = 0.05 * power;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 14 Squash and stretch                                               */
/* ------------------------------------------------------------------ */
function squashStretch(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.2 } });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 26), mat(C.accent));
  scene.add(ball);
  const ghost = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 22, 18),
    mat(C.tertiary, { basic: true, opacity: 0.18 })
  );
  scene.add(ghost);
  const shadow = disc(0.62, C.ink, 0.1);
  scene.add(shadow);

  const update = (t: number) => {
    const cycle = 1.8;
    const p = (t % cycle) / cycle;
    const height = 2.3 * Math.sin(Math.PI * p);
    const x = -1.1 + Math.sin(t * 0.45) * 1.1;
    const vy = 2.3 * Math.PI * Math.cos(Math.PI * p);

    const speedFactor = clamp(Math.abs(vy) / 5);
    const landing = Math.exp(-Math.pow(Math.min(p, 1 - p) / 0.05, 2));
    const sy = (1 + 0.32 * speedFactor) * (1 - 0.36 * landing);
    const sxz = 1 / Math.sqrt(sy);

    ball.position.set(x, 0.62 + height, 0);
    ball.scale.set(sxz, sy, sxz);
    ball.rotation.y = x * 0.5;
    ghost.position.copy(ball.position);
    shadow.position.set(x, 0.005, 0);
    shadow.scale.setScalar(1 + height * 0.22);
    (shadow.material as THREE.MeshBasicMaterial).opacity = 0.13 - height * 0.03;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 15 Camera deadzone                                                  */
/* ------------------------------------------------------------------ */
function cameraDeadzone(): Demo {
  const { scene, camera } = studio({ pos: [0, 6.6, 0.001], look: [0, 0, 0], fov: 30 });
  camera.lookAt(0, 0, 0);
  scene.background = new THREE.Color(C.bg);

  const world = new THREE.Group();
  scene.add(world);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat(C.bg, { basic: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  world.add(floor);

  const lines: THREE.Vector3[] = [];
  for (let i = -12; i <= 12; i += 1) {
    lines.push(new THREE.Vector3(i, 0, -12), new THREE.Vector3(i, 0, 12));
    lines.push(new THREE.Vector3(-12, 0, i), new THREE.Vector3(12, 0, i));
  }
  world.add(
    new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines), lineMat(C.light, 0.55))
  );

  for (let i = 0; i < 16; i += 1) {
    const height = 0.3 + hash(i * 7) * 0.6;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.7, height, 0.7), mat(C.white));
    block.position.set(-7 + hash(i * 3) * 14, height / 2, -7 + hash(i * 5) * 14);
    world.add(block);
  }

  const trailPoints: THREE.Vector3[] = [];
  const trail = new THREE.Line(new THREE.BufferGeometry(), lineMat(C.accent, 0.4));
  scene.add(trail);

  const player = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 28), mat(C.accent));
  player.position.y = 0.18;
  world.add(player);

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.6, 3.5)),
    lineMat(C.ink, 0.22)
  );
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = 0.02;
  scene.add(frame);

  const deadzone = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.95, 1.2)),
    lineMat(C.secondary, 0.8)
  );
  deadzone.rotation.x = -Math.PI / 2;
  deadzone.position.y = 0.03;
  scene.add(deadzone);

  const target = new THREE.Vector2(0, 0);

  const update = (t: number) => {
    const px = Math.sin(t * 0.46) * 1.9;
    const pz = Math.sin(t * 0.31) * 1.2;
    if (px > target.x + 0.97) target.x = px - 0.97;
    if (px < target.x - 0.97) target.x = px + 0.97;
    if (pz > target.y + 0.6) target.y = pz - 0.6;
    if (pz < target.y - 0.6) target.y = pz + 0.6;

    player.position.x = px;
    player.position.z = pz;
    player.rotation.y = t * 1.5;
    world.position.set(-target.x, 0, -target.y);
    deadzone.position.set(target.x, 0.03, target.y);
    frame.position.set(target.x, 0.02, target.y);

    trailPoints.push(new THREE.Vector3(px, 0.05, pz));
    if (trailPoints.length > 46) trailPoints.shift();
    (trail.geometry as THREE.BufferGeometry).setFromPoints(trailPoints);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 16 Input buffering                                                  */
/* ------------------------------------------------------------------ */
function inputBuffering(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.25 } });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.3 });

  const platform = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 1.4), mat(C.white));
  platform.position.set(0.2, 0.7, 0);
  scene.add(platform);
  const platformEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(4.2, 0.3, 1.4)),
    lineMat(C.ink, 0.2)
  );
  platformEdge.position.copy(platform.position);
  scene.add(platformEdge);

  const jumper = character();
  const stayer = ghostCharacter();
  scene.add(jumper, stayer);

  const pressRing = ring(0.3, C.accent, 0.9);
  scene.add(pressRing);

  const bufferBar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.08), mat(C.accent, { basic: true }));
  bufferBar.position.set(1.0, 0.95, 0.4);
  scene.add(bufferBar);

  const landAt = 1.0;
  const pressAt = 0.9;
  const startY = 3.9;

  const update = (t: number) => {
    const cycle = 3.1;
    const tc = t % cycle;
    const fallY =
      tc < landAt
        ? 0.95 + (startY - 0.95) * (1 - Math.pow(tc / landAt, 2))
        : 0.95 + Math.max(0, 3.6 * (tc - landAt) - 10.2 * Math.pow(tc - landAt, 2));

    jumper.position.set(1.0, Math.max(0.85, fallY - 0.1), 0.1);
    stayer.position.set(-1.1, 0.85, 0.1);
    stayer.visible = true;

    const pulse = clamp((tc - pressAt) / 0.45);
    pressRing.visible = tc >= pressAt && tc < pressAt + 0.45;
    pressRing.position.set(1.0, Math.max(0.85, fallY - 0.1) + 1.4, 0.1);
    pressRing.scale.setScalar(0.45 + pulse * 1.3);
    (pressRing.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - pulse);

    bufferBar.visible = tc >= pressAt - 0.02;
    bufferBar.scale.x = Math.max(0.01, 1 - clamp((tc - pressAt) / 0.4));
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 17 Acceleration and friction                                        */
/* ------------------------------------------------------------------ */
function acceleration(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.25 } });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.3 });

  const lane = (y: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.6), mat(C.surfaceDeep, { basic: true }));
    bar.position.set(0, y, 0);
    scene.add(bar);
  };
  lane(0.06);
  lane(1.6);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.9), mat(C.ink));
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.9), mat(C.accent));
  scene.add(top, bottom);

  const pips: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i += 1) {
    const pip = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), mat(C.accent, { basic: true }));
    pip.rotation.x = -Math.PI / 2;
    scene.add(pip);
    pips.push(pip);
  }

  const bottomPos = (tc: number) => {
    const p = tc % 3.2;
    if (p < 0.5) return -2.15;
    if (p < 1.0) return -2.15 + smooth((p - 0.5) / 0.5) * 4.3;
    if (p < 1.5) return 2.15;
    if (p < 2.1) return 2.15 - smooth((p - 1.5) / 0.6) * 4.3;
    return -2.15;
  };

  const update = (t: number) => {
    const tc = t % 3.2;
    const snap = tc < 0.55 ? -2.15 : tc < 1.6 ? 2.15 : -2.15;
    top.position.set(snap, 1.96, 0);
    top.rotation.y = t * 2.2;

    const x = bottomPos(tc);
    bottom.position.set(x, 0.42, 0);
    bottom.rotation.y = t * 2.2;

    pips.forEach((pip, i) => {
      const px = bottomPos((t - i * 0.045) % 3.2);
      pip.position.set(px, 0.05, 0.5);
      pip.scale.setScalar(1 - i / 18);
      (pip.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - i / 16);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 18 Hit stop                                                         */
/* ------------------------------------------------------------------ */
function hitStop(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.25 } });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const attacker = character();
  attacker.position.set(-1.55, 0.02, 0);
  scene.add(attacker);
  const defender = character(C.surface);
  defender.position.set(1.1, 0.02, -0.25);
  scene.add(defender);

  const pivot = new THREE.Group();
  pivot.position.set(-1.55, 1.15, 0.25);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.11), mat(C.ink));
  blade.position.x = 0.75;
  pivot.add(blade);
  const bladeLine = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.04), mat(C.accent, { basic: true }));
  bladeLine.position.set(0.75, 0.06, 0);
  pivot.add(bladeLine);
  scene.add(pivot);

  const sparks = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 30 }, () => new THREE.Vector3(0.95, 1.4, 0.3))
    ),
    new THREE.PointsMaterial({ color: C.accent, size: 0.1, transparent: true, opacity: 0.95 })
  );
  scene.add(sparks);

  const timeline = new THREE.Group();
  timeline.add(new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.14), mat(C.surfaceDeep, { basic: true })));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.14), mat(C.ink, { basic: true, opacity: 0.7 }));
  fill.position.z = 0.002;
  timeline.add(fill);
  const freeze = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), mat(C.accent, { basic: true }));
  freeze.position.set(0.05, 0, 0.003);
  timeline.add(freeze);
  timeline.position.set(0, 0.12, 1.5);
  scene.add(timeline);

  const spawn = new THREE.Vector3(0.95, 1.4, 0.3);

  const update = (t: number) => {
    const cycle = 3.4;
    const tc = t % cycle;
    const contact = 0.86;
    const freezeTime = 0.12;
    const swingStart = 0.5;
    const swingEnd = contact + 0.45;

    let angle = -1.2;
    if (tc > swingStart) {
      const progress = clamp((tc - swingStart) / (swingEnd - swingStart));
      angle = -1.2 + progress * 2.6;
    }
    if (tc > contact && tc < contact + freezeTime) {
      angle = -1.2 + clamp((contact - swingStart) / (swingEnd - swingStart)) * 2.6;
    }
    pivot.rotation.z = angle;

    const afterFreeze = clamp((tc - contact - freezeTime) / 0.35);
    defender.position.x = 1.1 + (tc > contact + freezeTime ? easeOutBack(afterFreeze) * 0.5 : 0);
    defender.rotation.z = tc > contact && tc < contact + freezeTime ? 0.14 : 0;
    attacker.rotation.z = tc > contact && tc < contact + freezeTime ? 0.07 : 0;

    const attr = sparks.geometry.getAttribute("position") as THREE.BufferAttribute;
    const since = tc > contact ? tc - contact : 0;
    for (let i = 0; i < attr.count; i += 1) {
      const vx = -0.5 + hash(i * 3) * 1.9;
      const vy = 0.7 + hash(i * 11) * 1.6;
      attr.setXYZ(
        i,
        spawn.x + vx * since * (0.5 + hash(i * 5) * 0.7),
        spawn.y + vy * since - 4.4 * since * since,
        spawn.z + (hash(i * 7) - 0.5) * 0.7
      );
    }
    attr.needsUpdate = true;
    sparks.visible = tc > contact;

    fill.scale.x = clamp(tc / cycle);
    fill.position.x = -2.15 * (1 - clamp(tc / cycle));
    freeze.visible = tc > contact;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 19 Invincibility frames                                             */
/* ------------------------------------------------------------------ */
function invincibility(): Demo {
  const { scene, camera } = studio({ ortho: { w: 4.8, h: 3.0, y: 1.3 } });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const hero = character();
  hero.position.set(-0.6, 0.02, 0);
  scene.add(hero);
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 1.3, 0.55)),
    lineMat(C.accent, 0.0)
  );
  shell.position.copy(hero.position);
  scene.add(shell);

  const bolts = [0, 1, 2].map(() => {
    const bolt = sphere(0.17, C.accent);
    scene.add(bolt);
    return bolt;
  });

  const healthBack = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.22), mat(C.surface, { basic: true }));
  healthBack.position.set(0, 2.6, 0);
  scene.add(healthBack);
  const healthFill = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.14), mat(C.ink, { basic: true }));
  healthFill.position.set(0, 2.6, 0.01);
  scene.add(healthFill);

  const update = (t: number) => {
    const cycle = 3.6;
    const tc = t % cycle;
    const hitAt = 1.1;
    const speed = 4.6;

    bolts.forEach((bolt, i) => {
      const travel = ((tc - i * 0.5) * speed) % 10;
      bolt.position.set(3.6 - Math.max(0, travel), 0.75 + i * 0.42, 0.2);
      bolt.visible = tc - i * 0.5 > -0.2 && bolt.position.x > -3.9;
    });

    const damaged = tc > hitAt;
    const since = tc - hitAt;
    const invincible = damaged && since < 1.0;
    const knock = damaged ? Math.min(1, since / 0.14) * 0.55 : 0;
    hero.position.set(-0.6 + knock, 0.02, 0);
    hero.rotation.z = damaged && since < 0.2 ? -0.3 : 0;
    hero.visible = !invincible || Math.floor(since * 9) % 2 === 0;
    shell.position.set(-0.6 + knock, 0.02, 0);
    (shell.material as THREE.LineBasicMaterial).opacity = invincible ? 0.55 : 0;
    shell.visible = invincible;

    const health = damaged ? 0.6 : 1;
    healthFill.scale.x = health;
    healthFill.position.x = -1.25 * (1 - health);
    healthFill.material = mat(damaged ? C.accent : C.ink, { basic: true });
  };

  return createDemo(scene, camera, update);
}

export const scenesFeel: Record<string, () => Demo> = {
  "delta-time": deltaTime,
  "coyote-time": coyoteTime,
  easing,
  "screen-shake": screenShake,
  "squash-and-stretch": squashStretch,
  "camera-deadzone": cameraDeadzone,
  "input-buffering": inputBuffering,
  "acceleration-and-friction": acceleration,
  "hit-stop": hitStop,
  "invincibility-frames": invincibility
};
