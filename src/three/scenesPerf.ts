import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  OUTLINE_INK,
  axo,
  createDemo,
  hash,
  lerp,
  lineMat,
  mat,
  miniCamera,
  miniTree,
  pawn,
  ring,
  roundPlinth,
  shadow,
  slab,
  sphere,
  wireBox
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const dir = b.clone().sub(a);
  const len = Math.max(0.0001, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat(color, { basic: true }));
  mesh.userData.noOutline = true;
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  return mesh;
}

/* ------------------------------------------------------------------ */
/* 30 Frame budget                                                     */
/* ------------------------------------------------------------------ */
function frameBudget(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.5, 3.4, 7.6], look: [0.05, 0.52, 0] });
  slab(scene, { w: 5.4, d: 3.2, r: 0.42 });

  // 4 grooved 3D frame lanes on the plinth
  const rows = 4;
  const startX = -2.15;
  const gateX = 1.25;
  const laneZ = [-0.9, -0.3, 0.3, 0.9];

  laneZ.forEach((z) => {
    const track = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.04, 0.42, 2, 0.02), mat(C.stone));
    track.position.set(0.05, 0.02, z);
    scene.add(track);
  });

  // Tall vermilion 16.67ms deadline gate archway cutting across all lanes
  const gatePostA = new THREE.Mesh(new RoundedBoxGeometry(0.1, 1.05, 0.1, 2, 0.02), mat(C.accent));
  gatePostA.position.set(gateX, 0.525, -1.25);
  const gatePostB = new THREE.Mesh(new RoundedBoxGeometry(0.1, 1.05, 0.1, 2, 0.02), mat(C.accent));
  gatePostB.position.set(gateX, 0.525, 1.25);
  const gateBeam = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.12, 2.65, 2, 0.03), mat(C.accent));
  gateBeam.position.set(gateX, 1.04, 0);
  const gateCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.98),
    mat(C.accent, { basic: true, opacity: 0.14, side: THREE.DoubleSide })
  );
  gateCurtain.rotation.y = Math.PI / 2;
  gateCurtain.position.set(gateX, 0.52, 0);
  gateCurtain.userData.noOutline = true;
  scene.add(gatePostA, gatePostB, gateBeam, gateCurtain);

  // Stacked 3D task blocks per frame (Physics = ink, AI = stone, Render = white, Overflow = vermilion)
  const segColors = [C.ink, C.stone, C.white];
  const lanes = laneZ.map((z, idx) => {
    const g = new THREE.Group();
    g.position.set(startX, 0.04, z);
    scene.add(g);
    const segs = segColors.map((col) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(1, 0.28, 0.34, 2, 0.04), mat(col));
      m.position.y = 0.14;
      g.add(m);
      return m;
    });
    const spikeCap = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.32, 0.36, 2, 0.04), mat(C.accent));
    spikeCap.position.y = 0.16;
    g.add(spikeCap);
    return { g, segs, spikeCap, isSpikeRow: idx === 2 };
  });

  const baseWidths = [
    [0.95, 0.85, 0.9],
    [1.05, 0.95, 1.15],
    [1.15, 1.1, 1.15],
    [0.9, 0.8, 1.05]
  ];

  const update = (t: number) => {
    const spikeIdx = (Math.floor(t * 0.7) + 2) % rows;
    lanes.forEach((lane, i) => {
      const isSpike = i === spikeIdx;
      const pulse = Math.sin(t * 2.2 + i * 1.3) * 0.08;
      let xOff = 0;
      lane.segs.forEach((mesh, s) => {
        const w = baseWidths[i][s] + pulse + (isSpike && s === 2 ? 0.12 : 0);
        mesh.scale.x = w;
        mesh.position.x = xOff + w / 2;
        xOff += w + 0.03;
      });
      if (isSpike) {
        lane.spikeCap.visible = true;
        lane.spikeCap.position.x = xOff + 0.28;
        lane.spikeCap.position.y = 0.18 + Math.abs(Math.sin(t * 5)) * 0.05;
      } else {
        lane.spikeCap.visible = false;
      }
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 31 Draw calls (16 separate calls vs 1 unified instanced batch!)     */
/* ------------------------------------------------------------------ */
function drawCalls(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [2.0, 3.6, 7.2], look: [0, 0.45, 0] });
  slab(scene, { w: 5.5, d: 3.2, r: 0.42 });

  const n = 4;
  const sp = 0.46;
  const makeGrid = (centerX: number, color: number) => {
    const list: THREE.Mesh[] = [];
    for (let x = 0; x < n; x += 1) {
      for (let z = 0; z < n; z += 1) {
        const cube = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.28, 0.28, 2, 0.04), mat(color, { own: true }));
        cube.position.set(centerX + (x - (n - 1) / 2) * sp, 0.15, (z - (n - 1) / 2) * sp);
        scene.add(cube);
        list.push(cube);
      }
    }
    return list;
  };

  // Left: 16 individual draw calls (one highlighted at a time with a dispatch ray)
  const leftCubes = makeGrid(-1.38, C.white);
  const cpuOrigin = new THREE.Vector3(-1.38, 1.38, -0.75);
  const cpuHub = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.24, 0.32, 2, 0.04), mat(C.ink));
  cpuHub.position.copy(cpuOrigin);
  scene.add(cpuHub);

  const singleRay = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), mat(C.accent, { basic: true }));
  singleRay.userData.noOutline = true;
  scene.add(singleRay);

  // Right: 1 batched draw call (all 16 cubes framed inside a vermilion batch box, lifting together!)
  const rightCubes = makeGrid(1.38, C.white);
  const batchFrame = wireBox(1.88, 0.48, 1.88, C.accent, 0.95);
  batchFrame.position.set(1.38, 0.26, 0);
  scene.add(batchFrame);

  const batchPad = new THREE.Mesh(
    new THREE.PlaneGeometry(1.86, 1.86),
    mat(C.accent, { basic: true, opacity: 0.12 })
  );
  batchPad.rotation.x = -Math.PI / 2;
  batchPad.position.set(1.38, 0.008, 0);
  batchPad.userData.noOutline = true;
  scene.add(batchPad);

  const gpuHub = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.24, 0.32, 2, 0.04), mat(C.accent));
  gpuHub.position.set(1.38, 1.38, -0.75);
  scene.add(gpuHub);
  scene.add(beam(new THREE.Vector3(1.38, 1.26, -0.75), new THREE.Vector3(1.38, 0.5, 0), 0.024, C.accent));

  // Center divider
  const div = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 2.3), mat(C.stone, { basic: true }));
  div.position.set(0, 0.02, 0);
  scene.add(div);

  const update = (t: number) => {
    const activeIdx = Math.floor(t * 5) % leftCubes.length;
    leftCubes.forEach((c, i) => {
      const act = i === activeIdx;
      c.position.y = act ? 0.32 : 0.15;
      (c.material as THREE.MeshToonMaterial).color.setHex(act ? C.accentSoft : C.white);
    });
    const target = leftCubes[activeIdx].position;
    const d = target.clone().sub(cpuOrigin);
    singleRay.position.copy(cpuOrigin).addScaledVector(d, 0.5);
    singleRay.scale.y = d.length();
    singleRay.quaternion.setFromUnitVectors(UP, d.normalize());

    // Right: entire batch lifts cleanly together in unison!
    const lift = Math.max(0, Math.sin(t * 2.8)) * 0.14;
    rightCubes.forEach((c) => {
      c.position.y = 0.15 + lift;
    });
    batchFrame.position.y = 0.26 + lift;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 32 Spatial partitioning (3D raised isometric grid table!)           */
/* ------------------------------------------------------------------ */
function spatialPartitioning(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.8, 3.8, 7.2], look: [0, 0.35, 0] });
  slab(scene, { w: 5.4, d: 3.4, r: 0.42 });

  const cols = 4;
  const rows = 3;
  const cellW = 1.1;
  const cellD = 0.92;
  const originX = (-(cols - 1) * cellW) / 2;
  const originZ = (-(rows - 1) * cellD) / 2;

  const tiles: { mesh: THREE.Mesh; mat: THREE.MeshToonMaterial; wire: THREE.LineSegments; cx: number; cz: number }[] = [];
  for (let z = 0; z < rows; z += 1) {
    for (let x = 0; x < cols; x += 1) {
      const m = mat(C.white, { own: true }) as THREE.MeshToonMaterial;
      const tile = new THREE.Mesh(new RoundedBoxGeometry(cellW - 0.08, 0.1, cellD - 0.08, 2, 0.03), m);
      const px = originX + x * cellW;
      const pz = originZ + z * cellD;
      tile.position.set(px, 0.05, pz);
      scene.add(tile);
      const wire = wireBox(cellW - 0.05, 0.12, cellD - 0.05, C.accent, 0.95);
      wire.position.set(px, 0.08, pz);
      wire.visible = false;
      scene.add(wire);
      tiles.push({ mesh: tile, mat: m, wire, cx: x, cz: z });
    }
  }

  // 8 miniature pawns patrolling within well-bounded cells (never outside!)
  const agents = [
    { cellX: 0, cellZ: 0, accent: false },
    { cellX: 1, cellZ: 1, accent: true },
    { cellX: 1, cellZ: 1, accent: true },
    { cellX: 2, cellZ: 1, accent: false },
    { cellX: 2, cellZ: 0, accent: false },
    { cellX: 3, cellZ: 2, accent: false },
    { cellX: 0, cellZ: 2, accent: false },
    { cellX: 3, cellZ: 0, accent: false }
  ].map((a, idx) => {
    const p = pawn({ accent: a.accent, scale: 0.62 });
    scene.add(p);
    return { mesh: p, ...a, phase: idx * 1.4 };
  });

  // Bold vermilion collision-check link connecting the pair in the active cell!
  const pairBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), mat(C.accent, { basic: true }));
  pairBeam.userData.noOutline = true;
  scene.add(pairBeam);

  const update = (t: number) => {
    const positions: THREE.Vector3[] = [];
    const activeCells = new Set<number>();

    agents.forEach((ag, idx) => {
      const bx = originX + ag.cellX * cellW;
      const bz = originZ + ag.cellZ * cellD;
      const offX = idx === 1 ? -0.22 : idx === 2 ? 0.22 : Math.sin(t * 0.9 + ag.phase) * 0.22;
      const offZ = idx === 1 ? -0.14 : idx === 2 ? 0.14 : Math.cos(t * 0.8 + ag.phase) * 0.18;
      const x = bx + offX + (idx === 1 || idx === 2 ? Math.sin(t * 1.6 + idx) * 0.06 : 0);
      const z = bz + offZ + (idx === 1 || idx === 2 ? Math.cos(t * 1.4 + idx) * 0.06 : 0);
      ag.mesh.position.set(x, 0.1, z);
      positions.push(new THREE.Vector3(x, 0.34, z));
    });

    // Active cell with pair (agents 1 & 2)
    activeCells.add(1 * cols + 1);
    const pA = positions[1];
    const pB = positions[2];
    const d = pB.clone().sub(pA);
    pairBeam.position.copy(pA).addScaledVector(d, 0.5);
    pairBeam.scale.y = Math.max(0.05, d.length());
    pairBeam.quaternion.setFromUnitVectors(UP, d.normalize());

    tiles.forEach((tile, idx) => {
      const act = activeCells.has(idx);
      tile.mesh.position.y = act ? 0.11 : 0.05;
      tile.mat.color.setHex(act ? C.accentSoft : C.white);
      tile.wire.visible = act;
      tile.wire.position.y = act ? 0.13 : 0.05;
    });
    agents[1].mesh.position.y = 0.16;
    agents[2].mesh.position.y = 0.16;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 33 Overdraw (Camera looking through stacked translucent red panes!) */
/* ------------------------------------------------------------------ */
function overdraw(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [2.2, 3.0, 7.2], look: [0, 0.78, 0] });
  slab(scene, { w: 5.3, d: 3.1, r: 0.42 });

  // Miniature camera at front-left shooting a ray through 5 overlapping translucent panes
  const cam = miniCamera(0.8);
  cam.position.set(-2.05, 0.72, 0.48);
  cam.rotation.y = 0.24;
  scene.add(cam);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 0.72, 10), mat(C.stone));
  stand.position.set(-2.05, 0.36, 0.48);
  scene.add(stand);

  // 5 angled translucent vermilion panes standing on tiny stone feet — stacking into a hot crimson center!
  const panes: THREE.Group[] = [];
  for (let i = 0; i < 5; i += 1) {
    const g = new THREE.Group();
    const x = -0.75 + i * 0.56;
    const z = 0.15 - i * 0.14;
    g.position.set(x, 0.88, z);
    g.rotation.y = 0.24;

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.35),
      mat(C.accent, { basic: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    glass.userData.noOutline = true;
    g.add(glass);

    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.45, 1.35)),
      lineMat(i === 4 ? C.accent : OUTLINE_INK, 0.85)
    );
    g.add(frame);

    const foot = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.08, 0.14, 2, 0.02), mat(C.stone));
    foot.position.set(0, -0.72, 0);
    g.add(foot);

    scene.add(g);
    panes.push(g);
  }

  // Piercing camera sightline ray + 5 glowing red hit-dots showing pixel shaded 5 times!
  const rayStart = new THREE.Vector3(-1.75, 0.88, 0.4);
  const rayEnd = new THREE.Vector3(1.85, 0.88, -0.52);
  scene.add(beam(rayStart, rayEnd, 0.018, C.ink));

  const hitDots = panes.map((_, i) => {
    const dot = sphere(0.055 + i * 0.008, C.accent);
    const frac = 0.28 + (i / 4) * 0.62;
    dot.position.copy(rayStart).lerp(rayEnd, frac);
    scene.add(dot);
    return dot;
  });

  const update = (t: number) => {
    panes.forEach((p, i) => {
      p.position.y = 0.88 + Math.sin(t * 1.4 + i * 0.6) * 0.04;
    });
    hitDots.forEach((d, i) => {
      d.scale.setScalar(1 + Math.sin(t * 4.5 - i * 0.7) * 0.16);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 34 Time slicing (5 3D pawn squads with sweeping vermilion gantry!)  */
/* ------------------------------------------------------------------ */
function timeSlicing(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.6, 3.6, 7.4], look: [0, 0.52, 0] });
  slab(scene, { w: 5.4, d: 3.3, r: 0.42 });

  const buckets = 5;
  const perBucket = 3;
  const bucketX = (b: number) => -1.8 + b * 0.9;

  // 5 stone lanes with 3 miniature pawns per lane
  const squads: THREE.Group[][] = [];
  for (let b = 0; b < buckets; b += 1) {
    const lane = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.05, 2.55, 2, 0.02), mat(C.stone));
    lane.position.set(bucketX(b), 0.025, 0);
    scene.add(lane);

    const squad: THREE.Group[] = [];
    for (let i = 0; i < perBucket; i += 1) {
      const unit = pawn({ accent: false, scale: 0.62 });
      unit.position.set(bucketX(b), 0.05, -0.82 + i * 0.82);
      scene.add(unit);
      squad.push(unit);
    }
    squads.push(squad);
  }

  // Sweeping 3D vermilion overhead gantry scanner illuminating 1 bucket per frame!
  const gantry = new THREE.Group();
  const scanCage = wireBox(0.76, 0.96, 2.62, C.accent, 0.95);
  scanCage.position.set(0, 0.54, 0);
  const scanBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.92, 2.58),
    mat(C.accent, { basic: true, opacity: 0.14 })
  );
  scanBeam.position.set(0, 0.52, 0);
  scanBeam.userData.noOutline = true;
  const glowPad = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 2.6),
    mat(C.accent, { basic: true, opacity: 0.28 })
  );
  glowPad.rotation.x = -Math.PI / 2;
  glowPad.position.set(0, 0.06, 0);
  glowPad.userData.noOutline = true;
  gantry.add(scanCage, scanBeam, glowPad);
  scene.add(gantry);

  const update = (t: number) => {
    const active = Math.floor(t * 1.8) % buckets;
    gantry.position.x = bucketX(active);
    squads.forEach((sq, b) => {
      const isAct = b === active;
      sq.forEach((unit, idx) => {
        unit.position.y = isAct ? 0.08 + Math.abs(Math.sin(t * 6 + idx)) * 0.14 : 0.05;
        unit.scale.setScalar(isAct ? 1.08 : 0.92);
      });
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 35 Texture atlas (3D upright sticker sheet mapping onto 3D crates!) */
/* ------------------------------------------------------------------ */
function drawAtlasGlyph(ctx: CanvasRenderingContext2D, kind: number, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (kind === 0) ctx.arc(cx, cy, r, 0, Math.PI * 2);
  else if (kind === 1) ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7);
  else if (kind === 2) {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy + r * 0.85);
    ctx.lineTo(cx - r, cy + r * 0.85);
    ctx.closePath();
  } else if (kind === 3) {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
  } else if (kind === 4) {
    ctx.rect(cx - r, cy - r * 0.32, r * 2, r * 0.64);
    ctx.rect(cx - r * 0.32, cy - r, r * 0.64, r * 2);
  } else {
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      const inn = a + Math.PI / 5;
      ctx.lineTo(cx + Math.cos(inn) * r * 0.42, cy + Math.sin(inn) * r * 0.42);
    }
    ctx.closePath();
  }
  ctx.fill();
}

