import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import { getRapier, onRapierReady, type RapierModule } from "./physics";
import {
  C,
  axo,
  clamp,
  createDemo,
  easeOutBack,
  easeOutCubic,
  flagPost,
  mat,
  miniCar,
  miniTree,
  noise1,
  pawn,
  polyline,
  ring,
  roundPlinth,
  restOn,
  shadow,
  slab,
  smooth,
  sphere,
  studio
} from "./stage";

/* ------------------------------------------------------------------ */
/* 11 Delta time — Twin 3D racecars on parallel tracks (60fps vs 12fps)*/
/* ------------------------------------------------------------------ */
function deltaTime(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.6, 3.6, 7.6], look: [0, 0.4, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Cheerful cobalt & marigold finish arch on right
  const archX = 2.05;
  for (const z of [-1.22, 1.22]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.05, 10), mat(C.cobalt));
    post.position.set(archX, 0.525, z);
    scene.add(post);
  }
  const banner = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.22, 2.55, 2, 0.03), mat(C.white));
  banner.position.set(archX, 1.02, 0);
  scene.add(banner);

  // Smooth 60fps car (cobalt) vs stepped 12fps car (coral) arriving together!
  const carSmooth = miniCar(C.cobalt, 1.05);
  const carChoppy = miniCar(C.coral, 1.05);
  scene.add(carSmooth, carChoppy);

  const shSmooth = shadow(scene, 0, -0.68, 0.42, 1.0);
  const shChoppy = shadow(scene, 0, 0.68, 0.42, 1.0);

  // Bold marigold frame-tick markers along choppy lane showing discrete 12fps steps
  const ticks = Array.from({ length: 8 }, (_, i) => {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.68), mat(C.gold, { basic: true, opacity: 0.9 }));
    tick.position.set(-1.95 + i * 0.528, 0.06, 0.68);
    tick.userData.noOutline = true;
    scene.add(tick);
    return tick;
  });

  const startX = -1.95;
  const span = 3.7;

  const update = (t: number) => {
    const cycle = 4.2;
    const tc = (t + 2.25) % cycle;
    const pSmooth = clamp(tc / cycle);
    const sx = startX + pSmooth * span;
    carSmooth.position.set(sx, 0.0, -0.68);
    shSmooth.position.set(sx, 0.052, -0.68);

    const step = 1 / 7;
    const quantised = Math.floor(tc / step) * step;
    const pChoppy = clamp(quantised / cycle);
    const cx = startX + pChoppy * span;
    carChoppy.position.set(cx, 0.0, 0.68);
    shChoppy.position.set(cx, 0.052, 0.68);

    ticks.forEach((tk, i) => {
      const tx = startX + (i / 7) * span;
      tk.visible = tx <= cx + 0.05;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 12 Coyote time — 3D grassy cliffs, golden grace ledge & jump arc    */
/* ------------------------------------------------------------------ */
function coyoteTime(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.2, 7.6], look: [0, 0.85, 0] });
  roundPlinth(scene, { r: 2.35, thickness: 0.36 });

  // Left & right chunky warm-sandstone cliffs topped with lush emerald grass caps
  const leftCliff = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.76, 1.65, 3, 0.09), mat(C.stone));
  leftCliff.position.set(-1.28, 0.38, 0);
  const leftGrass = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.16, 1.7, 2, 0.05), mat(C.emerald));
  leftGrass.position.set(-1.28, 0.8, 0);
  scene.add(leftCliff, leftGrass);

  const rightCliff = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.76, 1.65, 3, 0.09), mat(C.stone));
  rightCliff.position.set(1.32, 0.38, 0);
  const rightGrass = new THREE.Mesh(new RoundedBoxGeometry(1.65, 0.16, 1.7, 2, 0.05), mat(C.emerald));
  rightGrass.position.set(1.32, 0.8, 0);
  scene.add(rightCliff, rightGrass);

  // Coral goal flag on right cliff
  const goal = flagPost(0.85, C.coral);
  goal.position.set(1.72, 0.88, -0.2);
  scene.add(goal);

  // Glowing marigold coyote-time grace extension sticking off the cliff edge!
  const gracePad = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.14, 0.72, 2, 0.04), mat(C.gold));
  gracePad.position.set(-0.14, 0.81, 0);
  scene.add(gracePad);

  const hero = pawn({ bodyColor: C.cobalt, accent: false, scale: 0.92 });
  scene.add(hero);
  const heroShadow = shadow(scene, -0.1, 0, 0.24, 1.0);

  // Curved coral jump arc across the chasm
  const arcPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i += 1) {
    const p = i / 28;
    arcPoints.push(new THREE.Vector3(-0.08 + p * 1.48, 0.96 + Math.sin(p * Math.PI) * 0.95, 0));
  }
  scene.add(polyline(arcPoints, C.coral, 0.95));

  // Take-off ring on the grace pad
  const jumpRing = ring(0.26, C.coral, 0.9);
  jumpRing.position.set(-0.08, 0.9, 0);
  scene.add(jumpRing);

  const update = (t: number) => {
    const cycle = 3.4;
    const tc = (t + 0.9) % cycle;
    const runEnd = 1.05;
    const jumpDur = 1.15;

    let x = -1.7;
    let y = 0.88;
    if (tc < runEnd) {
      const p = tc / runEnd;
      x = -1.7 + p * 1.62;
      y = 0.88 + Math.abs(Math.sin(p * Math.PI * 4)) * 0.06;
      hero.rotation.z = -0.08;
    } else if (tc < runEnd + jumpDur) {
      const p = (tc - runEnd) / jumpDur;
      x = -0.08 + p * 1.48;
      y = 0.88 + Math.sin(p * Math.PI) * 1.02;
      hero.rotation.z = -0.22 * Math.cos(p * Math.PI);
    } else {
      const p = clamp((tc - runEnd - jumpDur) / 0.8);
      x = 1.4 + p * 0.25;
      y = 0.88;
      hero.rotation.z = 0;
    }

    hero.position.set(x, y, 0);
    const overLedge = x < -0.35 || x > 0.55;
    heroShadow.visible = overLedge;
    heroShadow.position.set(x, 0.89, 0);
    const hScale = clamp(1 - (y - 0.88) * 0.45, 0.4, 1);
    heroShadow.scale.setScalar(hScale);

    const pulse = 1 + Math.sin(t * 5) * 0.08;
    jumpRing.scale.setScalar(pulse);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 13 Easing — 3D sculpted curve rails with colorful toy cubes         */
/* ------------------------------------------------------------------ */
function easing(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.6, 7.6], look: [0, 0.55, 0] });
  slab(scene, { w: 5.4, d: 3.3, r: 0.36 });

  const lanes = [
    { z: -0.95, fn: (p: number) => p, ballColor: C.teal },
    { z: 0.0, fn: easeOutCubic, ballColor: C.cobalt },
    { z: 0.95, fn: easeOutBack, ballColor: C.coral }
  ];

  const startX = -2.05;
  const endX = 1.65;
  const movers: { group: THREE.Group; sh: THREE.Mesh; fn: (p: number) => number; z: number }[] = [];

  for (const lane of lanes) {
    // Floating 3D curve preview ribbon rising along each lane
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i += 1) {
      const p = i / 32;
      const x = startX + p * (endX - startX);
      const y = 0.16 + lane.fn(p) * 0.52;
      curvePts.push(new THREE.Vector3(x, y, lane.z - 0.24));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 32, 0.026, 6, false),
      mat(lane.ballColor, { basic: true })
    );
    tube.userData.noOutline = true;
    scene.add(tube);

    // Tactile 3D toy cube mover
    const group = new THREE.Group();
    const block = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.08), mat(lane.ballColor));
    block.position.y = 0.21;
    group.add(block);
    scene.add(group);

    const sh = shadow(scene, startX, lane.z, 0.28, 1.0);
    movers.push({ group, sh, fn: lane.fn, z: lane.z });
  }

  const update = (t: number) => {
    const cycle = 2.8;
    const p = ((t + 0.05) % cycle) / cycle;
    const move = p < 0.72 ? clamp(p / 0.72) : 1;

    for (const m of movers) {
      const eased = m.fn(move);
      const x = startX + eased * (endX - startX);
      m.group.position.set(x, 0.0, m.z);
      m.group.rotation.y = eased * Math.PI * 0.5;
      m.sh.position.set(x, 0.01, m.z);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 14 Screen shake — Heavy coral orb slamming a colorful toy tower     */
/* ------------------------------------------------------------------ */
function screenShake(): Demo {
  const { scene, camera } = studio({ pos: [1.4, 2.7, 7.8], look: [0, 0.75, 0], fov: 27 });
  const slabMesh = slab(scene, { w: 4.8, d: 3.0, r: 0.36 });
  const baseDims = slabMesh.userData.slab as { w: number; d: number; thickness: number; topY: number };

  const blockDefs = [
    { size: 0.96, h: 0.42, color: C.cobalt },
    { size: 0.78, h: 0.42, color: C.teal },
    { size: 0.6, h: 0.42, color: C.gold },
    { size: 0.36, h: 0.36, color: C.emerald }
  ];
  const blockMeshes: THREE.Mesh[] = [];
  const initY: number[] = [];
  let curY = 0;
  for (const b of blockDefs) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(b.size, b.h, b.size, 3, 0.06), mat(b.color));
    const cy = curY + b.h / 2;
    mesh.position.set(0.65, cy, -0.1);
    scene.add(mesh);
    blockMeshes.push(mesh);
    initY.push(cy);
    curY += b.h + 0.004;
  }

  const ballRadius = 0.36;
  const ball = sphere(ballRadius, C.coral);
  ball.position.set(-1.55, ballRadius, -0.1);
  scene.add(ball);
  const ballShadow = shadow(scene, -1.55, -0.1, 0.34, 1.0);

  const shock1 = ring(0.55, C.coral, 0.95);
  shock1.position.set(0.05, 0.015, -0.1);
  const shock2 = ring(0.85, C.gold, 0.7);
  shock2.position.set(0.05, 0.015, -0.1);
  scene.add(shock1, shock2);

  // Floating tilted camera viewfinder brackets showing the screen shaking
  const vfGroup = new THREE.Group();
  vfGroup.position.set(0.1, 0.92, 1.35);
  const vfFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.6, 2.0)),
    new THREE.LineBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.8, toneMapped: false })
  );
  const vfGhost = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.6, 2.0)),
    new THREE.LineBasicMaterial({ color: C.coral, transparent: true, opacity: 0.9, toneMapped: false })
  );
  vfGroup.add(vfFrame, vfGhost);
  scene.add(vfGroup);

  // Real Rapier3D physics world for rigid-body tower + wrecking orb collision (zero phasing!)
  let world: InstanceType<RapierModule["World"]> | null = null;
  let ballBody: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let ballCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;
  const blockBodies: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]>[] = [];
  const blockCols: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]>[] = [];

  const resetBodies = () => {
    if (!ballBody) return;
    ballBody.setTranslation({ x: -1.65, y: ballRadius, z: -0.1 }, true);
    ballBody.setLinvel({ x: 5.4, y: 0.25, z: 0 }, true);
    ballBody.setAngvel({ x: 0, y: 0, z: -4.0 }, true);
    blockBodies.forEach((rb, i) => {
      rb.setTranslation({ x: 0.65, y: initY[i], z: -0.1 }, true);
      rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    });
  };

  const initWorld = (R: RapierModule) => {
    if (world) return;
    world = new R.World({ x: 0, y: -14.0, z: 0 });
    // Ground collider derived from the drawn slab (top face at y = 0), never an
    // oversized invisible floor the ball can roll on past the visible edge.
    world.createCollider(
      R.ColliderDesc.cuboid(baseDims.w / 2, baseDims.thickness / 2 + 0.2, baseDims.d / 2)
        .setTranslation(0, baseDims.topY - baseDims.thickness / 2 - 0.2, 0)
        .setFriction(0.7)
    );
    ballBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(-1.65, ballRadius, -0.1).setCcdEnabled(true));
    ballCol = world.createCollider(R.ColliderDesc.ball(ballRadius).setDensity(2.4).setRestitution(0.45), ballBody);
    blockDefs.forEach((b, i) => {
      const rb = world!.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0.65, initY[i], -0.1));
      const col = world!.createCollider(
        R.ColliderDesc.cuboid(b.size / 2, b.h / 2, b.size / 2).setDensity(1.0).setFriction(0.65).setRestitution(0.2),
        rb
      );
      blockBodies.push(rb);
      blockCols.push(col);
    });
    resetBodies();
  };
  const cancelReady = onRapierReady(initWorld);

  const base = camera.position.clone();
  const look = new THREE.Vector3(0, 0.72, 0);
  let lastCycle = -1;
  let trauma = 0;
  let hitFlash = 0;
  let hitTriggered = false;

  const update = (t: number, dt: number) => {
    const cycleLen = 2.8;
    const cycleIdx = Math.floor((t + 0.4) / cycleLen);
    const tc = (t + 0.4) % cycleLen;

    if (!world && getRapier()) initWorld(getRapier()!);
    if (world && ballBody && ballCol) {
      if (cycleIdx !== lastCycle) {
        lastCycle = cycleIdx;
        resetBodies();
        hitTriggered = false;
        // Pre-warm slightly on frame 0 so static capture shows crisp impact moment
        if (dt === 0) {
          for (let s = 0; s < 24; s += 1) world.step();
          trauma = 0.85;
          hitFlash = 0.75;
        }
      } else if (dt > 0) {
        world.timestep = Math.min(dt, 1 / 45);
        world.step();
      }

      // Check real Rapier contact between ball and any tower block
      if (!hitTriggered) {
        for (const bc of blockCols) {
          let touched = false;
          world.contactPair(ballCol, bc, () => { touched = true; });
          if (touched) {
            hitTriggered = true;
            trauma = 1.0;
            hitFlash = 1.0;
            break;
          }
        }
      }

      const bp = ballBody.translation();
      ball.position.set(bp.x, Math.max(ballRadius, bp.y), bp.z);
      ballShadow.position.set(bp.x, 0.01, bp.z);

      blockBodies.forEach((rb, i) => {
        const p = rb.translation();
        const q = rb.rotation();
        blockMeshes[i].position.set(p.x, p.y, p.z);
        blockMeshes[i].quaternion.set(q.x, q.y, q.z, q.w);
      });
    }

    trauma = Math.max(0, trauma - Math.max(dt, 0.016) * 0.9);
    hitFlash = Math.max(0, hitFlash - Math.max(dt, 0.016) * 1.6);
    const power = trauma * trauma;

    camera.position.set(
      base.x + 0.28 * power * (noise1(tc * 26, 1) - 0.5) * 2,
      base.y + 0.18 * power * (noise1(tc * 22, 2) - 0.5) * 2,
      base.z
    );
    camera.lookAt(look);
    camera.rotation.z += 0.04 * power * (noise1(tc * 18, 3) - 0.5) * 2;

    shock1.visible = hitFlash > 0.02;
    shock2.visible = hitFlash > 0.02;
    shock1.scale.setScalar(0.5 + (1 - hitFlash) * 1.4);
    shock2.scale.setScalar(0.4 + (1 - hitFlash) * 1.9);
    (shock1.material as THREE.MeshBasicMaterial).opacity = hitFlash * 0.95;
    (shock2.material as THREE.MeshBasicMaterial).opacity = hitFlash * 0.6;

    vfGhost.position.set(0.08 + power * 0.14, -0.05 - power * 0.08, 0.02);
    vfGhost.rotation.z = -0.025 - power * 0.055;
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
/* 15 Squash and stretch — Playful bouncing coral toy ball on plinth   */
/* ------------------------------------------------------------------ */
function squashStretch(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.9, 0] });
  const plinthMesh = roundPlinth(scene, { r: 2.1, thickness: 0.36 });
  const baseDims = plinthMesh.userData.slab as { r: number; thickness: number; topY: number };

  const radius = 0.52;
  const jumper = new THREE.Group();
  const body = sphere(radius, C.coral);
  body.position.y = radius;
  jumper.add(body);
  scene.add(jumper);

  const sh = shadow(scene, 0, 0, 0.58, 1.15);
  const landRing = ring(0.78, C.gold, 0.95);
  landRing.position.y = 0.018;
  scene.add(landRing);

  // Real Rapier3D dynamic ball + floor collider (no overlapping echo mesh, zero plinth clipping!)
  let world: InstanceType<RapierModule["World"]> | null = null;
  let ballBody: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let ballCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;
  let floorCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;

  const initWorld = (R: RapierModule) => {
    if (world) return;
    world = new R.World({ x: 0, y: -13.5, z: 0 });
    // Floor collider matches the drawn round plinth exactly (top face at y = 0).
    floorCol = world.createCollider(
      R.ColliderDesc.cylinder(baseDims.thickness / 2 + 0.2, baseDims.r)
        .setTranslation(0, baseDims.topY - baseDims.thickness / 2 - 0.2, 0)
        .setRestitution(0.92)
    );
    ballBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, radius + 1.1, 0).lockTranslations());
    ballBody.setEnabledTranslations(false, true, false, true);
    ballCol = world.createCollider(R.ColliderDesc.ball(radius).setRestitution(0.92), ballBody);
    ballBody.setLinvel({ x: 0, y: -4.2, z: 0 }, true);
  };
  const cancelReady = onRapierReady(initWorld);

  let impactSquash = 0;

  const update = (_t: number, dt: number) => {
    if (!world && getRapier()) initWorld(getRapier()!);
    let height = 0.0;
    let vy = 0.0;

    if (world && ballBody && ballCol && floorCol) {
      if (dt > 0) {
        world.timestep = Math.min(dt, 1 / 45);
        world.step();
      } else {
        // Frame 0 showcase: clean squashed landing on plinth
        impactSquash = 0.92;
      }

      let hitFloor = false;
      world.contactPair(ballCol, floorCol, () => { hitFloor = true; });
      const pos = ballBody.translation();
      const vel = ballBody.linvel();
      vy = vel.y;

      if (hitFloor || pos.y <= radius + 0.03) {
        if (vel.y < 1.2) {
          ballBody.setTranslation({ x: 0, y: radius + 0.01, z: 0 }, true);
          ballBody.setLinvel({ x: 0, y: 6.1, z: 0 }, true);
          impactSquash = 1.0;
        }
      }
      height = Math.max(0, pos.y - radius);
    }

    impactSquash = Math.max(0, impactSquash - Math.max(dt, 0.016) * 4.2);
    const stretch = 1 + clamp(Math.abs(vy) * 0.075, 0, 0.42);
    const sy = stretch * (1 - 0.48 * impactSquash);
    const sxz = 1 / Math.sqrt(Math.max(0.45, sy));

    // Bottom of ball strictly grounded at y >= 0 (never clips into plinth)
    jumper.position.set(0, Math.max(0, height), 0);
    jumper.scale.set(sxz, sy, sxz);

    sh.scale.setScalar(sxz * clamp(1 - height * 0.25, 0.38, 1.2));
    landRing.visible = impactSquash > 0.05;
    landRing.scale.setScalar(0.82 + (1 - impactSquash) * 0.72);
    (landRing.material as THREE.MeshBasicMaterial).opacity = impactSquash * 0.92;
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
/* 16 Camera deadzone — 3/4 isometric forest board + glowing box       */
/* ------------------------------------------------------------------ */
function cameraDeadzone(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.4, 5.2, 6.2], look: [0, 0.2, 0] });
  slab(scene, { w: 5.5, d: 3.6, r: 0.36 });

  // Lush miniature emerald & mint pine landmarks
  const treeCoords: [number, number][] = [
    [-2.05, -1.15], [2.05, 1.05]
  ];
  treeCoords.forEach(([tx, tz], i) => {
    const tree = miniTree(0.7, 3, 10, i % 2 === 0 ? C.emerald : C.mint);
    tree.position.set(tx, 0, tz);
    scene.add(tree);
  });

  // Hero coral explorer pawn
  const hero = pawn({ bodyColor: C.coral, headColor: C.white, accent: true, scale: 0.75 });
  scene.add(hero);
  const heroSh = shadow(scene, 0, 0, 0.22, 1.0);

  // Outer camera viewport frame (crisp cobalt)
  const camFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(3.2, 0.04, 2.1)),
    new THREE.LineBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.9, toneMapped: false })
  );
  camFrame.position.y = 0.04;
  scene.add(camFrame);

  // Inner deadzone box (warm marigold tint + coral border)
  const dzFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.92),
    mat(C.gold, { basic: true, opacity: 0.22 })
  );
  dzFill.rotation.x = -Math.PI / 2;
  dzFill.position.y = 0.025;
  dzFill.userData.noOutline = true;
  scene.add(dzFill);

  const dzEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.35, 0.04, 0.92)),
    new THREE.LineBasicMaterial({ color: C.coral, transparent: true, opacity: 0.98, toneMapped: false })
  );
  dzEdge.position.y = 0.045;
  scene.add(dzEdge);

  const target = new THREE.Vector2(0, 0);

  const update = (t: number) => {
    const px = Math.sin(t * 0.55) * 1.45;
    const pz = Math.sin(t * 0.38) * 0.82;
    if (px > target.x + 0.62) target.x = px - 0.62;
    if (px < target.x - 0.62) target.x = px + 0.62;
    if (pz > target.y + 0.42) target.y = pz - 0.42;
    if (pz < target.y - 0.42) target.y = pz + 0.42;

    hero.position.set(px, 0, pz);
    heroSh.position.set(px, 0.01, pz);
    camFrame.position.set(target.x, 0.04, target.y);
    dzFill.position.set(target.x, 0.025, target.y);
    dzEdge.position.set(target.x, 0.045, target.y);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 17 Input buffering — Cobalt jump pad + coral arcade button + timer  */
/* ------------------------------------------------------------------ */
function inputBuffering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.95, 0] });
  slab(scene, { w: 5.0, d: 2.8, r: 0.36 });

  // Raised cobalt springboard landing pad in center
  const pad = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.24, 1.5, 3, 0.06), mat(C.cobalt));
  pad.position.set(0.35, 0.12, 0);
  scene.add(pad);

  const hero = pawn({ bodyColor: C.coral, accent: true, scale: 0.95 });
  scene.add(hero);
  const heroSh = shadow(scene, 0.35, 0, 0.26, 1.0);

  // Expanding marigold "early press!" pulse ring around hero in mid-air
  const pressRing = ring(0.42, C.gold, 0.95);
  scene.add(pressRing);

  // Tactile 3D arcade button on the left
  const btnBase = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.16, 0.85, 2, 0.05), mat(C.cobalt));
  btnBase.position.set(-1.55, 0.08, 0.2);
  scene.add(btnBase);
  const btnCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 20), mat(C.coral));
  btnCap.position.set(-1.55, 0.22, 0.2);
  scene.add(btnCap);

  // Upright 3D buffer countdown bar behind the button
  const barBack = new THREE.Mesh(new RoundedBoxGeometry(0.2, 1.35, 0.2, 2, 0.04), mat(C.surfaceDeep));
  barBack.position.set(-1.55, 0.72, -0.65);
  scene.add(barBack);
  const barFill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.28, 0.22), mat(C.gold, { basic: true }));
  barFill.position.set(-1.55, 0.08, -0.65);
  barFill.userData.noOutline = true;
  scene.add(barFill);

  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.55, 0.25, 0.2),
    new THREE.Vector3(-0.75, 0.65, 0.15),
    new THREE.Vector3(0.05, 0.92, 0)
  ]);
  const wireTube = new THREE.Mesh(
    new THREE.TubeGeometry(wireCurve, 24, 0.025, 6, false),
    mat(C.gold, { basic: true })
  );
  wireTube.userData.noOutline = true;
  scene.add(wireTube);

  const update = (t: number) => {
    const cycle = 2.8;
    const tc = (t + 0.78) % cycle;
    const landAt = 1.05;
    const pressAt = 0.72;
    const floorY = 0.24;

    let y = floorY;
    if (tc < landAt) {
      const p = tc / landAt;
      y = floorY + 1.55 * (1 - p * p);
    } else if (tc < landAt + 1.15) {
      const p = (tc - landAt) / 1.15;
      y = floorY + Math.sin(p * Math.PI) * 1.42;
    }

    hero.position.set(0.35, y, 0);
    heroSh.position.set(0.35, 0.25, 0);
    heroSh.scale.setScalar(clamp(1 - (y - floorY) * 0.38, 0.38, 1));

    const pressed = tc >= pressAt && tc < landAt + 0.2;
    btnCap.position.y = pressed ? 0.14 : 0.23;

    const ringP = clamp((tc - pressAt) / 0.55);
    pressRing.visible = tc >= pressAt && tc < pressAt + 0.55;
    pressRing.position.set(0.35, y + 0.18, 0);
    pressRing.scale.setScalar(0.5 + ringP * 1.35);
    (pressRing.material as THREE.MeshBasicMaterial).opacity = (1 - ringP) * 0.95;

    const bufLeft = tc >= pressAt ? clamp(1 - (tc - pressAt) / 0.55) : 0;
    const h = Math.max(0.06, bufLeft);
    barFill.visible = bufLeft > 0.02;
    barFill.scale.y = h;
    barFill.position.y = 0.08 + (h * 1.28) / 2;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 18 Acceleration and friction — Road + bell speed arch + coral car   */
/* ------------------------------------------------------------------ */
function acceleration(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.6, 7.6], look: [0, 0.52, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Bell-shaped speed-profile arch in bright cobalt showing ramp-up -> peak -> friction bleed-off
  const archPts = Array.from({ length: 32 }, (_, i) => {
    const s = i / 31;
    const x = -2.05 + s * 4.1;
    const y = 0.06 + Math.sin(s * Math.PI) * 1.15;
    return new THREE.Vector3(x, y, -0.68);
  });
  const archTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 32, 0.036, 8, false),
    mat(C.cobalt, { basic: true })
  );
  archTube.userData.noOutline = true;
  scene.add(archTube);

  const smoothCar = miniCar(C.coral, 1.18);
  scene.add(smoothCar);
  const shCar = shadow(scene, 0, 0.35, 0.46, 1.0);

  const skidPips = Array.from({ length: 10 }, () => {
    const pip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.36), mat(C.gold, { basic: true, own: true }));
    pip.userData.noOutline = true;
    scene.add(pip);
    return pip;
  });

  const startX = -1.9;
  const endX = 1.9;
  const smoothPos = (tc: number) => {
    const p = tc % 3.2;
    if (p < 0.35) return startX;
    if (p < 1.55) return startX + smooth((p - 0.35) / 1.2) * (endX - startX);
    if (p < 1.95) return endX;
    if (p < 3.05) return endX - smooth((p - 1.95) / 1.1) * (endX - startX);
    return startX;
  };

  const update = (t: number) => {
    const tc = (t + 0.15) % 3.2;
    const x = smoothPos(tc);
    const xNext = smoothPos(tc + 0.04);
    const vel = (xNext - x) / 0.04;
    smoothCar.position.set(x, 0.0, 0.35);
    smoothCar.rotation.z = clamp(-vel * 0.04, -0.18, 0.18);
    // A tilted car still rests on its wheels: reset so no wheel digs into the slab.
    restOn(smoothCar);
    shCar.position.set(x, 0.055, 0.35);

    skidPips.forEach((pip, i) => {
      const px = smoothPos(Math.max(0, tc - i * 0.065));
      pip.position.set(px - 0.2, 0.07, 0.35);
      const opacity = 0.85 * (1 - i / 10);
      (pip.material as THREE.MeshBasicMaterial).opacity = opacity;
      (pip.material as THREE.MeshBasicMaterial).transparent = true;
      pip.scale.setScalar(1.1 - i * 0.09);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 19 Hit stop — Dueling cobalt & emerald pawns + marigold clash burst */
/* ------------------------------------------------------------------ */
function hitStop(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.1, 3.0, 7.6], look: [0, 0.78, 0] });
  roundPlinth(scene, { r: 2.25, thickness: 0.36 });

  // Blade geometry: reach from the hand pivot to the tip (0.51 + 0.76 / 2).
  const BLADE_REACH = 0.89;
  const PIVOT_X = 0.21;
  // Duel distance chosen so that at full swing (pawns advanced by LUNGE) the two
  // blade tips meet exactly on x = 0 — tip-to-tip contact, never crossed.
  const LUNGE = 0.14;
  const DUEL_X = PIVOT_X + Math.cos(0.62) * BLADE_REACH + LUNGE;
  const attacker = pawn({ bodyColor: C.cobalt, accent: false, scale: 1.0, facing: 0 });
  attacker.position.set(-DUEL_X, 0, 0);
  scene.add(attacker);
  const attShadow = shadow(scene, -DUEL_X, 0, 0.34, 1.0);

  const defender = pawn({ bodyColor: C.emerald, accent: false, scale: 1.0, facing: Math.PI });
  defender.position.set(DUEL_X, 0, 0);
  scene.add(defender);
  const defShadow = shadow(scene, DUEL_X, 0, 0.34, 1.0);

  // Blades physically CONNECTED to each character model via a matching hand grip
  const attachSword = (owner: THREE.Group, bodyCol: number, guardCol: number, zSide: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.21, 0.44, zSide);
    const hand = sphere(0.085, bodyCol);
    pivot.add(hand);
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.24, 0.1, 2, 0.02), mat(guardCol));
    guard.position.set(0.11, 0, 0);
    pivot.add(guard);
    const blade = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.075, 0.05, 2, 0.02), mat(C.white));
    blade.position.set(0.51, 0, 0);
    pivot.add(blade);
    owner.add(pivot);
    return pivot;
  };

  // Both blades on z = +0.12 in world space (defender is rotated PI so local z = -0.12 maps to world z = +0.12)
  const swordA = attachSword(attacker, C.cobalt, C.gold, 0.12);
  const swordB = attachSword(defender, C.emerald, C.coral, -0.12);

  // Dramatic marigold & coral impact starburst spikes centered at exact blade contact point
  const burstGroup = new THREE.Group();
  burstGroup.position.set(0, 0.96, 0.16);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.46, 4),
      mat(i % 2 === 0 ? C.gold : C.coral, { basic: true })
    );
    spike.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
    spike.rotation.z = a - Math.PI / 2;
    spike.userData.noOutline = true;
    burstGroup.add(spike);
  }
  scene.add(burstGroup);

  // Crisp floating coral pause symbol (||) above the impact clash
  const pauseGroup = new THREE.Group();
  pauseGroup.position.set(0, 1.72, 0.16);
  for (const px of [-0.13, 0.13]) {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.4, 0.09, 2, 0.03), mat(C.coral));
    bar.position.x = px;
    pauseGroup.add(bar);
  }
  scene.add(pauseGroup);

  // Real Rapier3D kinematic blade colliders to detect exact sword contact & prevent interpenetration!
  let world: InstanceType<RapierModule["World"]> | null = null;
  let bodyA: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let bodyB: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let colA: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;
  let colB: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;

  const initWorld = (R: RapierModule) => {
    if (world) return;
    world = new R.World({ x: 0, y: 0, z: 0 });
    bodyA = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    colA = world.createCollider(R.ColliderDesc.cuboid(0.395, 0.0375, 0.025), bodyA);
    bodyB = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    colB = world.createCollider(R.ColliderDesc.cuboid(0.395, 0.0375, 0.025), bodyB);
  };
  const cancelReady = onRapierReady(initWorld);

  const tmpPosA = new THREE.Vector3();
  const tmpPosB = new THREE.Vector3();
  const tmpQuatA = new THREE.Quaternion();
  const tmpQuatB = new THREE.Quaternion();

  const update = (t: number) => {
    if (!world && getRapier()) initWorld(getRapier()!);

    const cycle = 2.8;
    const tc = (t + 0.72) % cycle;
    const contact = 0.65;
    const freeze = 0.55;

    let swing = 0;
    if (tc < contact) swing = easeOutCubic(tc / contact);
    else if (tc < contact + freeze) swing = 1.0;
    else swing = 1.0 - clamp((tc - contact - freeze) / 0.55) * 0.45;

    const frozen = tc >= contact && tc < contact + freeze;
    const recoil = tc > contact + freeze ? easeOutBack(clamp((tc - contact - freeze) / 0.45)) * 0.32 : 0;

    // Angles stop exactly where the drawn blades meet tip-to-tip on x = 0:
    // the clamp is the collision solve, so the two volumes never interpenetrate.
    const ax = -DUEL_X + swing * LUNGE - recoil;
    const dx = DUEL_X - swing * LUNGE + recoil;
    const desiredAngle = -0.35 + swing * 0.97;
    const clashAngle = Math.acos(clamp((dx - PIVOT_X) / BLADE_REACH, -1, 1));
    const angle = Math.max(desiredAngle, clashAngle);
    const bladesTouching = angle <= clashAngle + 0.0015 && swing > 0.45;
    swordA.rotation.z = angle;
    swordB.rotation.z = angle;
    attacker.position.x = ax;
    defender.position.x = dx;
    attShadow.position.x = ax;
    defShadow.position.x = dx;

    attacker.rotation.z = frozen ? 0.05 : 0;
    defender.rotation.z = frozen ? -0.05 : 0;
    attacker.position.y = 0;
    defender.position.y = 0;
    if (frozen) {
      restOn(attacker);
      restOn(defender);
    }

    // Sync real Rapier3D blade colliders & verify contact
    let rapierHit = false;
    if (world && bodyA && bodyB && colA && colB) {
      attacker.updateMatrixWorld(true);
      defender.updateMatrixWorld(true);
      swordA.children[2].getWorldPosition(tmpPosA);
      swordA.children[2].getWorldQuaternion(tmpQuatA);
      swordB.children[2].getWorldPosition(tmpPosB);
      swordB.children[2].getWorldQuaternion(tmpQuatB);
      bodyA.setNextKinematicTranslation({ x: tmpPosA.x, y: tmpPosA.y, z: tmpPosA.z });
      bodyA.setNextKinematicRotation({ x: tmpQuatA.x, y: tmpQuatA.y, z: tmpQuatA.z, w: tmpQuatA.w });
      bodyB.setNextKinematicTranslation({ x: tmpPosB.x, y: tmpPosB.y, z: tmpPosB.z });
      bodyB.setNextKinematicRotation({ x: tmpQuatB.x, y: tmpQuatB.y, z: tmpQuatB.z, w: tmpQuatB.w });
      world.step();
      world.contactPair(colA, colB, () => { rapierHit = true; });
    }

    const showImpact = frozen || rapierHit || (bladesTouching && tc >= contact - 0.06);
    pauseGroup.visible = frozen;
    pauseGroup.scale.setScalar(frozen ? 1 + Math.sin(t * 24) * 0.04 : 0.01);

    burstGroup.visible = showImpact;
    const burstScale = frozen ? 1.05 + Math.sin(t * 28) * 0.08 : clamp(1 - (tc - contact - freeze) / 0.22);
    burstGroup.scale.setScalar(Math.max(0.01, burstScale));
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
/* 20 Invincibility frames — Cobalt hero in turquoise shield + hearts  */
/* ------------------------------------------------------------------ */
function invincibility(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.1, 7.6], look: [0, 0.75, 0] });
  const slabMesh = slab(scene, { w: 5.2, d: 3.0, r: 0.36 });
  const baseDims = slabMesh.userData.slab as { w: number; d: number; thickness: number; topY: number };

  const hero = pawn({ bodyColor: C.cobalt, accent: false, scale: 1.0 });
  scene.add(hero);
  const heroSh = shadow(scene, -0.7, 0, 0.32, 1.0);

  const shieldRadius = 0.68;
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(shieldRadius, 22, 16),
    new THREE.MeshBasicMaterial({ color: C.teal, transparent: true, opacity: 0.24, depthWrite: false, toneMapped: false })
  );
  shieldDome.userData.noOutline = true;
  scene.add(shieldDome);

  const shieldRing = ring(shieldRadius + 0.04, C.teal, 0.95);
  scene.add(shieldRing);

  const hazRadius = 0.24;
  const hazard = new THREE.Mesh(new THREE.IcosahedronGeometry(hazRadius, 0), mat(C.coral));
  // Rest pose from the very first frame: never at the world origin while the
  // Rapier WASM chunk is still parsing on a cold load.
  hazard.position.set(2.05, 0.48, 0);
  scene.add(hazard);
  const hazardSh = shadow(scene, 2.05, 0, 0.24, 1.0);

  const hearts = [0, 1, 2].map((i) => {
    const pip = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.18, 0.14, 2, 0.04), mat(C.coral, { own: true }));
    pip.position.set(-1.85 + i * 0.38, 1.68, -0.45);
    scene.add(pip);
    return pip;
  });

  // Real Rapier3D collision: hazard hits hero once, then bounces/deflects off the shield collider!
  let world: InstanceType<RapierModule["World"]> | null = null;
  let hazBody: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let shieldBody: ReturnType<InstanceType<RapierModule["World"]>["createRigidBody"]> | null = null;
  let hazCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;
  let shieldCol: ReturnType<InstanceType<RapierModule["World"]>["createCollider"]> | null = null;

  const resetHazard = () => {
    if (!hazBody) return;
    hazBody.setTranslation({ x: 2.05, y: 0.48, z: 0 }, true);
    hazBody.setLinvel({ x: -3.2, y: 0, z: 0 }, true);
    hazBody.setAngvel({ x: 0, y: 0, z: 5.5 }, true);
  };

  const initWorld = (R: RapierModule) => {
    if (world) return;
    world = new R.World({ x: 0, y: -9.8, z: 0 });
    // Ground volume derived from the slab that is actually drawn.
    world.createCollider(
      R.ColliderDesc.cuboid(baseDims.w / 2, baseDims.thickness / 2, baseDims.d / 2)
        .setTranslation(0, baseDims.topY - baseDims.thickness / 2, 0)
        .setRestitution(0.6)
    );
    hazBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(2.05, 0.48, 0).setCcdEnabled(true));
    hazCol = world.createCollider(R.ColliderDesc.ball(hazRadius).setRestitution(0.95), hazBody);
    shieldBody = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(-0.95, 0.55, 0));
    shieldCol = world.createCollider(R.ColliderDesc.ball(shieldRadius).setRestitution(0.95), shieldBody);
    resetHazard();
  };
  const cancelReady = onRapierReady(initWorld);

  let lastCycle = -1;
  let damaged = false;
  let sinceHit = 0;

  const update = (t: number, dt: number) => {
    if (!world && getRapier()) initWorld(getRapier()!);

    const cycle = 2.8;
    const cycleIdx = Math.floor((t + 0.5) / cycle);

    if (world && hazBody && shieldBody && hazCol && shieldCol) {
      if (cycleIdx !== lastCycle) {
        lastCycle = cycleIdx;
        damaged = false;
        sinceHit = 0;
        resetHazard();
        if (dt === 0) {
          // Showcase frame: hero invincible with shield deflecting hazard cleanly
          damaged = true;
          sinceHit = 0.4;
          hazBody.setTranslation({ x: 0.55, y: 0.52, z: 0 }, true);
          hazBody.setLinvel({ x: 2.4, y: 1.5, z: 0 }, true);
        }
      } else if (dt > 0) {
        shieldBody.setNextKinematicTranslation({ x: damaged ? -1.05 : -0.65, y: 0.55, z: 0 });
        world.timestep = Math.min(dt, 1 / 45);
        world.step();

        let hitShield = false;
        world.contactPair(hazCol, shieldCol, () => { hitShield = true; });
        if (hitShield && !damaged) {
          damaged = true;
          sinceHit = 0;
        }
        if (damaged) sinceHit += dt;
      }

      const hp = hazBody.translation();
      const hq = hazBody.rotation();
      // The rigid body is the truth: the drawn ball follows the collider exactly
      // (no render-side y clamp, so the mesh can never separate from its volume).
      hazard.position.set(hp.x, hp.y, hp.z);
      hazard.quaternion.set(hq.x, hq.y, hq.z, hq.w);
      hazardSh.position.set(hp.x, 0.01, hp.z);
    }

    const invincible = damaged && sinceHit < 2.2;
    const knock = damaged ? easeOutCubic(clamp(sinceHit / 0.22)) * 0.4 : 0;
    const px = -0.65 - knock;

    hero.position.set(px, 0, 0);
    hero.rotation.z = damaged && sinceHit < 0.25 ? 0.22 : 0;
    const blinkOn = !invincible || Math.floor(sinceHit * 8) % 2 === 0;
    hero.scale.setScalar(blinkOn ? 1.0 : 0.94);
    heroSh.position.set(px, 0.01, 0);

    shieldDome.visible = invincible;
    shieldDome.position.set(px, 0.55, 0);
    shieldDome.scale.setScalar(1 + Math.sin(t * 10) * 0.04);

    shieldRing.visible = invincible;
    shieldRing.position.set(px, 0.02, 0);
    shieldRing.scale.setScalar(1 + Math.sin(t * 8) * 0.06);

    hearts.forEach((h, i) => {
      const lost = damaged && i === 2;
      h.scale.setScalar(lost ? 0.55 : 1);
      (h.material as THREE.MeshToonMaterial).color.setHex(lost ? C.surfaceDeep : C.coral);
    });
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
