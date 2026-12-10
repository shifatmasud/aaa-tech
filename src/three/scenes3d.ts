import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
  OUTLINE_INK,
  axo,
  clamp,
  createDemo,
  lineMat,
  mat,
  polyline,
  ring,
  slab,
  sphere,
  studio
} from "./stage";

const UP = new THREE.Vector3(0, 1, 0);

/** thin unlit rod between two points (reads crisply at thumbnail size) */
function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const dir = b.clone().sub(a);
  const len = Math.max(0.0001, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat(color, { basic: true }));
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  return mesh;
}

function arrow3(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const group = new THREE.Group();
  const dir = b.clone().sub(a);
  const len = dir.length();
  const shaftEnd = a.clone().addScaledVector(dir.clone().normalize(), Math.max(0, len - 0.16));
  group.add(beam(a, shaftEnd, radius, color));
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 3.2, 0.17, 10), mat(color, { basic: true }));
  head.position.copy(b);
  head.quaternion.setFromUnitVectors(UP, dir.normalize());
  group.add(head);
  return group;
}

/** clean rounded studio slab under a 3D scene */
function pedestal(scene: THREE.Scene, halfWidth = 2.45) {
  return slab(scene, { w: halfWidth * 2, d: halfWidth * 1.34, r: 0.36 });
}

/* ------------------------------------------------------------------ */
/* 01 Raycasting                                                       */
/* ------------------------------------------------------------------ */
function raycasting(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.4, 3.1, 8], look: [0, 0.55, 0] });
  pedestal(scene, 2.5);

  const rockGeo = new THREE.IcosahedronGeometry(0.95, 1).toNonIndexed();
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, mat(C.white));
  rock.position.set(1.05, 0.95, -0.15);
  rock.rotation.set(0.15, 0.5, 0.05);
  scene.add(rock);

  const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.36), mat(C.ink));
  emitter.position.set(-2.0, 0.13, 0.85);
  scene.add(emitter);
  const tip = sphere(0.09, C.ink);
  tip.position.set(-2.0, 0.29, 0.85);
  scene.add(tip);

  const rayGroup = new THREE.Group();
  scene.add(rayGroup);
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 8), mat(C.accent, { basic: true }));
  rayGroup.add(ray);

  const hit = sphere(0.075, C.accent);
  scene.add(hit);
  const hitRing = ring(0.2, C.accent, 0.9);
  scene.add(hitRing);
  const normal = arrow3(new THREE.Vector3(), new THREE.Vector3(0, 0.75, 0), 0.013, C.ink);
  scene.add(normal);

  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3(-2.0, 0.3, 0.85);
  const dir = new THREE.Vector3();
  const end = new THREE.Vector3();
  const worldNormal = new THREE.Vector3();

  const placeRay = (to: THREE.Vector3) => {
    const d = to.clone().sub(origin);
    const len = Math.max(0.01, d.length());
    ray.position.copy(origin).addScaledVector(d, 0.5);
    ray.scale.y = len;
    ray.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  const update = (t: number) => {
    const target = new THREE.Vector3(
      1.05 + Math.sin(t * 0.5) * 0.5,
      0.95 + Math.sin(t * 0.63) * 0.42,
      -0.15 + Math.cos(t * 0.47) * 0.42
    );
    dir.copy(target).sub(origin).normalize();
    raycaster.set(origin, dir);
    const hits = raycaster.intersectObject(rock, false);
    end.copy(origin).addScaledVector(dir, 8);

    if (hits.length) {
      const point = hits[0].point;
      end.copy(point);
      hit.visible = true;
      hitRing.visible = true;
      normal.visible = true;
      hit.position.copy(point);
      worldNormal.copy(hits[0].face!.normal).applyQuaternion(rock.quaternion).normalize();
      hitRing.position.copy(point).addScaledVector(worldNormal, 0.01);
      hitRing.lookAt(point.clone().add(worldNormal));
      normal.position.copy(point);
      normal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), worldNormal);
      hitRing.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
    } else {
      hit.visible = false;
      hitRing.visible = false;
      normal.visible = false;
    }
    placeRay(end);
    rock.rotation.y = 0.5 + Math.sin(t * 0.12) * 0.1;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 02 Normals                                                          */
