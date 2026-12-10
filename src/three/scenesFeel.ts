import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  axo,
  clamp,
  createDemo,
  easeOutBack,
  easeOutCubic,
  flagPost,
  hash,
  mat,
  miniCar,
  miniTree,
  noise1,
  pawn,
  polyline,
  ring,
  roundPlinth,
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

  // Two recessed track lanes
  for (const z of [-0.68, 0.68]) {
    const track = new THREE.Mesh(
      new RoundedBoxGeometry(4.75, 0.05, 0.85, 2, 0.02),
      mat(C.surfaceDeep, { basic: true })
    );
    track.position.set(0, 0.025, z);
    track.userData.noOutline = true;
    scene.add(track);
  }

  // Checkered finish arch on right
  const archX = 2.05;
  for (const z of [-1.22, 1.22]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 10), mat(C.ink));
    post.position.set(archX, 0.525, z);
    scene.add(post);
  }
  const banner = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.22, 2.55, 2, 0.03), mat(C.white));
  banner.position.set(archX, 1.02, 0);
  scene.add(banner);
  for (let i = 0; i < 6; i += 1) {
    const sq = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.32), mat(i % 2 === 0 ? C.ink : C.accent, { basic: true }));
    sq.position.set(archX, 1.02, -0.95 + i * 0.38);
    sq.userData.noOutline = true;
    scene.add(sq);
  }

  // Smooth 60fps car (ink) vs stepped 12fps car (accent) arriving together!
  const carSmooth = miniCar(C.ink, 1.05);
  const carChoppy = miniCar(C.accent, 1.05);
  scene.add(carSmooth, carChoppy);

  const shSmooth = shadow(scene, 0, -0.68, 0.42, 1.0);
  const shChoppy = shadow(scene, 0, 0.68, 0.42, 1.0);

  // Bold frame-tick markers along choppy lane showing discrete 12fps steps vs smooth 60fps lane
  const ticks = Array.from({ length: 8 }, (_, i) => {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.68), mat(C.accent, { basic: true, opacity: 0.82 }));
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
    carSmooth.position.set(sx, 0.05, -0.68);
    shSmooth.position.set(sx, 0.052, -0.68);

    const step = 1 / 7;
    const quantised = Math.floor(tc / step) * step;
    const pChoppy = clamp(quantised / cycle);
    const cx = startX + pChoppy * span;
    carChoppy.position.set(cx, 0.05, 0.68);
    shChoppy.position.set(cx, 0.052, 0.68);

    ticks.forEach((tk, i) => {
      const tx = startX + (i / 7) * span;
      tk.visible = tx <= cx + 0.05;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 12 Coyote time — 3D canyon cliffs, glowing grace ledge & jump arc   */
/* ------------------------------------------------------------------ */
function coyoteTime(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.2, 7.6], look: [0, 0.85, 0] });
  roundPlinth(scene, { r: 2.35, thickness: 0.24 });

  // Left & right chunky 3D cliff ledges with a dramatic chasm in between
  const leftCliff = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.86, 1.65, 3, 0.09), mat(C.white));
  leftCliff.position.set(-1.28, 0.43, 0);
  scene.add(leftCliff);

  const rightCliff = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.86, 1.65, 3, 0.09), mat(C.white));
  rightCliff.position.set(1.32, 0.43, 0);
  scene.add(rightCliff);

  // Cute decorative props on cliffs
  const t1 = miniTree(0.7, 2, 10, C.stone);
  t1.position.set(-1.75, 0.86, -0.45);
  scene.add(t1);
  const goal = flagPost(0.85, C.accent);
  goal.position.set(1.72, 0.86, -0.2);
  scene.add(goal);

  // Glowing vermilion coyote-time grace extension sticking off the cliff edge!
  const gracePad = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.14, 0.72, 2, 0.04), mat(C.accent));
  gracePad.position.set(-0.14, 0.8, 0);
  scene.add(gracePad);

  const hero = pawn({ bodyColor: C.white, accent: false, scale: 0.92 });
  scene.add(hero);
  const heroShadow = shadow(scene, -0.1, 0, 0.24, 1.0);

  // Dotted/curved vermilion jump arc across the chasm
  const arcPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i += 1) {
    const p = i / 28;
    arcPoints.push(new THREE.Vector3(-0.08 + p * 1.48, 0.96 + Math.sin(p * Math.PI) * 0.95, 0));
  }
  scene.add(polyline(arcPoints, C.accent, 0.9));

  // Take-off ring on the grace pad
  const jumpRing = ring(0.26, C.accent, 0.85);
  jumpRing.position.set(-0.08, 0.89, 0);
  scene.add(jumpRing);

  const update = (t: number) => {
    const cycle = 3.4;
    const tc = (t + 0.9) % cycle;
    const runEnd = 1.05;
    const jumpDur = 1.15;

    let x = -1.7;
    let y = 0.86;
    if (tc < runEnd) {
      const p = tc / runEnd;
      x = -1.7 + p * 1.62;
      y = 0.86 + Math.abs(Math.sin(p * Math.PI * 4)) * 0.06;
      hero.rotation.z = -0.08;
    } else if (tc < runEnd + jumpDur) {
      const p = (tc - runEnd) / jumpDur;
      x = -0.08 + p * 1.48;
      y = 0.86 + Math.sin(p * Math.PI) * 1.02;
      hero.rotation.z = -0.22 * Math.cos(p * Math.PI);
    } else {
      const p = clamp((tc - runEnd - jumpDur) / 0.8);
      x = 1.4 + p * 0.25;
      y = 0.86;
      hero.rotation.z = 0;
    }

    hero.position.set(x, y, 0);
    const overLedge = x < -0.35 || x > 0.55;
    heroShadow.visible = overLedge;
    heroShadow.position.set(x, 0.87, 0);
    const hScale = clamp(1 - (y - 0.86) * 0.45, 0.4, 1);
    heroShadow.scale.setScalar(hScale);

    const pulse = 1 + Math.sin(t * 5) * 0.08;
    jumpRing.scale.setScalar(pulse);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 13 Easing — 3D sculpted curve rails with rolling balls & cubes      */
/* ------------------------------------------------------------------ */
function easing(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.6, 7.6], look: [0, 0.55, 0] });
  slab(scene, { w: 5.4, d: 3.3, r: 0.36 });

  const lanes = [
    { z: -0.95, fn: (p: number) => p, color: C.stone, ballColor: C.secondary },
    { z: 0.0, fn: easeOutCubic, color: C.white, ballColor: C.ink },
    { z: 0.95, fn: easeOutBack, color: C.white, ballColor: C.accent }
  ];

  const startX = -2.05;
  const endX = 1.65;
  const movers: { group: THREE.Group; sh: THREE.Mesh; fn: (p: number) => number; z: number }[] = [];

  for (const lane of lanes) {
    // 3D grooved rail
    const rail = new THREE.Mesh(
      new RoundedBoxGeometry(4.5, 0.1, 0.48, 2, 0.03),
      mat(C.surfaceDeep, { basic: true })
    );
    rail.position.set(-0.05, 0.05, lane.z);
    rail.userData.noOutline = true;
    scene.add(rail);

    // Target gate pin at endX
    const targetPin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 8), mat(lane.ballColor, { basic: true }));
    targetPin.position.set(endX, 0.24, lane.z - 0.24);
    scene.add(targetPin);

    // Floating 3D curve preview ribbon rising along each lane
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i += 1) {
      const p = i / 32;
      const x = startX + p * (endX - startX);
      const y = 0.16 + lane.fn(p) * 0.52;
      curvePts.push(new THREE.Vector3(x, y, lane.z - 0.24));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 32, 0.024, 6, false),
      mat(lane.ballColor, { basic: true })
    );
    tube.userData.noOutline = true;
    scene.add(tube);

    // Tactile 3D puck/cube mover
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
      m.group.position.set(x, 0.1, m.z);
      m.group.rotation.y = eased * Math.PI * 0.5;
      m.sh.position.set(x, 0.105, m.z);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 14 Screen shake — Heavy meteor/hammer slamming a 3D stacked tower   */
