import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  createDemo,
  hash,
  lerp,
  mat,
  polyline,
  ring,
  slab,
  sphere,
  studio,
  axo
} from "./stage";

/* ------------------------------------------------------------------ */
/* 30 Frame budget                                                     */
/* ------------------------------------------------------------------ */
function frameBudget(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });

  const rows = 6;
  const scale = 0.3;
  const startX = -2.6;
  const barHeight = 0.26;
  const gap = 0.24;
  const budgetMs = 16.7;

  const budgetLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, rows * (barHeight + gap) + 0.1, 0.1),
    mat(C.accent, { basic: true })
  );
  budgetLine.position.set(startX + budgetMs * scale, 1.35, 0.05);
  scene.add(budgetLine);

  const segments = [C.secondary, C.ink, C.surfaceDeep];
  const widths = [0.34, 0.36, 0.3];
  const bars: { meshes: THREE.Mesh[]; row: THREE.Group }[] = [];

  for (let i = 0; i < rows; i += 1) {
    const row = new THREE.Group();
    row.position.set(startX, 2.2 - i * (barHeight + gap), 0);
    scene.add(row);
    const meshes = segments.map((color) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, barHeight, 0.16), mat(color, { basic: true }));
      row.add(mesh);
      return mesh;
    });
    bars.push({ meshes, row });
  }

  const update = (t: number) => {
    const frameIndex = Math.floor(t * 4);
    bars.forEach((bar, i) => {
      const frame = frameIndex - (rows - 1 - i);
      if (frame < 0) {
        bar.row.visible = false;
        return;
      }
      bar.row.visible = true;
      const spike = hash(frame * 0.37) > 0.82;
      const total = spike ? 18.2 : 11.4 + hash(frame * 1.7) * 3.6;
      let offset = 0;
      bar.meshes.forEach((mesh, s) => {
        const weight = widths[s] + (spike && s === 1 ? 0.08 : 0);
        const width = total * weight * scale;
        mesh.scale.x = width;
        mesh.position.x = offset + width / 2;
        offset += width;
      });
      bar.row.position.y = 2.2 - i * (barHeight + gap);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 31 Draw calls                                                       */
/* ------------------------------------------------------------------ */
function drawCalls(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [3.4, 3.5, 6.2], look: [0, 0.35, 0] });
  slab(scene, { w: 5.3, d: 3.2, r: 0.45, color: C.surface });

  const size = 5;
  const spacing = 0.42;
  const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  const left = new THREE.Group();
  for (let x = 0; x < size; x += 1) {
    for (let z = 0; z < size; z += 1) {
      const mesh = new THREE.Mesh(geo, mat(C.surfaceDeep));
      mesh.position.set((x - (size - 1) / 2) * spacing, 0.13, (z - (size - 1) / 2) * spacing);
      left.add(mesh);
    }
  }
  left.position.set(-1.75, 0, 0);
  scene.add(left);

  const instanced = new THREE.InstancedMesh(geo, mat(C.surfaceDeep), size * size);
  const dummy = new THREE.Object3D();
  for (let x = 0; x < size; x += 1) {
    for (let z = 0; z < size; z += 1) {
      dummy.position.set((x - (size - 1) / 2) * spacing, 0.13, (z - (size - 1) / 2) * spacing);
      dummy.updateMatrix();
      instanced.setMatrixAt(z * size + x, dummy.matrix);
    }
  }
  instanced.instanceMatrix.needsUpdate = true;
  instanced.position.set(1.75, 0, 0);
  scene.add(instanced);

  const batchBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.95, 0.02, 1.95)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.9, toneMapped: false })
  );
  batchBox.position.set(1.75, 0.02, 0);
  scene.add(batchBox);

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 2.1), mat(C.surfaceDeep, { basic: true }));
  divider.position.set(0, 0.01, 0);
  scene.add(divider);

  const update = (t: number) => {
    left.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh;
      const x = i % size;
      const z = Math.floor(i / size);
      mesh.position.y = 0.13 + Math.sin(t * 1.5 - (x + z) * 0.34) * 0.07;
      mesh.position.x = (x - (size - 1) / 2) * spacing;
      mesh.position.z = (z - (size - 1) / 2) * spacing;
    });
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        dummy.position.set((x - (size - 1) / 2) * spacing, 0.13 + Math.sin(t * 1.5 - (x + z) * 0.34) * 0.07, (z - (size - 1) / 2) * spacing);
        dummy.updateMatrix();
        instanced.setMatrixAt(z * size + x, dummy.matrix);
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 32 Spatial partitioning                                             */
/* ------------------------------------------------------------------ */
function spatialPartitioning(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0 } });
  camera.position.set(0, 9, 0.001);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  slab(scene, { w: 5.4, d: 3.6, r: 0.45, shadow: false, color: C.surface });

  const cols = 4;
  const rows = 3;
  const cellW = 1.15;
  const cellD = 1.0;
  const originX = (-(cols - 1) * cellW) / 2;
  const originZ = (-(rows - 1) * cellD) / 2;

  const outlines: THREE.LineSegments[] = [];
  for (let x = 0; x < cols; x += 1) {
    for (let z = 0; z < rows; z += 1) {
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(cellW, cellD)),
        new THREE.LineBasicMaterial({ color: C.surfaceDeep, transparent: true, opacity: 0.9, toneMapped: false })
      );
      outline.rotation.x = -Math.PI / 2;
      outline.position.set(originX + x * cellW, 0.01, originZ + z * cellD);
      scene.add(outline);
      outlines.push(outline);
    }
  }

  const count = 9;
  const dots: THREE.Mesh[] = [];
  const positions: THREE.Vector3[] = [];
  for (let i = 0; i < count; i += 1) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 18), mat(C.ink));
    scene.add(dot);
    dots.push(dot);
    positions.push(new THREE.Vector3());
  }

  const pairLine = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(48 * 3), 3)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.8, toneMapped: false })
  );
  scene.add(pairLine);

  const cellOf = (x: number, z: number) => {
    const cx = Math.round((x - originX) / cellW);
    const cz = Math.round((z - originZ) / cellD);
    if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) return -1;
    return cz * cols + cx;
  };

  const update = (t: number) => {
    const activeCells = new Set<number>();

    dots.forEach((dot, i) => {
      const speed = 0.3 + hash(i * 5.1) * 0.3;
      const phase = hash(i * 7.7) * Math.PI * 2;
      const home = cellOf(originX + ((i * 1.7) % cols) * cellW, originZ + (Math.floor(i / cols) % rows) * cellD);
      const baseX = originX + (home % cols) * cellW;
      const baseZ = originZ + (Math.floor(home / cols) % rows) * cellD;
      const x = baseX + Math.sin(t * speed + phase) * cellW * 0.26;
      const z = baseZ + Math.cos(t * speed * 0.9 + phase) * cellD * 0.26;
      dot.position.set(x, 0.05, z);
      positions[i].set(x, 0, z);
    });

    let cursor = 0;
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        if (positions[i].distanceTo(positions[j]) < 0.9 && cursor < 46) {
          const attr = pairLine.geometry.getAttribute("position") as THREE.BufferAttribute;
          attr.setXYZ(cursor, positions[i].x, 0.04, positions[i].z);
          attr.setXYZ(cursor + 1, positions[j].x, 0.04, positions[j].z);
          cursor += 2;
          activeCells.add(cellOf(positions[i].x, positions[i].z));
          activeCells.add(cellOf(positions[j].x, positions[j].z));
        }
      }
    }
    const attr = pairLine.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = cursor; i < attr.count; i += 1) attr.setXYZ(i, 0, -99, 0);
    attr.needsUpdate = true;
    pairLine.geometry.computeBoundingSphere();

    outlines.forEach((outline, index) => {
      const material = outline.material as THREE.LineBasicMaterial;
      const active = activeCells.has(index);
      material.color.setHex(active ? C.accent : C.surfaceDeep);
      material.opacity = active ? 1 : 0.85;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 33 Overdraw                                                         */
/* ------------------------------------------------------------------ */
function overdraw(): Demo {
  const { scene, camera } = studio({ pos: [2.2, 2.2, 7.4], look: [0, 1.05, 0], fov: 28 });
  scene.background = new THREE.Color(C.bg);

  const plates: THREE.Group[] = [];
  for (let i = 0; i < 5; i += 1) {
    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      color: C.white,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 1.75), material);
    group.add(plane);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.35, 1.75)),
      new THREE.LineBasicMaterial({
        color: i === 4 ? C.accent : C.ink,
        transparent: true,
        opacity: i === 4 ? 0.85 : 0.4,
        toneMapped: false
      })
    );
    group.add(edge);
    group.position.set((i - 2) * 0.1, 1.15 + (i - 2) * 0.04, -1.3 + i * 0.42);
    group.rotation.z = (i - 2) * 0.04;
    scene.add(group);
    plates.push(group);
  }

  const update = (t: number) => {
    plates.forEach((plate, i) => {
      plate.position.x = (i - 2) * 0.1 + Math.sin(t * 0.4 + i * 0.5) * 0.18;
      plate.position.y = 1.15 + (i - 2) * 0.04 + Math.cos(t * 0.33 + i * 0.4) * 0.06;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 34 Time slicing                                                     */
/* ------------------------------------------------------------------ */
function timeSlicing(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0 } });
  camera.position.set(0, 8, 0.001);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  slab(scene, { w: 4.8, d: 3.3, r: 0.4, shadow: false, color: C.surface });

  const buckets = 6;
  const perBucket = 6;
  const dots: THREE.Mesh[] = [];

  for (let b = 0; b < buckets; b += 1) {
    for (let i = 0; i < perBucket; i += 1) {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 14), mat(C.ink, { basic: true, own: true }));
      scene.add(dot);
      dots.push(dot);
    }
  }

  const highlight = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.6), mat(C.accent, { basic: true, opacity: 0.12 }));
  highlight.rotation.x = -Math.PI / 2;
  scene.add(highlight);
  const highlightEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.5, 2.6)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.7, toneMapped: false })
  );
  highlightEdge.rotation.x = -Math.PI / 2;
  scene.add(highlightEdge);

  const update = (t: number) => {
    const active = Math.floor(t * 2) % buckets;
    const x = -1.9 + active * 0.76;
    highlight.position.set(x, 0.01, 0);
    highlightEdge.position.set(x, 0.02, 0);

    dots.forEach((dot, i) => {
      const b = Math.floor(i / perBucket);
      const local = i % perBucket;
      const phase = hash(i * 3.1) * Math.PI * 2;
      const isActive = b === active;
      dot.position.set(
        -1.9 + b * 0.76 + Math.sin(t * 1.3 + phase) * 0.08,
        0.04,
        -1.1 + local * 0.34 + Math.cos(t * 0.9 + phase) * 0.05
      );
      (dot.material as THREE.MeshBasicMaterial).color.setHex(isActive ? C.accent : C.ink);
      (dot.material as THREE.MeshBasicMaterial).opacity = isActive ? 1 : 0.5;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 35 Texture atlas                                                    */
/* ------------------------------------------------------------------ */
function makeGlyph(kind: number, size = 96) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0a0a0a";
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  if (kind === 0) ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
  else if (kind === 1) ctx.rect(-size * 0.26, -size * 0.26, size * 0.52, size * 0.52);
  else if (kind === 2) {
    ctx.moveTo(0, -size * 0.31);
    ctx.lineTo(size * 0.29, size * 0.25);
    ctx.lineTo(-size * 0.29, size * 0.25);
    ctx.closePath();
  } else if (kind === 3) {
    ctx.moveTo(0, -size * 0.32);
    ctx.lineTo(size * 0.28, 0);
    ctx.lineTo(0, size * 0.32);
    ctx.lineTo(-size * 0.28, 0);
    ctx.closePath();
  } else if (kind === 4) {
    ctx.rect(-size * 0.28, -size * 0.09, size * 0.56, size * 0.18);
    ctx.rect(-size * 0.09, -size * 0.28, size * 0.18, size * 0.56);
  } else {
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * size * 0.31;
      const y = Math.sin(angle) * size * 0.31;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      const inner = angle + Math.PI / 5;
      ctx.lineTo(Math.cos(inner) * size * 0.13, Math.sin(inner) * size * 0.13);
    }
    ctx.closePath();
  }
  ctx.fill();
  return canvas;
}

function textureAtlas(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0.95 } });

  const glyphs = [0, 1, 2, 3, 4, 5].map((kind) => {
    const texture = new THREE.CanvasTexture(makeGlyph(kind));
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });

  const atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = 96 * 6;
  atlasCanvas.height = 96;
  const ctx = atlasCanvas.getContext("2d")!;
  for (let i = 0; i < 6; i += 1) {
    ctx.strokeStyle = "#dedee5";
    ctx.lineWidth = 2;
    ctx.strokeRect(i * 96 + 1, 1, 94, 94);
    ctx.drawImage(makeGlyph(i, 72), i * 96 + 12, 12);
  }
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.minFilter = THREE.LinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.generateMipmaps = false;

  const leftSprites: THREE.Mesh[] = [];
  const rightSprites: THREE.Mesh[] = [];
  const y = 1.25;

  for (let i = 0; i < 6; i += 1) {
    const sprite = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.5),
      new THREE.MeshBasicMaterial({ map: glyphs[i], transparent: true, toneMapped: false })
    );
    sprite.position.set(-2.5 + i * 0.56, y, 0);
    scene.add(sprite);
    leftSprites.push(sprite);

    const map = atlas.clone();
    map.needsUpdate = true;
    map.repeat.set(1 / 6, 1);
    map.offset.set(i / 6, 0);
    const atlasSprite = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.5),
      new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false })
    );
    atlasSprite.position.set(0.3 + i * 0.56, y, 0);
    scene.add(atlasSprite);
    rightSprites.push(atlasSprite);
  }

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.2, 0.02), mat(C.surfaceDeep, { basic: true }));
  divider.position.set(-0.05, 0.95, -0.01);
  scene.add(divider);

  const underline = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.02, 0.02), mat(C.accent, { basic: true }));
  underline.position.set(1.7, 0.3, 0);
  scene.add(underline);

  const update = (t: number) => {
    [...leftSprites, ...rightSprites].forEach((sprite, i) => {
      sprite.position.y = y + Math.sin(t * 1.2 + i) * 0.03;
      sprite.rotation.z = Math.sin(t * 0.7 + i) * 0.03;
    });
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      glyphs.forEach((texture) => texture.dispose());
      atlas.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/* 36 Chunk streaming                                                  */
/* ------------------------------------------------------------------ */
function chunkStreaming(): Demo {
  const { scene, camera } = studio({ ortho: { w: 6.4, h: 4, y: 0 } });
  camera.position.set(0, 8, 0.001);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  slab(scene, { w: 4.7, d: 3.7, r: 0.45, shadow: false, color: C.surface });

  const cols = 5;
  const rows = 4;
  const cell = 0.72;
  const originX = (-(cols - 1) * cell) / 2;
  const originZ = (-(rows - 1) * cell) / 2;

  const chunks: { mesh: THREE.Mesh; edge: THREE.LineSegments; x: number; z: number }[] = [];
  for (let x = 0; x < cols; x += 1) {
    for (let z = 0; z < rows; z += 1) {
      const geo = new THREE.BoxGeometry(cell * 0.92, 0.05, cell * 0.92);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: C.surfaceDeep, toneMapped: false, transparent: true, opacity: 0.9 })
      );
      mesh.position.set(originX + x * cell, 0.02, originZ + z * cell);
      scene.add(mesh);
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: C.surfaceDeep, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false })
      );
      edge.position.copy(mesh.position);
      scene.add(edge);
      chunks.push({ mesh, edge, x, z });
    }
  }

  const player = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 20), mat(C.accent));
  player.position.y = 0.14;
  scene.add(player);

  const loadRing = ring(1.25, C.accent, 0.55);
  loadRing.position.y = 0.06;
  scene.add(loadRing);
  const unloadRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 1.79, 64),
    new THREE.MeshBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.4, toneMapped: false })
  );
  unloadRing.rotation.x = -Math.PI / 2;
  unloadRing.position.y = 0.06;
  scene.add(unloadRing);

  const update = (t: number) => {
    const px = Math.sin(t * 0.5) * 1.25;
    const pz = Math.sin(t * 0.21) * 0.55;
    player.position.x = px;
    player.position.z = pz;
    player.rotation.y = t;
    loadRing.position.x = px;
    loadRing.position.z = pz;
    unloadRing.position.x = px;
    unloadRing.position.z = pz;

    for (const chunk of chunks) {
      const distance = Math.hypot(chunk.mesh.position.x - px, chunk.mesh.position.z - pz);
      const loaded = distance < 1.25;
      const meshMaterial = chunk.mesh.material as THREE.MeshBasicMaterial;
      meshMaterial.color.setHex(loaded ? C.white : C.surfaceDeep);
      meshMaterial.opacity = loaded ? 1 : 0.75;
      meshMaterial.transparent = !loaded;
      chunk.mesh.visible = distance < 1.8;
      chunk.edge.visible = distance < 1.8;
      (chunk.edge.material as THREE.LineBasicMaterial).color.setHex(loaded ? C.ink : C.surfaceDeep);
      (chunk.edge.material as THREE.LineBasicMaterial).opacity = loaded ? 0.32 : 0.5;
    }
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* GPGPU ping-pong                                                     */
/* ------------------------------------------------------------------ */
function gpgpuPingPong(): Demo {
  const { scene, camera } = studio({ pos: [0, 1.7, 8.2], look: [0, 1.2, 0], fov: 26 });
  scene.background = new THREE.Color(C.bg);

  const panelGeometry = new THREE.PlaneGeometry(1.9, 1.3);
  const makePanel = (x: number) => {
    const uniforms = {
      uActive: { value: 0 },
      uHead: { value: new THREE.Vector2(0.5, 0.5) },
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
        uniform vec2 uHead;
        uniform vec3 uPaper;
        uniform vec3 uInk;
        uniform vec3 uAccent;
        varying vec2 vUv;
        void main() {
          vec2 g = fract(vUv * vec2(12.0, 8.0));
          float d = length(g - 0.5);
          float dot = smoothstep(0.30, 0.16, d);
          vec3 color = mix(uPaper, uInk, dot * 0.35);
          // only the write head is accent: one small unlit cell
          float head = smoothstep(0.075, 0.035, length((vUv - uHead) * vec2(1.6, 1.0)));
          color = mix(color, uAccent, head * uActive);
          gl_FragColor = vec4(color, 1.0);
        }
      `
    });
    const panel = new THREE.Mesh(panelGeometry, material);
    panel.position.set(x, 1.55, 0);
    scene.add(panel);
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.96, 1.36)),
      new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.3, toneMapped: false })
    );
    frame.position.set(x, 1.55, 0.005);
    scene.add(frame);
    const activeFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.02, 1.42)),
      new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.9, toneMapped: false })
    );
    activeFrame.position.set(x, 1.55, 0.01);
    scene.add(activeFrame);
    return { uniforms, activeFrame };
  };

  const a = makePanel(-1.35);
  const b = makePanel(1.35);

  const forwardCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 1.88, 0.1),
    new THREE.Vector3(0, 2.25, 0.2),
    new THREE.Vector3(0.32, 1.88, 0.1)
  ]);
  scene.add(polyline(forwardCurve.getPoints(20), C.tertiary, 0.9));
  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 1.22, 0.1),
    new THREE.Vector3(0, 0.85, 0.2),
    new THREE.Vector3(-0.32, 1.22, 0.1)
  ]);
  scene.add(polyline(backCurve.getPoints(20), C.tertiary, 0.9));

  const pulses = Array.from({ length: 2 }, () => {
    const pulse = sphere(0.07, C.accent);
    scene.add(pulse);
    return pulse;
  });

  const update = (t: number) => {
    const step = Math.floor(t * 2.4) % 2;
    a.uniforms.uActive.value = step === 0 ? 1 : 0;
    b.uniforms.uActive.value = step === 1 ? 1 : 0;
    a.uniforms.uHead.value.set(0.5 + Math.cos(t * 1.7) * 0.28, 0.5 + Math.sin(t * 2.1) * 0.3);
    b.uniforms.uHead.value.set(0.5 + Math.sin(t * 1.5 + 1) * 0.28, 0.5 + Math.cos(t * 1.9) * 0.3);
    a.activeFrame.visible = step === 0;
    b.activeFrame.visible = step === 1;

    const forward = step === 0;
    pulses.forEach((pulse, i) => {
      const p = (t * 0.8 + i * 0.4) % 1;
      const point = (forward ? forwardCurve : backCurve).getPoint(forward ? p : 1 - p);
      pulse.position.copy(point);
      pulse.scale.setScalar(0.9 + Math.sin((t + i) * 6) * 0.14);
    });
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      panelGeometry.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/* Compute shader                                                      */
/* ------------------------------------------------------------------ */
function computeShader(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [3.2, 3.0, 6.8], look: [0, 1.15, 0] });

  const nx = 5;
  const ny = 3;
  const nz = 2;
  const spacing = 0.5;
  const count = nx * ny * nz;

  const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), mat(C.white), count);
  scene.add(cells);

  const groupBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(spacing * nx + 0.35, spacing * ny + 0.35, spacing * nz + 0.35)),
    new THREE.LineBasicMaterial({ color: C.tertiary, transparent: true, opacity: 0.5, toneMapped: false })
  );
  groupBox.position.set(0, 1.15, 0);
  scene.add(groupBox);

  const dummy = new THREE.Object3D();
  const base = new THREE.Color(C.ink);
  const accent = new THREE.Color(C.accent);
  const surface = new THREE.Color(C.surfaceDeep);
  const origin = new THREE.Vector3(-(nx - 1) * spacing * 0.5, 1.15 - ((ny - 1) * spacing) * 0.5, -((nz - 1) * spacing) * 0.5);

  const update = (t: number) => {
    let index = 0;
    for (let x = 0; x < nx; x += 1) {
      for (let y = 0; y < ny; y += 1) {
        for (let z = 0; z < nz; z += 1) {
          const wave = Math.sin((x * 0.9 + y * 0.7 + z * 0.5) - t * 2.2);
          const active = wave > 0.55;
          dummy.position.set(origin.x + x * spacing, origin.y + y * spacing, origin.z + z * spacing);
          dummy.scale.setScalar(active ? 1.22 : 1);
          dummy.rotation.y = t * 0.06;
          dummy.updateMatrix();
          cells.setMatrixAt(index, dummy.matrix);
          cells.setColorAt(index, active ? accent : wave > 0 ? base : surface);
          index += 1;
        }
      }
    }
    cells.instanceMatrix.needsUpdate = true;
    if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* Occlusion culling                                                   */
/* ------------------------------------------------------------------ */
function occlusionCulling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.1, 3.4, 8.0], look: [0, 0.45, 0] });
  slab(scene, { w: 4.7, d: 2.9, r: 0.4 });

  const marker = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.3, 0.34, 3, 0.06), mat(C.ink));
  marker.position.set(-1.62, 0.15, 0.62);
  scene.add(marker);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 16), mat(C.white));
  lens.rotation.z = -Math.PI / 2;
  lens.position.set(-1.37, 0.2, 0.62);
  scene.add(lens);
  const lensDot = sphere(0.04, C.accent);
  lensDot.position.set(-1.28, 0.2, 0.62);
  scene.add(lensDot);

  const wallX = 0.32;
  const wallHalfZ = 0.85;
  const wallHeight = 1.4;
  const wall = new THREE.Mesh(new RoundedBoxGeometry(0.18, wallHeight, wallHalfZ * 2, 3, 0.05), mat(C.white));
  wall.position.set(wallX, wallHeight / 2, -0.1);
  scene.add(wall);

  const hiddenCoords: [number, number][] = [
    [1.08, -0.5],
    [1.3, -0.05],
    [1.0, 0.38]
  ];
  const visibleCoords: [number, number][] = [
    [-0.5, 1.02],
    [-0.22, -0.66]
  ];

  const hidden = hiddenCoords.map(([x, z]) => {
    const size = 0.5;
    const crate = new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 2, 0.04), mat(C.surfaceDeep, { basic: true }));
    crate.position.set(x, size / 2, z);
    scene.add(crate);
    return crate;
  });

  const visible = visibleCoords.map(([x, z]) => {
    const size = 0.44;
    const crate = new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 3, 0.06), mat(C.white));
    crate.position.set(x, size / 2, z);
    scene.add(crate);
    return crate;
  });

  const rays = Array.from({ length: hidden.length + visible.length }, () => {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6), mat(C.accent, { basic: true }));
    scene.add(ray);
    return ray;
  });
  const stops = Array.from({ length: hidden.length }, () => sphere(0.052, C.accent));
  stops.forEach((stop) => scene.add(stop));

  const source = new THREE.Vector3(-1.28, 0.2, 0.62);
  const target = new THREE.Vector3();
  const stopPoint = new THREE.Vector3();
  const place = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const delta = to.clone().sub(from);
    const length = Math.max(0.02, delta.length());
    mesh.position.copy(from).addScaledVector(delta, 0.5);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  };

  const update = (t: number) => {
    source.set(-1.28, 0.2 + Math.sin(t * 0.9) * 0.015, 0.62 + Math.sin(t * 0.55) * 0.05);
    lensDot.position.copy(source);

    hidden.forEach((crate, index) => {
      const toCrate = crate.position.clone().sub(source);
      const length = toCrate.length();
      const dir = toCrate.clone().divideScalar(length);
      // blocked: the sight ray dies on the wall's near face
      const toWall = (wallX - 0.09 - source.x) / dir.x;
      const blockedHeight = source.y + dir.y * toWall;
      const blockedDepth = source.z + dir.z * toWall;
      const isBlocked =
        toWall > 0 &&
        toWall < length &&
        blockedHeight >= 0 &&
        blockedHeight <= wallHeight &&
        Math.abs(blockedDepth + 0.1) <= wallHalfZ;
      stopPoint.copy(source).addScaledVector(dir, isBlocked ? toWall : length);
      place(rays[index], source, stopPoint);
      const stop = stops[index];
      stop.visible = isBlocked;
      stop.position.copy(stopPoint).addScaledVector(dir, -0.02);
      stop.scale.setScalar(1 + Math.sin(t * 5 + index) * 0.1);
    });

    visible.forEach((crate, index) => {
      target.copy(crate.position);
      place(rays[hidden.length + index], source, target);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* Distance-based XZ thinning                                          */
/* ------------------------------------------------------------------ */
function xzDistanceThinning(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.9, 4.4, 6.9], look: [0, 0.05, -0.3] });
  slab(scene, { w: 5.0, d: 3.7, r: 0.4 });

  const cols = 16;
  const rows = 8;
  const spacingX = 0.215;
  const rowsZ = [1.52, 1.09, 0.66, 0.23, -0.2, -0.63, -1.06, -1.49];
  const originZ = 1.74;

  const pins: { mesh: THREE.Mesh; phase: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col - (cols - 1) / 2) * spacingX + (row % 2 === 0 ? 0 : spacingX * 0.5);
      const z = rowsZ[row];
      const distance = Math.hypot(x * 0.9, z - originZ);
      const keep = distance < 0.55 ? 1 : distance > 2.3 ? 0.1 : lerp(1, 0.1, (distance - 0.55) / 1.75);
      const roll = hash(col * 7.31 + row * 19.7);
      if (roll > keep) continue;
      const height = 0.24 + hash(col * 3.1 + row * 5.7) * 0.18;
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.078, height, 0.078), mat(C.white));
      pin.position.set(x, height / 2, z);
      scene.add(pin);
      pins.push({ mesh: pin, phase: hash(col * 1.7 + row * 9.3) * Math.PI * 2 });
    }
  }

  const sweep = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.02, 6, 96, Math.PI),
    mat(C.accent, { basic: true })
  );
  sweep.rotation.x = -Math.PI / 2;
  sweep.position.set(0, 0.02, originZ);
  scene.add(sweep);


  const update = (t: number) => {
    const cycle = (t * 0.16) % 1;
    sweep.scale.setScalar(0.55 + cycle * 1.85);

    pins.forEach((pin) => {
      pin.mesh.rotation.z = Math.sin(t * 1.3 + pin.phase) * 0.05;
      pin.mesh.rotation.x = Math.cos(t * 1.1 + pin.phase) * 0.04;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* Mipmapping & texture LOD                                            */
/* ------------------------------------------------------------------ */
function mipChecker(cells: number) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  if (cells <= 1) {
    ctx.fillStyle = "#e4e4ea";
    ctx.fillRect(0, 0, size, size);
  } else {
    const cell = size / cells;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#c6c6d0";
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
  const { scene, camera } = studio({ pos: [0.6, 3.4, 7.4], look: [0, 0.05, -0.3], fov: 30 });
  slab(scene, { w: 5.2, d: 3.6, r: 0.4 });

  const tiles = [
    { z: 1.15, cells: 4 },
    { z: 0, cells: 2 },
    { z: -1.15, cells: 1 }
  ];
  const size: number = 1.1;
  const built = tiles.map((tile) => {
    const texture = mipChecker(tile.cells);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.006, tile.z);
    scene.add(mesh);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(size, size)),
      new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.35, toneMapped: false })
    );
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(0, 0.008, tile.z);
    scene.add(edge);
    return { mesh, texture };
  });

  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(size + 0.18, size + 0.18)),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.95, toneMapped: false })
  );
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = 0.012;
  scene.add(frame);

  const marker = sphere(0.085, C.accent);
  scene.add(marker);

  const update = (t: number) => {
    const cycle = (Math.sin(t * 0.55) + 1) / 2;
    const z = 1.3 - cycle * 2.6;
    const nearest = tiles.reduce(
      (best, tile, index) => (Math.abs(tile.z - z) < Math.abs(tiles[best].z - z) ? index : best),
      0
    );
    marker.position.set(0, 0.32 + Math.sin(t * 2.2) * 0.03, z);
    marker.scale.setScalar(1 + Math.sin(t * 3.4) * 0.07);
    frame.position.set(0, 0.012, tiles[nearest].z);
    frame.scale.setScalar(1 + Math.sin(t * 3.4) * 0.01);
  };

  const demo = createDemo(scene, camera, update);
  return {
    ...demo,
    dispose() {
      built.forEach((tile) => tile.texture.dispose());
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
