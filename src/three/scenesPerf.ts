import * as THREE from "three";
import type { Demo } from "./host";
import {
  C,
  createDemo,
  ground,
  hash,
  lineMat,
  mat,
  polyline,
  ring,
  studio,
  wireBox
} from "./stage";

/* ------------------------------------------------------------------ */
/* 29 Frame budget                                                     */
/* ------------------------------------------------------------------ */
function frameBudget(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 1.25 } });
  scene.background = new THREE.Color(C.bg);

  const rows = 10;
  const scale = 0.3;
  const startX = -3.6;
  const barHeight = 0.24;
  const gap = 0.09;

  const groups: THREE.Group[] = [];
  for (let i = 0; i < rows; i += 1) {
    const row = new THREE.Group();
    row.position.set(startX, 2.6 - i * (barHeight + gap), 0);
    scene.add(row);
    groups.push(row);
  }

  const budgetLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, rows * (barHeight + gap) + 0.12, 0.06),
    mat(C.accent, { basic: true })
  );
  budgetLine.position.set(startX + 16.67 * scale, 1.35, 0.05);
  scene.add(budgetLine);

  const segments = [C.tertiary, C.secondary, C.ink, C.surfaceDeep];
  const widths = [0.2, 0.2, 0.3, 0.3];

  const update = (t: number) => {
    const frameIndex = Math.floor(t * 4);
    for (let i = 0; i < rows; i += 1) {
      const row = groups[i];
      while (row.children.length) {
        const child = row.children.pop() as THREE.Mesh;
        child.geometry.dispose();
      }
      const frame = frameIndex - (rows - 1 - i);
      if (frame < 0) continue;
      const spike = hash(frame * 0.37) > 0.8;
      const total = spike ? 22 : 11.5 + hash(frame * 1.7) * 4;
      let offset = 0;
      for (let s = 0; s < 4; s += 1) {
        const duration = total * (widths[s] + (spike && s === 2 ? 0.1 : 0)) * 1.03;
        const width = duration * scale;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, barHeight, 0.16), mat(segments[s], { basic: true }));
        mesh.position.x = offset + width / 2;
        row.add(mesh);
        offset += width;
      }
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 30 Draw calls                                                       */
/* ------------------------------------------------------------------ */
function drawCalls(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.4, 6.9], look: [0, 0.4, 0], fov: 30 });
  ground(scene);
  scene.background = new THREE.Color(C.bg);

  const gridSize = 8;
  const spacing = 0.42;
  const geo = new THREE.BoxGeometry(0.3, 0.3, 0.3);

  const left = new THREE.Group();
  const leftMeshes: THREE.Mesh[] = [];
  for (let x = 0; x < gridSize; x += 1) {
    for (let z = 0; z < gridSize; z += 1) {
      const mesh = new THREE.Mesh(geo, mat(C.surfaceDeep));
      mesh.position.set((x - gridSize / 2) * spacing, 0.16, (z - gridSize / 2) * spacing);
      left.add(mesh);
      leftMeshes.push(mesh);
    }
  }
  left.position.set(-2.3, 0, 0.2);
  scene.add(left);

  const instanced = new THREE.InstancedMesh(geo, mat(C.surfaceDeep), gridSize * gridSize);
  const dummy = new THREE.Object3D();
  for (let x = 0; x < gridSize; x += 1) {
    for (let z = 0; z < gridSize; z += 1) {
      dummy.position.set((x - gridSize / 2) * spacing, 0.16, (z - gridSize / 2) * spacing);
      dummy.updateMatrix();
      instanced.setMatrixAt(z * gridSize + x, dummy.matrix);
    }
  }
  instanced.instanceMatrix.needsUpdate = true;
  instanced.position.set(2.3, 0, 0.2);
  scene.add(instanced);

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 4.2), mat(C.light, { basic: true }));
  divider.position.set(0, 0.01, 0.2);
  scene.add(divider);

  const pipGroup = (x: number, count: number, color: number) => {
    for (let i = 0; i < count; i += 1) {
      const pip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), mat(color, { basic: true }));
      pip.position.set(x - 1.5 + (i % 24) * 0.13, 0.05, 2.1 + Math.floor(i / 24) * 0.12);
      scene.add(pip);
    }
  };
  pipGroup(-2.3, 24, C.secondary);
  pipGroup(2.3, 1, C.accent);

  const update = (t: number) => {
    leftMeshes.forEach((mesh, i) => {
      const x = i % gridSize;
      const z = Math.floor(i / gridSize);
      mesh.position.y = 0.31 + Math.sin(t * 1.6 - (x + z) * 0.3) * 0.1;
      mesh.rotation.y = t * 0.4;
    });
    for (let x = 0; x < gridSize; x += 1) {
      for (let z = 0; z < gridSize; z += 1) {
        dummy.position.set(
          (x - gridSize / 2) * spacing,
          0.31 + Math.sin(t * 1.6 - (x + z) * 0.3) * 0.1,
          (z - gridSize / 2) * spacing
        );
        dummy.rotation.y = t * 0.4;
        dummy.updateMatrix();
        instanced.setMatrixAt(z * gridSize + x, dummy.matrix);
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 31 Spatial partitioning                                             */
/* ------------------------------------------------------------------ */
function spatialPartitioning(): Demo {
  const { scene, camera } = studio({ pos: [0, 6.2, 3.0], look: [0, 0, 0], fov: 32 });
  scene.background = new THREE.Color(C.bg);

  const cols = 5;
  const rows = 3;
  const cellW = 1.1;
  const cellD = 1.0;
  const originX = (-(cols - 1) * cellW) / 2;
  const originZ = (-(rows - 1) * cellD) / 2;

  const cellOutlines: THREE.LineSegments[] = [];
  for (let x = 0; x < cols; x += 1) {
    for (let z = 0; z < rows; z += 1) {
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(cellW, cellD)),
        lineMat(C.light, 0.9)
      );
      outline.rotation.x = -Math.PI / 2;
      outline.position.set(originX + x * cellW, 0.012, originZ + z * cellD);
      scene.add(outline);
      cellOutlines.push(outline);
    }
  }

  const count = 18;
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < count; i += 1) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16), mat(C.ink));
    scene.add(dot);
    dots.push(dot);
  }

  const pairLine = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(C.accent, 0.8));
  scene.add(pairLine);

  const positions = dots.map(() => new THREE.Vector3());

  const update = (t: number) => {
    const pairs: number[] = [];
    const cellsWithPairs = new Set<number>();

    dots.forEach((dot, i) => {
      const speed = 0.35 + hash(i * 5.1) * 0.35;
      const phase = hash(i * 7.7) * Math.PI * 2;
      const baseX = originX + ((i * 2.7) % cols) * cellW;
      const baseZ = originZ + (Math.floor(i / cols) % rows) * cellD;
      const x = baseX + Math.sin(t * speed + phase) * cellW * 0.3;
      const z = baseZ + Math.cos(t * speed * 0.9 + phase) * cellD * 0.26;
      dot.position.set(x, 0.06, z);
      positions[i].set(x, 0, z);
      dot.rotation.y = t * 0.6;
    });

    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        if (positions[i].distanceTo(positions[j]) < 0.62) {
          pairs.push(positions[i].x, 0.05, positions[i].z, positions[j].x, 0.05, positions[j].z);
          for (const p of [positions[i], positions[j]]) {
            const cx = Math.round((p.x - originX) / cellW);
            const cz = Math.round((p.z - originZ) / cellD);
            if (cx >= 0 && cz >= 0 && cx < cols && cz < rows) cellsWithPairs.add(cz * cols + cx);
          }
        }
      }
    }

    const attr = pairLine.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!attr || attr.count < pairs.length / 3) {
      pairLine.geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(Math.max(6, pairs.length + 6)), 3)
      );
    }
    const positionAttr = pairLine.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pairs.length; i += 3) {
      positionAttr.setXYZ(i / 3, pairs[i], pairs[i + 1], pairs[i + 2]);
    }
    for (let i = pairs.length / 3; i < positionAttr.count; i += 1) positionAttr.setXYZ(i, 0, -99, 0);
    positionAttr.needsUpdate = true;
    pairLine.geometry.computeBoundingSphere();

    cellOutlines.forEach((outline, index) => {
      const active = cellsWithPairs.has(index);
      const material = outline.material as THREE.LineBasicMaterial;
      material.color.setHex(active ? C.accent : C.light);
      material.opacity = active ? 0.85 : 0.6;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 32 Overdraw                                                         */
/* ------------------------------------------------------------------ */
function softTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.55, "rgba(255,255,255,0.5)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function overdraw(): Demo {
  const { scene, camera } = studio({ pos: [2.4, 2.1, 6.2], look: [0, 1.45, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);

  const texture = softTexture();
  const plates: THREE.Group[] = [];
  for (let i = 0; i < 7; i += 1) {
    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      color: i === 0 ? C.accent : C.secondary,
      transparent: true,
      opacity: 0.14,
      depthWrite: false
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), material);
    group.add(plane);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.6, 1.9)),
      lineMat(i === 0 ? C.accent : C.secondary, 0.25)
    );
    group.add(edge);
    group.position.set(0, 1.45, -1.65 + i * 0.3);
    scene.add(group);
    plates.push(group);
  }

  const pips: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i += 1) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), mat(C.surfaceDeep, { basic: true }));
    back.position.set(-1.2 + i * 0.26, 0.15, 1.6);
    back.rotation.x = -Math.PI / 2;
    scene.add(back);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), mat(C.accent, { basic: true }));
    fill.position.z = 0.01;
    back.add(fill);
    pips.push(fill);
  }

  const update = (t: number) => {
    plates.forEach((plate, i) => {
      plate.position.x = Math.sin(t * 0.4 + i * 0.5) * 0.5;
      plate.position.y = 1.45 + Math.cos(t * 0.33 + i * 0.4) * 0.25;
      plate.rotation.z = Math.sin(t * 0.22 + i) * 0.08;
    });
    const layers = 4 + Math.round(2.5 + Math.sin(t * 0.7) * 2);
    pips.forEach((pip, i) => {
      pip.visible = i < layers;
    });
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      texture.dispose();
      scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = (mesh as unknown as { material?: THREE.Material }).material;
        material?.dispose();
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/* 33 Time slicing                                                     */
/* ------------------------------------------------------------------ */
function timeSlicing(): Demo {
  const { scene, camera } = studio({ pos: [0, 6.0, 3.2], look: [0, 0, 0], fov: 32 });
  ground(scene);
  scene.background = new THREE.Color(C.bg);

  const buckets = 8;
  const perBucket = 10;
  const dots: THREE.Mesh[] = [];

  for (let b = 0; b < buckets; b += 1) {
    for (let i = 0; i < perBucket; i += 1) {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), mat(C.ink));
      scene.add(dot);
      dots.push(dot);
    }
  }

  const highlight = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 3.3),
    mat(C.accent, { basic: true, opacity: 0.1 })
  );
  highlight.rotation.x = -Math.PI / 2;
  scene.add(highlight);
  const highlightEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.56, 3.3)),
    lineMat(C.accent, 0.6)
  );
  highlightEdge.rotation.x = -Math.PI / 2;
  highlightEdge.position.y = 0.015;
  scene.add(highlightEdge);

  const update = (t: number) => {
    const active = Math.floor(t * 2.2) % buckets;
    const x = -2.2 + active * 0.63;
    highlight.position.set(x, 0.01, 0);
    highlightEdge.position.x = x;

    dots.forEach((dot, i) => {
      const b = Math.floor(i / perBucket);
      const local = i % perBucket;
      const phase = hash(i * 3.1) * Math.PI * 2;
      const isActive = b === active;
      const radius = 0.14 + hash(i * 5.7) * 0.1;
      dot.position.set(
        -2.2 + b * 0.63 + Math.sin(t * 1.4 + phase) * radius,
        0.05,
        -1.35 + local * 0.3 + Math.cos(t * 0.9 + phase) * radius * 0.3
      );
      dot.material = mat(isActive ? C.accent : C.ink, { basic: true, opacity: isActive ? 1 : 0.55 });
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 34 Texture atlas                                                    */
/* ------------------------------------------------------------------ */
function makeGlyph(kind: number, size = 96) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0a0a0a";
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  if (kind === 0) ctx.arc(0, 0, size * 0.32, 0, Math.PI * 2);
  else if (kind === 1) ctx.rect(-size * 0.27, -size * 0.27, size * 0.54, size * 0.54);
  else if (kind === 2) {
    ctx.moveTo(0, -size * 0.33);
    ctx.lineTo(size * 0.31, size * 0.27);
    ctx.lineTo(-size * 0.31, size * 0.27);
    ctx.closePath();
  } else if (kind === 3) {
    ctx.moveTo(0, -size * 0.34);
    ctx.lineTo(size * 0.3, 0);
    ctx.lineTo(0, size * 0.34);
    ctx.lineTo(-size * 0.3, 0);
    ctx.closePath();
  } else if (kind === 4) {
    ctx.rect(-size * 0.3, -size * 0.1, size * 0.6, size * 0.2);
    ctx.rect(-size * 0.1, -size * 0.3, size * 0.2, size * 0.6);
  } else {
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * size * 0.33;
      const y = Math.sin(angle) * size * 0.33;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      const innerAngle = angle + Math.PI / 5;
      ctx.lineTo(Math.cos(innerAngle) * size * 0.14, Math.sin(innerAngle) * size * 0.14);
    }
    ctx.closePath();
  }
  ctx.fill();
  return canvas;
}

function textureAtlas(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 1.25 } });
  scene.background = new THREE.Color(C.bg);

  const glyphs = [0, 1, 2, 3, 4, 5].map((kind) => new THREE.CanvasTexture(makeGlyph(kind)));
  glyphs.forEach((texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
  });

  const atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = 96 * 6;
  atlasCanvas.height = 96;
  const ctx = atlasCanvas.getContext("2d")!;
  for (let i = 0; i < 6; i += 1) {
    ctx.drawImage(makeGlyph(i), i * 96, 0);
  }
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.minFilter = THREE.LinearFilter;

  const leftSprites: THREE.Mesh[] = [];
  const rightSprites: THREE.Mesh[] = [];

  for (let i = 0; i < 12; i += 1) {
    const kind = i % 6;
    const material = new THREE.MeshBasicMaterial({ map: glyphs[kind], transparent: true });
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), material);
    sprite.position.set(-2.7 + (i % 6) * 0.45, 1.95 - Math.floor(i / 6) * 0.82, 0);
    scene.add(sprite);
    leftSprites.push(sprite);

    const atlasMaterial = new THREE.MeshBasicMaterial({ map: atlas.clone(), transparent: true });
    atlasMaterial.map!.repeat.set(1 / 6, 1);
    atlasMaterial.map!.offset.set(kind / 6, 0);
    atlasMaterial.map!.needsUpdate = true;
    const atlasSprite = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), atlasMaterial);
    atlasSprite.position.set(0.45 + (i % 6) * 0.45, 1.95 - Math.floor(i / 6) * 0.82, 0);
    scene.add(atlasSprite);
    rightSprites.push(atlasSprite);
  }

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.0, 0.02), mat(C.light, { basic: true }));
  divider.position.set(0.0, 1.55, -0.02);
  scene.add(divider);

  const pipRow = (x: number, count: number, color: number) => {
    for (let i = 0; i < count; i += 1) {
      const pip = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), mat(color, { basic: true }));
      pip.position.set(x + i * 0.18, 0.45, 0.1);
      scene.add(pip);
    }
  };
  pipRow(-1.4, 6, C.secondary);
  pipRow(1.7, 1, C.accent);

  const update = (t: number) => {
    leftSprites.forEach((sprite, i) => {
      sprite.position.y = 1.95 - Math.floor(i / 6) * 0.82 + Math.sin(t * 1.3 + i) * 0.04;
      sprite.rotation.z = Math.sin(t * 0.7 + i) * 0.05;
    });
    rightSprites.forEach((sprite, i) => {
      sprite.position.y = 1.95 - Math.floor(i / 6) * 0.82 + Math.sin(t * 1.3 + i) * 0.04;
      sprite.rotation.z = Math.sin(t * 0.7 + i) * 0.05;
    });
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      glyphs.forEach((texture) => texture.dispose());
      atlas.dispose();
      scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = (mesh as unknown as { material?: THREE.MeshBasicMaterial }).material;
        if (material) {
          material.map?.dispose();
          material.dispose();
        }
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/* 35 Chunk streaming                                                  */
/* ------------------------------------------------------------------ */
function chunkStreaming(): Demo {
  const { scene, camera } = studio({ pos: [0, 6.6, 2.8], look: [0, 0, 0], fov: 32 });
  scene.background = new THREE.Color(C.bg);

  const cols = 7;
  const rows = 5;
  const cell = 0.8;
  const originX = (-(cols - 1) * cell) / 2;
  const originZ = (-(rows - 1) * cell) / 2;

  const chunks: { mesh: THREE.Mesh; edge: THREE.LineSegments; x: number; z: number }[] = [];
  for (let x = 0; x < cols; x += 1) {
    for (let z = 0; z < rows; z += 1) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(cell * 0.94, 0.06, cell * 0.94),
        mat(C.white, { basic: true })
      );
      mesh.position.set(originX + x * cell, 0.02, originZ + z * cell);
      scene.add(mesh);
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(cell * 0.94, cell * 0.94)),
        lineMat(C.light, 0.7)
      );
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(mesh.position.x, 0.052, mesh.position.z);
      scene.add(edge);
      chunks.push({ mesh, edge, x, z });
    }
  }

  const player = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 20), mat(C.accent));
  player.position.y = 0.16;
  scene.add(player);

  const loadRing = ring(1.95, C.accent, 0.5);
  loadRing.position.y = 0.06;
  scene.add(loadRing);
  const unloadRing = new THREE.Mesh(
    new THREE.RingGeometry(2.7, 2.75, 64),
    mat(C.secondary, { basic: true, opacity: 0.45 })
  );
  unloadRing.rotation.x = -Math.PI / 2;
  unloadRing.position.y = 0.06;
  scene.add(unloadRing);

  const update = (t: number) => {
    const px = Math.sin(t * 0.5) * 1.9;
    const pz = Math.sin(t * 0.19) * 0.5;
    player.position.x = px;
    player.position.z = pz;
    player.rotation.y = t;
    loadRing.position.x = px;
    loadRing.position.z = pz;
    unloadRing.position.x = px;
    unloadRing.position.z = pz;

    for (const chunk of chunks) {
      const distance = Math.hypot(chunk.mesh.position.x - px, chunk.mesh.position.z - pz);
      const loaded = distance < 1.95;
      chunk.mesh.visible = loaded;
      chunk.edge.visible = distance < 2.7;
      (chunk.edge.material as THREE.LineBasicMaterial).opacity = loaded ? 0.65 : 0.3;
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* GPGPU ping-pong                                                     */
/* ------------------------------------------------------------------ */
function gpgpuPingPong(): Demo {
  const { scene, camera } = studio({ pos: [0, 1.9, 7.0], look: [0, 1.15, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);
  ground(scene, { y: -0.02, color: C.bg });

  const panelGeometry = new THREE.PlaneGeometry(1.85, 1.25);
  const makePanel = (x: number) => {
    const uniforms = {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uPaper: { value: new THREE.Color(C.white) },
      uInk: { value: new THREE.Color(C.ink) },
      uAccent: { value: new THREE.Color(C.accent) }
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uActive;
        uniform vec3 uPaper;
        uniform vec3 uInk;
        uniform vec3 uAccent;
        varying vec2 vUv;
        void main() {
          vec2 g = fract(vUv * vec2(14.0, 9.0));
          float d = length(g - 0.5);
          float dot = smoothstep(0.32, 0.18, d);
          vec3 color = mix(uPaper, uInk, dot * 0.45);
          color = mix(color, uAccent, dot * uActive * 0.9);
          gl_FragColor = vec4(color, 1.0);
        }
      `
    });
    const panel = new THREE.Mesh(panelGeometry, material);
    panel.position.set(x, 1.6, -0.1);
    scene.add(panel);
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.91, 1.31)),
      lineMat(C.ink, 0.22)
    );
    frame.position.copy(panel.position);
    frame.position.z += 0.006;
    scene.add(frame);
    const activeFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.98, 1.38)),
      lineMat(C.accent, 0.95)
    );
    activeFrame.position.copy(panel.position);
    activeFrame.position.z += 0.01;
    scene.add(activeFrame);
    return { panel, uniforms, frame, activeFrame };
  };

  const a = makePanel(-1.35);
  const b = makePanel(1.35);

  const forwardCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 1.85, 0.1),
    new THREE.Vector3(0, 2.3, 0.2),
    new THREE.Vector3(0.35, 1.85, 0.1)
  ]);
  scene.add(polyline(forwardCurve.getPoints(24), C.light, 0.9));
  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.35, 1.25, 0.1),
    new THREE.Vector3(0, 0.8, 0.2),
    new THREE.Vector3(-0.35, 1.25, 0.1)
  ]);
  scene.add(polyline(backCurve.getPoints(24), C.light, 0.9));

  const pulses = Array.from({ length: 4 }, () => {
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), mat(C.accent, { basic: true }));
    scene.add(pulse);
    return pulse;
  });

  const cols = 24;
  const rows = 8;
  const fieldGeometry = new THREE.BufferGeometry();
  const fieldPositions = new Float32Array(cols * rows * 3);
  fieldGeometry.setAttribute("position", new THREE.BufferAttribute(fieldPositions, 3));
  const field = new THREE.Points(
    fieldGeometry,
    new THREE.PointsMaterial({ color: C.ink, size: 0.07, transparent: true, opacity: 0.65 })
  );
  scene.add(field);

  const update = (t: number) => {
    const step = Math.floor(t * 3) % 2;
    a.uniforms.uTime.value = t;
    b.uniforms.uTime.value = t;
    a.uniforms.uActive.value = step === 0 ? 1 : 0;
    b.uniforms.uActive.value = step === 1 ? 1 : 0;
    a.activeFrame.visible = step === 0;
    b.activeFrame.visible = step === 1;
    a.panel.position.y = 1.6 + (step === 0 ? 0.03 : 0);
    b.panel.position.y = 1.6 + (step === 1 ? 0.03 : 0);
    a.frame.position.y = a.panel.position.y;
    a.activeFrame.position.y = a.panel.position.y;
    b.frame.position.y = b.panel.position.y;
    b.activeFrame.position.y = b.panel.position.y;

    const forward = step === 0;
    pulses.forEach((pulse, i) => {
      const p = (t * 0.85 + i * 0.25) % 1;
      const point = (forward ? forwardCurve : backCurve).getPoint(forward ? p : 1 - p);
      pulse.position.copy(point);
      pulse.scale.setScalar(0.85 + Math.sin((t + i) * 6) * 0.18);
    });

    const attr = field.geometry.getAttribute("position") as THREE.BufferAttribute;
    let index = 0;
    for (let z = 0; z < rows; z += 1) {
      for (let x = 0; x < cols; x += 1) {
        const px = -3.3 + (x / (cols - 1)) * 6.6;
        const pz = 0.4 + (z / (rows - 1)) * 1.6;
        const ripple = Math.sin(Math.hypot(px * 0.6, (pz - 1.2) * 1.3) * 3.0 - t * 2.2 + step * Math.PI);
        attr.setXYZ(index, px, 0.05 + Math.max(0, ripple) * 0.28, pz);
        index += 1;
      }
    }
    attr.needsUpdate = true;
    field.geometry.computeBoundingSphere();
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      panelGeometry.dispose();
      scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = (mesh as unknown as { material?: THREE.Material }).material;
        material?.dispose();
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/* Compute shader                                                      */
/* ------------------------------------------------------------------ */
function computeShader(): Demo {
  const { scene, camera } = studio({ pos: [3.4, 2.9, 5.6], look: [0, 1.25, 0], fov: 30 });
  scene.background = new THREE.Color(C.bg);

  const nx = 8;
  const ny = 4;
  const nz = 4;
  const spacing = 0.4;
  const count = nx * ny * nz;

  const cells = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.22),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count
  );
  scene.add(cells);

  const groups: THREE.LineSegments[] = [];
  for (let gx = 0; gx < 2; gx += 1) {
    for (let gy = 0; gy < 2; gy += 1) {
      for (let gz = 0; gz < 2; gz += 1) {
        const box = wireBox(spacing * 4.2, spacing * 2.2, spacing * 2.2, C.light, 0.5);
        box.position.set(-0.6 + gx * spacing * 4.6, 1.35 + (gy - 0.5) * spacing * 2.4, (gz - 0.5) * spacing * 2.4);
        scene.add(box);
        groups.push(box);
      }
    }
  }

  const dummy = new THREE.Object3D();
  const base = new THREE.Color(C.ink);
  const accent = new THREE.Color(C.accent);
  const surface = new THREE.Color(C.surfaceDeep);
  const origin = new THREE.Vector3(-(nx - 1) * spacing * 0.5, 1.35, -(nz - 1) * spacing * 0.5);

  const update = (t: number) => {
    let index = 0;
    for (let x = 0; x < nx; x += 1) {
      for (let y = 0; y < ny; y += 1) {
        for (let z = 0; z < nz; z += 1) {
          const wave = Math.sin((x + y * 0.8 + z * 0.6) * 0.8 - t * 2.4);
          const active = wave > 0.6;
          dummy.position.set(origin.x + x * spacing, origin.y + y * spacing, origin.z + z * spacing);
          dummy.scale.setScalar(active ? 1.25 : 1);
          dummy.rotation.y = t * 0.1;
          dummy.updateMatrix();
          cells.setMatrixAt(index, dummy.matrix);
          cells.setColorAt(index, active ? accent : wave > 0.1 ? base : surface);
          index += 1;
        }
      }
    }
    cells.instanceMatrix.needsUpdate = true;
    if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
    groups.forEach((box, i) => {
      (box.material as THREE.LineBasicMaterial).opacity = 0.35 + 0.2 * Math.sin(t * 1.3 + i);
    });
    scene.rotation.y = 0;
  };

  return createDemo(scene, camera, update);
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
  "compute-shader": computeShader
};