function makeAtlasBoardTex() {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 384, 256);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const idx = row * 3 + col;
      ctx.strokeStyle = "#cfcfd6";
      ctx.lineWidth = 4;
      ctx.strokeRect(col * 128 + 3, row * 128 + 3, 122, 122);
      drawAtlasGlyph(ctx, idx, col * 128 + 64, row * 128 + 64, 38, idx % 2 === 0 ? "#c83214" : "#332b29");
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSingleTileTex(kind: number) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#332b29";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);
  drawAtlasGlyph(ctx, kind, 64, 64, 38, kind % 2 === 0 ? "#c83214" : "#332b29");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function textureAtlas(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.1, 7.6], look: [0, 0.85, 0] });
  slab(scene, { w: 5.4, d: 3.2, r: 0.42 });

  const atlasTex = makeAtlasBoardTex();
  const tileTexs = [0, 2, 5].map((k) => makeSingleTileTex(k));

  // Left: 3D upright Texture Atlas easel holding 1 unified 3x2 sheet
  const easel = new THREE.Group();
  easel.position.set(-1.12, 1.02, -0.15);
  easel.rotation.y = 0.28;
  scene.add(easel);

  const bW = 2.04;
  const bH = 1.38;
  const board = new THREE.Mesh(new RoundedBoxGeometry(bW + 0.16, bH + 0.16, 0.12, 2, 0.04), mat(C.ink));
  easel.add(board);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(bW, bH), new THREE.MeshBasicMaterial({ map: atlasTex, toneMapped: false }));
  face.position.z = 0.066;
  face.userData.noOutline = true;
  easel.add(face);

  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.34, 8), mat(C.stone));
  leg.position.set(0, -bH / 2 - 0.17, 0);
  easel.add(leg);

  // Glowing vermilion UV-slice selector box moving across the 3x2 sheet
  const uvBox = wireBox(bW / 3 + 0.03, bH / 2 + 0.03, 0.06, C.accent, 1);
  uvBox.position.z = 0.075;
  easel.add(uvBox);

  // Right: 3 charming 3D toy crates textured from the single atlas!
  const crateSpecs = [
    { x: 1.05, y: 0.32, z: -0.58, tex: tileTexs[0], col: 0, row: 0 },
    { x: 1.58, y: 0.32, z: 0.25, tex: tileTexs[1], col: 2, row: 0 },
    { x: 0.72, y: 0.32, z: 0.65, tex: tileTexs[2], col: 2, row: 1 }
  ];
  const crates = crateSpecs.map((cs) => {
    const faceMat = new THREE.MeshBasicMaterial({ map: cs.tex, toneMapped: false });
    const sideMat = mat(C.white);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), [
      faceMat, sideMat, faceMat, sideMat, faceMat, sideMat
    ]);
    mesh.position.set(cs.x, cs.y, cs.z);
    mesh.rotation.y = -0.25;
    scene.add(mesh);
    shadow(scene, cs.x, cs.z, 0.42, 0.85);
    return mesh;
  });

  // Projection ray from active UV tile on the atlas to its matching 3D crate
  const uvRay = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), mat(C.accent, { basic: true }));
  uvRay.userData.noOutline = true;
  scene.add(uvRay);

  const update = (t: number) => {
    const active = Math.floor(t * 1.4) % crateSpecs.length;
    const cs = crateSpecs[active];
    const lx = -bW / 2 + (cs.col + 0.5) * (bW / 3);
    const ly = bH / 2 - (cs.row + 0.5) * (bH / 2);
    uvBox.position.set(lx, ly, 0.075);

    crates.forEach((c, i) => {
      c.position.y = i === active ? 0.42 + Math.sin(t * 4) * 0.04 : 0.31;
    });

    const from = new THREE.Vector3(lx, ly, 0.08).applyMatrix4(easel.matrixWorld);
    const to = crates[active].position.clone().add(new THREE.Vector3(0, 0.15, 0));
    const d = to.clone().sub(from);
    uvRay.position.copy(from).addScaledVector(d, 0.5);
    uvRay.scale.y = Math.max(0.05, d.length());
    uvRay.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  const demo = createDemo(scene, camera, update);
  return {
    ...demo,
    dispose() {
      atlasTex.dispose();
      tileTexs.forEach((tx) => tx.dispose());
      demo.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 36 Chunk streaming (3D modular terrain islands rising around hero!) */
/* ------------------------------------------------------------------ */
function chunkStreaming(): Demo {
  const { scene, camera } = axo({ w: 6.6, h: 4.1, pos: [2.2, 3.8, 7.2], look: [0, 0.42, 0] });
  slab(scene, { w: 5.5, d: 3.5, r: 0.44 });

  const cols = 5;
  const rows = 4;
  const cell = 0.78;
  const originX = (-(cols - 1) * cell) / 2;
  const originZ = (-(rows - 1) * cell) / 2;

  const chunks: {
    group: THREE.Group;
    tileMat: THREE.MeshToonMaterial;
    prop: THREE.Object3D | null;
    wire: THREE.LineSegments;
    bx: number;
    bz: number;
  }[] = [];

  for (let x = 0; x < cols; x += 1) {
    for (let z = 0; z < rows; z += 1) {
      const bx = originX + x * cell;
      const bz = originZ + z * cell;
      const g = new THREE.Group();
      g.position.set(bx, 0, bz);

      const tileMat = mat(C.white, { own: true }) as THREE.MeshToonMaterial;
      const tile = new THREE.Mesh(new RoundedBoxGeometry(cell * 0.9, 0.22, cell * 0.9, 2, 0.04), tileMat);
      tile.position.y = 0.11;
      g.add(tile);

      // Add cute miniature trees or tiny stone houses on alternating terrain tiles!
      let prop: THREE.Object3D | null = null;
      const r = hash(x * 13.7 + z * 29.1);
      if (r > 0.48) {
        prop = miniTree(0.55, 2, 8, C.white);
        prop.position.set((r - 0.7) * 0.2, 0.22, 0);
        g.add(prop);
      } else if (r < 0.25) {
        prop = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.24, 0.24, 2, 0.03), mat(C.stone));
        prop.position.set(0, 0.34, 0);
        g.add(prop);
      }
      scene.add(g);

      const wire = wireBox(cell * 0.88, 0.06, cell * 0.88, C.secondary, 0.35);
      wire.position.set(bx, 0.04, bz);
      scene.add(wire);

      chunks.push({ group: g, tileMat, prop, wire, bx, bz });
    }
  }

  // Cute vermilion explorer pawn + active streaming radius ring
  const hero = pawn({ accent: true, scale: 0.78 });
  scene.add(hero);

  const loadRing = ring(1.32, C.accent, 0.92);
  loadRing.position.y = 0.25;
  scene.add(loadRing);

  const update = (t: number) => {
    const px = Math.sin(t * 0.55) * 1.15;
    const pz = Math.cos(t * 0.42) * 0.55;
    hero.position.set(px, 0.24, pz);
    loadRing.position.set(px, 0.25, pz);

    for (const ch of chunks) {
      const dist = Math.hypot(ch.bx - px, ch.bz - pz);
      const loaded = dist < 1.35;
      const targetY = loaded ? 0.02 : -0.22;
      ch.group.position.y = targetY;
      ch.group.visible = loaded;
      ch.wire.visible = !loaded;
      ch.tileMat.color.setHex(dist < 0.75 ? C.white : C.stone);
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 37 GPGPU ping-pong (Twin tilted 3D GPU buffer slabs trading waves!) */
/* ------------------------------------------------------------------ */
function gpgpuPingPong(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.2, 3.2, 7.6], look: [0, 0.72, 0] });
  slab(scene, { w: 5.5, d: 3.1, r: 0.42 });

  const makeBufferSlab = (x: number, tiltY: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.58, 0);
    g.rotation.set(0.26, tiltY, 0);
    scene.add(g);

    const chassis = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.16, 1.35, 2, 0.04), mat(C.ink));
    g.add(chassis);

    const activeRing = wireBox(1.88, 0.24, 1.48, C.accent, 1);
    g.add(activeRing);

    const cells: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const cell = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.08, 0.3),
          mat(C.white, { own: true })
        );
        cell.position.set(-0.57 + c * 0.38, 0.11, -0.38 + r * 0.38);
        g.add(cell);
        cells.push(cell);
      }
    }
    shadow(scene, x, 0, 0.92, 0.85);
    return { g, activeRing, cells };
  };

  const bufA = makeBufferSlab(-1.38, 0.18);
  const bufB = makeBufferSlab(1.38, -0.18);

  // Two bold 3D arched pipe curves connecting Buffer A <-> Buffer B
  const fwdCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.92, -0.18),
    new THREE.Vector3(0, 1.56, -0.25),
    new THREE.Vector3(0.62, 0.92, -0.18)
  ]);
  const bwdCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.62, 0.65, 0.35),
    new THREE.Vector3(0, 1.15, 0.55),
    new THREE.Vector3(-0.62, 0.65, 0.35)
  ]);

  const fwdPipe = new THREE.Mesh(new THREE.TubeGeometry(fwdCurve, 32, 0.024, 8, false), mat(C.accent, { basic: true }));
  fwdPipe.userData.noOutline = true;
  const bwdPipe = new THREE.Mesh(new THREE.TubeGeometry(bwdCurve, 32, 0.02, 8, false), mat(C.secondary, { basic: true }));
  bwdPipe.userData.noOutline = true;
  scene.add(fwdPipe, bwdPipe);

  const packet = sphere(0.11, C.accent);
  scene.add(packet);

  const update = (t: number) => {
    const cycle = (t * 0.9) % 2;
    const forward = cycle < 1;
    const p = forward ? cycle : cycle - 1;

    bufA.activeRing.visible = !forward;
    bufB.activeRing.visible = forward;

    const pt = (forward ? fwdCurve : bwdCurve).getPoint(p);
    packet.position.copy(pt);
    packet.scale.setScalar(1 + Math.sin(t * 7) * 0.12);

    const activeIdx = Math.floor(t * 6) % bufA.cells.length;
    bufA.cells.forEach((cell, i) => {
      const m = cell.material as THREE.MeshToonMaterial;
      m.color.setHex(!forward && i === activeIdx ? C.accent : i % 2 === 0 ? C.white : C.stone);
    });
    bufB.cells.forEach((cell, i) => {
      const m = cell.material as THREE.MeshToonMaterial;
      m.color.setHex(forward && i === activeIdx ? C.accent : i % 2 === 0 ? C.white : C.stone);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 38 Compute shader (Grounded 3D workgroup voxel cube on plinth!)     */
/* ------------------------------------------------------------------ */
function computeShader(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [2.6, 3.2, 6.8], look: [0, 0.85, 0] });
  roundPlinth(scene, { r: 2.15 });

  const nx = 4;
  const ny = 3;
  const nz = 3;
  const sp = 0.44;
  const centerY = 0.92;

  const voxels: { mesh: THREE.Mesh; mat: THREE.MeshToonMaterial; x: number; y: number; z: number }[] = [];
  for (let x = 0; x < nx; x += 1) {
    for (let y = 0; y < ny; y += 1) {
      for (let z = 0; z < nz; z += 1) {
        const m = mat(C.white, { own: true }) as THREE.MeshToonMaterial;
        const vox = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.28, 0.28, 2, 0.04), m);
        vox.position.set(
          (x - (nx - 1) / 2) * sp,
          centerY + (y - (ny - 1) / 2) * sp,
          (z - (nz - 1) / 2) * sp
        );
        scene.add(vox);
        voxels.push({ mesh: vox, mat: m, x, y, z });
      }
    }
  }

  const cage = wireBox(nx * sp + 0.24, ny * sp + 0.24, nz * sp + 0.24, OUTLINE_INK, 0.55);
  cage.position.set(0, centerY, 0);
  scene.add(cage);
  shadow(scene, 0, 0, 1.15, 0.85);

  const update = (t: number) => {
    const activeSlice = Math.floor(t * 2.2) % nx;
    voxels.forEach((v) => {
      const isAct = v.x === activeSlice;
      v.mesh.scale.setScalar(isAct ? 1.16 : 0.94);
      v.mat.color.setHex(isAct ? C.accent : (v.x + v.y + v.z) % 2 === 0 ? C.white : C.stone);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 39 Occlusion culling                                                */
/* ------------------------------------------------------------------ */
function occlusionCulling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.4, 7.8], look: [0, 0.55, 0] });
  slab(scene, { w: 5.2, d: 3.1, r: 0.42 });

  const cam = miniCamera(0.9);
  cam.position.set(-1.75, 0.04, 0.62);
  cam.rotation.y = 0.22;
  scene.add(cam);
  shadow(scene, -1.75, 0.62, 0.36, 0.85);

  const wallX = 0.28;
  const wallHalfZ = 0.88;
  const wallHeight = 1.38;
  const wall = new THREE.Mesh(new RoundedBoxGeometry(0.24, wallHeight, wallHalfZ * 2, 3, 0.05), mat(C.stone));
  wall.position.set(wallX, wallHeight / 2, -0.08);
  const wallCap = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.09, wallHalfZ * 2 + 0.06, 2, 0.03), mat(C.ink));
  wallCap.position.set(wallX, wallHeight + 0.03, -0.08);
  scene.add(wall, wallCap);

  const hiddenCoords: [number, number][] = [
    [1.15, -0.52],
    [1.42, -0.04],
    [1.1, 0.44]
  ];
  const visibleCoords: [number, number][] = [
    [-0.55, 0.98],
    [-0.25, -0.68]
  ];

  const hidden = hiddenCoords.map(([x, z]) => {
    const s = 0.48;
    const crate = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.04), mat(C.surfaceDeep, { basic: true, opacity: 0.35 }));
    crate.position.set(x, s / 2, z);
    crate.userData.noOutline = true;
    scene.add(crate);
    const ghost = wireBox(s, s, s, C.secondary, 0.5);
    ghost.position.set(x, s / 2, z);
    scene.add(ghost);
    return crate;
  });

  const visible = visibleCoords.map(([x, z]) => {
    const s = 0.46;
    const crate = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 3, 0.06), mat(C.accent));
    crate.position.set(x, s / 2, z);
    scene.add(crate);
    shadow(scene, x, z, 0.32, 0.85);
    return crate;
  });

  const rays = Array.from({ length: hidden.length + visible.length }, () => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), mat(C.accent, { basic: true }));
    r.userData.noOutline = true;
    scene.add(r);
    return r;
  });
  const stops = Array.from({ length: hidden.length }, () => sphere(0.06, C.accent));
  stops.forEach((s) => scene.add(s));

  const source = new THREE.Vector3(-1.38, 0.24, 0.55);
  const stopPoint = new THREE.Vector3();
  const place = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const d = to.clone().sub(from);
    mesh.position.copy(from).addScaledVector(d, 0.5);
    mesh.scale.set(1, Math.max(0.02, d.length()), 1);
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  const update = (t: number) => {
    source.set(-1.38, 0.24, 0.55 + Math.sin(t * 0.65) * 0.08);
    hidden.forEach((crate, index) => {
      const toCrate = crate.position.clone().sub(source);
      const len = toCrate.length();
      const dir = toCrate.clone().divideScalar(len);
      const toWall = (wallX - 0.11 - source.x) / dir.x;
      stopPoint.copy(source).addScaledVector(dir, Math.min(len, toWall));
      place(rays[index], source, stopPoint);
      stops[index].position.copy(stopPoint).addScaledVector(dir, -0.02);
      stops[index].scale.setScalar(1 + Math.sin(t * 5 + index) * 0.12);
    });
    visible.forEach((crate, index) => {
      place(rays[hidden.length + index], source, crate.position);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 40 Distance-based XZ thinning (Dense near camera -> sparse far!)    */
/* ------------------------------------------------------------------ */
function xzDistanceThinning(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.4, 3.8, 7.2], look: [0, 0.35, -0.1] });
  slab(scene, { w: 5.3, d: 3.5, r: 0.42 });

  const originZ = 1.48;
  const cam = miniCamera(0.76);
  cam.position.set(0, 0.04, originZ);
  cam.rotation.y = Math.PI / 2; // point along -Z
  scene.add(cam);
  shadow(scene, 0, originZ, 0.34, 0.85);

  // Solid cel-shaded miniature trees with dark ink trunks: densely packed near camera, clearly thinning with XZ distance!
  const cols = 11;
  const rows = 7;
  const spacingX = 0.4;
  const rowsZ = [1.02, 0.64, 0.26, -0.14, -0.54, -0.94, -1.34];

  const tufts: { mesh: THREE.Object3D; phase: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col - (cols - 1) / 2) * spacingX + (row % 2 === 0 ? 0 : spacingX * 0.42);
      const z = rowsZ[row];
      const dist = Math.hypot(x * 0.82, z - originZ);
      const keep = dist < 1.18 ? 1 : dist > 2.45 ? 0.12 : lerp(1, 0.12, (dist - 1.18) / 1.27);
      if (hash(col * 7.31 + row * 19.7) > keep) continue;

      const h = (0.42 + hash(col * 3.1 + row * 5.7) * 0.18) * (row < 2 ? 1.1 : row < 4 ? 0.92 : 0.78);
      const tuft = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.045, 0.13, 6), mat(C.ink));
      trunk.position.y = 0.065;
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.15 * (row < 2 ? 1.05 : 0.85), h, 8),
        mat(row < 2 ? C.ink : row < 4 ? C.stone : C.surfaceDeep)
      );
      crown.position.y = 0.11 + h / 2;
      tuft.add(trunk, crown);
      tuft.position.set(x, 0, z);
      scene.add(tuft);
      tufts.push({ mesh: tuft, phase: hash(col * 1.7 + row * 9.3) * Math.PI * 2 });
    }
  }

  // Sweeping vermilion distance semicircle radiating from the camera
  const sweep = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.025, 8, 64, Math.PI),
    mat(C.accent, { basic: true })
  );
  sweep.userData.noOutline = true;
  sweep.rotation.x = -Math.PI / 2;
  sweep.position.set(0, 0.03, originZ);
  scene.add(sweep);

  const update = (t: number) => {
    const cycle = (t * 0.22 + 0.35) % 1;
    sweep.scale.setScalar(0.65 + cycle * 1.9);
    tufts.forEach((tf) => {
      tf.mesh.rotation.z = Math.sin(t * 1.8 + tf.phase) * 0.08;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 41 Mipmapping & texture LOD                                         */
/* ------------------------------------------------------------------ */
function mipChecker(cells: number) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  if (cells <= 1) {
    ctx.fillStyle = "#b8b8c4";
    ctx.fillRect(0, 0, size, size);
  } else {
    const cell = size / cells;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = cells >= 6 ? "#332b29" : "#7e7e88";
    for (let y = 0; y < cells; y += 1) {
      for (let x = 0; x < cells; x += 1) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function mipmapping(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4.0, pos: [1.8, 3.6, 7.2], look: [0, 0.35, -0.05] });
  slab(scene, { w: 5.4, d: 3.4, r: 0.42 });

  const cam = miniCamera(0.8);
  cam.position.set(-1.95, 0.04, 0.55);
  cam.rotation.y = 0.24;
  scene.add(cam);
  shadow(scene, -1.95, 0.55, 0.35, 0.85);

  const specs = [
    { x: -0.78, z: 0.28, cells: 8, size: 1.18 },
    { x: 0.48, z: -0.04, cells: 4, size: 0.92 },
    { x: 1.68, z: -0.36, cells: 1, size: 0.68 }
  ];

  const built = specs.map((s) => {
    const tex = mipChecker(s.cells);
    const g = new THREE.Group();
    g.position.set(s.x, s.size / 2 + 0.06, s.z);
    g.rotation.y = -0.36;

    const frame = new THREE.Mesh(new RoundedBoxGeometry(s.size + 0.12, s.size + 0.12, 0.12, 2, 0.04), mat(C.ink));
    g.add(frame);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(s.size, s.size),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    );
    face.position.z = 0.066;
    face.userData.noOutline = true;
    g.add(face);
    scene.add(g);
    shadow(scene, s.x, s.z, s.size * 0.45, 0.85);
    return { g, tex, x: s.x, z: s.z, size: s.size };
  });

  const activeFrame = wireBox(1.36, 1.36, 0.24, C.accent, 1);
  activeFrame.rotation.y = -0.36;
  scene.add(activeFrame);

  const update = (t: number) => {
    const idx = Math.floor(t * 0.9) % built.length;
    const b = built[idx];
    activeFrame.position.set(b.x, b.size / 2 + 0.06, b.z);
    activeFrame.scale.setScalar(b.size / 1.18);
  };

  const demo = createDemo(scene, camera, update);
  return {
    ...demo,
    dispose() {
      built.forEach((b) => b.tex.dispose());
      demo.dispose();
    }
  };
}

export const scenesPerf: Record<string, () => Demo> = {
  "frame-budget": frameBudget,
  "draw-calls": drawCalls,
  "spatial-partitioning": spatialPartitioning,
  overdraw,
  "time-slicing": timeSlicing,
  "texture-atlas": textureAtlas,
  "chunk-streaming": chunkStreaming,
  "gpgpu-ping-pong": gpgpuPingPong,
  "compute-shader": computeShader,
  "occlusion-culling": occlusionCulling,
  "xz-distance-thinning": xzDistanceThinning,
  mipmapping
};