/* ------------------------------------------------------------------ */
function normals(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 3.5, 8.4], look: [0, 1.05, 0] });
  pedestal(scene, 2.45);

  const geo = new THREE.IcosahedronGeometry(1.18, 1).toNonIndexed();
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mat(C.white));
  rock.position.y = 1.18;
  scene.add(rock);

  // one crisp needle per visible facet, evenly spaced around the silhouette
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const candidates: { centre: THREE.Vector3; normal: THREE.Vector3 }[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    centre.copy(a).add(b).add(c).divideScalar(3);
    normal.copy(c).sub(b).cross(a.clone().sub(b)).normalize();
    if (normal.dot(centre) < 0) normal.negate();
    if (normal.z > 0.05 || normal.y > 0.55) candidates.push({ centre: centre.clone(), normal: normal.clone() });
  }
  candidates.sort((m, n) => n.normal.y - m.normal.y);
  const picked: typeof candidates = [];
  for (let i = 0; i < candidates.length && picked.length < 8; i += Math.max(1, Math.floor(candidates.length / 8))) {
    picked.push(candidates[i]);
  }
  for (const face of picked) {
    const from = face.centre.clone().multiplyScalar(0.99);
    const to = face.centre.clone().addScaledVector(face.normal, 0.62);
    rock.add(beam(from, to, 0.014, C.ink));
    const cap = sphere(0.034, C.ink);
    cap.position.copy(to);
    rock.add(cap);
  }

  const bulb = sphere(0.14, C.accent);
  scene.add(bulb);

  const update = (t: number) => {
    rock.rotation.y = t * 0.24;
    rock.rotation.x = Math.sin(t * 0.4) * 0.05;
    bulb.position.set(1.95 + Math.sin(t * 0.7) * 0.14, 2.0 + Math.cos(t * 0.7) * 0.14, 0.95);
    bulb.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 03 Level of detail                                                  */
/* ------------------------------------------------------------------ */
function levelOfDetail(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 3.4, 8], look: [0, 0.95, 0] });
  pedestal(scene, 2.5);

  const tiers = [0, 1, 2].map((detail, index) => {
    const segs = [5, 10, 22][detail];
    const geo = new THREE.SphereGeometry(0.5, segs, Math.max(4, Math.round(segs * 0.66)));
    const mesh = new THREE.Mesh(geo, mat(C.white));
    mesh.position.set(-1.45 + index * 1.45, 0.52, 0);
    mesh.rotation.y = 0.4;
    scene.add(mesh);
    const base = ring(0.56, C.surfaceDeep, 0.9);
    base.position.set(mesh.position.x, 0.004, 0);
    scene.add(base);
    const active = ring(0.56, C.accent, 0.95);
    active.position.set(mesh.position.x, 0.006, 0);
    active.visible = false;
    scene.add(active);
    return { mesh, base, active };
  });

  const update = (t: number) => {
    const active = Math.floor(t / 2.4) % 3;
    tiers.forEach((tier, index) => {
      const isActive = index === active;
      tier.active.visible = isActive;
      tier.active.scale.setScalar(1 + Math.sin(t * 3) * 0.03);
      tier.mesh.position.y = 0.52 + (isActive ? 0.04 + Math.sin(t * 3) * 0.02 : 0);
      tier.mesh.rotation.y = 0.4 + t * (isActive ? 0.5 : 0.14);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 04 Frustum culling                                                  */
/* ------------------------------------------------------------------ */
function frustumCulling(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [2.6, 4.0, 7.4], look: [0, 0.12, -0.1] });

  const board = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 3.1), mat(C.surface, { basic: true }));
  board.position.set(0, -0.04, -0.1);
  scene.add(board);

  const boxes: { mesh: THREE.Mesh; x: number; z: number }[] = [];
  const coords = [
    [-1.5, 0.15],
    [-0.5, 0.15],
    [0.5, 0.15],
    [1.5, 0.15],
    [-1.5, -1.0],
    [-0.5, -1.0],
    [0.5, -1.0],
    [1.5, -1.0]
  ];
  coords.forEach(([x, z], i) => {
    const height = i % 2 === 0 ? 0.72 : 0.56;
    const geo = new RoundedBoxGeometry(0.68, height, 0.68, 3, 0.09);
    const mesh = new THREE.Mesh(geo, mat(C.white, { own: true }));
    mesh.position.set(x, height / 2, z - 0.2);
    scene.add(mesh);
    boxes.push({ mesh, x, z: z - 0.2 });
  });

  const apex = new THREE.Vector3(0, 0.05, 1.55);
  const spread = 1.75;
  const farZ = -1.55;
  const depth = farZ - apex.z;
  const wedgeGeo = new THREE.BufferGeometry();
  wedgeGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0, -spread, 0, depth, spread, 0, depth], 3)
  );
  wedgeGeo.setIndex([0, 1, 2]);
  const wedgeEdge = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-spread, 0, depth),
      new THREE.Vector3(spread, 0, depth),
      new THREE.Vector3(0, 0, 0)
    ]),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.95 })
  );
  wedgeEdge.material.toneMapped = false;

  const apexDot = sphere(0.075, C.accent);

  const pivot = new THREE.Group();
  pivot.position.copy(apex);
  pivot.add(wedgeEdge, apexDot);
  scene.add(pivot);

  const insideTest = (x: number, z: number, angle: number) => {
    const dx = x - apex.x;
    const dz = z - apex.z;
    const localX = dx * Math.cos(angle) - dz * Math.sin(angle);
    const localZ = dx * Math.sin(angle) + dz * Math.cos(angle);
    if (localZ > 0 || localZ < depth) return false;
    const p = localZ / depth;
    return Math.abs(localX) < spread * p + 0.2;
  };

  const update = (t: number) => {
    const angle = Math.sin(t * 0.45) * 0.55;
    pivot.rotation.y = angle;
    apexDot.rotation.y = 0;
    boxes.forEach((item) => {
      const inside = insideTest(item.x, item.z, angle);
      const body = item.mesh.material as THREE.MeshLambertMaterial;
      body.color.setHex(inside ? C.white : C.surfaceDeep);
      body.opacity = inside ? 1 : 0.55;
      body.transparent = !inside;
      body.depthWrite = inside;

    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 05 Fragment shader                                                  */
/* ------------------------------------------------------------------ */
function fragmentShader(): Demo {
  const { scene, camera } = studio({ pos: [0, 0, 8], look: [0, 0, 0], fov: 30, lights: false });

  const uniforms = {
    uTime: { value: 0 },
    uPaper: { value: new THREE.Color(C.bg) },
    uAccent: { value: new THREE.Color(C.accent) }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPaper;
      uniform vec3 uAccent;
      varying vec2 vUv;

      void main() {
        // aspect-corrected coordinate space, disc of radius R
        vec2 p = (vUv - 0.5) * vec2(1.6, 1.0) * 1.62;
        float R = 0.58;
        float r = length(p) / R;
        float edge = smoothstep(0.008, 0.0, r - 1.0);
        vec2 n2 = p / R;
        float z = sqrt(max(0.0, 1.0 - dot(n2, n2)));
        vec3 N = vec3(n2, z);
        vec3 L = normalize(vec3(-0.55, 0.62, 0.62));
        float lambert = clamp(dot(N, L), 0.0, 1.0);
        float shade = 0.42 + 0.58 * lambert;
        shade = shade < 0.62 ? 0.8 : shade < 0.86 ? 0.92 : 1.0;
        vec3 body = vec3(shade);
        // rim light keeps the silhouette crisp on paper
        body += vec3(0.05) * pow(1.0 - z, 3.0);

        // one pure unlit accent contour: the light terminator
        float terminator = smoothstep(0.045, 0.0, abs(dot(N, L) - 0.08));
        vec3 color = mix(uPaper, body, edge);
        color = mix(color, uAccent, terminator * edge);
        // crisp ink rim, like the outlined solids around it
        float rim = smoothstep(0.012, 0.0, abs(r - 1.0));
        color = mix(color, vec3(0.2, 0.169, 0.161), rim);

        gl_FragColor = vec4(color, 1.0);
      }
    `
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  quad.frustumCulled = false;
  scene.add(quad);

  return {
    scene,
    camera,
    update: (t: number) => {
      uniforms.uTime.value = t;
      uniforms.uAccent.value.setHex(C.accent);
    },
    dispose() {
      quad.geometry.dispose();
      material.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 06 Vertex shader                                                    */
/* ------------------------------------------------------------------ */
function vertexShader(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 5.4, 5.6], look: [0, 0.9, 0] });

  const geometry = new THREE.PlaneGeometry(5.0, 3.3, 44, 26);
  geometry.rotateX(-Math.PI / 2);

  const waveHeight = (x: number, z: number, t: number) => {
    const falloff = Math.max(0, 1 - Math.hypot(x / 2.5, z / 1.7));
    return (
      (Math.sin(x * 1.5 + t * 1.1) * 0.3 + Math.sin(z * 2.1 - t * 1.4) * 0.18 + Math.sin((x + z) * 2.8 + t * 0.7) * 0.07) *
      falloff *
      falloff
    );
  };

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPaper: { value: new THREE.Color(C.bg) },
      uLine: { value: new THREE.Color(C.light) }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vHeight;
      void main() {
        vec3 p = position;
        float falloff = max(0.0, 1.0 - length(vec2(p.x / 2.3, p.z / 1.45)));
        float h = (sin(p.x * 1.5 + uTime * 1.1) * 0.38
                 + sin(p.z * 2.1 - uTime * 1.4) * 0.22
                 + sin((p.x + p.z) * 2.8 + uTime * 0.7) * 0.09) * falloff;
        p.y += h;
        vHeight = h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaper;
      uniform vec3 uLine;
      varying float vHeight;
      void main() {
        // flat neutral diagram: white crest, soft grey trough, no dark mud
        float h = smoothstep(-0.25, 0.28, vHeight);
        vec3 color = mix(vec3(0.898, 0.898, 0.917), vec3(1.0), h);
        gl_FragColor = vec4(color, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.95;
  scene.add(mesh);


  // accent dots ride the crests: vertex-shader output made visible
  const crestDots = Array.from({ length: 8 }, () => {
    const dot = sphere(0.045, C.accent);
    dot.position.copy(mesh.position);
    scene.add(dot);
    return dot;
  });

  const peaks = [
    [1.95, 0.3],
    [-0.55, 1.2],
    [1.15, -0.85],
    [-2.05, -0.35],
    [0.2, -1.3],
    [2.25, 1.1],
    [-1.3, 0.75],
    [0.85, 1.55]
  ];

  const update = (t: number) => {
    material.uniforms.uTime.value = t;
    peaks.forEach(([x, z], i) => {
      crestDots[i].position.set(x, waveHeight(x, z, t) + 0.95 + 0.03, z);
    });
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 07 Billboarding                                                     */
/* ------------------------------------------------------------------ */
function billboarding(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.3, 8.2], look: [0, 0.95, 0], fov: 26 });
  pedestal(scene, 1.95);

  const makeCharacter = (x: number) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.94, 0.5), mat(C.white));
    body.position.y = 0.47;
    group.add(body);
    const head = sphere(0.22, C.ink);
    head.position.y = 1.16;
    group.add(head);
    group.position.x = x;
    scene.add(group);
    const barHolder = new THREE.Group();
    barHolder.position.y = 1.62;
    scene.add(barHolder);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.24), mat(C.ink, { basic: true }));
    barHolder.add(back);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.12), mat(C.accent, { basic: true }));
    fill.position.set(-0.12, 0, 0.005);
    barHolder.add(fill);
    return { group, barHolder };
  };

  const left = makeCharacter(-1.45);
  const right = makeCharacter(1.45);

  const update = (t: number) => {
    const orbit = Math.sin(t * 0.3) * 0.62;
    camera.position.set(Math.sin(orbit) * 8.0, 2.35 + Math.sin(t * 0.5) * 0.08, Math.cos(orbit) * 8.0);
    camera.lookAt(0, 0.95, 0);

    left.group.rotation.y = t * 0.8;
    left.barHolder.position.x = left.group.position.x;
    left.barHolder.rotation.y = left.group.rotation.y;

    right.group.rotation.y = 0;
    right.barHolder.position.set(right.group.position.x, 1.62, Math.sin(t * 0.6) * 0.2);
    right.barHolder.lookAt(camera.position);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 08 Quaternions                                                      */
/* ------------------------------------------------------------------ */
function quaternions(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 2.6, 8.2], look: [0, 1.25, 0] });

  const end = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.4, (137 * Math.PI) / 180, Math.PI * 0.18));
  const start = new THREE.Quaternion();

  const makeShip = (x: number, tipColor: number) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 4), mat(C.white));
    body.rotation.z = -Math.PI / 2;
    group.add(body);
    const tip = sphere(0.095, tipColor);
    tip.position.x = 0.58;
    group.add(tip);
    group.position.set(x, 1.35, 0);
    scene.add(group);
    return group;
  };

  const leftShip = makeShip(-1.35, C.ink);
  const rightShip = makeShip(1.35, C.accent);

  const tipOffset = new THREE.Vector3(0.86, 0, 0);
  const sample = (slerp: boolean, count = 72) => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= count; i += 1) {
      const s = i / count;
      const q = new THREE.Quaternion();
      if (slerp) {
        q.copy(start).slerp(end, s);
      } else {
        const e = new THREE.Euler().setFromQuaternion(end);
        q.setFromEuler(new THREE.Euler(e.x * s, e.y * s * 2.4, e.z * s));
      }
      points.push(tipOffset.clone().applyQuaternion(q));
    }
    return points;
  };

  const slerpPath = sample(true).map((p) => p.add(rightShip.position));
  const eulerPath = sample(false).map((p) => p.add(leftShip.position));
  scene.add(polyline(eulerPath, C.secondary, 0.7));
  scene.add(polyline(slerpPath, C.accent, 1));

  const update = (t: number) => {
    const cycle = 4.0;
    const p = (t % cycle) / cycle;
    const turn = clamp((p - 0.15) / 0.55);
    const eased = turn * turn * (3 - 2 * turn);

    const e = new THREE.Euler().setFromQuaternion(end);
    const qEuler = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.x * eased, e.y * eased * 2.4, e.z * eased));
    const qSlerp = start.clone().slerp(end, eased);
    leftShip.quaternion.copy(qEuler);
    rightShip.quaternion.copy(qSlerp);

    leftShip.position.y = 1.35 + Math.sin(t * 0.8) * 0.03;
    rightShip.position.y = 1.35 + Math.sin(t * 0.8 + Math.PI) * 0.03;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 09 Z-fighting                                                       */
/* ------------------------------------------------------------------ */
function checkerTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 192, 192);
  ctx.fillStyle = "#dedee5";
  const cell = 32;
  for (let y = 0; y < 6; y += 1) {
    for (let x = 0; x < 6; x += 1) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function zFighting(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.9, 7.6], look: [0, 0.25, 0], fov: 28 });
  scene.background = new THREE.Color(C.bg);
  slab(scene, { w: 5.4, d: 3.2, r: 0.42 });
  const perspective = camera as THREE.PerspectiveCamera;
  perspective.near = 0.5;
  perspective.far = 30;
  perspective.updateProjectionMatrix();

  const texture = checkerTexture();

  for (const x of [-1.45, 1.45]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.3, 2.0), mat(C.white));
    slab.position.set(x, 0.15, 0);
    scene.add(slab);
  }

  const leftDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
  );
  leftDecal.rotation.x = -Math.PI / 2;
  leftDecal.position.set(-1.45, 0.301, 0);
  scene.add(leftDecal);

  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), mat(C.accent, { basic: true }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(-1.45, 0.303, 0);
  scene.add(mark);

  const rightDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: texture,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
      toneMapped: false
    })
  );
  rightDecal.rotation.x = -Math.PI / 2;
  rightDecal.position.set(1.45, 0.301, 0);
  scene.add(rightDecal);

  const update = (t: number) => {
    const jitter = Math.sin(t * 31) * Math.sin(t * 6.1) * 0.006;
    camera.position.x = jitter;
    camera.position.y = 2.9 + jitter * 0.6;
    camera.lookAt(0, 0.25, 0);
    leftDecal.position.y = 0.301 + jitter * 0.2;
  };

  const demo = createDemo(scene, camera, update);
  return {
    ...demo,
    dispose() {
      texture.dispose();
      demo.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 10 Octahedral impostor                                              */
/* ------------------------------------------------------------------ */
function makeAtlas(size = 512, cells = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cell = size / cells;

  for (let row = 0; row < cells; row += 1) {
    for (let col = 0; col < cells; col += 1) {
      const cx = col * cell + cell / 2;
      const baseY = row * cell + cell * 0.86;
      const squash = 1 - row * 0.04;
      const lean = (col - (cells - 1) / 2) * 0.035 * cell;

      // trunk
      ctx.fillStyle = "rgb(10,10,10)";
      ctx.fillRect(cx - cell * 0.03 + lean, baseY - cell * 0.28, cell * 0.06, cell * 0.28);

      // canopy: two crisp stacked triangles, the classic tree silhouette
      ctx.fillStyle = "rgb(16,16,16)";
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.4, baseY - cell * 0.8);
      ctx.lineTo(cx + cell * 0.32 * squash + lean, baseY - cell * 0.4);
      ctx.lineTo(cx - cell * 0.32 * squash + lean, baseY - cell * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgb(10,10,10)";
      ctx.beginPath();
      ctx.moveTo(cx + lean * 1.8, baseY - cell * 0.66);
      ctx.lineTo(cx + cell * 0.24 * squash + lean, baseY - cell * 0.3);
      ctx.lineTo(cx - cell * 0.24 * squash + lean, baseY - cell * 0.3);
      ctx.closePath();
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function octahedralImpostor(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.7, 3.0, 8.2], look: [0.25, 1.0, 0] });
  pedestal(scene, 2.5);

  const texture = makeAtlas(512, 4);

  const billboardMap = texture.clone();
  billboardMap.needsUpdate = true;
  billboardMap.repeat.set(1 / 4, 1 / 4);
  billboardMap.offset.set(1 / 4, 1 / 4);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: billboardMap,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
      toneMapped: false
    })
  );
  quad.position.set(-0.1, 1.18, 0.05);
  scene.add(quad);

  // one clean hemisphere arc over the hero
  const arcPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 64; i += 1) {
    const a = (i / 64) * Math.PI;
    arcPoints.push(new THREE.Vector3(Math.cos(a) * 1.8, Math.sin(a) * 1.6 + 0.02, -0.25));
  }
  scene.add(polyline(arcPoints, C.secondary, 0.7));

  const fixedMarker = sphere(0.05, C.ink);
  fixedMarker.position.set(1.52, 1.35, -0.2);
  scene.add(fixedMarker);

  const viewMarker = sphere(0.09, C.accent);
  scene.add(viewMarker);
  const viewRing = ring(0.19, C.accent, 0.6);
  scene.add(viewRing);

  const plate = new THREE.Group();
  const plateSize = 1.5;
  plate.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(plateSize, plateSize),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false })
    )
  );
  plate.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(plateSize, plateSize)),
      lineMat(C.ink, 0.22)
    )
  );
  const gridLines: THREE.Vector3[] = [];
  for (let i = 1; i < 4; i += 1) {
    const p = -plateSize / 2 + (i / 4) * plateSize;
    gridLines.push(new THREE.Vector3(p, -plateSize / 2, 0.002), new THREE.Vector3(p, plateSize / 2, 0.002));
    gridLines.push(new THREE.Vector3(-plateSize / 2, p, 0.002), new THREE.Vector3(plateSize / 2, p, 0.002));
  }
  plate.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridLines), lineMat(C.ink, 0.16)));
  plate.position.set(2.25, 1.25, -0.8);
  plate.rotation.y = -0.5;
  scene.add(plate);

  const dir = new THREE.Vector3();

  const update = (t: number) => {
    const azimuth = t * 0.55;
    const elevation = 0.62 + Math.sin(t * 0.4) * 0.16;
    const mx = Math.cos(azimuth) * Math.cos(elevation) * 1.8;
    const my = Math.sin(elevation) * 1.6 + 0.02;
    const mz = Math.sin(azimuth) * Math.cos(elevation) * 1.8 * 0.5 - 0.25;
    viewMarker.position.set(mx, my, mz);
    viewRing.position.copy(viewMarker.position);
    viewRing.lookAt(camera.position);
    viewRing.scale.setScalar(1 + Math.sin(t * 3) * 0.08);

    dir.set(mx + 0.1, my - 1.18, mz).normalize();
    const u = Math.atan2(dir.x, dir.z) / (Math.PI * 2) + 0.5;
    const v = clamp(dir.y * 0.8 + 0.5, 0, 0.999);
    billboardMap.offset.set(Math.floor(u * 4) / 4, Math.floor(v * 4) / 4);
    quad.position.y = 1.18 + Math.sin(t * 0.9) * 0.015;
    plate.rotation.y = -0.5 + Math.sin(t * 0.3) * 0.04;
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      texture.dispose();
      billboardMap.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/* 11 Parallax occlusion mapping                                       */
/* ------------------------------------------------------------------ */
function parallaxOcclusionMapping(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.85, 2.9, 7.8], look: [0, 0.6, 0] });
  slab(scene, { w: 4.9, d: 3.2, r: 0.42 });

  // a heightfield carved into four crisp stepped blocks inside a neat tray
  const tray = new THREE.Mesh(new RoundedBoxGeometry(3.1, 0.08, 2.5, 3, 0.05), mat(C.surfaceDeep));
  tray.position.y = 0.04;
  scene.add(tray);

  const steps = [
    { x: -1.11, height: 1.16, color: C.white },
    { x: -0.37, height: 0.58, color: C.surfaceDeep },
    { x: 0.37, height: 0.86, color: C.white },
    { x: 1.11, height: 0.44, color: C.surfaceDeep }
  ];
  const halfWidth = 0.365;
  const halfDepth = 0.62;
  steps.forEach((step) => {
    const mesh = new THREE.Mesh(
      new RoundedBoxGeometry(halfWidth * 2, step.height, halfDepth * 2, 3, 0.045),
      mat(step.color)
    );
    mesh.position.set(step.x, step.height / 2, 0);
    scene.add(mesh);
  });
  const heightAt = (x: number, z: number) => {
    if (Math.abs(z) > halfDepth) return 0.08;
    for (const step of steps) {
      if (Math.abs(x - step.x) <= halfWidth) return step.height;
    }
    return 0.08;
  };

  const dir = new THREE.Vector3(0.62, -0.7, -0.24).normalize();
  const origin = new THREE.Vector3();
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), mat(C.accent, { basic: true }));
  scene.add(ray);
  const hitDot = sphere(0.085, C.accent);
  scene.add(hitDot);
  const stepDots = Array.from({ length: 7 }, () => {
    const dot = sphere(0.024, C.accent);
    scene.add(dot);
    return dot;
  });

  const probe = new THREE.Vector3();

  const update = (t: number) => {
    origin.set(-1.85 + Math.sin(t * 0.3) * 0.12, 2.15 + Math.sin(t * 0.42) * 0.16, 0.52);

    let previous = 0;
    let hitT = 2.6;
    for (let i = 1; i <= 52; i += 1) {
      const distance = i * 0.05;
      probe.copy(origin).addScaledVector(dir, distance);
      if (probe.y <= heightAt(probe.x, probe.z)) {
        hitT = distance;
        break;
      }
      previous = distance;
    }
    let lo = Math.max(0, previous - 0.05);
    let hi = hitT;
    for (let i = 0; i < 14; i += 1) {
      const mid = (lo + hi) / 2;
      probe.copy(origin).addScaledVector(dir, mid);
      if (probe.y <= heightAt(probe.x, probe.z)) hi = mid;
      else lo = mid;
    }
    hitT = hi;

    ray.position.copy(origin).addScaledVector(dir, hitT / 2);
    ray.scale.y = Math.max(0.02, hitT);
    ray.quaternion.setFromUnitVectors(UP, dir);

    const spacing = 0.17;
    const used = Math.min(stepDots.length, Math.floor(hitT / spacing));
    stepDots.forEach((dot, index) => {
      if (index >= used) {
        dot.visible = false;
        return;
      }
      dot.visible = true;
      dot.position.copy(origin).addScaledVector(dir, spacing * (index + 1));
      const pulse = Math.max(0, Math.sin(t * 4.6 - index * 0.85));
      dot.scale.setScalar(0.75 + pulse * 0.7);
    });

    hitDot.position.copy(origin).addScaledVector(dir, hitT);
    hitDot.scale.setScalar(1 + Math.sin(t * 4.6) * 0.08);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 12 Raymarching (SDF)                                                */
/* ------------------------------------------------------------------ */
function raymarching(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.3, 3.5, 8.0], look: [0.1, 0.6, 0] });
  slab(scene, { w: 4.9, d: 3.0, r: 0.4 });

  const radius = 0.3;
  const axisA = new THREE.Vector3(0.82, 0.3, -0.15);
  const axisB = new THREE.Vector3(0.82, 1.0, -0.15);
  const ab = axisB.clone().sub(axisA);

  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(radius, 0.7, 8, 24), mat(C.white));
  capsule.position.set(0.82, 0.65, -0.15);
  scene.add(capsule);

  const ap = new THREE.Vector3();
  const sdf = (p: THREE.Vector3) => {
    ap.copy(p).sub(axisA);
    const h = clamp(ap.dot(ab) / ab.lengthSq(), 0, 1);
    const dx = ap.x - ab.x * h;
    const dy = ap.y - ab.y * h;
    const dz = ap.z - ab.z * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - radius;
  };

  // crisp billboard circle for each step's distance sphere
  const circlePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 64; i += 1) {
    const a = (i / 64) * Math.PI * 2;
    circlePoints.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
  }
  const rings = Array.from({ length: 5 }, () => {
    const material = new THREE.LineBasicMaterial({ color: C.secondary, transparent: true, opacity: 0.55, toneMapped: false });
    const ringLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circlePoints), material);
    scene.add(ringLine);
    return ringLine;
  });

  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 8), mat(C.accent, { basic: true }));
  scene.add(ray);
  const hitDot = sphere(0.065, C.accent);
  scene.add(hitDot);

  const origin = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const walker = new THREE.Vector3();

  const update = (t: number) => {
    origin.set(-1.35, 0.86 + Math.sin(t * 0.4) * 0.04, 0.55);
    aim.set(0.82, 0.7 + Math.sin(t * 0.5) * 0.04, -0.15);
    dir.copy(aim).sub(origin).normalize();
    walker.copy(origin);
    for (let i = 0; i < 24; i += 1) {
      const distance = sdf(walker);
      if (distance < 0.015) break;
      walker.addScaledVector(dir, Math.max(distance, 0.03));
    }

    const hit = walker;
    const travelled = Math.max(0.02, origin.distanceTo(hit));
    ray.position.copy(origin).addScaledVector(dir, travelled / 2);
    ray.scale.y = travelled;
    ray.quaternion.setFromUnitVectors(UP, dir);
    hitDot.position.copy(hit);
    hitDot.scale.setScalar(1 + Math.sin(t * 5) * 0.08);

    // five marching samples behind the hit, each ring as big as its distance
    const back = [1.05, 0.74, 0.48, 0.27, 0.11];
    const active = Math.floor(t * 1.9) % back.length;
    rings.forEach((ringLine, index) => {
      const gap = back[index];
      if (gap >= travelled) {
        ringLine.visible = false;
        return;
      }
      ringLine.visible = true;
      const point = origin.clone().addScaledVector(dir, travelled - gap);
      ringLine.position.copy(point);
      ringLine.quaternion.copy(camera.quaternion);
      const radius = clamp(Math.abs(sdf(point)), 0.05, 0.62);
      ringLine.scale.setScalar(radius * (index === active ? 1.04 + Math.sin(t * 6) * 0.03 : 1));
      const material = ringLine.material as THREE.LineBasicMaterial;
      material.color.setHex(index === active ? C.accent : C.secondary);
      material.opacity = index === active ? 0.95 : 0.5;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 13 Software analytic raytracing                                     */
/* ------------------------------------------------------------------ */
function analyticRaytracing(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.4, 8.0], look: [0.05, 0.6, 0] });
  slab(scene, { w: 4.9, d: 3.1, r: 0.4 });

  const centre = new THREE.Vector3(0.45, 0.75, -0.1);
  const radius = 0.75;
  const ball = sphere(radius, C.white);
  ball.position.copy(centre);
  scene.add(ball);

  const incoming = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 8), mat(C.accent, { basic: true }));
  const bounce = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 8), mat(C.accent, { basic: true }));
  scene.add(incoming, bounce);

  const normalTick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6), mat(C.ink, { basic: true }));
  scene.add(normalTick);

  const hitDot = sphere(0.08, C.accent);
  scene.add(hitDot);

  const arcPoints = Array.from({ length: 26 }, () => new THREE.Vector3());
  const arc = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPoints),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.9, toneMapped: false })
  );
  scene.add(arc);

  const origin = new THREE.Vector3(-2.2, 1.72, -0.35);
  const aim = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const oc = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const reflected = new THREE.Vector3();
  const arcDir = new THREE.Vector3();

  const place = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const delta = to.clone().sub(from);
    const length = Math.max(0.02, delta.length());
    mesh.position.copy(from).addScaledVector(delta, 0.5);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(UP, delta.normalize());
  };

  const update = (t: number) => {
    // aim point sweeps across the upper-left face of the sphere
    aim.set(centre.x + 0.02, centre.y + 0.62 + Math.sin(t * 0.45) * 0.06, centre.z + 0.3);
    dir.copy(aim).sub(origin).normalize();

    oc.copy(origin).sub(centre);
    const b = oc.dot(dir);
    const c = oc.dot(oc) - radius * radius;
    const discriminant = b * b - c;
    if (discriminant <= 0) return;
    const distance = -b - Math.sqrt(discriminant);
    if (distance <= 0) return;

    hit.copy(origin).addScaledVector(dir, distance);
    normal.copy(hit).sub(centre).normalize();
    reflected.copy(dir).addScaledVector(normal, -2 * dir.dot(normal)).normalize();

    place(incoming, origin, hit);
    place(bounce, hit, hit.clone().addScaledVector(reflected, 1.45));
    place(normalTick, hit, hit.clone().addScaledVector(normal, 0.38));
    hitDot.position.copy(hit);
    hitDot.scale.setScalar(1 + Math.sin(t * 5.5) * 0.08);

    const from = dir.clone().multiplyScalar(-1);
    for (let i = 0; i < arcPoints.length; i += 1) {
      const s = i / (arcPoints.length - 1);
      arcDir.copy(from).lerp(reflected, s).normalize();
      arcPoints[i].copy(hit).addScaledVector(arcDir, 0.4);
    }
    const attribute = arc.geometry.getAttribute("position") as THREE.BufferAttribute;
    arcPoints.forEach((point, index) => attribute.setXYZ(index, point.x, point.y, point.z));
    attribute.needsUpdate = true;
    arc.geometry.computeBoundingSphere();
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 14 Global illumination                                              */
/* ------------------------------------------------------------------ */
function globalIllumination(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.5, 3.4, 8.0], look: [0, 0.6, 0] });
  slab(scene, { w: 5.2, d: 3.2, r: 0.42 });

  const wall = new THREE.Mesh(new RoundedBoxGeometry(1.35, 1.5, 0.24, 3, 0.06), mat(C.white));
  wall.position.set(-0.78, 0.75, -0.72);
  scene.add(wall);

  const crate = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.78, 0.78, 3, 0.08), mat(C.surface));
  crate.position.set(0.92, 0.39, 0.55);
  scene.add(crate);

  const lightPos = new THREE.Vector3(-0.25, 2.5, 0.98);
  const wallHit = new THREE.Vector3(-0.8, 1.12, -0.58);
  const targets = [
    new THREE.Vector3(0.52, 0.16, 0.28),
    new THREE.Vector3(0.52, 0.42, 0.58),
    new THREE.Vector3(0.68, 0.76, 0.46)
  ];

  const light = sphere(0.095, C.accent);
  light.position.copy(lightPos);
  scene.add(light);

  scene.add(arrow3(lightPos, wallHit, 0.013, C.accent));
  targets.forEach((target) => scene.add(arrow3(wallHit, target, 0.012, C.accent)));

  // soft reflected wash where the bounce lands on the shaded crate
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.62),
    mat(C.accent, { basic: true, opacity: 0.2 })
  );
  wash.rotation.y = -Math.PI / 2;
  wash.position.set(0.525, 0.42, 0.55);
  scene.add(wash);

  const pulsePrimary = sphere(0.045, C.accent);
  const pulseBounce = Array.from({ length: 3 }, () => sphere(0.038, C.accent));
  scene.add(pulsePrimary, ...pulseBounce);

  const update = (t: number) => {
    light.position.y = lightPos.y + Math.sin(t * 1.1) * 0.03;
    light.scale.setScalar(1 + Math.sin(t * 3) * 0.05);

    const primary = (t * 0.55) % 1;
    pulsePrimary.position.copy(lightPos).lerp(wallHit, primary);
    pulsePrimary.visible = primary < 0.98;

    pulseBounce.forEach((pulse, index) => {
      const s = (t * 0.42 + index * 0.33) % 1;
      pulse.position.copy(wallHit).lerp(targets[index], s);
      pulse.visible = s < 0.98;
      pulse.scale.setScalar(1 + Math.sin(t * 5 + index) * 0.1);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 15 Subsurface scattering                                            */
/* ------------------------------------------------------------------ */
function subsurfaceScattering(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.4, 8.0], look: [0, 0.72, 0] });
  slab(scene, { w: 4.9, d: 3.1, r: 0.4 });

  const tilt = -0.34;
  const form = new THREE.Mesh(new RoundedBoxGeometry(1.6, 1.7, 0.4, 4, 0.19), mat(C.white));
  form.position.set(0.12, 0.85, 0.2);
  form.rotation.y = tilt;
  scene.add(form);

  const normal = new THREE.Vector3(Math.sin(tilt), 0, Math.cos(tilt));
  const front = form.position.clone().addScaledVector(normal, 0.225);
  const back = form.position.clone().addScaledVector(normal, -0.215);

  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 48),
    mat(C.accent, { basic: true, opacity: 0.2 })
  );
  halo.scale.set(0.6, 1.25, 1);
  halo.position.copy(front).addScaledVector(normal, 0.004);
  halo.rotation.y = tilt;
  scene.add(halo);

  const core = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.98, 0.026, 3, 0.06), mat(C.accent, { basic: true }));
  core.position.copy(front).addScaledVector(normal, 0.016);
  core.rotation.y = tilt;
  scene.add(core);

  const lightHome = new THREE.Vector3(-0.72, 1.78, -0.9);
  const light = sphere(0.18, C.accent);
  light.position.copy(lightHome);
  scene.add(light);

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 8), mat(C.accent, { basic: true }));
  scene.add(beam);

  const place = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const delta = to.clone().sub(from);
    const length = Math.max(0.02, delta.length());
    mesh.position.copy(from).addScaledVector(delta, 0.5);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(UP, delta.normalize());
  };

  const update = (t: number) => {
    light.position.set(lightHome.x, lightHome.y + Math.sin(t * 1.2) * 0.04, lightHome.z);
    light.scale.setScalar(1 + Math.sin(t * 3.2) * 0.05);
    place(beam, light.position, back.clone().setY(back.y + 0.42));
    core.scale.x = 1 + Math.sin(t * 2.4) * 0.14;
    halo.scale.x = 1 + Math.sin(t * 2.4) * 0.08;
    form.rotation.y = tilt + Math.sin(t * 0.5) * 0.025;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 16 Volumetrics                                                      */
/* ------------------------------------------------------------------ */
function volumetrics(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.4, 3.6, 7.8], look: [0, 0.78, 0] });
  slab(scene, { w: 4.8, d: 3.0, r: 0.42 });

  const levels = [
    { radius: 1.06, y: 0.28 },
    { radius: 0.8, y: 0.6 },
    { radius: 0.55, y: 0.92 }
  ];
  const discs = levels.map((level) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(level.radius, level.radius, 0.09, 56), mat(C.surface));
    disc.position.set(0, level.y, 0);
    scene.add(disc);
    return disc;
  });

  const apex = new THREE.Vector3(0, 1.72, 0);
  const light = sphere(0.11, C.accent);
  light.position.copy(apex);
  scene.add(light);

  [0, Math.PI].forEach((angle) => {
    const rim = new THREE.Vector3(Math.cos(angle) * levels[0].radius, levels[0].y, Math.sin(angle) * levels[0].radius);
    const delta = rim.clone().sub(apex);
    const edge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 1, 6),
      mat(C.accent, { basic: true, opacity: 0.6 })
    );
    edge.position.copy(apex).addScaledVector(delta, 0.5);
    edge.scale.y = delta.length();
    edge.quaternion.setFromUnitVectors(UP, delta.clone().normalize());
    scene.add(edge);
  });


  const shafts = levels.map((level) => {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(level.radius * 0.94, 0.008, 6, 72),
      mat(C.accent, { basic: true, opacity: 0.45 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, level.y + 0.05, 0);
    scene.add(rim);
    return rim;
  });

  const update = (t: number) => {
    discs.forEach((disc, index) => {
      disc.position.y = levels[index].y + Math.sin(t * 0.7 - index * 0.8) * 0.018;
    });
    light.position.y = apex.y + Math.sin(t * 1.1) * 0.03;
    light.scale.setScalar(1 + Math.sin(t * 3.4) * 0.06);
    shafts.forEach((shaft, index) => {
      shaft.position.y = discs[index].position.y + 0.055;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 17 Exponential fog                                                  */
/* ------------------------------------------------------------------ */
function exponentialFog(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0.9, 3.0, 7.6], look: [0, 0.7, -0.1] });
  slab(scene, { w: 5.2, d: 3.8, r: 0.42, color: C.surface });

  const white = new THREE.Color(C.white);
  const mist = new THREE.Color(C.surface);

  [-1.35, -0.68, 0, 0.68, 1.35].forEach((z, index) => {
    const depth = (1.55 - z) / 2.9;
    const height = 1.72 - index * 0.22;
    const material = new THREE.MeshToonMaterial({ color: C.white });
    material.toneMapped = false;
    material.color.copy(white).lerp(mist, Math.min(1, depth * 1.15));
    material.opacity = 1 - 0.5 * depth;
    material.transparent = material.opacity < 0.95;
    const pillar = new THREE.Mesh(new RoundedBoxGeometry(0.56, height, 0.56, 3, 0.06), material);
    pillar.position.set(index % 2 === 0 ? 0.08 : 0.32, height / 2, z);
    scene.add(pillar);
  });

  // exponential falloff curve standing along the right edge of the slab
  const curvePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i += 1) {
    const z = 1.55 - (i / 48) * 3.1;
    const rise = 1 - Math.exp(-2.0 * (1.55 - z));
    curvePoints.push(new THREE.Vector3(1.78, 0.04 + rise * 1.5, z));
  }
  scene.add(polyline(curvePoints, C.accent, 1));

  scene.add(
    polyline(
      [new THREE.Vector3(1.78, 0.02, 1.55), new THREE.Vector3(1.78, 0.02, -1.55)],
      C.secondary,
      0.45
    )
  );

  const marker = sphere(0.07, C.accent);
  scene.add(marker);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), mat(C.accent, { basic: true }));
  scene.add(stem);

  const update = (t: number) => {
    const p = (t * 0.12) % 1;
    const z = 1.55 - p * 3.1;
    const rise = 1 - Math.exp(-2.0 * (1.55 - z));
    marker.position.set(1.78, 0.04 + rise * 1.5, z);
    marker.scale.setScalar(1 + Math.sin(t * 4) * 0.07);
    const length = Math.max(0.02, marker.position.y - 0.02);
    stem.position.set(1.78, 0.02 + length / 2, z);
    stem.scale.set(1, length, 1);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 18 Ambient occlusion                                                */
/* ------------------------------------------------------------------ */
function ambientOcclusion(): Demo {
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [1.0, 3.2, 7.8], look: [0, 0.55, 0] });
  slab(scene, { w: 4.9, d: 3.3, r: 0.42 });

  const blockA = new THREE.Mesh(new RoundedBoxGeometry(1.8, 1.05, 0.9, 3, 0.07), mat(C.white));
  blockA.position.set(-0.55, 0.525, -0.55);
  scene.add(blockA);

  const blockB = new THREE.Mesh(new RoundedBoxGeometry(0.9, 1.05, 1.7, 3, 0.07), mat(C.white));
  blockB.position.set(0.75, 0.525, 0.35);
  scene.add(blockB);

  // contact AO: a dark skirt under each block and a soft band along the inner crease
  const skirt = (w: number, d: number, x: number, z: number) => {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.26, d + 0.26),
      new THREE.MeshBasicMaterial({
        color: OUTLINE_INK,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        toneMapped: false
      })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, 0.004, z);
    plane.renderOrder = -1;
    scene.add(plane);
    return plane;
  };
  skirt(1.8, 0.9, -0.55, -0.55);
  skirt(0.9, 1.7, 0.75, 0.35);

  const crease = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.04, 0.07), mat(OUTLINE_INK, { basic: true, opacity: 0.55 }));
  crease.position.set(0.305, 0.52, -0.075);
  scene.add(crease);

  const baseSeam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.62), mat(OUTLINE_INK, { basic: true, opacity: 0.4 }));
  baseSeam.position.set(0.295, 0.015, 0.75);
  scene.add(baseSeam);

  const corner = new THREE.Vector3(0.305, 1.05, -0.075);
  const arc = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 25 }, () => new THREE.Vector3())),
    new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.9, toneMapped: false })
  );
  scene.add(arc);

  const sampleDot = sphere(0.06, C.accent);
  scene.add(sampleDot);
  const sampleRay = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6), mat(C.accent, { basic: true }));
  scene.add(sampleRay);

  const place = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    const delta = to.clone().sub(from);
    const length = Math.max(0.02, delta.length());
    mesh.position.copy(from).addScaledVector(delta, 0.5);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(UP, delta.normalize());
  };

  const attribute = arc.geometry.getAttribute("position") as THREE.BufferAttribute;
  const point = new THREE.Vector3();

  const update = (t: number) => {
    const azimuth = 0.6 + Math.sin(t * 0.35) * 0.45;
    const u = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    for (let i = 0; i < 25; i += 1) {
      const theta = (i / 24) * Math.PI;
      point
        .copy(corner)
        .addScaledVector(u, Math.cos(theta) * 0.78)
        .add(new THREE.Vector3(0, Math.sin(theta) * 0.78, 0));
      attribute.setXYZ(i, point.x, point.y, point.z);
    }
    attribute.needsUpdate = true;
    arc.geometry.computeBoundingSphere();

    const sweep = 0.35 + ((t * 0.35) % 1) * 0.5;
    const theta = sweep * Math.PI;
    point.copy(corner).addScaledVector(u, Math.cos(theta) * 0.78).add(new THREE.Vector3(0, Math.sin(theta) * 0.78, 0));
    sampleDot.position.copy(point);
    sampleDot.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
    place(sampleRay, corner, point);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 19 Depth of field                                                   */
/* ------------------------------------------------------------------ */
function depthOfField(): Demo {
  const { scene, camera } = studio({ pos: [0.8, 2.9, 7.8], look: [0, 0.5, -0.2], fov: 28 });
  slab(scene, { w: 5.2, d: 3.6, r: 0.4 });

  const heights = [1.05, 1.35, 1.05];
  const xs = [-1.15, 0, 1.15];
  const zs = [1.0, 0, -1.0];

  const makePillar = (x: number, z: number, height: number, sharp: boolean) => {
    const material = mat(C.white, { own: !sharp });
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.34, height, 0.34, 3, 0.05), material);
    mesh.position.set(x, height / 2, z);
    if (!sharp) {
      (material as THREE.MeshToonMaterial).transparent = true;
      (material as THREE.MeshToonMaterial).opacity = 0.55;
    }
    scene.add(mesh);
    return mesh;
  };

  makePillar(xs[0], zs[0], heights[0], false);
  makePillar(xs[1], zs[1], heights[1], true);
  makePillar(xs[2], zs[2], heights[2], false);

  // ghosted bokeh outlines around the out-of-focus pillars
  const ghosts: THREE.Mesh[] = [];
  [0, 2].forEach((index) => {
    const z = zs[index];
    const x = xs[index];
    const height = heights[index];
    [1.06, 1.14, 1.24].forEach((scale, ring) => {
      const ghost = new THREE.Mesh(
        new RoundedBoxGeometry(0.34 * scale, height * scale, 0.34 * scale, 2, 0.05),
        mat(C.secondary, { basic: true, opacity: 0.14 - ring * 0.03 })
      );
      ghost.position.set(x, (height * scale) / 2, z);
      scene.add(ghost);
      ghosts.push(ghost);
    });
  });

  const focalRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.45, 64),
    mat(C.accent, { basic: true, side: THREE.DoubleSide })
  );
  focalRing.rotation.x = -Math.PI / 2;
  focalRing.position.set(0, 0.012, 0);
  scene.add(focalRing);

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.02, 0.03), mat(C.accent, { basic: true }));
  bracket.position.set(0, 0.01, 0);
  scene.add(bracket);

  const update = (t: number) => {
    focalRing.scale.setScalar(1 + Math.sin(t * 2.2) * 0.05);
    ghosts.forEach((ghost, index) => {
      ghost.scale.setScalar(1 + Math.sin(t * 1.4 + index) * 0.02);
    });
  };

  return createDemo(scene, camera, update);
}

export const scenes3d: Record<string, () => Demo> = {
  raycasting,
  normals,
  "level-of-detail": levelOfDetail,
  "frustum-culling": frustumCulling,
  "fragment-shader": fragmentShader,
  "vertex-shader": vertexShader,
  billboarding,
  quaternions,
  "z-fighting": zFighting,
  "octahedral-impostor": octahedralImpostor,
  "parallax-occlusion-mapping": parallaxOcclusionMapping,
  raymarching,
  "analytic-raytracing": analyticRaytracing,
  "global-illumination": globalIllumination,
  "subsurface-scattering": subsurfaceScattering,
  volumetrics,
  "exponential-fog": exponentialFog,
  "ambient-occlusion": ambientOcclusion,
  "depth-of-field": depthOfField
};
