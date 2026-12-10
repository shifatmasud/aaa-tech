import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Demo } from "./host";
import {
  C,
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
  const { scene, camera } = axo({ w: 6.4, h: 4, pos: [0, 4.0, 8.2], look: [0, 0.12, -0.1] });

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
  const wedge = new THREE.Mesh(
    wedgeGeo,
    new THREE.MeshBasicMaterial({
      color: C.accent,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false
    })
  );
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
  pivot.add(wedge, wedgeEdge, apexDot);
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
        shade = shade < 0.62 ? 0.55 : shade < 0.84 ? 0.8 : 1.0;
        vec3 body = vec3(shade);
        // rim light keeps the silhouette crisp on paper
        body += vec3(0.05) * pow(1.0 - z, 3.0);

        // one pure unlit accent contour: the light terminator
        float terminator = smoothstep(0.045, 0.0, abs(dot(N, L) - 0.08));
        vec3 color = mix(uPaper, body, edge);
        color = mix(color, uAccent, terminator * edge);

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
  "octahedral-impostor": octahedralImpostor
};
