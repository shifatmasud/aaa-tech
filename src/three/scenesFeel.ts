import * as THREE from "three";
import type { Demo } from "./host";
import {
  C,
  box,
  clamp,
  createDemo,
  easeOutBack,
  easeOutCubic,
  hash,
  mat,
  noise1,
  polyline,
  slab,
  smooth,
  sphere,
  studio
} from "./stage";

/** small clean character: body block + ink head, origin at the feet */
function character(color: number = C.white) {
  const group = new THREE.Group();
  const body = box(0.42, 0.76, 0.36, color);
  body.position.y = 0.38;
  group.add(body);
  const head = sphere(0.19, C.ink);
  head.position.y = 0.94;
  group.add(head);
  return group;
}

function ghostCharacter() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.76, 0.36),
    new THREE.MeshBasicMaterial({ color: C.tertiary, transparent: true, opacity: 0.34, toneMapped: false })
  );
  body.position.y = 0.38;
  group.add(body);
  return group;
}

function laneBar(scene: THREE.Scene, x: number, y: number, width: number, height = 0.12) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.44), mat(C.surface, { basic: true }));
  bar.position.set(x, y, 0);
  scene.add(bar);
  return bar;
}

/* ------------------------------------------------------------------ */
/* 11 Delta time                                                       */
/* ------------------------------------------------------------------ */
function deltaTime(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0, 0.2, 5.3);
  laneBar(scene, 0, 1.5, 5.3);

  const finish = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 1.9, 0.42),
    new THREE.MeshBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.35, toneMapped: false })
  );
  finish.position.set(2.45, 0.95, 0);
  scene.add(finish);

  const smooth60 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(C.ink));
  const choppy14 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(C.accent));
  scene.add(smooth60, choppy14);

  const startX = -2.35;
  const span = 4.7;

  const update = (t: number) => {
    const cycle = 6;
    const tc = t % cycle;
    const smoothProgress = clamp(tc / cycle);
    smooth60.position.set(startX + smoothProgress * span, 1.76, 0);
    smooth60.rotation.y = t * 0.6;

    // 14 fps: same distance and time, but only 14 updates per second
    const frameStep = 1 / 14;
    const quantised = Math.floor(tc / frameStep) * frameStep;
    const choppyProgress = clamp(quantised / cycle);
    choppy14.position.set(startX + choppyProgress * span, 0.46, 0);
    choppy14.rotation.y = t * 0.6;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 12 Coyote time                                                      */
/* ------------------------------------------------------------------ */
function coyoteTime(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  const floorY = 0.78;

  const left = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.7), mat(C.white));
  left.position.set(-1.55, floorY, 0);
  scene.add(left);
  const right = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.7), mat(C.white));
  right.position.set(1.55, floorY, 0);
  scene.add(right);

  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.72), mat(C.accent, { basic: true }));
  edge.position.set(-0.55, floorY, 0);
  scene.add(edge);

  const hero = character();
  scene.add(hero);
  const ghost = ghostCharacter();
  scene.add(ghost);

  const arcPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i += 1) {
    const p = i / 26;
    arcPoints.push(new THREE.Vector3(-0.5 + p * 1.9, floorY + 0.5 + Math.sin(p * Math.PI) * 0.8, 0.02));
  }
  scene.add(polyline(arcPoints, C.accent, 0.8));

  const startX = -2.25;
  const speed = 1.5;
  const ledgeAt = 1.13;
  const jumpAt = ledgeAt + 0.12;

  const update = (t: number) => {
    const cycle = 4.6;
    const tc = t % cycle;
    const runX = startX + speed * tc;

    const airTime = Math.max(0, tc - jumpAt);
    const jumpY = floorY + 0.11 + 5.4 * airTime - 6.0 * airTime * airTime;
    const landed = airTime > 0.9;
    hero.position.set(Math.min(2.2, runX), tc < jumpAt || landed ? floorY + 0.11 : Math.max(floorY + 0.11, jumpY), 0);
    hero.rotation.z = tc > jumpAt && tc < jumpAt + 0.9 ? -0.14 : 0;
    hero.visible = runX < 2.3;

    const fallTime = Math.max(0, tc - ledgeAt);
    ghost.position.set(runX, floorY + 0.11 - 4.2 * fallTime * fallTime, 0);
    ghost.rotation.z = fallTime > 0 ? -0.2 : 0;
    ghost.visible = runX < 2.15;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 13 Easing                                                           */
/* ------------------------------------------------------------------ */
function easing(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });

  const rows = [
    { y: 0.55, fn: (p: number) => p, color: C.tertiary },
    { y: 1.45, fn: easeOutCubic, color: C.ink },
    { y: 2.35, fn: easeOutBack, color: C.accent }
  ];
  const startX = -2.45;
  const endX = 1.55;
  const squares: THREE.Mesh[] = [];

  for (const row of rows) {
    laneBar(scene, 0, row.y - 0.31, 5.2, 0.05);
    const pathPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i += 1) {
      const p = i / 36;
      pathPoints.push(new THREE.Vector3(startX + row.fn(p) * (endX - startX), row.y + 0.05, -0.02));
    }
    scene.add(polyline(pathPoints, row.color, 0.18));
    const dotA = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.2), mat(row.color, { basic: true }));
    dotA.position.set(startX, row.y - 0.31, 0.01);
    scene.add(dotA);
    const dotB = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.2), mat(row.color, { basic: true }));
    dotB.position.set(endX, row.y - 0.31, 0.01);
    scene.add(dotB);

    const square = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mat(row.color, { own: row.color === C.tertiary }));
    if (row.color === C.tertiary) {
      (square.material as THREE.MeshLambertMaterial).transparent = true;
      (square.material as THREE.MeshLambertMaterial).opacity = 0.55;
    }
    squares.push(square);
    scene.add(square);
  }

  const update = (t: number) => {
    const cycle = 2.6;
    const p = (t % cycle) / cycle;
    const move = p < 0.72 ? clamp(p / 0.72) : 1;
    rows.forEach((row, i) => {
      const eased = row.fn(move);
      squares[i].position.set(startX + eased * (endX - startX), row.y + 0.05, 0);
      squares[i].rotation.y = t * 0.6;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 14 Screen shake                                                     */
/* ------------------------------------------------------------------ */
function screenShake(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.4, 8.4], look: [0, 0.75, 0], fov: 26 });
  slab(scene, { w: 4.2, d: 2.5, r: 0.4 });

  const tower = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.9 - i * 0.16, 0.4, 0.9 - i * 0.16), mat(C.white));
    block.position.y = 0.2 + i * 0.42;
    block.rotation.y = i * 0.18;
    tower.add(block);
  }
  tower.position.set(0.5, 0, -0.2);
  scene.add(tower);

  const ball = sphere(0.34, C.white);
  scene.add(ball);

  const impact = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.27, 40),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.95, side: THREE.DoubleSide, toneMapped: false })
  );
  scene.add(impact);

  const base = camera.position.clone();
  const look = new THREE.Vector3(0, 0.75, 0);

  const update = (t: number) => {
    const tc = t % 2.8;
    const hits = [0.5, 1.55];
    let trauma = 0;
    for (const hit of hits) {
      const dt = tc - hit;
      if (dt >= 0) trauma = Math.max(trauma, 0.9 - dt * 1.1);
    }
    trauma = clamp(trauma);
    const power = trauma * trauma;

    const approach = Math.min(1, tc / 0.5);
    const recoil = tc > 0.5 ? Math.min(1, (tc - 0.5) / 0.3) * 0.55 : 0;
    ball.position.set(-1.85 + approach * 1.75 - recoil, 0.34, 0.28);

    camera.position.set(
      base.x + 0.26 * power * (noise1(tc * 24, 1) - 0.5) * 2,
      base.y + 0.18 * power * (noise1(tc * 20, 2) - 0.5) * 2,
      base.z
    );
    camera.rotation.z = 0.028 * power * (noise1(tc * 18, 3) - 0.5) * 2;
    camera.lookAt(look);
    camera.rotation.z += 0.028 * power * (noise1(tc * 18, 3) - 0.5) * 2;

    tower.rotation.z = -0.04 * power;

    const flash = tc > 0.5 && tc < 0.85 ? 1 - (tc - 0.5) / 0.35 : 0;
    impact.visible = flash > 0;
    impact.position.set(0.05, 0.55, 0.45);
    impact.scale.setScalar(0.7 + (1 - flash) * 0.8);
    (impact.material as THREE.MeshBasicMaterial).opacity = flash * 0.95;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 15 Squash and stretch                                               */
/* ------------------------------------------------------------------ */
function squashStretch(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0, 0.02, 5.4, 0.05);

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 28), mat(C.accent));
  scene.add(ball);
  const ghost = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 20, 16),
    new THREE.MeshBasicMaterial({ color: C.tertiary, transparent: true, opacity: 0.2, toneMapped: false })
  );
  scene.add(ghost);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.16), mat(C.surfaceDeep, { basic: true, own: true }));
  contact.position.y = 0.06;
  scene.add(contact);

  const update = (t: number) => {
    const cycle = 1.9;
    const p = (t % cycle) / cycle;
    const height = 2.0 * Math.sin(Math.PI * p);
    const x = -1.15 + Math.sin(t * 0.42) * 1.0;

    const vy = 2.0 * Math.PI * Math.cos(Math.PI * p);
    const speedFactor = clamp(Math.abs(vy) / 5.5);
    const landing = Math.exp(-Math.pow(Math.min(p, 1 - p) / 0.05, 2));
    const sy = (1 + 0.3 * speedFactor) * (1 - 0.34 * landing);
    const sxz = 1 / Math.sqrt(sy);

    ball.position.set(x, 0.5 + height, 0);
    ball.scale.set(sxz, sy, sxz);
    ball.rotation.y = x * 0.4;
    ghost.position.set(x, 0.5, 0);
    contact.scale.x = 1 + height * 0.28;
    (contact.material as THREE.MeshBasicMaterial).opacity = 0.9 - height * 0.22;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 16 Camera deadzone                                                  */
/* ------------------------------------------------------------------ */
function cameraDeadzone(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0 } });
  camera.position.set(0, 9, 0.001);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  for (let i = 0; i < 9; i += 1) {
    const height = 0.26 + hash(i * 7) * 0.3;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.55, height, 0.55), mat(C.white));
    block.position.set(-4.4 + hash(i * 3) * 8.8, height / 2, -2.4 + hash(i * 5) * 4.8);
    scene.add(block);
  }

  const player = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 24), mat(C.accent));
  player.position.y = 0.12;
  scene.add(player);

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.4, 2.75)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.32, toneMapped: false })
  );
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = 0.03;
  scene.add(frame);

  const deadzone = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.7, 1.05)),
    new THREE.LineBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.8, toneMapped: false })
  );
  deadzone.rotation.x = -Math.PI / 2;
  deadzone.position.y = 0.04;
  scene.add(deadzone);

  const target = new THREE.Vector2(0, 0);

  const update = (t: number) => {
    const px = Math.sin(t * 0.44) * 1.7;
    const pz = Math.sin(t * 0.3) * 1.05;
    if (px > target.x + 0.85) target.x = px - 0.85;
    if (px < target.x - 0.85) target.x = px + 0.85;
    if (pz > target.y + 0.52) target.y = pz - 0.52;
    if (pz < target.y - 0.52) target.y = pz + 0.52;

    player.position.x = px;
    player.position.z = pz;
    player.rotation.y = t * 1.4;
    frame.position.x = target.x;
    frame.position.z = target.y;
    deadzone.position.x = target.x;
    deadzone.position.z = target.y;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 17 Input buffering                                                  */
/* ------------------------------------------------------------------ */
function inputBuffering(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });

  const platform = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 0.8), mat(C.white));
  platform.position.set(0, 0.9, 0);
  scene.add(platform);

  const hero = character();
  scene.add(hero);

  const pressRing = new THREE.Mesh(
    new THREE.RingGeometry(0.216, 0.24, 72),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false })
  );
  pressRing.rotation.x = -Math.PI / 2;
  scene.add(pressRing);

  const buffer = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.16), mat(C.surfaceDeep, { basic: true }));
  buffer.add(back);
  const fillMat = new THREE.MeshBasicMaterial({ color: C.accent, toneMapped: false });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.16), fillMat);
  fill.position.z = 0.001;
  buffer.add(fill);
  buffer.position.set(-1.9, 2.55, 0.2);
  scene.add(buffer);

  const heroX = 0.9;
  const startY = 2.85;
  const landAt = 1.05;
  const pressAt = 0.85;

  const update = (t: number) => {
    const cycle = 3.2;
    const tc = t % cycle;
    const floor = 1.0;
    const fall =
      tc < landAt
        ? floor + (startY - floor) * (1 - Math.pow(tc / landAt, 2))
        : floor + Math.max(0, 2.4 * (tc - landAt) - 8.5 * Math.pow(tc - landAt, 2));
    hero.position.set(heroX, Math.max(floor, fall), 0);

    const press = clamp((tc - pressAt) / 0.4);
    pressRing.visible = tc >= pressAt && tc < pressAt + 0.5;
    pressRing.position.set(heroX, Math.max(floor, fall) + 0.1, 0.01);
    pressRing.scale.setScalar(0.4 + press * 1.5);
    (pressRing.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - press);

    buffer.visible = tc >= pressAt - 0.02;
    const left = clamp(1 - (tc - pressAt) / 0.4);
    fill.scale.x = Math.max(0.01, left);
    fill.position.x = -0.525 * (1 - left);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 18 Acceleration and friction                                        */
/* ------------------------------------------------------------------ */
function acceleration(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0, 0.2, 5.2);
  laneBar(scene, 0, 1.5, 5.2);

  const snapCube = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), mat(C.ink));
  const smoothCube = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), mat(C.accent));
  scene.add(snapCube, smoothCube);

  const pips: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const pip = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), mat(C.accent, { basic: true, own: true }));
    scene.add(pip);
    pips.push(pip);
  }

  const startX = -2.3;
  const endX = 2.3;
  const smoothPos = (tc: number) => {
    const p = tc % 3.0;
    if (p < 0.6) return startX;
    if (p < 1.4) return startX + smooth((p - 0.6) / 0.8) * (endX - startX);
    if (p < 1.7) return endX;
    if (p < 2.5) return endX - smooth((p - 1.7) / 0.8) * (endX - startX);
    return startX;
  };

  const update = (t: number) => {
    const tc = t % 3.0;
    const snap = tc < 0.62 ? startX : tc < 1.62 ? endX : startX;
    snapCube.position.set(snap, 1.76, 0);
    snapCube.rotation.y = t * 1.6;

    const x = smoothPos(tc);
    smoothCube.position.set(x, 0.46, 0);
    smoothCube.rotation.y = t * 1.6;

    pips.forEach((pip, i) => {
      const px = smoothPos(Math.max(0, tc - i * 0.05));
      pip.position.set(px, 0.1, 0.32);
      (pip.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - i / 10);
      pip.scale.setScalar(1.15 - i / 9);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 19 Hit stop                                                         */
/* ------------------------------------------------------------------ */
function hitStop(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0, 0.02, 5.6, 0.05);

  const attacker = character();
  attacker.position.set(-2.0, 0.02, 0);
  scene.add(attacker);
  const defender = character(C.surfaceDeep);
  defender.position.set(-0.25, 0.02, -0.15);
  scene.add(defender);

  const pivot = new THREE.Group();
  pivot.position.set(-2.0, 0.72, 0.2);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.055, 0.07), mat(C.ink));
  blade.position.x = 0.81;
  pivot.add(blade);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.1), mat(C.secondary));
  guard.position.x = 0.04;
  pivot.add(guard);
  scene.add(pivot);

  const sparks = Array.from({ length: 14 }, () => {
    const spark = sphere(0.038, C.accent);
    scene.add(spark);
    return spark;
  });

  // a pause glyph: the frame literally stops at contact
  const pauseBars = [0, 1].map((i) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.03), mat(C.accent, { basic: true }));
    bar.position.set(-0.24 + i * 0.16, 2.25, 0.2);
    bar.visible = false;
    scene.add(bar);
    return bar;
  });

  const spawn = new THREE.Vector3(-0.4, 1.15, 0.18);

  const update = (t: number) => {
    const cycle = 3.6;
    const tc = t % cycle;
    const contact = 0.95;
    const freeze = 0.14;
    const swingStart = 0.55;
    const swingEnd = contact + 0.4;

    const swingAngle = (time: number) => -0.55 + clamp((time - swingStart) / (swingEnd - swingStart)) * 0.85;
    let angle = -0.55;
    if (tc > swingStart) angle = swingAngle(Math.min(tc, contact));
    if (tc > contact + freeze) angle = swingAngle(tc);
    pivot.rotation.z = angle;

    const after = clamp((tc - contact - freeze) / 0.45);
    defender.position.x = -0.25 + (tc > contact ? easeOutBack(after) * 0.4 : 0);
    defender.rotation.z = tc > contact && tc < contact + freeze ? 0.18 : 0;
    attacker.rotation.z = tc > contact && tc < contact + freeze ? 0.06 : 0;

    const since = tc > contact ? tc - contact : 0;
    sparks.forEach((spark, i) => {
      const vx = -0.6 + hash(i * 3) * 1.7;
      const vy = 0.6 + hash(i * 11) * 1.5;
      spark.position.set(
        spawn.x + vx * since * (0.65 + hash(i * 5) * 0.6),
        spawn.y + vy * since - 4.0 * since * since,
        spawn.z + (hash(i * 7) - 0.5) * 0.5
      );
      spark.visible = tc > contact && spark.position.y > -0.1;
    });

    const frozen = tc > contact && tc < contact + freeze;
    pauseBars.forEach((bar) => {
      bar.visible = frozen;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 20 Invincibility frames                                             */
/* ------------------------------------------------------------------ */
function invincibility(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });
  laneBar(scene, 0, 0.02, 5.4, 0.05);

  const hero = character();
  hero.position.set(-1.0, 0.02, 0);
  scene.add(hero);

  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.52, 1.16, 0.46)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0, toneMapped: false })
  );
  scene.add(shell);

  const bolts = [0, 1].map(() => {
    const bolt = sphere(0.14, C.ink);
    scene.add(bolt);
    return bolt;
  });

  const pips = [0, 1, 2].map((i) => {
    const pip = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.1), mat(C.ink, { basic: true, own: true }));
    pip.position.set(-2.45 + i * 0.4, 2.55, 0);
    scene.add(pip);
    return pip;
  });

  const update = (t: number) => {
    const cycle = 3.6;
    const tc = t % cycle;
    const hitAt = 1.15;
    const speed = 4.2;

    bolts.forEach((bolt, i) => {
      const travel = ((tc - i * 0.55) * speed) % 12;
      bolt.position.set(3.0 - Math.max(0, travel), 0.7 + i * 0.3, 0.15);
      bolt.visible = tc - i * 0.55 > -0.3 && bolt.position.x > -3.1;
    });

    const damaged = tc > hitAt;
    const since = tc - hitAt;
    const invincible = damaged && since < 1.0;
    const knock = damaged ? Math.min(1, since / 0.15) * 0.35 : 0;

    hero.position.set(-1.0 + knock, 0.02, 0);
    hero.rotation.z = damaged && since < 0.25 ? -0.22 : 0;
    hero.visible = !invincible || Math.floor(since * 9) % 2 === 0;

    shell.position.set(-1.0 + knock, 0.02, 0);
    (shell.material as THREE.LineBasicMaterial).opacity = invincible ? 0.65 : 0;
    shell.visible = invincible;

    pips.forEach((pip, i) => {
      const lost = damaged && i === 2;
      pip.position.x = -2.45 + i * 0.4;
      pip.scale.x = lost ? 0.5 : 1;
      (pip.material as THREE.MeshBasicMaterial).color.setHex(lost ? C.accent : C.ink);
      (pip.material as THREE.MeshBasicMaterial).opacity = lost ? 0.55 : 1;
    });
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