/* ------------------------------------------------------------------ */
function screenShake(): Demo {
  const { scene, camera } = studio({ pos: [1.4, 2.7, 7.8], look: [0, 0.75, 0], fov: 27 });
  slab(scene, { w: 4.8, d: 3.0, r: 0.36 });

  // Clean 3D stacked tower with alternating tones so silhouettes pop
  const tower = new THREE.Group();
  const blockDefs = [
    { size: 0.96, h: 0.42, color: C.white },
    { size: 0.78, h: 0.42, color: C.stone },
    { size: 0.6, h: 0.42, color: C.white },
    { size: 0.36, h: 0.36, color: C.ink }
  ];
  let curY = 0;
  for (const b of blockDefs) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(b.size, b.h, b.size, 3, 0.06), mat(b.color));
    mesh.position.y = curY + b.h / 2;
    tower.add(mesh);
    curY += b.h + 0.01;
  }
  tower.position.set(0.65, 0, -0.15);
  scene.add(tower);

  // Heavy vermilion wrecking orb
  const ball = sphere(0.38, C.accent);
  scene.add(ball);
  const ballShadow = shadow(scene, -1.2, 0.15, 0.36, 1.0);

  // Concentric shockwave rings on the plinth
  const shock1 = ring(0.55, C.accent, 0.95);
  shock1.position.set(0.15, 0.015, 0.05);
  const shock2 = ring(0.85, C.accent, 0.55);
  shock2.position.set(0.15, 0.015, 0.05);
  scene.add(shock1, shock2);

  // 3D Trauma meter bar standing at the back left
  const meterBg = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.3, 0.16, 2, 0.03), mat(C.surfaceDeep));
  meterBg.position.set(-1.95, 0.65, -0.85);
  scene.add(meterBg);
  const meterFill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.24, 0.18), mat(C.accent, { basic: true }));
  meterFill.position.set(-1.95, 0.03, -0.85);
  meterFill.userData.noOutline = true;
  scene.add(meterFill);

  // Floating tilted camera viewfinder corner brackets showing the screen itself shaking!
  const vfGroup = new THREE.Group();
  vfGroup.position.set(0.1, 0.92, 1.35);
  const vfFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.6, 2.0)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.72, toneMapped: false })
  );
  const vfGhost = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.6, 2.0)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.85, toneMapped: false })
  );
  vfGhost.position.set(0.14, -0.09, 0.02);
  vfGhost.rotation.z = -0.045;
  vfGroup.add(vfFrame, vfGhost);
  scene.add(vfGroup);

  // Curved vermilion shake-motion lines beside the tower
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i += 1) {
      const a = -0.6 + (i / 12) * 1.2;
      pts.push(new THREE.Vector3(0.65 + side * (0.72 + Math.cos(a) * 0.14), 1.05 + Math.sin(a) * 0.45, -0.15));
    }
    const arc = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.02, 6, false),
      mat(C.accent, { basic: true })
    );
    arc.userData.noOutline = true;
    scene.add(arc);
  }

  const base = camera.position.clone();
  const look = new THREE.Vector3(0, 0.72, 0);

  const update = (t: number) => {
    const tc = (t + 0.05) % 2.6;
    const hitAt = 0.55;
    let trauma = 0;
    if (tc >= hitAt) trauma = clamp(1.0 - (tc - hitAt) * 0.95);
    const power = trauma * trauma;

    const approach = clamp(tc / hitAt);
    const recoil = tc > hitAt ? clamp((tc - hitAt) / 0.4) * 0.75 : 0;
    const bx = -1.65 + easeOutCubic(approach) * 1.48 - recoil;
    ball.position.set(bx, 0.4, 0.12);
    ballShadow.position.set(bx, 0.01, 0.12);

    camera.position.set(
      base.x + 0.3 * power * (noise1(tc * 26, 1) - 0.5) * 2,
      base.y + 0.2 * power * (noise1(tc * 22, 2) - 0.5) * 2,
      base.z
    );
    camera.lookAt(look);
    camera.rotation.z += 0.04 * power * (noise1(tc * 18, 3) - 0.5) * 2;

    tower.rotation.z = -0.12 * power;
    tower.position.x = 0.65 + 0.12 * power;

    const flash = tc >= hitAt && tc < hitAt + 0.65 ? 1 - (tc - hitAt) / 0.65 : 0;
    shock1.visible = flash > 0;
    shock2.visible = flash > 0;
    shock1.scale.setScalar(0.5 + (1 - flash) * 1.4);
    shock2.scale.setScalar(0.4 + (1 - flash) * 1.9);
    (shock1.material as THREE.MeshBasicMaterial).opacity = flash * 0.95;
    (shock2.material as THREE.MeshBasicMaterial).opacity = flash * 0.5;

    vfGhost.position.set(0.12 + power * 0.12, -0.07 - power * 0.06, 0.02);
    vfGhost.rotation.z = -0.035 - power * 0.05;
    const fillH = Math.max(0.05, trauma);
    meterFill.scale.y = fillH;
    meterFill.position.y = 0.03 + (fillH * 1.24) / 2;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 15 Squash and stretch — Playful 3D hopping blob/ball on round plinth*/
/* ------------------------------------------------------------------ */
function squashStretch(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.9, 0] });
  roundPlinth(scene, { r: 2.1, thickness: 0.26 });

  // Sleek minimalist vermilion ceramic orb with volume-preserving squash & stretch
  const jumper = new THREE.Group();
  const body = sphere(0.52, C.accent);
  body.position.y = 0.52;
  jumper.add(body);
  scene.add(jumper);

  // Clean translucent stretched motion-echo silhouette trailing vertically to show stretch vs squash in 1 frame
  const echo = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 24, 18),
    mat(C.accent, { basic: true, opacity: 0.2 })
  );
  echo.userData.noOutline = true;
  echo.scale.set(0.76, 1.48, 0.76);
  echo.position.set(0, 1.38, 0);
  scene.add(echo);

  // Crisp subtle vertical bounce guide line
  const guide = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0, 2.05, 0)]),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.22, toneMapped: false })
  );
  scene.add(guide);

  const sh = shadow(scene, 0, 0, 0.58, 1.15);
  const landRing = ring(0.78, C.accent, 0.9);
  landRing.position.y = 0.018;
  scene.add(landRing);

  const update = (t: number) => {
    const cycle = 1.65;
    // Offset so capture frame catches dramatic ground-impact squash while echo hovers stretched above
    const p = ((t + 1.12) % cycle) / cycle;
    const bounce = Math.sin(Math.PI * p);
    const height = 1.35 * bounce;

    const vy = Math.cos(Math.PI * p);
    const landing = Math.exp(-Math.pow(Math.min(p, 1 - p) / 0.16, 2));
    const sy = (1 + 0.52 * Math.abs(vy)) * (1 - 0.56 * landing);
    const sxz = 1 / Math.sqrt(sy);

    jumper.position.set(0, height, 0);
    jumper.scale.set(sxz, sy, sxz);

    // Trailing motion echo shows the opposite phase (stretched high when orb squashes low)
    const pEcho = (p + 0.28) % 1;
    const hEcho = 0.52 + 1.18 * Math.sin(Math.PI * pEcho);
    const vyEcho = Math.cos(Math.PI * pEcho);
    const syEcho = 1 + 0.48 * Math.abs(vyEcho);
    const sxzEcho = 1 / Math.sqrt(syEcho);
    echo.position.set(0, hEcho, 0);
    echo.scale.set(sxzEcho * 0.92, syEcho * 0.92, sxzEcho * 0.92);

    sh.scale.setScalar(sxz * (1 - height * 0.25));
    landRing.visible = landing > 0.08;
    landRing.scale.setScalar(0.82 + (1 - landing) * 0.72);
    (landRing.material as THREE.MeshBasicMaterial).opacity = landing * 0.88;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 16 Camera deadzone — 3/4 isometric world board + glowing camera box */
/* ------------------------------------------------------------------ */
function cameraDeadzone(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.4, 5.2, 6.2], look: [0, 0.2, 0] });
  slab(scene, { w: 5.5, d: 3.6, r: 0.36, color: C.surface });

  // Miniature 3D world landmarks (trees & cottages) so camera pan is obvious
  const treeCoords: [number, number][] = [
    [-2.1, -1.2], [-1.6, 1.1], [1.9, -1.1], [2.1, 1.0], [0.2, -1.3], [-0.4, 1.25]
  ];
  for (const [tx, tz] of treeCoords) {
    const tree = miniTree(0.65, 2, 10, C.white);
    tree.position.set(tx, 0, tz);
    scene.add(tree);
  }

  // Hero explorer pawn
  const hero = pawn({ bodyColor: C.accent, headColor: C.white, accent: true, scale: 0.75 });
  scene.add(hero);
  const heroSh = shadow(scene, 0, 0, 0.22, 1.0);

  // Outer camera viewport frame (crisp ink corners)
  const camFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(3.2, 0.04, 2.1)),
    new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.75, toneMapped: false })
  );
  camFrame.position.y = 0.04;
  scene.add(camFrame);

  // Inner deadzone box (bold vermilion outline + subtle tint)
  const dzFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.92),
    mat(C.accent, { basic: true, opacity: 0.14 })
  );
  dzFill.rotation.x = -Math.PI / 2;
  dzFill.position.y = 0.025;
  dzFill.userData.noOutline = true;
  scene.add(dzFill);

  const dzEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.35, 0.04, 0.92)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.95, toneMapped: false })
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
/* 17 Input buffering — Properly framed 3D jump pad + glowing timer bar*/
/* ------------------------------------------------------------------ */
function inputBuffering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.0, 7.6], look: [0, 0.95, 0] });
  slab(scene, { w: 5.0, d: 2.8, r: 0.36 });

  // Raised springboard landing pad in center
  const pad = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.24, 1.5, 3, 0.06), mat(C.stone));
  pad.position.set(0.35, 0.12, 0);
  scene.add(pad);

  const hero = pawn({ bodyColor: C.white, accent: false, scale: 0.95 });
  scene.add(hero);
  const heroSh = shadow(scene, 0.35, 0, 0.26, 1.0);

  // Expanding vermilion "early press!" pulse ring around hero in mid-air
  const pressRing = ring(0.42, C.accent, 0.92);
  scene.add(pressRing);

  // Tactile 3D button + countdown buffer gauge on the left
  const btnBase = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.16, 0.85, 2, 0.05), mat(C.ink));
  btnBase.position.set(-1.55, 0.08, 0.2);
  scene.add(btnBase);
  const btnCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 20), mat(C.accent));
  btnCap.position.set(-1.55, 0.22, 0.2);
  scene.add(btnCap);

  // Upright 3D buffer countdown bar behind the button
  const barBack = new THREE.Mesh(new RoundedBoxGeometry(0.2, 1.35, 0.2, 2, 0.04), mat(C.surfaceDeep));
  barBack.position.set(-1.55, 0.72, -0.65);
  scene.add(barBack);
  const barFill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.28, 0.22), mat(C.accent, { basic: true }));
  barFill.position.set(-1.55, 0.08, -0.65);
  barFill.userData.noOutline = true;
  scene.add(barFill);

  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.55, 0.25, 0.2),
    new THREE.Vector3(-0.75, 0.65, 0.15),
    new THREE.Vector3(0.05, 0.92, 0)
  ]);
  const wireTube = new THREE.Mesh(
    new THREE.TubeGeometry(wireCurve, 24, 0.022, 6, false),
    mat(C.accent, { basic: true })
  );
  wireTube.userData.noOutline = true;
  scene.add(wireTube);

  const update = (t: number) => {
    const cycle = 2.8;
    // Aligned so capture frame catches the early press right before landing with active glowing buffer gauge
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
/* 18 Acceleration and friction — 3D tracks: instant snap vs smooth car*/
/* ------------------------------------------------------------------ */
function acceleration(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.6, 7.6], look: [0, 0.52, 0] });
  slab(scene, { w: 5.4, d: 3.1, r: 0.36 });

  // Single wide curved road strip + back velocity-curve arch so this reads completely differently from Delta time!
  const road = new THREE.Mesh(new RoundedBoxGeometry(4.75, 0.05, 1.35, 2, 0.02), mat(C.surfaceDeep, { basic: true }));
  road.position.set(0, 0.025, 0.35);
  road.userData.noOutline = true;
  scene.add(road);

  // Bell-shaped speed-profile arch behind the track showing ramp-up (acceleration) -> peak -> bleed-off (friction)
  const archPts = Array.from({ length: 32 }, (_, i) => {
    const s = i / 31;
    const x = -2.05 + s * 4.1;
    const y = 0.06 + Math.sin(s * Math.PI) * 1.15;
    return new THREE.Vector3(x, y, -0.68);
  });
  const archTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 32, 0.032, 8, false),
    mat(C.accent, { basic: true })
  );
  archTube.userData.noOutline = true;
  scene.add(archTube);

  // Twin dark braking skid marks on the right half (friction bleeding off speed)
  for (const zOff of [-0.16, 0.16]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.02, 0.065), mat(C.ink, { basic: true, opacity: 0.65 }));
    skid.position.set(1.15, 0.055, 0.35 + zOff);
    skid.userData.noOutline = true;
    scene.add(skid);
  }

  const smoothCar = miniCar(C.accent, 1.18);
  scene.add(smoothCar);
  const shCar = shadow(scene, 0, 0.35, 0.46, 1.0);

  const skidPips = Array.from({ length: 10 }, () => {
    const pip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.36), mat(C.accent, { basic: true, own: true }));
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
    smoothCar.position.set(x, 0.05, 0.35);
    smoothCar.rotation.z = clamp(-vel * 0.04, -0.18, 0.18);
    shCar.position.set(x, 0.055, 0.35);

    skidPips.forEach((pip, i) => {
      const px = smoothPos(Math.max(0, tc - i * 0.065));
      pip.position.set(px - 0.2, 0.07, 0.35);
      const opacity = 0.78 * (1 - i / 10);
      (pip.material as THREE.MeshBasicMaterial).opacity = opacity;
      (pip.material as THREE.MeshBasicMaterial).transparent = true;
      pip.scale.setScalar(1.1 - i * 0.09);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 19 Hit stop — 3D dueling pawns clashing swords with vermilion burst */
/* ------------------------------------------------------------------ */
function hitStop(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.1, 3.0, 7.6], look: [0, 0.78, 0] });
  roundPlinth(scene, { r: 2.25, thickness: 0.26 });

  const attacker = pawn({ bodyColor: C.white, accent: false, scale: 1.0, facing: 0 });
  attacker.position.set(-1.05, 0, 0);
  scene.add(attacker);
  shadow(scene, -1.05, 0, 0.34, 1.0);

  const defender = pawn({ bodyColor: C.stone, accent: false, scale: 1.0, facing: Math.PI });
  defender.position.set(0.95, 0, 0);
  scene.add(defender);
  const defShadow = shadow(scene, 0.95, 0, 0.34, 1.0);

  // Two miniature swords clashing at the center
  const makeSword = (dir: number) => {
    const pivot = new THREE.Group();
    const blade = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.08, 0.05, 2, 0.02), mat(C.ink));
    blade.position.x = dir * 0.54;
    pivot.add(blade);
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.26, 0.1, 2, 0.02), mat(C.accent));
    guard.position.x = dir * 0.06;
    pivot.add(guard);
    return pivot;
  };
  const swordA = makeSword(1);
  swordA.position.set(-0.82, 0.55, 0.14);
  scene.add(swordA);

  const swordB = makeSword(-1);
  swordB.position.set(0.72, 0.55, 0.14);
  scene.add(swordB);

  // Dramatic vermilion impact starburst spikes + flying sparks
  const burstGroup = new THREE.Group();
  burstGroup.position.set(-0.05, 0.92, 0.18);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.55, 4), mat(C.accent, { basic: true }));
    spike.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
    spike.rotation.z = a - Math.PI / 2;
    spike.userData.noOutline = true;
    burstGroup.add(spike);
  }
  scene.add(burstGroup);

  // Crisp floating pause symbol (||) above the impact clash during freeze frames
  const pauseGroup = new THREE.Group();
  pauseGroup.position.set(-0.05, 1.82, 0.18);
  for (const px of [-0.14, 0.14]) {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.44, 0.09, 2, 0.03), mat(C.ink));
    bar.position.x = px;
    pauseGroup.add(bar);
  }
  scene.add(pauseGroup);

  const sparks = Array.from({ length: 14 }, () => {
    const s = sphere(0.045, C.accent);
    scene.add(s);
    return s;
  });

  const update = (t: number) => {
    const cycle = 2.8;
    // Aligned so capture frame lands dead-center in the hit-stop freeze window!
    const tc = (t + 0.35) % cycle;
    const contact = 0.7;
    const freeze = 0.48;

    let swing = 0;
    if (tc < contact) swing = easeOutCubic(tc / contact);
    else if (tc < contact + freeze) swing = 1.0;
    else swing = 1.0 - clamp((tc - contact - freeze) / 0.55) * 0.35;

    swordA.rotation.z = -0.45 + swing * 0.92;
    swordB.rotation.z = 0.45 - swing * 0.92;

    const frozen = tc >= contact && tc < contact + freeze;
    pauseGroup.visible = frozen;
    pauseGroup.scale.setScalar(frozen ? 1 + Math.sin(t * 24) * 0.04 : 0.01);
    const recoil = tc > contact + freeze ? easeOutBack(clamp((tc - contact - freeze) / 0.45)) * 0.38 : 0;

    attacker.position.x = -1.05 + swing * 0.22 - recoil * 0.3;
    defender.position.x = 0.95 - swing * 0.15 + recoil;
    defShadow.position.x = defender.position.x;

    attacker.rotation.z = frozen ? 0.08 : 0;
    defender.rotation.z = frozen ? -0.14 : 0;

    burstGroup.visible = tc >= contact && tc < contact + freeze + 0.22;
    const burstScale = frozen ? 1.05 + Math.sin(t * 28) * 0.08 : clamp(1 - (tc - contact - freeze) / 0.22);
    burstGroup.scale.setScalar(Math.max(0.01, burstScale));

    const since = tc > contact ? tc - contact : 0;
    sparks.forEach((spark, i) => {
      const a = (i / sparks.length) * Math.PI * 2 + 0.3;
      const spd = 1.3 + hash(i * 5.3) * 1.1;
      spark.position.set(
        -0.05 + Math.cos(a) * spd * since,
        0.92 + Math.sin(a) * spd * since - 2.6 * since * since,
        0.18 + (hash(i * 7.1) - 0.5) * 0.6
      );
      spark.visible = tc > contact && spark.position.y > 0.04;
      spark.scale.setScalar(clamp(1 - since * 1.1, 0.2, 1));
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 20 Invincibility frames — 3D hero knocked back with shield & hearts */
/* ------------------------------------------------------------------ */
function invincibility(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.1, 7.6], look: [0, 0.75, 0] });
  slab(scene, { w: 5.2, d: 3.0, r: 0.36 });

  const hero = pawn({ bodyColor: C.white, accent: false, scale: 1.0 });
  scene.add(hero);
  const heroSh = shadow(scene, -0.7, 0, 0.32, 1.0);

  // Translucent glowing vermilion invincibility force-field dome + ring
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 22, 16),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false })
  );
  shieldDome.userData.noOutline = true;
  scene.add(shieldDome);

  const shieldRing = ring(0.72, C.accent, 0.9);
  scene.add(shieldRing);

  // Spiky ink hazard cannonball rolling in from the right
  const hazard = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), mat(C.ink));
  scene.add(hazard);
  const hazardSh = shadow(scene, 1.6, 0, 0.24, 1.0);

  // Second follow-up projectile passing harmlessly through the invincible hero!
  const hazard2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), mat(C.secondary));
  scene.add(hazard2);

  // 3 floating 3D heart/health pips above the hero's side
  const hearts = [0, 1, 2].map((i) => {
    const pip = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.18, 0.14, 2, 0.04), mat(C.accent, { own: true }));
    pip.position.set(-1.85 + i * 0.38, 1.68, -0.45);
    scene.add(pip);
    return pip;
  });

  const update = (t: number) => {
    const cycle = 2.6;
    const tc = (t + 0.35) % cycle;
    const hitAt = 0.55;

    // Continuous stream of two spiky hazards approaching & passing through during i-frames
    const hx1 = 2.1 - ((tc * 1.95) % 4.3);
    hazard.position.set(hx1, 0.46, 0);
    hazard.rotation.z = tc * 5;
    hazard.visible = true;
    hazardSh.position.set(hx1, 0.01, 0);
    hazardSh.visible = true;

    const hx2 = 2.1 - (((tc + 1.15) * 1.95) % 4.3);
    hazard2.position.set(hx2, 0.52, 0.12);
    hazard2.rotation.z = tc * 6;
    hazard2.visible = true;

    const damaged = tc >= hitAt;
    const since = tc - hitAt;
    const invincible = damaged && since < 1.85;
    const knock = damaged ? easeOutCubic(clamp(since / 0.22)) * 0.45 : 0;

    const px = -0.65 - knock;
    hero.position.set(px, 0, 0);
    hero.rotation.z = damaged && since < 0.28 ? 0.24 : 0;
    // Crisp i-frame pulse: hero stays clearly visible inside shield while shimmering
    hero.visible = true;
    const blinkOn = !invincible || Math.floor(since * 8) % 2 === 0;
    hero.scale.setScalar(blinkOn ? 1.0 : 0.93);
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
      (h.material as THREE.MeshBasicMaterial).color.setHex(lost ? C.surfaceDeep : C.accent);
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
